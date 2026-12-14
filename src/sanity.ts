import { NORMS, type Item } from './boq';

// حدود معقولة للأسعار (ج.م للوحدة، سوق مصر) بحسب الوحدة والكلمات الدالة
export function priceBounds(name: string, unit: string): [number, number] | null {
    const n = name || '';
    if (/حفر|ردم|تسوية|نقل/.test(n) && unit === 'م3') return [40, 180];
    if (/خرسانة/.test(n) && unit === 'م3') return /عادية|نظافة/.test(n) ? [1200, 2200] : [2800, 4800];
    if (/حديد/.test(n) && unit === 'طن') return [30000, 52000];
    if (/طوب|مباني|بلوك/.test(n) && unit === 'م2') return [180, 420];
    if (/دهان|معجون|بياض|محارة|لياسة/.test(n) && unit === 'م2') return [60, 320];
    if (/سيراميك|بورسلين|رخام|جرانيت|بلاط/.test(n) && unit === 'م2') return [250, 2500];
    if (unit === 'م3') return [40, 9000];
    if (unit === 'م2') return [25, 8000];
    if (unit === 'طن') return [8000, 90000];
    if (unit === 'م.ط') return [15, 6000];
    return null;
}
export function saneRate(name: string, unit: string, price: number): { value: number; clamped: boolean } {
    const b = priceBounds(name, unit);
    if (!b || !(price > 0)) return { value: price, clamped: false };
    if (price < b[0]) return { value: b[0], clamped: true };
    if (price > b[1]) return { value: b[1], clamped: true };
    return { value: price, clamped: false };
}

// إنتاجية معقولة لكل طقم/يوم، وعدد أطقم منطقي
export function prodBounds(name: string, unit: string): [number, number] | null {
    const n = name || '';
    if (/حفر|ردم/.test(n) && unit === 'م3') return [60, 400];
    if (/خرسانة/.test(n) && unit === 'م3') return [8, 45];
    if (/حديد/.test(n) && unit === 'طن') return [0.8, 4];
    if (/طوب|مباني|بلوك/.test(n) && unit === 'م2') return [10, 28];
    if (/محارة|لياسة|بياض/.test(n) && unit === 'م2') return [14, 40];
    if (/دهان|معجون/.test(n) && unit === 'م2') return [40, 120];
    if (/سيراميك|بورسلين|رخام|جرانيت|بلاط/.test(n) && unit === 'م2') return [10, 30];
    return null;
}
export function saneProd(item: Item): { item: Item; changed: boolean } {
    const b = prodBounds(item.name, item.unit);
    let prod = item.prod; let crew = item.crew;
    if (b) prod = Math.min(b[1], Math.max(b[0], prod));
    const maxCrew = /خرسانة/.test(item.name) ? 4 : 12; crew = Math.min(maxCrew, Math.max(1, Math.round(crew || 1)));
    // نفس مقياس الأطقم بتاع القواعد: البند الواحد ميتعداش ~90 يوم عمل لو الأطقم الواقعية تكفي
    const cap = /خرسانة/.test(item.name) ? 4 : item.trade === 'civil' ? 12 : item.trade === 'arch' ? 10 : 8;
    if (prod > 0 && item.qty / (prod * crew) > 90) crew = Math.min(cap, Math.max(crew, Math.ceil(item.qty / (prod * 90))));
    const changed = prod !== item.prod || crew !== item.crew;
    return { item: changed ? { ...item, prod, crew } : item, changed };
}

