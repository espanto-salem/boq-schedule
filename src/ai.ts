import type { Item, LinkType, Pred, Trade } from './boq';
import { todayISO } from './analysis';
import { aiFetch } from './aiGateway';
import { ask } from './ask';

const TRADES: Trade[] = ['civil', 'arch', 'plumbing', 'electrical', 'mech'];
const TYPES: LinkType[] = ['FS', 'SS', 'FF', 'SF'];

export interface AiResult { items: Item[]; relations: number; model: string }


// موافقة المستخدم على إرسال بيانات المشروع لخدمة خارجية: مفيش أي إرسال قبلها، وبتتخزن على جهازه
const CONSENT_KEY = 'boq.aiConsent';
export const aiConsent = (): boolean => { try { return localStorage.getItem(CONSENT_KEY) === 'yes'; } catch (e) { return false; } };
export const setAiConsent = (on: boolean) => { try { if (on) localStorage.setItem(CONSENT_KEY, 'yes'); else localStorage.removeItem(CONSENT_KEY); } catch (e) { void e; } };
export const AI_CONSENT_TEXT = 'وظايف الذكاء الاصطناعي في التطبيق (تقدير الأسعار، تقدير البنود، ربط البنود، اقتراح البدايل، مدقق العلاقات، مساعد المحادثة) بتبعت أسماء البنود والكميات والمدد لمزوّد خارجي واحد (Cloudflare Workers AI) لمعالجتها. تحب تكمل؟';

export const AI_NO_CONSENT_MSG = 'إنت مش موافق على إرسال بيانات المشروع لخدمة خارجية — تقدر توافق من «خيارات متقدمة» في إعدادات المشروع.';
// للمسارات اللي المستخدم بيبدأها بنفسه: بنسأل أول مرة بس، والموافقة بتتخزن على جهازه
export const ensureAiConsent = async (): Promise<boolean> => {
    if (aiConsent()) return true;
    // موافقة إلزامية بمودال داخلي: نص الموافقة كامل، «موافق» و«مش موافق» بنفس الوزن،
    // ومفيش تخطي بـEsc ولا بضغطة بره المودال
    const ok = await ask({ title: 'موافقة الذكاء الاصطناعي', body: AI_CONSENT_TEXT, label: 'موافق', cancelLabel: 'مش موافق', blocking: true });
    if (!ok) return false;
    setAiConsent(true);
    return true;
};

/** كل كود خطأ داخلي في مسارات الذكاء ليه رسالة عربية — مفيش كود خام بيوصل للمستخدم */
export const aiErrorMessage = (error: unknown): string => {
    const raw = String((error as Error)?.message || error || '').trim();
    if (/[\u0600-\u06FF]/.test(raw)) return raw;
    switch (raw) {
        case 'no-consent': return AI_NO_CONSENT_MSG;
        case 'no json': return 'الرد اللي رجع من خدمة الذكاء مش مفهوم — جرّب تاني.';
        case 'empty': return 'خدمة الذكاء رجعت رد فاضي — جرّب تاني.';
        case 'too few':
        case 'too few prices':
        case 'empty alts': return 'خدمة الذكاء رجعت نتيجة ناقصة — جرّب تاني.';
        case 'busy': return 'خدمة الذكاء مضغوطة دلوقتي — استنى دقيقة وجرّب تاني.';
        case 'slow': return 'خدمة الذكاء اتأخرت في الرد — جرّب تاني.';
        case 'down': return AI_UNAVAILABLE_TEXT;
        case 'audit parse': return 'مقدرتش أقرا نتيجة المدقق — جرّب تاني.';
        default: break;
    }
    const http = raw.match(/^http (\d{3})$/);
    if (http) return `خدمة الذكاء رجعت خطأ (كود ${http[1]}) — جرّب تاني.`;
    return AI_UNAVAILABLE_TEXT;
};

