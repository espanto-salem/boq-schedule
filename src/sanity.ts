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
    const toks = (item.name || '').split(/\s+/).filter((t) => t.length > 2);
    const hit = NORMS.filter((n) => n.unit === item.unit && n.trade === item.trade).map((n) => ({ n, sc: toks.filter((t) => n.name.includes(t)).length })).filter((x) => x.sc > 0).sort((a, b) => b.sc - a.sc)[0];
    if (hit) return { value: hit.n.prod, basis: `معدل الإنتاجية المعتاد لـ«${hit.n.name}»: ${hit.n.prod} ${item.unit}/يوم للطقم (جدول الإنتاجية في التطبيق)`, conf: 'عالية — من جدول إنتاجية معتاد' };
    const b = prodBounds(item.name, item.unit);
    return b ? { value: mid(b), basis: `منتصف المدى المعتاد في مصر (${b[0]} إلى ${b[1]} ${item.unit}/يوم للطقم)`, conf: 'متوسطة — منتصف مدى عام', range: `${b[0]} إلى ${b[1]} ${item.unit}/يوم للطقم` } : null;
}
export function suggestRate(item: Item): Sug | null {
    const b = priceBounds(item.name, item.unit);
    return b ? { value: Math.round(Math.sqrt(b[0] * b[1])), basis: `منتصف المدى السوقي التقديري (${b[0]} إلى ${b[1]} ج.م/${item.unit}). تقدير مش سعر حي، راجعه مع موردك`, conf: 'منخفضة — تقدير سوقي عام من غير تاريخ سعر', range: `${b[0]} إلى ${b[1]} ج.م/${item.unit}` } : null;
}
export function suggestCrew(item: Item): Sug | null {
    if (!(item.qty > 0) || !(item.prod > 0)) return null;
    const maxCrew = /خرسانة/.test(item.name) ? 3 : /حفر|ردم/.test(item.name) ? 4 : 8;
    const need = Math.ceil(item.qty / item.prod / 10); // هدف: البند يخلص في حوالي 10 أيام عمل
    const v = Math.max(1, Math.min(maxCrew, need));
    return { value: v, basis: `عدد أطقم يخلّص ${item.qty} ${item.unit} في حوالي 10 أيام بإنتاجية ${item.prod}، وبحد أقصى ${maxCrew} أطقم لنوع البند`, conf: 'متوسطة — قاعدة حسابية ثابتة', range: `1 إلى ${maxCrew} طقم` };
}

