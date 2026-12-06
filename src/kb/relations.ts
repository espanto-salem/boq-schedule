// طبقة العلاقات: أنواع العلاقات (FS/SS/FF/SF) + قواعد الربط الهندسية كبيانات.
// المصدر الحاكم: وثيقة المستخدم (SRC_USER) + المصادر المعيارية في sources.ts.
// كل قاعدة هنا «مرشِّح» (candidate) مش حقيقة مطلقة: بتولّد علاقة مرشحة بسبب ومصدر ودرجة ثقة، والقرار النهائي للمهندس أو للتحقق الآلي.
import type { LinkType } from '../boq';
import { type KBMeta } from './types';
import { SRC_USER, SRC_AACE, SRC_PMI, SRC_P6, SRC_CMU9, SRC_CMU10, SRC_ECP_LINK } from './sources';
import { USER_REL_RULES } from './userFile';

/** شرح متى تُستخدم كل علاقة — يُعرض للمستخدم في شاشة مراجعة العلاقة */
export const REL_TYPE_GUIDE: { type: LinkType; name: string; when: string; src: string }[] = [
    { type: 'FS', name: 'FS — انتهاء ثم بدء', when: 'النشاط التالي يحتاج اكتمالًا ماديًا أو فحصًا أو اعتمادًا للنشاط السابق. دي العلاقة الافتراضية.', src: 'PMI + وثيقة المستخدم' },
    { type: 'SS', name: 'SS — بدء مع بدء', when: 'النشاطان ينفذان بالتوازي في نفس المنطقة مع تأخير محسوب (تداخل حقيقي في التنفيذ).', src: 'P6 + وثيقة المستخدم' },
    { type: 'FF', name: 'FF — انتهاء مع انتهاء', when: 'إنهاء النشاط التالي مرتبط بإنهاء النشاط السابق (مثال: المعالجة تنتهي مع/بعد الصب).', src: 'P6 + وثيقة المستخدم' },
    { type: 'SF', name: 'SF — بدء مقابل انتهاء', when: 'حالة تنفيذية نادرة جدًا. النظام يقللها ويطلب مبررًا لأي استخدام.', src: 'P6 + وثيقة المستخدم' },
];

/** قواعد حكم عامة على نوع العلاقة (تُستخدم لو مفيش قاعدة محددة مطابقة) */
export const REL_HEURISTICS: KBMeta[] = [
    {
        id: 'REL-H1', v: 1, name: 'FS هي الافتراضي', type: 'hard', src: SRC_PMI, status: 'active',
        reason: 'لو التالي محتاج اكتمال أو فحص أو اعتماد للسابق، تبقى FS. أي علاقة تانية محتاجة مبرر تنفيذي مكتوب.',
    },
    {
        id: 'REL-H2', v: 1, name: 'SS للتداخل الحقيقي فقط', type: 'soft', src: SRC_USER, status: 'active',
        reason: 'لو النشاطين ينفذوا معًا في نفس المنطقة (مباني وتأسيسات، هيكل ومباني)، SS مع Lag مناسب — مش SS لمجرد الاستعجال.',
    },
    {
        id: 'REL-H3', v: 1, name: 'FF لربط الإنهاء', type: 'soft', src: SRC_P6, status: 'active',
        reason: 'لو المهم هو تزامن الإنهاء (معالجة/فك شدات/اختبار)، FF أنسب من FS بمدة مصطنعة.',
    },
    {
        id: 'REL-H4', v: 1, name: 'SF تتقلل', type: 'hard', src: SRC_USER, status: 'active',
        reason: 'SF نادرة وتُستخدم بحالات خاصة فقط؛ أي SF في البرنامج لازم يظهر كتحذير للمهندس.',
    },
    {
        id: 'REL-H5', v: 1, name: 'الـ Lag بمبرر', type: 'hard', src: SRC_USER, status: 'active',
        reason: 'الفارق لازم يفسَّر: مدة معالجة، فترة انتظار اعتماد، تنظيم أطقم، أو قيد موقعي. Lag طويل بدون تفسير = خطأ.',
    },
    {
        id: 'REL-H6', v: 1, name: 'الفارق السالب (Lead) بمبرر', type: 'hard', src: SRC_AACE, status: 'active',
        reason: 'الـ Negative Lag مسموح فقط لو فيه تداخل تنفيذي موثق (مثل بدء الشدات قبل نهاية التسليح في منطقة مجاورة).',
    },
    {
        id: 'REL-H7', v: 1, name: 'توفر الموارد مش علاقة فنية', type: 'hard', src: SRC_USER, status: 'active',
        reason: 'لو السبب هو فريق واحد أو معدة واحدة، ده Resource Constraint بيتحل بـ Leveling — مش علاقة FS هندسية.',
    },
    {
        id: 'REL-H8', v: 1, name: 'العلاقة داخل نفس المنطقة', type: 'hard', src: SRC_USER, status: 'active',
        reason: 'العلاقة تُطبق على نفس العنصر/منطقة الصب/الدور — مش «كل حديد المبنى مقابل كل خرسانة المبنى».',
    },
];