const PROMPT_HEAD = `انت مهندس تخطيط مصري خبير في جداول التنفيذ للمباني (مدني، معماري، صحي، كهرباء).
هديك بنود مقايسة بكمياتها. لكل بند قدّر:
- trade: واحد من civil, arch, plumbing, electrical, mech (mech = ميكانيكا وغاز: مواسير الغاز والكمبروسور والديسبنسر والخزانات)
- stage: مرحلة التنفيذ المنطقية من 1 لـ 14 (1 حفر، 2 خرسانة عادية، 3 حديد، 4 قواعد، 5 أعمدة، 6 أسقف، 7 مباني وتمديدات داخل الحوائط، 8 عزل، 9 محارة، 10 أرضيات وتشطيبات، 11 نجارة ودهانات، 12 تركيبات صحية رئيسية، 13 أطقم وتأسيس نهائي، 14 اختبار وتسليم)
- prod: إنتاجية الفريق الواحد في اليوم بنفس وحدة البند (رقم موجب واقعي لسوق مصر)
- crew: عدد الفرق المعقول (1 إلى 4)
وكمان اقترح العلاقات المنطقية بين البنود في relations: from (البند السابق) و to (البند اللاحق) و type واحد من FS, SS, FF, SF و lag بالأيام (0 أو رقم صغير). ما تعملش دورات. كل بند غير الأول لازم يكون له سابق على الأقل لو منطقياً، والبنود المتوازية ما تربطهاش ببعض.
البنود جاية كمصفوفات [رقم، الاسم، الوحدة، الكمية]. رجّع JSON مضغوط فقط بدون أي شرح، بالشكل ده بالظبط (استخدم الأرقام كمعرّفات):
{"i":[[رقم,"civil",مرحلة,إنتاجية,فرق]],"r":[[من,إلى,"FS",lag]]}
`;
const PROMPT_RULES = `
قواعد هندسية إلزامية للعلاقات (منطق تنفيذ حقيقي مش اجتهاد):
1) التسلسل: حفر ← خرسانة عادية ← حديد وشدات القواعد ← خرسانة القواعد والميد ← حديد وشدات الأعمدة ← خرسانة الأعمدة ← شدات وحديد الأسقف ← خرسانة الأسقف ← مباني ← تمديدات صحية وكهرباء داخل الحوائط ← عزل ← محارة ← أسقف معلقة وجبس ← أرضيات وبلاط ورخام ← أبواب وشبابيك ← دهانات ← أطقم صحية وتركيبات كهرباء ← اختبار وتسليم.
2) حديد أي عنصر قبل خرسانته دايماً (FS). الأعمدة بعد خرسانة القواعد، والسقف بعد الأعمدة.
3) التمديدات الصحية والكهربائية تيجي بعد المباني وقبل المحارة، والأسلاك بعد المحارة، والتركيبات النهائية بعد الدهانات.
4) مفيش بند يتربط ببند أحدث منه في التسلسل. البنود المتوازية (صحي مع كهرباء) ما تتربطش ببعض.
5) مسموح SS مع lag صغير (1 إلى 3 أيام) للأعمال المتداخلة زي المباني والتمديدات، وFF للمحارة والدهان بين الأدوار. غير كده استخدم FS بـ lag صفر.
6) الأدوار المتكررة: كل دور بعد اللي تحته.
`;
const PROMPT = PROMPT_HEAD + PROMPT_RULES + 'البنود:\n';

function extractJson(text: string): unknown {
    const start = text.indexOf('{');
    const end = text.lastIndexOf('}');
    if (start < 0) throw new Error('no json');
    const body = text.slice(start, end > start ? end + 1 : text.length);
    try {
        return JSON.parse(body);
    } catch (error) {
        // رد مقطوع: نقص لآخر عنصر كامل في كل قائمة ونقفل الأقواس
        const lists = (key: string): string => {
            const at = body.indexOf(`"${key}":[`);
            if (at < 0) return '[]';
            const rest = body.slice(at + key.length + 3);
            const rows: string[] = [];
            const re = /\[[^\[\]]*\]/g;
            let m: RegExpExecArray | null;
            while ((m = re.exec(rest.slice(1)))) rows.push(m[0]);
            return `[${rows.join(',')}]`;
        };
        const itemsPart = (() => { const at = body.indexOf('"i":['); const end2 = body.indexOf('"r":['); const seg = body.slice(at, end2 > at ? end2 : body.length); const rows = seg.match(/\[[^\[\]]*\]/g) || []; return `[${rows.join(',')}]`; })();
        const relPart = (() => { const at = body.indexOf('"r":['); if (at < 0) return '[]'; const rows = body.slice(at).match(/\[[^\[\]]*\]/g) || []; return `[${rows.join(',')}]`; })();
        void lists;
        return JSON.parse(`{"i":${itemsPart},"r":${relPart}}`);
    }
}

function hasCycle(ids: string[], preds: Map<string, Pred[]>): boolean {
    const state = new Map<string, number>();
    const visit = (id: string): boolean => {
        const mark = state.get(id);
        if (mark === 1) return true;
        if (mark === 2) return false;
        state.set(id, 1);
        for (const pred of preds.get(id) || []) if (visit(pred.id)) return true;
        state.set(id, 2);
        return false;
    };
    return ids.some(visit);
}

