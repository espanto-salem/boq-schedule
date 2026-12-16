/**
 * gadwal-ai — بوابة واحدة لكل مزوّدي الذكاء المجانيين في تطبيق «جدول».
 *
 * المتصفح بيكلم لينك واحد بس. المفاتيح كلها هنا على السيرفر (Worker secrets)،
 * ومفيش أي مفتاح في الـbundle. البوابة بتجرب المزوّدين بالترتيب، وأول واحد يرد بيرجع رده.
 * أي 429/402/5xx/مهلة/شبكة/موديل غلط = تحويل تلقائي للتالي، والمزوّد اللي بيفشل بيدخل
 * فترة تهدئة عشان مانضيّعش وقت في كل طلب.
 *
 * POST /v1/chat   { messages:[{role,content}], json?:true, maxTokens?:n }
 *   → { ok:true, text, provider, model, tried:[...] }
 *   → { ok:false, message, tried:[...] }   (200 عشان الواجهة تعرض رسالة مفهومة، مش خطأ صامت)
 * GET  /health    بيجرب كل مزوّد بطلب صغير ويرجّع حالته الحقيقية دلوقتي
 */

const ATTEMPT_TIMEOUT_MS = 25000;
const COOLDOWN_RATE_MS = 60 * 1000;
const COOLDOWN_BROKEN_MS = 5 * 60 * 1000;
const COOLDOWN_AUTH_MS = 10 * 60 * 1000;
const ALL_FAILED_MESSAGE = 'خدمة الذكاء مش متاحة دلوقتي — كل المزوّدين المجانيين مش بيردّوا. جرّب تاني بعد دقيقة، وشغلك في المشروع متأثرش.';

const ALLOWED_ORIGIN = /^https:\/\/([a-z0-9-]+\.)*(web\.app|firebaseapp\.com)$/;

function cors(origin) {
    const ok = origin && (ALLOWED_ORIGIN.test(origin) || /^http:\/\/localhost(:\d+)?$/.test(origin));
    return {
        'Access-Control-Allow-Origin': ok ? origin : 'https://gadwal.web.app',
        'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Max-Age': '86400',
        Vary: 'Origin',
    };
}

function reply(data, status, origin) {
    return new Response(JSON.stringify(data), {
        status,
        headers: { 'Content-Type': 'application/json; charset=utf-8', ...cors(origin) },
    });
}

function flat(messages) {
    return (messages || [])
        .map((m) => {
            const text = typeof m.content === 'string' ? m.content : '';
            if (!text) return '';
            return m.role === 'system' ? `تعليمات النظام: ${text}` : text;
        })
        .filter(Boolean)
        .join('\n\n');
}

async function post(url, init, ms) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), ms);
    try {
        return await fetch(url, { ...init, signal: controller.signal });
    } finally {
        clearTimeout(timer);
    }
}

function openAiShape(data) {
    const text = data && data.choices && data.choices[0] && data.choices[0].message
        ? String(data.choices[0].message.content || '')
        : '';
    if (!text) throw new Error('empty-reply');
    return { text, model: String((data && data.model) || '') };
}

function providerError(status, body) {
    const message = String(
        (body && body.error && (body.error.message || body.error.code)) || (body && body.message) || '',
    ).slice(0, 300);
    const err = new Error(message || `http ${status}`);
    err.status = status;
    if (status === 402 || status === 429) {
        const hit = /(?:after|retry in)\s*(\d+)\s*s/i.exec(message);
        err.wait = hit ? Number(hit[1]) : 0;
    }
    return err;
}