// ---------- فحص التسلسل الهندسي: قواعد «لازم يجي قبل» المعروفة ----------
export interface SeqRule { before: RegExp; after: RegExp; beforeNot?: RegExp; afterNot?: RegExp; onlyIf?: RegExp; linkOnly?: boolean; reason: string }
const INFRA = /مواسير|أنابيب|محابس|رصف|أسفلت|اسفلت|خندق/;
export const PRECEDENCE_RULES: SeqRule[] = [
    { onlyIf: INFRA, before: /مواسير|أنابيب|محابس/, after: /^\s*(ردم|دفان)/, reason: 'تمديد المواسير قبل الردم عليها' },
    { onlyIf: INFRA, before: /اختبار.*ضغط|ضغط|فحص|تجربة/, after: /^\s*(ردم|دفان)/, reason: 'اختبار الضغط قبل الردم فوق المواسير' },
    { before: /كابلات|مواسير|أنابيب/, after: /طبق[ةات]\s*(ال)?أساس|رصف|أسفلت|اسفلت|بردور|أرصفة|ارصفة/, reason: 'المرافق (مواسير وكابلات) قبل طبقات الرصف' },
    { before: /هيكل معدني|الهيكل المعدني|ستيل|جمالون|جملون/, after: /تغطية|كلادينج|صاج|ساندوتش/, reason: 'الهيكل المعدني قبل تغطية السقف والحوائط' },
    { linkOnly: true, before: /هيكل معدني|الهيكل المعدني|ستيل|جمالون|جملون/, after: /حديد|تسليح/, afterNot: /هيكل/, reason: 'الهيكل المعدني بيتثبت على الخرسانة مش على حديد التسليح' },
    { linkOnly: true, before: /أطقم|خلاط|نقاط|مفاتيح|بريزات|إنارة|اضاءة|إضاءة/, after: /خزان|سخان|مضخ|طلمب|مصاعد|أسانسير/, reason: 'مفيش اعتمادية فنية بين الخزانات/المصاعد وفرش التشطيب والنقاط' },
    { before: /حفر|تسوية|تمهيد|دك/, beforeNot: /ردم|دفان/, after: /خرسانة|صب|حديد|تسليح/, reason: 'الحفر والتجهيز قبل أي أعمال خرسانة' },
    { before: /قواعد|لبشة|لبشه|ميد|أساس|اساس/, beforeNot: /حفر|ردم|دفان|إحلال|احلال|عزل/, after: /ردم|دفان/, afterNot: /إحلال|احلال|تحت (ال)?(قواعد|أساس|اساس)|مواسير|خنادق|صرف|مياه|كابلات/, reason: 'الردم حول الأساسات بعد صب القواعد ومعالجتها' },
    { before: /عادية|نظافة/, after: /حديد|تسليح|مسلحة/, reason: 'خرسانة النظافة قبل الحديد والخرسانة المسلحة' },
    { before: /حديد|تسليح/, beforeNot: /أسوار|اسوار|مظل|قطاعات حديد|باب حديد|ألومنيوم|الومنيوم|هاوسينج/, after: /خرسانة|صب/, afterNot: /عادية|نظافة|حديد|تسليح/, reason: 'حديد التسليح قبل الصب' },
    { before: /قواعد|لبشة|لبشه|ميد|سملة|أساس/, beforeNot: /عزل|حفر|ردم/, after: /أعمدة|اعمدة/, reason: 'الأساسات قبل الأعمدة' },
    { before: /أعمدة|اعمدة/, after: /أسقف|اسقف|بلاطات|كمرات|كمره|سلالم/, reason: 'الأعمدة قبل الأسقف' },
    { before: /بلاطات|(خرسانة|صب|مسلحة).*(أسقف|اسقف)|هوردي|فلات/, after: /مباني|مبانى|طوب|بلوك/, reason: 'سقف الدور قبل مبانيه' },
    { before: /مباني|مبانى|طوب|بلوك|حوائط|حوايط/, beforeNot: /سيراميك|بلاط|رخام|جرانيت|بورسلين|دهان|جبس|محارة|عزل|تغطية|صاج/, after: /محارة|بياض|لياسة|طرطشة/, reason: 'المباني قبل المحارة' },
    { before: /تمديد|مواسير|ماسورة|علب|تأسيس|تأريض|تاريض/, after: /محارة|بياض|لياسة/, reason: 'تأسيسات الصحي والكهرباء قبل المحارة' },
    { before: /مباني|مبانى|طوب/, after: /^(?!.*(?:أساس|قواعد|لبشة|لبشه|بدروم|أرضي))(?=.*(?:حمام|مطبخ|مطابخ|سطح|أسطح|سقف|حوائط|خزان|مبلول)).*(?:عزل|ميمبرين|بيتومين)/, reason: 'المباني قبل العزل' },
    { before: /عزل|ميمبرين|بيتومين/, after: /بلاط(?!ات)|سيراميك|رخام|بورسلين|أرضيات|ارضيات/, reason: 'العزل قبل البلاط (الأماكن المبلولة)' },
    { before: /محارة|بياض|لياسة/, after: /بلاط(?!ات)|سيراميك|رخام|بورسلين|أرضيات|ارضيات|باركيه/, reason: 'المحارة قبل الأرضيات' },
    { before: /محارة|بياض|لياسة/, after: /دهان|معجون|بويه|بوية/, reason: 'المحارة قبل الدهانات — ممنوع دهان قبل محارة' },
    { before: /محارة|بياض|لياسة/, after: /جبس|أسقف معلقة|اسقف معلقة|معلق/, reason: 'المحارة قبل الأسقف المعلقة' },
    { before: /أسلاك|اسلاك|كابلات|سحب/, after: /دهان|معجون|بويه|بوية/, reason: 'سحب الأسلاك بعد المحارة وقبل الدهانات' },
    { before: /بلاط(?!ات)|سيراميك|أرضيات|ارضيات|رخام/, after: /نجارة|أبواب|ابواب|ألومنيوم|الومنيوم/, reason: 'الأرضيات قبل النجارة والألومنيوم (الشغل المبلول قبل الفرش)' },
    { before: /دهان|معجون/, after: /مفاتيح|بريزات|نقاط|إنارة|اضاءة|إضاءة/, afterNot: /تمديد|مواسير|علب|أسلاك|اسلاك|كابلات|تأسيس|لوحات/, reason: 'الدهان قبل فرش الكهرباء (مفاتيح ونقاط)' },
    { before: /مباني|مبانى|طوب|محارة/, after: /خزان|سخان|مضخة|طلمبة/, reason: 'الخزانات والسخانات بعد المباني والمحارة' },
    { before: /دهان|معجون|بلاط/, beforeNot: /خرسانة|مسلحة|صب |حفر|ردم|دفان/, after: /اختبار|تسليم|تشغيل|استلام/, afterNot: /غمر|عزل|ضغط|فحص|تجربة|الاختبارات|مكعبات|خرسانة/, reason: 'التشطيبات قبل الاختبار والتسليم' },
];