async function estimateChunk(items: Item[]): Promise<AiResult> {
    const list = items.map((item, at) => [at + 1, item.name, item.unit, item.qty]);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 70000);
    let raw: string;
    let model = '';
    try {
        const response = await aiFetch({
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({
                model: 'openai',
                messages: [{ role: 'user', content: PROMPT + JSON.stringify(list) }],
                response_format: { type: 'json_object' },
                max_tokens: 6000,
            }),
        });
        if (!response.ok) {
            let wait = 0;
            try { const body = await response.json(); const hit = /after (\d+)s/.exec(String(body && body.error && body.error.message)); wait = hit ? Number(hit[1]) : 0; } catch (e) { /* ignore */ }
            const failure: Error & { status?: number; wait?: number } = new Error(`http ${response.status}`);
            failure.status = response.status;
            failure.wait = wait;
            throw failure;
        }
        const data = await response.json();
        raw = data && data.choices && data.choices[0] && data.choices[0].message ? String(data.choices[0].message.content || '') : '';
        model = data && data.model ? String(data.model) : '';
    } finally {
        clearTimeout(timer);
    }
    const compact = extractJson(raw) as { i?: any[][]; r?: any[][] };
    const idAt = (n: unknown) => { const at = Number(n) - 1; return Number.isInteger(at) && at >= 0 && at < items.length ? items[at].id : ''; };
    const parsed = {
        items: (Array.isArray(compact.i) ? compact.i : []).map((row) => ({ id: idAt(row[0]), trade: row[1], stage: row[2], prod: row[3], crew: row[4] })),
        relations: (Array.isArray(compact.r) ? compact.r : []).map((row) => ({ from: idAt(row[0]), to: idAt(row[1]), type: row[2], lag: row[3] })),
    };
    if (!parsed || !Array.isArray(parsed.items) || !parsed.items.length) throw new Error('empty');

    const byId = new Map(parsed.items.filter((entry) => entry && typeof entry.id === 'string').map((entry) => [entry.id as string, entry]));
    let touched = 0;
    const updated = items.map((item) => {
        const hit = byId.get(item.id);
        if (!hit) return item;
        const prod = Number(hit.prod);
        const crew = Math.round(Number(hit.crew));
        const stage = Math.round(Number(hit.stage));
        const next = { ...item };
        if (Number.isFinite(prod) && prod > 0 && prod < 1e6) { next.prod = prod; touched += 1; }
        if (Number.isFinite(crew) && crew >= 1 && crew <= 6) next.crew = crew;
        if (Number.isFinite(stage) && stage >= 1 && stage <= 14) next.stage = stage;
        if (TRADES.includes(hit.trade)) next.trade = hit.trade;
        next.manual = 0;
        return next;
    });
    if (touched < Math.ceil(items.length / 2)) throw new Error('too few');

    const ids = new Set(items.map((item) => item.id));
    const preds = new Map<string, Pred[]>();
    let relations = 0;
    (Array.isArray(parsed.relations) ? parsed.relations : []).forEach((rel) => {
        if (!rel || !ids.has(rel.from) || !ids.has(rel.to) || rel.from === rel.to) return;
        const type: LinkType = TYPES.includes(rel.type) ? rel.type : 'FS';
        const lag = Math.max(0, Math.min(30, Math.round(Number(rel.lag) || 0)));
        const list2 = preds.get(rel.to) || [];
        if (list2.some((pred) => pred.id === rel.from)) return;
        const trial = new Map(preds);
        trial.set(rel.to, list2.concat([{ id: rel.from, type, lag, src: 'ai' as const, reason: 'اقترحها النظام من وصف البنود', conf: 'med' as const, status: 'proposed' as const }]));
        if (hasCycle(Array.from(ids), trial)) return;
        preds.set(rel.to, trial.get(rel.to) as Pred[]);
        relations += 1;
    });
    return {
        items: updated.map((item) => ({ ...item, preds: preds.get(item.id) || [] })),
        relations,
        model,
    };
}

const CHUNK = 25;
const GAP_MS = 1200; // فاصل صغير بين الدفعات: المزوّد الحالي (Workers AI) مش محتاج الـ45 ثانية القديمة