/** كل مزوّد: مفتاحه من الـsecrets، وموديله الافتراضي، وشكل النداء */
const PROVIDERS = [
    {
        id: 'gemini',
        label: 'Google Gemini (AI Studio)',
        key: (env) => env.GEMINI_KEY,
        model: (env) => env.GEMINI_MODEL || 'gemini-3.8-flash',
        async run(env, req, model, ms) {
            const res = await post(
                `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(env.GEMINI_KEY)}`,
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        contents: [{ role: 'user', parts: [{ text: flat(req.messages) }] }],
                        generationConfig: {
                            maxOutputTokens: req.maxTokens || 2048,
                            ...(req.json ? { responseMimeType: 'application/json' } : {}),
                        },
                    }),
                },
                ms,
            );
            const body = await res.json().catch(() => ({}));
            if (!res.ok) throw providerError(res.status, body);
            const parts = (body && body.candidates && body.candidates[0] && body.candidates[0].content && body.candidates[0].content.parts) || [];
            const text = parts.map((p) => String(p.text || '')).join('');
            if (!text) throw new Error('empty-reply');
            return { text, model: String(body.modelVersion || model) };
        },
    },
    {
        id: 'groq',
        label: 'Groq',
        key: (env) => env.GROQ_KEY,
        model: (env) => env.GROQ_MODEL || 'openai/gpt-oss-120b',
        async run(env, req, model, ms) {
            const res = await post(
                'https://api.groq.com/openai/v1/chat/completions',
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.GROQ_KEY}` },
                    body: JSON.stringify({
                        model,
                        messages: req.messages,
                        max_tokens: req.maxTokens || 2048,
                        ...(req.json ? { response_format: { type: 'json_object' } } : {}),
                    }),
                },
                ms,
            );
            const body = await res.json().catch(() => ({}));
            if (!res.ok) throw providerError(res.status, body);
            return openAiShape(body);
        },
    },
    {
        id: 'mistral',
        label: 'Mistral (free tier)',
        key: (env) => env.MISTRAL_KEY,
        model: (env) => env.MISTRAL_MODEL || 'mistral-small-latest',
        async run(env, req, model, ms) {
            const res = await post(
                'https://api.mistral.ai/v1/chat/completions',
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.MISTRAL_KEY}` },
                    body: JSON.stringify({
                        model,
                        messages: req.messages,
                        max_tokens: req.maxTokens || 2048,
                        ...(req.json ? { response_format: { type: 'json_object' } } : {}),
                    }),
                },
                ms,
            );
            const body = await res.json().catch(() => ({}));
            if (!res.ok) throw providerError(res.status, body);
            return openAiShape(body);
        },
    },
    {
        id: 'openrouter',
        label: 'OpenRouter (:free)',
        key: (env) => env.OPENROUTER_KEY,
        model: (env) => env.OPENROUTER_MODEL || 'z-ai/glm-5.3:free',
        async run(env, req, model, ms) {
            const res = await post(
                'https://openrouter.ai/api/v1/chat/completions',
                {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${env.OPENROUTER_KEY}`,
                        'HTTP-Referer': 'https://gadwal.web.app',
                        'X-Title': 'Gadwal',
                    },
                    body: JSON.stringify({
                        model,
                        messages: req.messages,
                        max_tokens: req.maxTokens || 2048,
                        ...(req.json ? { response_format: { type: 'json_object' } } : {}),
                    }),
                },
                ms,
            );
            const body = await res.json().catch(() => ({}));
            if (!res.ok) throw providerError(res.status, body);
            return openAiShape(body);
        },
    },
    {
        id: 'workers-ai',
        label: 'Cloudflare Workers AI',
        key: (env) => (env.AI ? 'binding' : ''),
        model: (env) => env.CF_MODEL || '@cf/meta/llama-3.1-8b-instruct-fp8-fast',
        async run(env, req, model) {
            const body = await env.AI.run(model, {
                messages: req.messages,
                max_tokens: req.maxTokens || 2048,
            });
            const raw = body && (body.response !== undefined ? body.response : (body.result && body.result.response));
            // في وضع JSON بيرجّع كائن جاهز مش نص — String() عليه بيدي «[object Object]» والتطبيق بيقول «no json»
            const text = typeof raw === 'string' ? raw : raw && typeof raw === 'object' ? JSON.stringify(raw) : String(raw || '');
            if (!text) throw new Error('empty-reply');
            return { text, model };
        },
    },
    {
        id: 'pollinations',
        label: 'Pollinations (بدون مفتاح)',
        key: () => 'anonymous',
        model: (env) => env.POLLINATIONS_MODEL || 'openai-fast',
        async run(env, req, model, ms) {
            const res = await post(
                'https://text.pollinations.ai/openai',
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', Referer: 'https://gadwal.web.app/' },
                    body: JSON.stringify({
                        model,
                        messages: req.messages,
                        max_tokens: req.maxTokens || 2048,
                        ...(req.json ? { response_format: { type: 'json_object' } } : {}),
                    }),
                },
                ms,
            );
            const body = await res.json().catch(() => ({}));
            if (!res.ok) throw providerError(res.status, body);
            return openAiShape(body);
        },
    },
];

const cool = new Map();

function cooldownFor(status) {
    if (status === 401 || status === 403) return COOLDOWN_AUTH_MS;
    if (status === 400 || status === 404) return COOLDOWN_BROKEN_MS;
    return COOLDOWN_RATE_MS;
}

async function attempt(provider, env, req, ms) {
    const model = provider.model(env);
    const started = Date.now();
    try {
        const out = await provider.run(env, req, model, ms);
        return { ok: true, text: out.text, model: out.model || model, ms: Date.now() - started };
    } catch (error) {
        const status = Number(error && error.status) || 0;
        return {
            ok: false,
            status,
            ms: Date.now() - started,
            error: String((error && error.message) || error).slice(0, 300),
            wait: Number(error && error.wait) || 0,
        };
    }
}

function keyOf(provider, env) {
    try {
        return provider.key(env) || '';
    } catch (e) {
        return '';
    }
}

async function handleChat(request, env, origin) {
    let payload;
    try {
        payload = await request.json();
    } catch (e) {
        return reply({ ok: false, message: 'الطلب مش JSON صالح', tried: [] }, 400, origin);
    }
    const messages = Array.isArray(payload && payload.messages) ? payload.messages : [];
    if (!messages.length) return reply({ ok: false, message: 'مفيش رسائل في الطلب', tried: [] }, 400, origin);

    const req = { messages, json: !!payload.json, maxTokens: Number(payload.maxTokens) || 2048 };
    const tried = [];

    for (const provider of PROVIDERS) {
        if (!keyOf(provider, env)) {
            tried.push({ provider: provider.id, skipped: 'no-key' });
            continue;
        }
        const until = cool.get(provider.id) || 0;
        if (until > Date.now()) {
            tried.push({ provider: provider.id, skipped: 'cooldown', seconds: Math.ceil((until - Date.now()) / 1000) });
            continue;
        }
        const out = await attempt(provider, env, req, ATTEMPT_TIMEOUT_MS);
        if (out.ok) {
            cool.delete(provider.id);
            return reply(
                {
                    ok: true,
                    text: out.text,
                    provider: provider.id,
                    model: out.model,
                    ms: out.ms,
                    tried: tried.concat([{ provider: provider.id, ok: true, ms: out.ms }]),
                },
                200,
                origin,
            );
        }
        cool.set(provider.id, Date.now() + cooldownFor(out.status));
        tried.push({ provider: provider.id, status: out.status, error: out.error, ms: out.ms });
    }

    return reply({ ok: false, message: ALL_FAILED_MESSAGE, tried }, 200, origin);
}

async function handleHealth(env, origin) {
    const req = { messages: [{ role: 'user', content: 'رد بكلمة واحدة: تمام' }], json: false, maxTokens: 16 };
    const results = [];
    for (const provider of PROVIDERS) {
        if (!keyOf(provider, env)) {
            results.push({ provider: provider.id, label: provider.label, configured: false, ok: false });
            continue;
        }
        const out = await attempt(provider, env, req, 20000);
        results.push({
            provider: provider.id,
            label: provider.label,
            configured: true,
            ok: out.ok,
            status: out.ok ? 200 : out.status || 0,
            ms: out.ms,
            error: out.ok ? undefined : out.error,
            model: provider.model(env),
        });
    }
    const working = results.filter((r) => r.ok).length;
    return reply({ ok: working > 0, working, results }, 200, origin);
}

export default {
    async fetch(request, env) {
        const origin = request.headers.get('Origin') || '';
        const url = new URL(request.url);
        if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(origin) });
        if (url.pathname === '/health' && request.method === 'GET') return handleHealth(env, origin);
        if (url.pathname === '/v1/chat' && request.method === 'POST') return handleChat(request, env, origin);
        return reply({ ok: false, message: 'not found' }, 404, origin);
    },
};