export interface SeqViolation { aId: string; aName: string; bId: string; bName: string; rule: string; kind: 'link' | 'order' }

/** افحص البنود ضد قواعد التسلسل: رابط معكوس (link) أو مرحلة مخالفة (order). */
// الأسوار والمظلات: القواعد بتتطبق على عنوان البند بس (وصفها بيذكر ميدة وأساسات وحديد وهي مش عناصر إنشائية)
const rn = (it: Item): string => ((it.name || '').length > 90 ? (it.name || '').slice(0, /أسوار|اسوار|مظل(ة|ات)/.test((it.name || '').slice(0, 40)) ? 40 : 90) : it.name);
export function auditSequencing(items: Item[]): SeqViolation[] {
    const out: SeqViolation[] = [];
    const stageOf = (it: Item) => it.stage || 0;
    const ctx = items.map((it) => it.name).join(' ');
    for (const rule of PRECEDENCE_RULES) {
        if (rule.onlyIf && !rule.onlyIf.test(ctx)) continue;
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
export function illogicalLink(pred: Item, succ: Item, ctx?: string): boolean {
    for (const rule of PRECEDENCE_RULES) {
        if (rule.onlyIf && !(ctx && rule.onlyIf.test(ctx))) continue;
        const predIsAfter = rule.after.test(rn(pred)) && !(rule.afterNot && rule.afterNot.test(rn(pred))) && !rule.before.test(rn(pred));
        const succIsBefore = rule.before.test(rn(succ)) && !(rule.beforeNot && rule.beforeNot.test(rn(succ)));
        if (predIsAfter && succIsBefore) return true;
    }
    if (/عزل|ميمبرين|بيتومين/.test(succ.name) && !/حمام|مطبخ|رطوبة|بدروم|سقاية/.test(succ.name)
        && /تمديد|مواسير|ماسورة|علب|كهرب|أسلاك|اسلاك|تأريض|تاريض|مصاعد|أسانسير/.test(pred.name)) return true;
    // عزل الأساسات مش سابق للهيكل الخرساني ولا المباني (بيتعزل بعد اللبشة وبالتوازي مع الأعمدة)
    if (/عزل|ميمبرين|بيتومين/.test(pred.name) && !/حمام|مطبخ|مطابخ|سطح|أسطح|سقف|حوائط|خزان/.test(pred.name) && /خرسانة|حديد|تسليح|أعمدة|أسقف|سلالم|كمرات|مباني|طوب|مصاعد|أسانسير/.test(succ.name)) return true;
    return false;
}