export interface AiRun { items: Item[]; relations: number; model: string; okItems: number; failedItems: number; chunks: number; failedChunks: number }

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// البنود المتكررة بنفس الاسم والوحدة (طوابق/مناطق) بتتبعت مرة واحدة، والنتيجة بتتنسخ على التكرارات.
const keyOfFn = (item: Item) => `${item.name.replace(/\s+(الدور|دور|طابق|الطابق|منطقة|المنطقة|مبنى|المبنى|بلوك|عمارة|zone|floor|block)\s*\S*$/i, '').replace(/[\s\-–(]*[\d0-9]+\)?$/, '').replace(/\s+/g, ' ').trim()}|${item.unit}`;
export async function aiEstimateAll(items: Item[], onProgress: (done: number, total: number, waitSeconds: number) => void, cancel?: () => boolean): Promise<AiRun> {
    if (!ensureAiConsent()) throw new Error('no-consent');
    const keyOf = keyOfFn;
    const reps: Item[] = [];
    const repByKey = new Map<string, Item>();
    items.forEach((item) => {
        const key = keyOf(item);
        if (!repByKey.has(key)) { repByKey.set(key, item); reps.push(item); }
    });
    const chunks: Item[][] = [];
    for (let at = 0; at < reps.length; at += CHUNK) chunks.push(reps.slice(at, at + CHUNK));
    const results: (AiResult | null)[] = [];
    let firstFailure: unknown = null;
    let lastCall = 0;
    for (let index = 0; index < chunks.length; index++) {
        if (cancel && cancel()) break;
        let result: AiResult | null = null;
        for (let attempt = 0; attempt < 4 && !result; attempt++) {
            const wait = Math.max(0, lastCall + GAP_MS - Date.now());
            if (wait > 0 && lastCall > 0) {
                onProgress(index, chunks.length, Math.ceil(wait / 1000));
                await sleep(wait);
            }
            lastCall = Date.now();
            try {
                result = await estimateChunk(chunks[index]);
            } catch (error) {
                if (firstFailure === null) firstFailure = error;
                const failure = error as { status?: number; wait?: number };
                if ((globalThis as any).__aiDebug) console.log('chunk', index, 'attempt', attempt, String(error));
                if (failure.status === 402) lastCall = Date.now() + Math.min(60, Math.max(0, failure.wait || 0)) * 1000 - GAP_MS + 1500;
                else if (attempt >= 1) break;
            }
        }
        results.push(result);
        onProgress(index + 1, chunks.length, 0);
    }
    const doneById = new Map<string, Item>();
    let relations = 0;
    let okReps = 0;
    let failedChunks = 0;
    let model = '';
    chunks.forEach((chunk, at) => {
        const result = results[at];
        if (!result) { failedChunks += 1; return; }
        result.items.forEach((item) => doneById.set(item.id, item));
        relations += result.relations;
        okReps += chunk.length;
        model = model || result.model;
    });
    if (!okReps) throw firstFailure || new Error('all chunks failed');
    let okItems = 0;
    const out = items.map((item) => {
        const rep = repByKey.get(keyOf(item)) as Item;
        const done = doneById.get(rep.id);
        if (!done) return { ...item, preds: [] };
        okItems += 1;
        if (rep.id === item.id) return done;
        return { ...item, prod: done.prod, crew: done.crew, stage: done.stage, trade: done.trade, manual: 0, preds: [] };
    });
    return { items: out, relations, model, okItems, failedItems: items.length - okItems, chunks: chunks.length, failedChunks };
}


// ---- تقدير الأسعار (سوق مصر، جنيه) ----
const priceHead = () => `انت مهندس مقاولات ومقايسات مصري خبير في أسعار السوق المصري. التاريخ النهاردة ${todayISO()}: قدّر بأسعار السوق المصري في الوقت ده (مواد ومصنعيات، بعد آخر ارتفاعات الأسعار والدولار)، مش أسعار قديمة.
هديك بنود مقايسة. لكل بند قدّر سعر الوحدة التقريبي بالجنيه المصري (EGP) شامل المواد والعمالة والمصنعية، لسوق مصر. رقم واقعي موجب واحد لكل بند بنفس وحدة البند.
حدود واقعية للجنيه: حفر 40-180 للمتر المكعب، خرسانة عادية 1200-2200 للمتر المكعب، خرسانة مسلحة 2800-4800 للمتر المكعب، حديد تسليح 30000-52000 للطن، مباني 180-420 للمتر المربع، محارة ودهان 60-320 للمتر المربع، بلاط وسيراميك 250-2500 للمتر المربع. التزم بوحدة البند بالظبط.
البنود جاية كمصفوفات [رقم، الاسم، الوحدة]. رجّع JSON مضغوط فقط بدون أي شرح بالشكل ده بالظبط (استخدم الأرقام كمعرّفات):
{"p":[[رقم,سعر_الوحدة]]}
البنود:
`;
const PRICE_CHUNK = 40;