export interface RelRule extends KBMeta {
    /** نمط النشاط السابق (يُطابق على اسم/وصف البند) */
    pred: RegExp;
    /** نمط النشاط التالي */
    succ: RegExp;
    /** استبعاد من النشاط السابق/التالي */
    predNot?: RegExp;
    succNot?: RegExp;
    rel: LinkType;
    /** نوع بديل مسموح حسب طريقة التنفيذ (مثال: SS أو FS) */
    alt?: LinkType;
    /** أقل Lag بالأيام (0 = بدون تأخير) */
    lagMin?: number;
    /** أقصى Lag منطقي — أطول منه يحتاج تفسير */
    lagMax?: number;
    /** نطاق التطبيق: نفس المنطقة / نفس الدور / أي نطاق */
    scope?: 'same_zone' | 'same_floor' | 'any';
    /** شروط تنفيذ مطلوبة قبل العلاقة (تظهر في شاشة المراجعة) */
    conditions?: string[];
    /** هل تحتاج شهادة/فحص موثق قبل التنفيذ */
    evidence?: boolean;
    /** درجة ثقة النظام في القاعدة (تقدير، مش احتمال إحصائي) */
    confidence?: number;
    /** هل للمهندس حق تجاوزها */
    overrideAllowed?: boolean;
}

/**
 * قواعد الربط المدنية الأولية — من جدول المستخدم (2026-12-03) + تسلسل التنفيذ المعياري
 * (حفر ← نظافة ← تسليح ← شدات ← صب ← معالجة ← فك شدات ← عزل ← ردم).
 */
