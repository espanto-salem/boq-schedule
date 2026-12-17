/**
 * gadwal-ai — بوابة الذكاء الوحيدة لتطبيق «جدول».
 *
 * قرار صاحب المشروع (١٦ ديسمبر ٢٠٢٦): **مزوّد واحد بس** — Cloudflare Workers AI —
 * لأن بيانات المشروع الحقيقية (أسماء بنود، كميات، أسعار، إجمالي تكلفة) مش هتتبعت
 * لمزوّد مجاني تاني، ومفيش تحويل صامت لطرف تالت. لو Workers AI وقف، الخاصية بتقول
 * للمستخدم إن الخدمة مش متاحة دلوقتي، ومفيش أي محاولة عند حد تاني.
 *
 * الحماية:
 *  - كل طلب لازم يكون معاه Firebase ID token صالح في `Authorization: Bearer …`
 *    (توقيع RS256 بيتفحص على السيرفر بمفاتيح Google العامة، ومعاه aud/iss/exp/iat).
 *    فحص الـOrigin لوحده مش حماية، فمش معتمد عليه.
 *  - حد استخدام يومي لكل مستخدم (uid) في KV، افتراضي ٦٠ طلب/يوم، والرد لما يتعدى
 *    الحد رسالة عربية واضحة.
 *
 * POST /v1/chat   (يتطلب توكن)
 *   { messages:[{role,content}], json?:true, maxTokens?:n }
 *   → 200 { ok:true, text, provider, model, ms }
 *   → 200 { ok:false, code:'quota'|'unavailable'|'auth', message }
 * GET  /health    إعدادات البوابة بس — من غير أي نداء موديل ومن غير توكن
 * GET  /health?probe=1 (يتطلب توكن) — نداء حقيقي واحد على المزوّد النشط
 */

const PROVIDER_TIMEOUT_MS = 30000;
const DEFAULT_DAILY_LIMIT = 60;
const DEFAULT_PROJECT_ID = 'mira-39d2d';
const JWKS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

const UNAVAILABLE_MESSAGE = 'خدمة الذكاء مش متاحة دلوقتي — جرّب تاني بعد شوية، وشغلك في المشروع متأثرش.';
const AUTH_MESSAGE = 'خصائص الذكاء محتاجة تسجيل دخول بحساب — سجّل الدخول وجرّب تاني.';
const LIMIT_MESSAGE = 'وصلت لحد استخدام الذكاء النهاردة. الحد بيتصفّر بعد منتصف الليل بتوقيت UTC.';
const CONFIG_MESSAGE = 'خدمة الذكاء مش متظبطة على السيرفر — كلّم المطور.';

const ALLOWED_ORIGIN = /^https:\/\/([a-z0-9-]+\.)*(web\.app|firebaseapp\.com)$/;