async function priceChunk(items: Item[]): Promise<Map<string, number>> {
    const list = items.map((item, at) => [at + 1, item.name, item.unit]);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 70000);
    let raw = '';
    try {
        const response = await aiFetch({
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({ model: 'openai', messages: [{ role: 'user', content: priceHead() + JSON.stringify(list) }], response_format: { type: 'json_object' }, max_tokens: 4000 }),
        });
        if (!response.ok) {
            let wait = 0;
            try { const body = await response.json(); const hit = /after (\d+)s/.exec(String(body && body.error && body.error.message)); wait = hit ? Number(hit[1]) : 0; } catch (e) { /* ignore */ }
            const failure: Error & { status?: number; wait?: number } = new Error(`http ${response.status}`);
            failure.status = response.status;
            failure.wait = wait;
            throw failure;
        }
        const data = await response.json();
        raw = data && data.choices && data.choices[0] && data.choices[0].message ? String(data.choices[0].message.content || '') : '';
    } finally {
        clearTimeout(timer);
    }
    const out = new Map<string, number>();
    const re = /\[\s*(\d+)\s*,\s*"?([\d.]+)"?\s*\]/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(raw))) {
        const at = Number(m[1]) - 1;
        const price = Number(m[2]);
        if (at >= 0 && at < items.length && Number.isFinite(price) && price > 0 && price < 1e9) out.set(items[at].id, price);
    }
    if (out.size < Math.ceil(items.length / 2)) throw new Error('too few prices');
    return out;
}

export interface PriceRun { prices: Map<string, number>; ok: number; failed: number }

export async function aiEstimatePrices(items: Item[], onProgress: (done: number, total: number, waitSeconds: number) => void): Promise<PriceRun> {
    if (!ensureAiConsent()) throw new Error('no-consent');
    const reps: Item[] = [];
    const repByKey = new Map<string, Item>();
    items.forEach((item) => {
        const key = keyOfFn(item);
        if (!repByKey.has(key)) { repByKey.set(key, item); reps.push(item); }
    });
    const chunks: Item[][] = [];
    for (let at = 0; at < reps.length; at += PRICE_CHUNK) chunks.push(reps.slice(at, at + PRICE_CHUNK));
    const done = new Map<string, number>();
    let firstPriceFailure: unknown = null;
    let lastCall = 0;
    for (let index = 0; index < chunks.length; index++) {
        let got: Map<string, number> | null = null;
        for (let attempt = 0; attempt < 4 && !got; attempt++) {
            const wait = Math.max(0, lastCall + GAP_MS - Date.now());
            if (wait > 0 && lastCall > 0) { onProgress(index, chunks.length, Math.ceil(wait / 1000)); await sleep(wait); }
            lastCall = Date.now();
            try { got = await priceChunk(chunks[index]); } catch (error) {
                if (firstPriceFailure === null) firstPriceFailure = error;
                const failure = error as { status?: number; wait?: number };
                if (failure.status === 402) lastCall = Date.now() + Math.min(60, Math.max(0, failure.wait || 0)) * 1000 - GAP_MS + 1500;
                else if (attempt >= 1) break;
            }
        }
        if (got) got.forEach((price, id) => done.set(id, price));
        onProgress(index + 1, chunks.length, 0);
    }
    const prices = new Map<string, number>();
    items.forEach((item) => {
        const rep = repByKey.get(keyOfFn(item)) as Item;
        const price = done.get(rep.id);
        if (price) prices.set(item.id, price);
    });
    if (!prices.size) throw firstPriceFailure || new Error('no prices');
    return { prices, ok: prices.size, failed: items.length - prices.size };
}


// ---- بدائل الجدول تلقائيًا (نفس النموذج ونفس المسار) ----
export interface AiAlts {
    fast: [number, number][];      // [رقم البند في القائمة, الأطقم الجديدة]
    balanced: [number, number][];
    safe: [number, number][];      // [رقم البند, أيام الفاصل المضافة]
    model: string;
}