export interface Sug { value: number; basis: string; conf?: string; range?: string }
const mid = (b: [number, number]) => Math.round(Math.sqrt(b[0] * b[1]) * 10) / 10;
export function suggestProd(item: Item): Sug | null {
    const GEN = new Set(['اعمال', 'أعمال', 'إعمال', 'عمل', 'بند', 'بنود', 'توريد', 'جميع', 'كامل', 'كاملة']);
    const toks = (item.name || '').split(/[\s,()/\\-]+/).map((t) => t.replace(/^(وال|فال|بال|كال|لل|ال|و)/, '')).filter((t) => t.length > 2 && !GEN.has(t));
    const hit = NORMS.filter((n) => n.unit === item.unit && n.trade === item.trade).map((n) => ({ n, sc: toks.filter((t) => n.name.includes(t)).length })).filter((x) => x.sc > 0).sort((a, b) => b.sc - a.sc)[0];
    if (hit) return { value: hit.n.prod, basis: `معدل الإنتاجية المعتاد لـ«${hit.n.name}»: ${hit.n.prod} ${item.unit}/يوم للطقم (جدول الإنتاجية في التطبيق)`, conf: 'عالية — من جدول إنتاجية معتاد' };
    const b = prodBounds(item.name, item.unit);
    return b ? { value: mid(b), basis: `منتصف المدى المعتاد في مصر (${b[0]} إلى ${b[1]} ${item.unit}/يوم للطقم)`, conf: 'متوسطة — منتصف مدى عام', range: `${b[0]} إلى ${b[1]} ${item.unit}/يوم للطقم` } : null;
}
export function suggestRate(item: Item): Sug | null {
    const b = priceBounds(item.name, item.unit);
    if (!b) return null;
    // مدى الوحدة العام (آخر قواعد priceBounds) مش اقتراح: لو مفيش كلمة دالة في اسم البند بنرجع null
    // بدل ما ندي كل بنود «م3» نفس السعر مهما كان اسم البند.
    const generic = priceBounds('', item.unit);
    if (generic && generic[0] === b[0] && generic[1] === b[1]) return null;
    return { value: Math.round(Math.sqrt(b[0] * b[1])), basis: `منتصف المدى السوقي التقديري (${b[0]} إلى ${b[1]} ج.م/${item.unit}). تقدير مش سعر حي، راجعه مع موردك`, conf: 'منخفضة — تقدير سوقي عام من غير تاريخ سعر', range: `${b[0]} إلى ${b[1]} ج.م/${item.unit}` };
}
export function suggestCrew(item: Item): Sug | null {
    if (!(item.qty > 0) || !(item.prod > 0)) return null;
    const maxCrew = /خرسانة/.test(item.name) ? 3 : /حفر|ردم/.test(item.name) ? 4 : 8;
    const need = Math.ceil(item.qty / item.prod / 10); // هدف: البند يخلص في حوالي 10 أيام عمل
    const v = Math.max(1, Math.min(maxCrew, need));
    return { value: v, basis: `عدد أطقم يخلّص ${item.qty} ${item.unit} في حوالي 10 أيام بإنتاجية ${item.prod}، وبحد أقصى ${maxCrew} أطقم لنوع البند`, conf: 'متوسطة — قاعدة حسابية ثابتة', range: `1 إلى ${maxCrew} طقم` };
}

// ---------- فحص التسلسل الهندسي: قواعد «لازم يجي قبل» المعروفة ----------
// القواعد بيانات منظمة في قاعدة المعرفة src/kb/precedence.ts (معرف + نسخة + مصدر + نوع صارمة/مرنة)
import { PRECEDENCE_RULES, type PrecedenceRule } from './kb';
export interface SeqRule { before: RegExp; after: RegExp; beforeNot?: RegExp; afterNot?: RegExp; onlyIf?: RegExp; linkOnly?: boolean; reason: string }
export { PRECEDENCE_RULES };
export type { PrecedenceRule };

export interface SeqViolation { aId: string; aName: string; bId: string; bName: string; rule: string; kind: 'link' | 'order' }

/** افحص البنود ضد قواعد التسلسل: رابط معكوس (link) أو مرحلة مخالفة (order). */
// الأسوار والمظلات: القواعد بتتطبق على عنوان البند بس (وصفها بيذكر ميدة وأساسات وحديد وهي مش عناصر إنشائية)
const rn = (it: Item): string => ((it.name || '').length > 90 ? (it.name || '').slice(0, /أسوار|اسوار|مظل(ة|ات)/.test((it.name || '').slice(0, 40)) ? 40 : 90) : it.name);
// اختبار onlyIf على نص المشروع كله (ctx) بيتكرر ملايين المرات في الحساب على المشاريع الكبيرة
// (الـctx ممكن يوصل 10KB)، فبنحتفظ بآخر نتيجة لكل قاعدة ونفس النص بدل ما نعيد الـregex كل مرة.
const onlyIfMemo = new Map<RegExp, { ctx: string; ok: boolean }>();
const onlyIfOk = (re: RegExp, ctx: string): boolean => {
    const hit = onlyIfMemo.get(re);
    if (hit && hit.ctx === ctx) return hit.ok;
    const ok = re.test(ctx);
    onlyIfMemo.set(re, { ctx, ok });
    return ok;
};