function cors(origin) {
    const ok = origin && (ALLOWED_ORIGIN.test(origin) || /^http:\/\/localhost(:\d+)?$/.test(origin));
    return {
        'Access-Control-Allow-Origin': ok ? origin : 'https://gadwal.web.app',
        'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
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

/* ---------------- Firebase ID token ---------------- */

function b64urlToBytes(text) {
    const pad = text.length % 4 === 0 ? '' : '='.repeat(4 - (text.length % 4));
    const raw = atob(text.replace(/-/g, '+').replace(/_/g, '/') + pad);
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
    return bytes;
}

function b64urlToJson(text) {
    return JSON.parse(new TextDecoder().decode(b64urlToBytes(text)));
}

let keyCache = { keys: new Map(), expires: 0 };

async function publicKeys() {
    if (keyCache.expires > Date.now() && keyCache.keys.size) return keyCache.keys;
    const res = await fetch(JWKS_URL);
    if (!res.ok) throw new Error(`jwks http ${res.status}`);
    const body = await res.json();
    const maxAge = Number((/max-age=(\d+)/.exec(res.headers.get('cache-control') || '') || [])[1]) || 3600;
    const keys = new Map();
    for (const jwk of (body && body.keys) || []) if (jwk && jwk.kid) keys.set(jwk.kid, jwk);
    keyCache = { keys, expires: Date.now() + maxAge * 1000 };
    return keys;
}

/** بيرجّع {uid, email} لو التوكن صالح، أو null لو مش صالح لأي سبب */
async function verifyIdToken(token, projectId) {
    try {
        const parts = String(token || '').split('.');
        if (parts.length !== 3) return null;
        const header = b64urlToJson(parts[0]);
        const payload = b64urlToJson(parts[1]);
        if (!header || header.alg !== 'RS256' || !header.kid) return null;
        const keys = await publicKeys();
        const jwk = keys.get(header.kid);
        if (!jwk) return null;
        const key = await crypto.subtle.importKey(
            'jwk',
            jwk,
            { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
            false,
            ['verify'],
        );
        const signature = b64urlToBytes(parts[2]);
        const signed = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
        const valid = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, signature, signed);
        if (!valid) return null;
        const now = Math.floor(Date.now() / 1000);
        if (!payload || typeof payload.sub !== 'string' || !payload.sub) return null;
        if (payload.aud !== projectId) return null;
        if (payload.iss !== `https://securetoken.google.com/${projectId}`) return null;
        if (typeof payload.exp !== 'number' || payload.exp <= now) return null;
        if (typeof payload.iat !== 'number' || payload.iat > now + 60) return null;
        return { uid: payload.sub, email: String(payload.email || '') };
    } catch (e) {
        return null;
    }
}

/* ---------------- حد الاستخدام اليومي (KV) ---------------- */

function todayKey(uid) {
    return `ai:${uid}:${new Date().toISOString().slice(0, 10)}`;
}

async function takeQuota(env, uid) {
    const limit = Number(env.DAILY_LIMIT) || DEFAULT_DAILY_LIMIT;
    const store = env.AI_LIMIT;
    if (!store || typeof store.get !== 'function' || typeof store.put !== 'function') {
        return { ok: false, code: 'config', message: CONFIG_MESSAGE, limit, used: 0 };
    }
    const key = todayKey(uid);
    const used = Number(await store.get(key)) || 0;
    if (used >= limit) return { ok: false, code: 'quota', message: LIMIT_MESSAGE, limit, used };
    // KV مش ذرّي: الزيادة تقريبية، وده كفاية كحد استخدام (مش محاسبة)
    await store.put(key, String(used + 1), { expirationTtl: 172800 });
    return { ok: true, limit, used: used + 1 };
}

/* ---------------- المزوّد النشط ---------------- */

async function withTimeout(promiseFactory, ms) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), ms);
    try {
        return await promiseFactory(controller.signal);
    } finally {
        clearTimeout(timer);
    }
}

// سلسلة موديلات Workers AI — كلها على نفس الحساب ونفس الـbinding، مفيش مفتاح ولا حساب جديد.
// لو موديل رجّع 429/5xx/timeout أو رد فاضي، بنجرّب اللي بعده في نفس الطلب ونفس الحد اليومي.
// الترتيب من الأرخص للأغلى، عشان التحويل يبقى نادر ومحدود التكلفة.
// تقدر تغيّرها من [vars] CF_MODELS="model1,model2" أو بموديل واحد CF_MODEL.
const DEFAULT_MODELS = [
    '@cf/meta/llama-3.1-8b-instruct-fp8-fast',
    '@cf/meta/llama-3.2-3b-instruct',
    '@cf/mistralai/mistral-small-3.1-24b-instruct',
];

const WORKERS_AI = {
    id: 'workers-ai',
    label: 'Cloudflare Workers AI',
    configured: (env) => !!env.AI,
    models: (env) => {
        const list = String(env.CF_MODELS || '').split(',').map((m) => m.trim()).filter(Boolean);
        if (list.length) return list;
        return env.CF_MODEL ? [String(env.CF_MODEL)] : DEFAULT_MODELS;
    },
    model: (env) => WORKERS_AI.models(env)[0],
    async run(env, req, signal) {
        const models = WORKERS_AI.models(env);
        const budget = Math.max(4000, Math.floor(PROVIDER_TIMEOUT_MS / models.length));
        const fails = [];
        for (let at = 0; at < models.length; at += 1) {
            const model = models[at];
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), budget);
            const onAbort = () => controller.abort();
            if (signal) { if (signal.aborted) controller.abort(); else signal.addEventListener('abort', onAbort); }
            try {
                const body = await env.AI.run(model, {
                    messages: req.messages,
                    max_tokens: req.maxTokens || 2048,
                }, { signal: controller.signal });
                // في وضع JSON ممكن الـbinding يرجّع كائن جاهز — String() عليه بيدي «[object Object]»
                const raw = body && (body.response !== undefined ? body.response : (body.result && body.result.response));
                const text = typeof raw === 'string' ? raw : raw && typeof raw === 'object' ? JSON.stringify(raw) : String(raw || '');
                if (!text) throw new Error('empty-reply');
                return { text, model, attempts: at + 1, failed: fails };
            } catch (error) {
                const why = controller.signal.aborted && !(signal && signal.aborted) ? 'timeout' : String((error && error.message) || error);
                fails.push({ model, error: why.slice(0, 120) });
            } finally {
                clearTimeout(timer);
                if (signal) signal.removeEventListener('abort', onAbort);
            }
        }
        const err = new Error(`all-models-failed: ${fails.map((f) => `${f.model} (${f.error})`).join(' | ')}`.slice(0, 400));
        err.failed = fails;
        throw err;
    },
};