async function askAi(prompt: string, maxTokens: number): Promise<{ raw: string; model: string }> {
    let lastErr: unknown = null;
    for (let attempt = 0; attempt < 3; attempt += 1) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 70000);
        try {
            const response = await aiFetch({
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                signal: controller.signal,
                body: JSON.stringify({ model: 'openai', messages: [{ role: 'user', content: prompt }], response_format: { type: 'json_object' }, max_tokens: maxTokens }),
            });
            if (!response.ok) {
                let wait = 0;
                try { const body = await response.json(); const hit = /after (\d+)s/.exec(String(body && body.error && body.error.message)); wait = hit ? Number(hit[1]) : 0; } catch (e) { void e; }
                if ((response.status === 402 || response.status === 429) && attempt < 2) { await sleep(Math.min(60, Math.max(5, wait || 20)) * 1000); continue; }
                throw new Error(`http ${response.status}`);
            }
            const data = await response.json();
            return { raw: String(data && data.choices && data.choices[0] && data.choices[0].message ? data.choices[0].message.content || '' : ''), model: data && data.model ? String(data.model) : '' };
        } catch (error) {
            lastErr = error;
            if (attempt < 2) await sleep(4000);
        } finally {
            clearTimeout(timer);
        }
    }
    throw lastErr instanceof Error ? lastErr : new Error('ai failed');
}


export interface AuditFlag { from: string; to: string; why: string }
export interface AuditResult { flags: AuditFlag[]; missing: AuditFlag[]; model: string }

// مدقق منطق الجدول تلقائيًا (م3): يراجع العلاقات المولدة ويبلّغ عن المشكوك فيه والناقص — اقتراحاته للمراجعة فقط ومبتتطبقش لوحدها
export async function aiAuditRelations(project: { items: Item[] }): Promise<AuditResult> {
    if (!ensureAiConsent()) throw new Error('no-consent');
    const items = project.items;
    const num = new Map(items.map((it, i) => [it.id, i + 1]));
    // حمولة مضغوطة عشان المشاريع الكبيرة: أسماء مقصوصة لأول 70 حرف (نفس أساس حكم القواعد)، وعلاقات FS+0 من غير نوع/فارق
    const links: unknown[] = [];
    items.forEach((it) => (it.preds || []).forEach((p) => {
        if (!num.has(p.id)) return;
        if (p.type === 'FS' && !p.lag) links.push([num.get(p.id), num.get(it.id)]);
        else links.push([num.get(p.id), num.get(it.id), p.type, p.lag]);
    }));
    const list = items.map((it, i) => [i + 1, (it.name || '').slice(0, 70), it.stage]);
    const prompt = `انت مهندس تخطيط مصري خبير (50 سنة خبرة) بتراجع منطق جدول تنفيذ اتولد تلقائياً لمشروع.
البنود: [رقم، الاسم، المرحلة]. العلاقات: [سابق، لاحق] (نهاية←بداية بدون فاصل) أو [سابق، لاحق، النوع، الفارق بالأيام] لو غير كده.
راجع العلاقات دي بعين ناقدة:
1) flags: علاقات موجودة مش منطقية تنفيذياً (معكوسة، أو اعتمادية غير حقيقية) — لكل وحدة [من، إلى، "السبب باختصار بالعربي"].
2) missing: علاقات لازمة غايبة (سابق منطقي مش موجود) — [من، إلى، "السبب"].
متتشددش: العلاقة المعقولة سيبها، وركّز على الغلطات الواضحة اللي تضر الجدول. حد أقصى 15 ملاحظة لكل نوع، الأهم الأول.
رجّع JSON فقط بالشكل: {"flags":[[من,إلى,"سبب"]],"missing":[[من,إلى,"سبب"]]}
البنود:
${JSON.stringify(list)}
العلاقات:
${JSON.stringify(links)}`;
    let raw = ''; let model = '';
    try {
        const out = await askAi(prompt, 8000);
        raw = out.raw; model = out.model;
    } catch (e) {
        const msg = e instanceof Error ? e.message : '';
        if (/429|402/.test(msg)) throw new Error('busy');
        if (/abort|abortError/i.test(msg) || (e instanceof DOMException && e.name === 'AbortError')) throw new Error('slow');
        throw new Error('down');
    }
    let parsed: { flags?: unknown[][]; missing?: unknown[][] } = {};
    try { parsed = extractJson(raw) as typeof parsed; } catch (e) {
        // رد مقطوع: التقط صفوف المصفوفتين المتاحة
        const grab = (key: string): unknown[][] => {
            const at = raw.indexOf(`"${key}":[`);
            if (at < 0) return [];
            const rows: unknown[][] = [];
            const re = /\[[^\[\]]*\]/g;
            let m: RegExpExecArray | null;
            const seg = raw.slice(at);
            while ((m = re.exec(seg))) { try { rows.push(JSON.parse(m[0]) as unknown[]); } catch (e2) { void e2; } }
            return rows;
        };
        parsed = { flags: grab('flags'), missing: grab('missing') };
        if (!(parsed.flags as unknown[]).length && !(parsed.missing as unknown[]).length) throw new Error('audit parse');
    }
    const idAt = (n: unknown) => { const it = items[Number(n) - 1]; return it ? it.id : ''; };
    const conv = (rows: unknown[][] | undefined): AuditFlag[] => (Array.isArray(rows) ? rows : [])
        .map((r) => ({ from: idAt(r && r[0]), to: idAt(r && r[1]), why: String((r && r[2]) || '') }))
        .filter((f) => f.from && f.to && f.why).slice(0, 15);
    return { flags: conv(parsed.flags), missing: conv(parsed.missing), model };
}