export function auditSequencing(items: Item[]): SeqViolation[] {
    const out: SeqViolation[] = [];
    const stageOf = (it: Item) => it.stage || 0;
    const ctx = items.map((it) => it.name).join(' ');
    for (const rule of PRECEDENCE_RULES) {
        if (rule.onlyIf && !onlyIfOk(rule.onlyIf, ctx)) continue;
        const befores = items.filter((it) => rule.before.test(rn(it)) && !(rule.beforeNot && rule.beforeNot.test(rn(it))));
        const afters = items.filter((it) => rule.after.test(rn(it)) && !rule.before.test(rn(it)) && !(rule.afterNot && rule.afterNot.test(rn(it))));
        for (const b of befores) {
            for (const a of afters) {
                if (a.id === b.id) continue;
                // رابط معكوس: اللي المفروض يتأخر جاي سابق للي المفروض يبدأ
                if (b.preds.some((p) => p.id === a.id)) out.push({ aId: a.id, aName: a.name, bId: b.id, bName: b.name, rule: rule.reason, kind: 'link' });
                else if (!rule.linkOnly && stageOf(a) < stageOf(b)) out.push({ aId: a.id, aName: a.name, bId: b.id, bName: b.name, rule: rule.reason, kind: 'order' });
            }
        }
    }
    return out;
}

/** هل رابط pred -> succ مخالف للمنطق الهندسي؟ (معكوس حسب القواعد، أو تأسيسات قبل عزل مكان غير مبلول) */
// نتايج القواعد بتتحسب من اسم البند لوحده، والفحص بيتنادى ملايين المرات على المشاريع الكبيرة
// (1.4 مليون زوج × ~10 قواعد × 2 regex). بنحسبها مرة واحدة لكل بند ونحتفظ بيها — نفس النتيجة بالحرف.
type LinkProf = { a: boolean[]; aN: boolean[]; b: boolean[]; bN: boolean[]; t1p: boolean; t1s: boolean; t2p: boolean; t2s: boolean };
const PROF = new WeakMap<object, LinkProf>();
const profOf = (it: Item): LinkProf => {
    const hit = PROF.get(it as unknown as object);
    if (hit) return hit;
    const s = rn(it);
    const a: boolean[] = []; const aN: boolean[] = []; const b: boolean[] = []; const bN: boolean[] = [];
    for (const rule of PRECEDENCE_RULES) {
        a.push(rule.after.test(s));
        aN.push(rule.afterNot ? rule.afterNot.test(s) : false);
        b.push(rule.before.test(s));
        bN.push(rule.beforeNot ? rule.beforeNot.test(s) : false);
    }
    const nm = it.name || '';
    const p: LinkProf = {
        a, aN, b, bN,
        t1p: /تمديد|مواسير|ماسورة|علب|كهرب|أسلاك|اسلاك|تأريض|تاريض|مصاعد|أسانسير/.test(nm),
        t1s: /عزل|ميمبرين|بيتومين/.test(nm) && !/حمام|مطبخ|رطوبة|بدروم|سقاية/.test(nm),
        t2p: /عزل|ميمبرين|بيتومين/.test(nm) && !/حمام|مطبخ|مطابخ|سطح|أسطح|سقف|حوائط|خزان/.test(nm),
        t2s: /خرسانة|حديد|تسليح|أعمدة|أسقف|سلالم|كمرات|مباني|طوب|مصاعد|أسانسير/.test(nm),
    };
    PROF.set(it as unknown as object, p);
    return p;
};

export function illogicalLink(pred: Item, succ: Item, ctx?: string): boolean {
    const P = profOf(pred); const S = profOf(succ);
    for (let i = 0; i < PRECEDENCE_RULES.length; i += 1) {
        const rule = PRECEDENCE_RULES[i];
        if (rule.onlyIf && !(ctx && onlyIfOk(rule.onlyIf, ctx))) continue;
        const predIsAfter = P.a[i] && !P.aN[i] && !P.b[i];
        const succIsBefore = S.b[i] && !S.bN[i];
        if (predIsAfter && succIsBefore) return true;
    }
    if (S.t1s && P.t1p) return true;
    if (P.t2p && S.t2s) return true;
    return false;
}

