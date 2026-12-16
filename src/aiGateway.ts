/**
 * طبقة واحدة لكل نداءات الذكاء في التطبيق.
 *
 * كل نداء ذكاء في التطبيق بيعدّي من هنا. النداء بيروح للبوابة (`worker/` — Cloudflare Worker)
 * اللي شايلة مفاتيح المزوّدين على السيرفر، والبوابة بتجربهم بالترتيب وبتتحوّل تلقائي على
 * 429 / 402 / 5xx / مهلة / سقف / موديل غلط. المتصفح مابيعرفش أي مفتاح.
 *
 * الشكل: `aiFetch` بديل مباشر لـ`fetch` للمسار القديم، بيرجّع نفس شكل رد OpenAI
 * (`choices[0].message.content`)، فكل مواضع الاستخدام القديمة فضلت زي ما هي.
 *
 * لو البوابة لسه مش منشورة (اللينك تحت فاضي) أو الشبكة وقعت، بنرجع للمسار القديم
 * (Pollinations مباشرة) عشان مفيش حاجة تكسر.
 */

/** لينك البوابة بعد النشر، مثال: 'https://gadwal-ai.example.workers.dev' (من غير / في الآخر) */
export const AI_PROXY_URL = 'https://gadwal-ai.rj00at.workers.dev';

const LEGACY_ENDPOINT = 'https://text.pollinations.ai/openai';

export const AI_UNAVAILABLE_TEXT = 'خدمة الذكاء مش متاحة دلوقتي — جرّب تاني بعد دقيقة، وشغلك في المشروع متأثرش.';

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
    const res = await fetch(`${AI_PROXY_URL}/v1/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: init ? init.signal : undefined,
        body: JSON.stringify({ messages: call.messages, json: call.json, maxTokens: call.maxTokens }),
    });
    const data = (await res.json().catch(() => null)) as
        | { ok?: boolean; text?: string; provider?: string; model?: string; message?: string }
        | null;
    if (!res.ok || !data || data.ok === false) {
        const message = (data && data.message) || AI_UNAVAILABLE_TEXT;
        // 503 = البوابة جرّبت كل المزوّدين ومحدش رد. مش بنعيد من المتصفح لأن ده هيطوّل الانتظار.
        return makeResponse(false, res.ok ? 503 : res.status, { error: { message, code: 'AI_UNAVAILABLE' } });
    }
    return makeResponse(true, 200, {
        choices: [{ message: { content: String(data.text || '') } }],
        model: String(data.model || ''),
        provider: String(data.provider || ''),
    });
}

/**
 * بديل `fetch` لكل نداءات الذكاء. لو اللينك مش متظبط بيروح للمسار القديم زي الأول.
 */
export async function aiFetch(input: string, init?: RequestInit): Promise<OpenAIishResponse> {
    if (AI_PROXY_URL && input === LEGACY_ENDPOINT) {
        try {
            return await viaProxy(init);
        } catch (error) {
            // البوابة نفسها مش موصولة (شبكة/DNS/مهلة) → المسار القديم
        }
    }
    return (await fetch(input, init)) as unknown as OpenAIishResponse;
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