export async function aiProposeAlternatives(crit: { item: Item; dur: number }[], total: number): Promise<AiAlts> {
    if (!ensureAiConsent()) throw new Error('no-consent');
    const n = crit.length;
    const list = crit.map((entry, at) => [at + 1, entry.item.name, entry.item.unit, entry.item.qty, entry.dur, entry.item.crew || 1, entry.item.trade]);
    const prompt = `انت مهندس تخطيط مصري خبير في تسريع وتأمين جداول تنفيذ المباني.
دي بنود المسار الحرج لمشروع مدته ${total} يوم عمل، جاية كمصفوفات [رقم، الاسم، الوحدة، الكمية، المدة بالأيام، الأطقم الحالية، الفئة].
مطلوب 3 بدائل للجدول:
1) "fast" الأسرع: زوّد الأطقم على البنود اللي تسريعها منطقي فعلاً (مدتها 3 أيام أو أكتر وبتتجزأ على مساحات أو أدوار، زي الخرسانة والمباني والمحارة والبلاط). ما تزودش أطقم بنود مدتها يوم أو يومين، ولا بنود اختبارات أو تسليم أو توريدات. أقصى عدد أطقم 6، والرقم الجديد لازم يكون أكبر من الحالي.
2) "balanced" المتوازن: نفس الفكرة بس بزيادة أقل وعلى أطول البنود بس (مدة 5 أيام أو أكتر).
3) "safe" الأكثر أمانًا: من غير تسريع، حط فاصل زمني (من 1 لـ 3 أيام) قبل البنود اللي بتعتمد على فئة مختلفة (زي محارة بعد مباني، دهانات بعد محارة، تركيبات بعد دهانات).
قواعد الشكل (إلزامية): عدد البنود تحت ${n} بند بالظبط، فالأرقام المسموحة من 1 لـ ${n} بس، وأي رقم برّه المدى ده هيتلغي. عمود الأطقم الحالية هو رقم 6 في كل صف، وأي صف في "fast" أو "balanced" لازم أطقمه أكبر من الحالي. رجّع الصفوف اللي فيها تغيير حقيقي بس (بحد أقصى 12 صف في القايمة)، ولو مفيش تغيير في قايمة سيبها [].
رجّع JSON مضغوط فقط بدون أي شرح بالشكل ده بالظبط (استخدم الأرقام كمعرّفات):
{"fast":[[رقم,أطقم]],"balanced":[[رقم,أطقم]],"safe":[[رقم,أيام_فاصلة]]}
البنود:
` + JSON.stringify(list);
    const read = (raw: string) => {
        const compact = extractJson(raw) as { fast?: unknown[]; balanced?: unknown[]; safe?: unknown[] };
        const rowsOf = (rows: unknown[] | undefined): [number, number][] => (Array.isArray(rows) ? rows : [])
            .map((row) => [Math.round(Number((row as unknown[])[0])), Math.round(Number((row as unknown[])[1]))] as [number, number])
            .filter((row) => Number.isFinite(row[0]) && Number.isFinite(row[1]));
        const inRange = (rows: [number, number][], max: number): [number, number][] => rows
            .filter((row) => Number.isInteger(row[0]) && row[0] >= 1 && row[0] <= n && row[1] >= 1 && row[1] <= max);
        const rawFast = rowsOf(compact.fast); const rawBal = rowsOf(compact.balanced); const rawSafe = rowsOf(compact.safe);
        const fast = inRange(rawFast, 6).filter((row) => row[1] > (crit[row[0] - 1].item.crew || 1));
        const balanced = inRange(rawBal, 6).filter((row) => row[1] > (crit[row[0] - 1].item.crew || 1));
        const safe = inRange(rawSafe, 3);
        // أعلى رقم رجع في الرد — بنقوله للنموذج في محاولة التصحيح عشان يعرف غلطه بالأرقام
        const maxSeen = [...rawFast, ...rawBal, ...rawSafe].reduce((m, row) => Math.max(m, row[0]), 0);
        return { alts: { fast, balanced, safe, model: '' } as AiAlts, got: rawFast.length + rawBal.length + rawSafe.length, kept: fast.length + balanced.length + safe.length, maxSeen };
    };
    const first = await askAi(prompt, 4000);
    let picked = read(first.raw);
    let model = first.model;
    // النموذج الصغير بيرجّع أرقام برّه القايمة (شوفنا 14..26 لقايمة فيها 13 بند) أو أطقم مساوية للحالي،
    // فالرد بيوصل 200 و«fast» و«balanced» بيتفلتروا كلهم. محاولة تصحيح واحدة صريحة بالأرقام الغلط.
    if (!picked.alts.fast.length && !picked.alts.balanced.length) {
        const why = picked.got
            ? `الأرقام اللي رجّعتها في "fast" و"balanced" (لحد ${picked.maxSeen}) أغلبها برّه القايمة أو أطقمها مش أكبر من الحالي، والقايمة فيها ${n} بند بس`
            : '"fast" و"balanced" جم فاضيين أو مش JSON صالح';
        const fix = await askAi(`${prompt}

ردك السابق مرفوض: ${why}. رجّع أرقام من 1 لـ ${n} بس، وأطقم أكبر من الأطقم الحالية المكتوبة في العمود السادس. JSON بس.`, 2500);
        const second = read(fix.raw);
        if (second.alts.fast.length || second.alts.balanced.length || second.alts.safe.length) {
            picked = second;
            model = fix.model;
        } else if (!picked.alts.safe.length) {
            throw new Error('empty alts');
        }
    }
    return { ...picked.alts, model };
}