/**
 * المزوّدين التانيين — كودهم محفوظ للمرجع بس **مش بيتنادى** بقرار صاحب المشروع
 * (مفيش إرسال بيانات مشروع لمزوّد مجاني تاني، ومفيش تحويل صامت).
 * لو رجع القرار يوم، بيتفعّلوا بتغيير ACTIVE_CHAIN — لكن ده محتاج موافقة صريحة.
 */
const INACTIVE_PROVIDERS = [
    {
        id: 'gemini',
        label: 'Google Gemini (AI Studio)',
        configured: (env) => !!env.GEMINI_KEY,
        model: (env) => env.GEMINI_MODEL || 'gemini-3.8-flash',
        async run(env, req, signal) {
            const model = this.model(env);
            const text = req.messages.map((m) => (m.role === 'system' ? `تعليمات النظام: ${m.content}` : m.content)).join('\n\n');
            const res = await fetch(
                `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(env.GEMINI_KEY)}`,
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    signal,
                    body: JSON.stringify({
                        contents: [{ role: 'user', parts: [{ text }] }],
                        generationConfig: {
                            maxOutputTokens: req.maxTokens || 2048,
                            ...(req.json ? { responseMimeType: 'application/json' } : {}),
                        },
                    }),
                },
            );
            const body = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(`gemini http ${res.status}`);
            const parts = (body && body.candidates && body.candidates[0] && body.candidates[0].content && body.candidates[0].content.parts) || [];
            const out = parts.map((p) => String(p.text || '')).join('');
            if (!out) throw new Error('empty-reply');
            return { text: out, model };
        },
    },
    {
        id: 'groq',
        label: 'Groq',
        configured: (env) => !!env.GROQ_KEY,
        model: (env) => env.GROQ_MODEL || 'openai/gpt-oss-120b',
        async run(env, req, signal) {
            const model = this.model(env);
            const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.GROQ_KEY}` },
                signal,
                body: JSON.stringify({ model, messages: req.messages, max_tokens: req.maxTokens || 2048 }),
            });
            const body = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(`groq http ${res.status}`);
            const text = String((body && body.choices && body.choices[0] && body.choices[0].message && body.choices[0].message.content) || '');
            if (!text) throw new Error('empty-reply');
            return { text, model };
        },
    },
    {
        id: 'mistral',
        label: 'Mistral (free tier)',
        configured: (env) => !!env.MISTRAL_KEY,
        model: (env) => env.MISTRAL_MODEL || 'mistral-small-latest',
        async run(env, req, signal) {
            const model = this.model(env);
            const res = await fetch('https://api.mistral.ai/v1/chat/completions', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.MISTRAL_KEY}` },
                signal,
                body: JSON.stringify({ model, messages: req.messages, max_tokens: req.maxTokens || 2048 }),
            });
            const body = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(`mistral http ${res.status}`);
            const text = String((body && body.choices && body.choices[0] && body.choices[0].message && body.choices[0].message.content) || '');
            if (!text) throw new Error('empty-reply');
            return { text, model };
        },
    },
    {
        id: 'openrouter',
        label: 'OpenRouter (:free)',
        configured: (env) => !!env.OPENROUTER_KEY,
        model: (env) => env.OPENROUTER_MODEL || 'z-ai/glm-5.3:free',
        async run(env, req, signal) {
            const model = this.model(env);
            const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${env.OPENROUTER_KEY}`,
                    'HTTP-Referer': 'https://gadwal.web.app',
                    'X-Title': 'Gadwal',
                },
                signal,
                body: JSON.stringify({ model, messages: req.messages, max_tokens: req.maxTokens || 2048 }),
            });
            const body = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(`openrouter http ${res.status}`);
            const text = String((body && body.choices && body.choices[0] && body.choices[0].message && body.choices[0].message.content) || '');
            if (!text) throw new Error('empty-reply');
            return { text, model };
        },
    },
];

/** المزوّد الوحيد المسموح بالنداء. */
const ACTIVE_CHAIN = [WORKERS_AI];

/* ---------------- المسارات ---------------- */

async function handleChat(request, env, origin) {
    const auth = String(request.headers.get('Authorization') || '');
    const token = /^Bearer\s+(.+)$/i.exec(auth);
    const projectId = env.FIREBASE_PROJECT_ID || DEFAULT_PROJECT_ID;
    const who = token ? await verifyIdToken(token[1], projectId) : null;
    if (!who) return reply({ ok: false, code: 'auth', message: AUTH_MESSAGE }, 401, origin);

    let payload;
    try {
        payload = await request.json();
    } catch (e) {
        return reply({ ok: false, code: 'bad-request', message: 'الطلب مش JSON صالح' }, 400, origin);
    }
    const messages = Array.isArray(payload && payload.messages) ? payload.messages : [];
    if (!messages.length) return reply({ ok: false, code: 'bad-request', message: 'مفيش رسائل في الطلب' }, 400, origin);

    const quota = await takeQuota(env, who.uid);
    if (!quota.ok) {
        return reply({ ok: false, code: quota.code, message: quota.message, limit: quota.limit, used: quota.used }, quota.code === 'quota' ? 429 : 500, origin);
    }

    const req = { messages, json: !!payload.json, maxTokens: Number(payload.maxTokens) || 2048 };
    let lastFail = null;
    for (const provider of ACTIVE_CHAIN) {
        if (!provider.configured(env)) continue;
        const started = Date.now();
        try {
            const out = await withTimeout((signal) => provider.run(env, req, signal), PROVIDER_TIMEOUT_MS);
            return reply(
                { ok: true, text: out.text, provider: provider.id, model: out.model, attempts: out.attempts || 1, ms: Date.now() - started, used: quota.used, limit: quota.limit },
                200,
                origin,
            );
        } catch (error) {
            // مزوّد فشل مايقفلش الطريق على اللي بعده — التحويل جوه نفس الطلب ونفس الحد اليومي
            lastFail = { provider: provider.id, error: String((error && error.message) || error).slice(0, 300), ms: Date.now() - started };
        }
    }
    if (lastFail) {
        return reply(
            { ok: false, code: 'unavailable', message: UNAVAILABLE_MESSAGE, provider: lastFail.provider, error: lastFail.error, ms: lastFail.ms },
            200,
            origin,
        );
    }
    return reply({ ok: false, code: 'config', message: CONFIG_MESSAGE }, 500, origin);
}

async function handleHealth(request, env, origin) {
    const url = new URL(request.url);
    const probe = url.searchParams.get('probe') === '1';
    const config = {
        ok: true,
        chain: ACTIVE_CHAIN.map((p) => p.id),
        providers: ACTIVE_CHAIN.map((p) => ({ id: p.id, label: p.label, configured: p.configured(env), model: p.model(env), models: p.models ? p.models(env) : [p.model(env)] })),
        inactive: INACTIVE_PROVIDERS.map((p) => ({ id: p.id, note: 'كود محفوظ — مش بيتنادى' })),
        auth: 'firebase-id-token',
        limit: { store: env.AI_LIMIT ? 'kv' : 'missing', perDay: Number(env.DAILY_LIMIT) || DEFAULT_DAILY_LIMIT },
        project: env.FIREBASE_PROJECT_ID || DEFAULT_PROJECT_ID,
    };
    if (!probe) return reply(config, 200, origin);

    const auth = String(request.headers.get('Authorization') || '');
    const token = /^Bearer\s+(.+)$/i.exec(auth);
    const who = token ? await verifyIdToken(token[1], env.FIREBASE_PROJECT_ID || DEFAULT_PROJECT_ID) : null;
    if (!who) return reply({ ok: false, code: 'auth', message: AUTH_MESSAGE }, 401, origin);
    const provider = ACTIVE_CHAIN.find((p) => p.configured(env));
    if (!provider) return reply({ ...config, ok: false, code: 'config', message: CONFIG_MESSAGE }, 500, origin);
    const started = Date.now();
    try {
        const out = await withTimeout(
            (signal) => provider.run(env, { messages: [{ role: 'user', content: 'رد بكلمة واحدة: تمام' }], json: false, maxTokens: 16 }, signal),
            20000,
        );
        return reply({ ok: true, provider: provider.id, model: out.model, ms: Date.now() - started, text: out.text.slice(0, 80) }, 200, origin);
    } catch (error) {
        return reply({ ok: false, code: 'unavailable', provider: provider.id, error: String((error && error.message) || error).slice(0, 200), ms: Date.now() - started }, 200, origin);
    }
}

export default {
    async fetch(request, env) {
        const origin = request.headers.get('Origin') || '';
        const url = new URL(request.url);
        if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(origin) });
        if (url.pathname === '/health' && request.method === 'GET') return handleHealth(request, env, origin);
        if (url.pathname === '/v1/chat' && request.method === 'POST') return handleChat(request, env, origin);
        return reply({ ok: false, message: 'not found' }, 404, origin);
    },
};
