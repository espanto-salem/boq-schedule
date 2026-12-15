/**
 * اختصار اسم البند للعرض في الجانت — محلي بالكامل (مفيش شبكة، ومفيش اسم بند بيطلع لمزوّد).
 * المبدأ: اختصار معناه «كلام مختصر» مش «نص مقصوص». بنشيل الحشو والوحدات والتفاصيل، وبنقصّر بالكلمات،
 * والنقط «…» آخر حل بس (لو مفيش أي كلمة تتحذف).
 * الأصل في item.name ما بيتغيّرش أبدًا.
 */
export const SHORT_MAX = 26;

// وحدات القياس و«لزوم/المطلوب/حسب» — بتتشال لأنها مش بتميّز بند عن بند
const LEAD_UNIT = /^(?:ب|ل)?(?:المترا?\s*(?:المكعب|المسطح|الطولي|الطولى)?|العدد|الطن|الكيلو\s*جرام|القطعة|المقطوعية|المقطوعيه|م3|م2)\s*[-–—:.]?\s*/u;
const LEAD_VERB = /^(?:و?أعمال|و?اعمال|و?عمل|و?توريد|و?توربد|و?تركيب|و?تنفيذ|أعمال|اعمال|عمل|توريد\s+وتركيب|توريد\s+وتنفيذ|توريد\s+وصب|توربد\s+و\s*تنفيذ|توربد\s+وتركيب|توريد|توربد|تركيب|تنفيذ|صب|دهان|تنظيف|تكسير|فك)\s+/;
// ذيل بيقول تفاصيل مش هوية: «لزوم …»، «حتى …»، «عدا …»، «مع …»
const TAIL_CUT = /\s+(?:لزوم|لازم|حتى|حتّى|عدا|مع|ولكن|لكن|سمك|بما\s+فى\s+ذلك|طبقا|حسب|حوالى|حوالي)\s+.*$/u;
const FILL = [/\s+في\s+أي\s+نوع\s+من\s+أنواع\s+/gu, /\s+فى\s+اى\s+نوع\s+من\s+انواع\s+/gu, /\s+من\s+أنواع\s+/gu, /\s+الخاصة\s+ب/gu, /\s+الخاص\s+ب/gu, /\s+حسب\s+المواصفات/gu, /\s+طبقا\s+للمواصفات/gu, /\s+كما\s+هو\s+موضح/gu, /\s+فى\s+اى\s+نوع\s+/gu, /\s+في\s+أي\s+نوع\s+/gu, /\s+اى\s+نوع\s+/gu, /\s+أي\s+نوع\s+/gu];
const UNIT_TAIL = /\s*[-–—]\s*(?:بالمتر|بالعدد|بالطن|للمتر|للعدد|م3|م2|متر\s*مكعب|متر\s*مسطح)\b.*$/u;
const EDGE = /^[\s\-–—:،,._]+|[\s\-–—:،,._]+$/g;

const clean = (t: string): string => t.replace(/\s+/g, ' ').replace(EDGE, '').trim();

/** الاختصار الكامل: بلا نقط، إلا لو مفيش أي طريقة تانية */
export function shortLabel(name: string): string {
    let t = String(name || '').replace(/\s+/g, ' ').trim();
    if (!t) return '';
    // 1) الأقواس والوحدات والتكرار
    t = t.replace(/\([^)]*\)/g, ' ').replace(/\[[^\]]*\]/g, ' ');
    t = t.replace(UNIT_TAIL, '');
    t = t.replace(LEAD_UNIT, '');
    // 2) أفعال/حشو من الأول (بالتكرار: «توريد وتركيب أعمال …»)
    let prev = '';
    while (prev !== t) { prev = t; t = clean(t.replace(LEAD_VERB, '')); }
    FILL.forEach((re) => { t = t.replace(re, ' '); });
    t = clean(t).replace(/^و\s+/, '');
    // 3) شيل الذيل التفصيلي (بعد لزوم/حتى/عدا/مع) لو اللي فاضل لسه مفهوم
    const cutTail = clean(t.replace(TAIL_CUT, ''));
    if (cutTail.length >= 6) t = cutTail;
    // 4) لو لسه طويل: شيل كلمات من الآخر لحد ما يدخل (من غير نقط لو اللي فاضل مفهوم)
    if (t.length > SHORT_MAX) {
        const words = t.split(' ');
        while (words.length > 2 && words.join(' ').length > SHORT_MAX) words.pop();
        t = clean(words.join(' '));
    }
    // 4b) شيل كلمات وصل سايبة في الآخر («… من»، «… في»، «… و»)
    t = clean(t.replace(/\s+(?:من|فى|في|على|الى|إلى|عن|و|او|أو|مع|ثم)$/u, ''));
    if (!t) return '';
    // 5) النقط آخر حل فقط
    if (t.length > SHORT_MAX) {
        const cut = t.slice(0, SHORT_MAX);
        const sp = cut.lastIndexOf(' ');
        t = `${clean(sp > 8 ? cut.slice(0, sp) : cut)}…`;
    }
    return t;
}

/** بيختصر بس لو فيه فايدة حقيقية */
export function shortLabelOf(name: string): string | undefined {
    const s = shortLabel(name);
    if (!s) return undefined;
    return s.length < String(name).trim().length ? s : undefined;
}