export interface AiFixRun { pairs: [string, string][]; model: string }

/** ربط تلقائي للبنود المعلّقة في كارت المراجعة: النموذج بيحدد سوابق كل بند معلّق من بنود المشروع نفسه. */
export async function aiFixLinks(items: { id: string; name: string }[], flagged: Set<string>): Promise<AiFixRun> {
    if (!ensureAiConsent()) throw new Error('no-consent');
    const list = items.map((it, at) => `${at + 1}. ${it.name.slice(0, 90)}${flagged.has(it.id) ? '  [محتاج ربط]' : ''}`);
    const prompt = `انت مهندس تخطيط وتنفيذ مصري خبير في الجدولة بالمسار الحرج. دي بنود مقايسة مشروع (رقم. اسم البند)، والبنود اللي آخرها [محتاج ربط] واقفة ومش مربوطة بسابق منطقي أو اتجاه علاقتها محتاج تصحيح.
لكل بند [محتاج ربط] حدد البنود اللي لازم تشتغل قبله مباشرة (سوابقه) من القائمة، بترتيب التنفيذ الهندسي الصحيح: تكسير وإزالة أولاً، حفر ثم ردم، خرسانة عادية ثم مسلحة، مباني بعد الخرسانة، محارة قبل دهان، صحي وكهرباء وغاز بعد الخرسانات وقبل التشطيبات وبالتوازي مع بعضها، اختبارات وتشغيل وتسليم في الآخر. ممنوع ترجع بند لاحق كسابق لبند أقدم، وممنوع البند يبقى سابق لنفسه. البنود غير المعلّقة علاقاتها الحالية سليمة، متقترحش لها روابط.
رد JSON فقط بالشكل: {"r":[[رقم السابق, رقم البند المحتاج ربط], ...]}
البنود:
${list.join('\n')}`;
    const { raw, model } = await askAi(prompt, 3000);
    const parsed = extractJson(raw) as { r?: unknown };
    const pairs: [string, string][] = [];
    (Array.isArray(parsed.r) ? parsed.r : []).forEach((row) => {
        if (!Array.isArray(row)) return;
        const a = Number(row[0]) - 1; const b = Number(row[1]) - 1;
        if (Number.isInteger(a) && Number.isInteger(b) && a >= 0 && b >= 0 && items[a] && items[b] && a !== b) pairs.push([items[a].id, items[b].id]);
    });
    return { pairs, model };
}