export const REL_RULES: RelRule[] = [
    {
        id: 'CIV-001', v: 1, name: 'تجهيز الموقع قبل الرفع المساحي', type: 'soft', src: SRC_USER, status: 'active',
        pred: /تجهيز (ال)?موقع|تسليم (ال)?موقع|مobiliz|mobiliz|تمهيد/i, succ: /رفع مساحي|مساح|محاور|روبير|survey/i,
        rel: 'FS', lagMin: 0, lagMax: 0, scope: 'any', confidence: 0.9, overrideAllowed: true,
        reason: 'لا يبدأ الرفع المساحي وتحديد المحاور قبل تجهيز الموقع واستلامه',
    },
    {
        id: 'CIV-002', v: 1, name: 'إزالة العوائق قبل الحفر', type: 'hard', src: SRC_USER, status: 'active',
        pred: /إزالة|هدم|تنظيف (ال)?موقع|site clear/i, succ: /حفر|excavat/i,
        rel: 'FS', lagMin: 0, scope: 'same_zone', confidence: 0.92, overrideAllowed: false,
        reason: 'إزالة العوائق والمباني القديمة قبل بدء الحفر',
    },
    {
        id: 'CIV-003', v: 1, name: 'الحفر قبل تحسين التربة', type: 'hard', src: SRC_USER, status: 'active',
        pred: /حفر|excavat/i, predNot: /ردم/, succ: /إحلال|احلال|تحسين (ال)?تربة|تربة إحلال|soil improv/i,
        rel: 'FS', lagMax: 2, lagMin: 0, scope: 'same_zone', evidence: true, confidence: 0.93, overrideAllowed: false,
        reason: 'تحسين التربة/الإحلال بعد الوصول لمنسوب التأسيس المعتمد من تقرير الجسات',
    },
    {
        id: 'CIV-004', v: 1, name: 'الحفر قبل الخرسانة العادية', type: 'hard', src: SRC_USER, status: 'active',
        pred: /حفر|excavat/i, predNot: /ردم/, succ: /خرسانة عادية|نظافة|blinding|pcc/i,
        rel: 'FS', lagMax: 2, lagMin: 0, scope: 'same_zone', evidence: true, conditions: ['اعتماد قاع الحفر من الاستشاري'],
        confidence: 0.95, overrideAllowed: false,
        reason: 'الخرسانة العادية (النظافة) بعد استلام واعتماد قاع الحفر',
    },
    {
        id: 'CIV-005', v: 1, name: 'النظافة قبل تسليح الأساسات', type: 'hard', src: SRC_USER, status: 'active',
        pred: /خرسانة عادية|نظافة|blinding|pcc/i, succ: /حديد|تسليح|rebar|reinforc/i,
        rel: 'FS', lagMax: 1, lagMin: 0, scope: 'same_zone', confidence: 0.94, overrideAllowed: false,
        reason: 'التسليح يُركّب فوق طبقة النظافة بعد جفافها',
    },
    {
        id: 'CIV-006', v: 1, name: 'التسليح والشدات قبل الصب', type: 'hard', src: SRC_USER, status: 'active',
        pred: /حديد|تسليح|rebar|reinforc|شدة|شدات|formwork/i, succ: /صب|خرسانة مسلحة|concrete pour|casting/i,
        rel: 'FS', lagMax: 1, lagMin: 0, scope: 'same_zone', evidence: true,
        conditions: ['استلام التسليح', 'استلام الشدات والمناسيب', 'تصريح صب'],
        confidence: 0.96, overrideAllowed: false,
        reason: 'الصب يحتاج اكتمال التسليح والشدات واعتماد الفحص لنفس منطقة الصب',
    },
    {
        id: 'CIV-007', v: 2, name: 'الشدات قبل التسليح (أو العكس حسب الطريقة)', type: 'soft', src: SRC_CMU9, status: 'deprecated',
        pred: /شدة|شدات|formwork/i, succ: /حديد|تسليح|rebar/i,
        rel: 'SS', alt: 'FS', lagMin: 0, lagMax: 3, scope: 'same_zone', confidence: 0.75, overrideAllowed: true,
        reason: 'ترتيب الشدات والتسليح يختلف حسب طريقة التنفيذ: في الأعمدة الشدة الأول، وفي البلاطات ممكن العكس',
        note: 'متوقفة: ملف المستخدم R-009 بيقول تسليح ← شدات (SS+0..1)، فاتجاه القاعدة دي عكس ملفه — UR-009 هي الحاكمة',
    },
    {
        id: 'CIV-008', v: 1, name: 'الصب قبل فك الشدات مع معالجة', type: 'hard', src: SRC_ECP_LINK, status: 'active',
        pred: /صب|خرسانة مسلحة|concrete pour/i, succ: /فك (ال)?شدات|فك (ال)?شدة|formwork remov|stripping/i,
        rel: 'FS', lagMin: 3, lagMax: 14, scope: 'same_zone',
        conditions: ['تحقيق مقاومة الخرسانة المطلوبة لفك الشدات', 'انتهاء فترة المعالجة'],
        confidence: 0.9, overrideAllowed: true,
        reason: 'فك الشدات بعد الصب وفترة معالجة حسب نوع العنصر (أعمدة ~3 أيام، بلاطات ~7، كوابيل ~21)',
    },
    {
        id: 'CIV-009', v: 1, name: 'العزل قبل الردم', type: 'hard', src: SRC_USER, status: 'active',
        pred: /عزل|waterproof|membrane|بيتومين/i, succ: /ردم|دفان|backfill/i,
        rel: 'FS', lagMax: 3, lagMin: 0, scope: 'same_zone', evidence: true, conditions: ['اعتماد العزل واختبار النفاذية'],
        confidence: 0.93, overrideAllowed: false,
        reason: 'الردم حول الأساسات بعد اعتماد العزل، وإلا العزل يتلف',
    },
    {
        id: 'CIV-010', v: 1, name: 'الهيكل قبل المباني بتداخل مكاني', type: 'soft', src: SRC_USER, status: 'active',
        pred: /هيكل|أعمدة|اعمدة|أسقف|اسقف|كمرات|بلاطات|سقف/i, succ: /مباني|مبانى|طوب|بلوك|blockwork|masonry/i,
        rel: 'SS', alt: 'FS', lagMin: 3, lagMax: 14, scope: 'same_floor', confidence: 0.85, overrideAllowed: true,
        reason: 'المباني تبدأ بعد تقدم الهيكل (سقفين أو ثلاثة فوق الدور) — SS مع Lag مكاني حسب عدد الأدوار',
    },
    {
        id: 'CIV-011', v: 1, name: 'المباني قبل المحارة', type: 'hard', src: SRC_USER, status: 'active',
        pred: /مباني|مبانى|طوب|بلوك|blockwork|masonry/i, succ: /محارة|بياض|plaster/i,
        rel: 'FS', lagMax: 3, lagMin: 0, scope: 'same_zone', evidence: true, confidence: 0.94, overrideAllowed: false,
        reason: 'المحارة بعد انتهاء المباني واعتمادها',
    },
    {
        id: 'CIV-012', v: 1, name: 'المحارة قبل الدهان', type: 'hard', src: SRC_USER, status: 'active',
        pred: /محارة|بياض|plaster/i, succ: /دهان|معجون|بويه|paint/i,
        rel: 'FS', lagMin: 3, lagMax: 14, scope: 'same_zone', conditions: ['جفاف المحارة وتجهيز الأسطح'],
        confidence: 0.92, overrideAllowed: true,
        reason: 'الدهان بعد جفاف المحارة وتجهيز السطح',
    },
    {
        id: 'CIV-013', v: 1, name: 'التأسيسات قبل إغلاق السقف', type: 'hard', src: SRC_USER, status: 'active',
        pred: /تأسيس|تمديد|مواسير|كابلات|duct|rough.?in|conduit/i, succ: /سقف معلق|جبس|إغلاق|اغلاق|ceiling|closure/i,
        rel: 'FS', lagMax: 2, lagMin: 0, scope: 'same_zone', evidence: true, confidence: 0.93, overrideAllowed: false,
        reason: 'إغلاق السقف المعلن بعد إنهاء الأعمال المخفية واعتمادها',
    },
    {
        id: 'CIV-014', v: 1, name: 'الاختبارات قبل التسليم', type: 'hard', src: SRC_USER, status: 'active',
        pred: /اختبار|تجربة|commission|testing/i, succ: /تسليم|استلام|handover/i,
        rel: 'FS', lagMax: 7, lagMin: 0, scope: 'any', evidence: true, confidence: 0.95, overrideAllowed: false,
        reason: 'التسليم بعد اختبارات التشغيل والتشغيل التجريبي',
    },
    {
        id: 'CIV-015', v: 1, name: 'المعالجة بعد الصب', type: 'hard', src: SRC_CMU9, status: 'active',
        pred: /صب|concrete pour/i, succ: /معالجة|curing/i,
        rel: 'SS', lagMin: 0, scope: 'same_zone', confidence: 0.9, overrideAllowed: false,
        reason: 'المعالجة تبدأ بعد بدء الصب بشوية (SS+0) وبتستمر بعد انتهائه',
    },
    {
        id: 'CIV-016', v: 1, name: 'نزح المياه مع الحفر', type: 'soft', src: SRC_CMU9, status: 'active',
        pred: /حفر|excavat/i, succ: /نزح|dewater/i,
        rel: 'SS', lagMax: 1, lagMin: 0, scope: 'same_zone', confidence: 0.8, overrideAllowed: true,
        reason: 'نزح المياه الجوفية يمشي بالتوازي مع الحفر (مش بعده)',
    },
    {
        id: 'CIV-017', v: 1, name: 'الهيكل قبل التأسيسات الأفقية', type: 'soft', src: SRC_USER, status: 'active',
        pred: /أسقف|اسقف|بلاطات|كمرات/i, succ: /تأسيس (ال)?كهرباء|تأسيس (ال)?صحي|مواسير|كابلات/i,
        rel: 'SS', lagMin: 7, lagMax: 21, scope: 'same_floor', confidence: 0.78, overrideAllowed: true,
        reason: 'تأسيسات الكهرباء والصحي بتتم داخل السقف/الحوائط بعد تقدم الهيكل في نفس الدور',
    },
    ...USER_REL_RULES,
];

