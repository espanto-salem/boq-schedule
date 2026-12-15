/**
 * اختصار اسم البند للعرض في الجانت — محلي بالكامل: مفيش أي طلب شبكة، ومفيش اسم بند بيطلع لمزوّد خارجي.
 * الحساب حتمي: نفس الاسم بيدّي نفس الاختصار دايمًا، فبيتخزن على البند مرة واحدة (shortLabel) ومش بيتحسب كل رندر.
 * الأصل ما بيتغيّرش أبدًا — الاسم الكامل بيفضل في item.name وبيظهر عند فتح البند وعلى hover.
 */
export const SHORT_MAX = 26;
// حشو بيتشال من الأول لأنه مش بيفرق بند عن بند
const LEAD = /^(?:أعمال|اعمال|عمل|توريد\s+وتركيب|توريد\s+وتنفيذ|توريد\s+وصب|توريد|تركيب|تنفيذ|صب|دهان|تنظيف|تكسير|فك)\s+/;
const FILL = [/\s+في\s+أي\s+نوع\s+من\s+أنواع\s+/g, /\s+من\s+أنواع\s+/g, /\s+الخاصة\s+ب/g, /\s+الخاص\s+ب/g, /\s+حسب\s+المواصفات/g, /\s+طبقا\s+للمواصفات/g, /\s+كما\s+هو\s+موضح/g];
const UNIT_TAIL = /\s*[-–—]\s*(?:بالمتر|بالعدد|بالطن|للمتر|للعدد|م3|م2|متر\s*مكعب|متر\s*مسطح)\b.*$/;

export function shortLabel(name: string): string {
    let t = String(name || '').replace(/\s+/g, ' ').trim();
    if (!t) return '';
    // الأقواس (نظافة) / (سمك 10 سم) — تفاصيل بتروح للاسم الكامل
    t = t.replace(/\([^)]*\)/g, ' ').replace(/\[[^\]]*\]/g, ' ');
    t = t.replace(UNIT_TAIL, '');
    // الوحدة في أول المقايسات: «بالمتر المكعب - حفر…»
    t = t.replace(/^(?:ب|ل)?(?:المترا?\s*(?:المكعب|المسطح|الطولي|الطولى)?|العدد|الطن|الكيلو\s*جرام|القطعة|المقطوعية|المقطوعيه|م3|م2)\s*[-–—:]?\s*/u, '');
    let prev = '';
    while (prev !== t) { prev = t; t = t.replace(LEAD, '').replace(/\s+/g, ' ').trim(); }
    FILL.forEach((re) => { t = t.replace(re, ' '); });
    t = t.replace(/\s{2,}/g, ' ').replace(/^[\s\-–—:،,]+|[\s\-–—:،,]+$/g, '').trim();
    if (!t) return '';
    if (t.length <= SHORT_MAX) return t;
    // قص عند حد كلمة — مفيش قطع نص كلمة، ونقطة الحذف بتقول إن فيه باقي
    const cut = t.slice(0, SHORT_MAX);
    const sp = cut.lastIndexOf(' ');
    const base = (sp > 8 ? cut.slice(0, sp) : cut).replace(/[\s\-–—:،,]+$/, '');
    return `${base}…`;
}

/** بيختصر بس لو فيه فايدة حقيقية: نفس الاسم أو أطول = مفيش اختصار */
export function shortLabelOf(name: string): string | undefined {
    const s = shortLabel(name);
    if (!s) return undefined;
    return s.length < String(name).trim().length ? s : undefined;
}
