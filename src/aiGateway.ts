/**
 * طبقة واحدة لكل نداءات الذكاء في التطبيق.
 *
 * كل نداء ذكاء في التطبيق بيعدّي من هنا، وبيروح للبوابة (`worker/` — Cloudflare Worker)
 * ومعاه Firebase ID token بتاع المستخدم. البوابة بتتحقق من التوكن على السيرفر، وبتعدّ
 * طلبات كل مستخدم، وبتبعت الطلب لمزوّد واحد بس (Cloudflare Workers AI) — مفيش تحويل
 * صامت لمزوّد تاني ومفيش أي مفتاح في المتصفح.
 *
 * الشكل: `aiFetch` بديل مباشر لـ`fetch` في كل مواضع الاستخدام، بيرجّع نفس شكل رد OpenAI
 * (`choices[0].message.content`)، فكل مواضع الاستخدام القديمة فضلت زي ما هي.
 */

import { auth } from './cloud';

/** لينك البوابة (Cloudflare Worker). مفيش أي مزوّد بيتنادى من المتصفح مباشرة. */
export const AI_PROXY_URL = 'https://gadwal-ai.rj00at.workers.dev';

export const AI_UNAVAILABLE_TEXT = 'خدمة التقدير مش متاحة دلوقتي — جرّب تاني بعد دقيقة، وشغلك في المشروع متأثرش.';

export const AI_SIGNIN_TEXT = 'خصائص التقدير والاقتراحات محتاجة تسجيل دخول بحساب — سجّل الدخول وجرّب تاني.';

/** التوكن بيتجاب من جلسة Firebase الحالية، وبيتبعت في الهيدر للبوابة */
async function idToken(): Promise<string> {
    const user = auth && auth.currentUser;
    if (!user) return '';
    try {
        return await user.getIdToken();
    } catch (e) {
        return '';
    }
}

type ChatMessage = { role: string; content: string };

interface OpenAIishResponse {
    ok: boolean;
    status: number;
    json: () => Promise<any>;
}

function makeResponse(ok: boolean, status: number, body: unknown): OpenAIishResponse {
    return { ok, status, json: async () => body };
}

function bodyOf(init?: RequestInit): { messages: ChatMessage[]; json: boolean; maxTokens: number } {
    let parsed: { messages?: ChatMessage[]; response_format?: { type?: string }; max_tokens?: number } = {};
    try {
        parsed = JSON.parse(String((init && init.body) || '{}'));
    } catch (e) {
        parsed = {};
    }
    return {
        messages: Array.isArray(parsed.messages) ? parsed.messages : [],
        json: !!(parsed.response_format && parsed.response_format.type === 'json_object'),
        maxTokens: Number(parsed.max_tokens) || 2048,
    };
}

async function viaProxy(init: RequestInit | undefined): Promise<OpenAIishResponse> {
    const call = bodyOf(init);
    const token = await idToken();
    // مفيش جلسة → مفيش نداء أصلاً: البوابة بترفض أي طلب من غير توكن
    if (!token) return makeResponse(false, 401, { error: { message: AI_SIGNIN_TEXT, code: 'auth' } });
    const res = await fetch(`${AI_PROXY_URL}/v1/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        signal: init ? init.signal : undefined,
        body: JSON.stringify({ messages: call.messages, json: call.json, maxTokens: call.maxTokens }),
    });
    const data = (await res.json().catch(() => null)) as
        | { ok?: boolean; text?: string; provider?: string; model?: string; message?: string }
        | null;
    if (!res.ok || !data || data.ok === false) {
        const message = (data && data.message) || AI_UNAVAILABLE_TEXT;
        return makeResponse(false, res.ok ? 503 : res.status, { error: { message, code: (data && data.code) || 'AI_UNAVAILABLE' } });
    }
    return makeResponse(true, 200, {
        choices: [{ message: { content: String(data.text || '') } }],
        model: String(data.model || ''),
        provider: String(data.provider || ''),
    });
}

/**
 * بديل `fetch` لكل نداءات الذكاء: كل حاجة بتروح للبوابة، ومفيش أي مسار بديل لمزوّد تاني.
 */
export async function aiFetch(init?: RequestInit): Promise<OpenAIishResponse> {
    if (!AI_PROXY_URL) return makeResponse(false, 503, { error: { message: AI_UNAVAILABLE_TEXT, code: 'config' } });
    try {
        return await viaProxy(init);
    } catch (error) {
        // البوابة نفسها مش موصولة (شبكة/DNS/مهلة): رسالة واضحة، ومن غير أي محاولة عند حد تاني
        return makeResponse(false, 503, { error: { message: AI_UNAVAILABLE_TEXT, code: 'network' } });
    }
}

/** رسالة جاهزة للواجهة من رد فاشل (بترجّع النص الافتراضي لو مفيش رسالة من السيرفر) */
export async function aiFailureMessage(response: OpenAIishResponse): Promise<string> {
    try {
        const body = (await response.json()) as { error?: { message?: string } };
        const message = body && body.error && body.error.message ? String(body.error.message) : '';
        return message || AI_UNAVAILABLE_TEXT;
    } catch (e) {
        return AI_UNAVAILABLE_TEXT;
    }
}