/** نتيجة ترشيح علاقة: القاعدة + العلاقة المقترحة + السبب والمصدر والثقة */
export interface RelCandidate {
    pred: string;
    succ: string;
    type: LinkType;
    lag: number;
    ruleId: string;
    reason: string;
    srcRef: string;
    srcStatus: string;
    confidence: number;
    conditions: string[];
    overrideAllowed: boolean;
}

export interface RelContext {
    /** نفس المنطقة؟ */
    sameZone?: boolean;
    /** نفس الدور؟ */
    sameFloor?: boolean;
}

function testRe(re: RegExp, s: string): boolean {
    re.lastIndex = 0;
    return re.test(s);
}

/** كل القواعد المطابقة لزوج أنشطة (طبقة توليد العلاقات المرشحة) */
export function matchRelRules(pred: string, succ: string, ctx: RelContext = {}): RelRule[] {
    return REL_RULES.filter((r) => {
        if (r.status !== 'active') return false;
        if (!testRe(r.pred, pred) || !testRe(r.succ, succ)) return false;
        if (r.predNot && testRe(r.predNot, pred)) return false;
        if (r.succNot && testRe(r.succNot, succ)) return false;
        if (r.scope === 'same_zone' && ctx.sameZone === false) return false;
        if (r.scope === 'same_floor' && ctx.sameFloor === false) return false;
        return true;
    });
}

/** العلاقات المرشحة لزوج أنشطة — كل واحدة بسبب ومصدر ودرجة ثقة (تغذّي شاشة المراجعة) */
export function candidatesFor(pred: string, succ: string, ctx: RelContext = {}): RelCandidate[] {
    return matchRelRules(pred, succ, ctx).map((r) => ({
        pred,
        succ,
        type: r.rel,
        lag: r.lagMin ?? 0,
        ruleId: r.id,
        reason: r.reason,
        srcRef: r.src.ref,
        srcStatus: r.src.status,
        confidence: r.confidence ?? 0.8,
        conditions: r.conditions ?? [],
        overrideAllowed: r.overrideAllowed !== false,
    }));
}

/** أفضل ترشيح لزوج أنشطة؛ لو مفيش قاعدة مطابقة يرجع FS بسبب افتراضي (قاعدة REL-H1) */
export function defaultRelType(pred: string, succ: string, ctx: RelContext = {}): RelCandidate {
    const cands = candidatesFor(pred, succ, ctx);
    if (cands.length) return cands.sort((a, b) => b.confidence - a.confidence)[0];
    return {
        pred, succ, type: 'FS', lag: 0, ruleId: 'REL-H1',
        reason: 'افتراضي: النشاط التالي لا يبدأ قبل اكتمال السابق (FS) — تُعدّل لو فيه تداخل تنفيذي حقيقي',
        srcRef: SRC_PMI.ref, srcStatus: SRC_PMI.status, confidence: 0.5, conditions: [], overrideAllowed: true,
    };
}
