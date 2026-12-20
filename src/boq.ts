import { strictStage, refineLinks, enforceLogic, kindOf, elementOf, applyCrossRules } from './logic';
import { illogicalLink } from './sanity';
import { PROD_RULES } from './kb';
// BOQ → schedule engine: durations, logical links, CPM (ES/EF/LS/LF/TF/FF), calendar.
export type Trade = 'civil' | 'arch' | 'plumbing' | 'electrical' | 'mech';
export type LinkType = 'FS' | 'SS' | 'FF' | 'SF';

export interface Pred { id: string; type: LinkType; lag: number; /** اللاج بالساعات من بريمافيرا (بيتتجاهل لو lag اتعدّل) */ lagH?: number; src?: 'ai' | 'rules' | 'user' | 'kb' | 'demo'; reason?: string; ruleRef?: string; conf?: 'high' | 'med' | 'low'; status?: 'proposed' | 'accepted' | 'rejected' | 'suggested'; /** رابط استنتجه التطبيق من ترتيب المقايسة (مش المستخدم) — بيتعلّم ويظهر في مراجعة العلاقات */ inferred?: boolean; /** رابط مهندس مخالف لقاعدة استدلالية — بيتحفظ ويتعلّم تجاوز مقصود بدل ما يتمسح */ override?: boolean }

export function linkOrigin(p: Pick<Pred, 'src' | 'ruleRef' | 'reason'>): 'continuity' | 'dependency' | 'user' | 'file' {
    if (p.src === 'user') return 'user';
    if (p.ruleRef === 'CONTINUITY' || (p.src === 'rules' && p.reason === 'قفل فراغ في الجدول')) return 'continuity';
    return p.src === 'rules' || p.src === 'kb' || p.src === 'ai' ? 'dependency' : 'file';
}
export function automaticLinkNote(p: Pick<Pred, 'src' | 'ruleRef' | 'reason'>): string {
    const origin = linkOrigin(p);
    if (origin === 'continuity') return `استمرارية الجدول: ${p.reason || 'اتضاف علشان يقفل فراغ في أيام الشغل'}`;
    if (origin === 'dependency') return p.reason ? `قاعدة ربط: ${p.reason}` : 'رابط تلقائي قديم، مفيش سبب متسجل له';
    return '';
}

/** حالة الرابط — نفس المصدر الوحيد اللي بتقرا منه شاشة المراجعة (statusOf) */
export function linkStatus(p: { status?: string }): 'accepted' | 'proposed' | 'suggested' | 'rejected' | 'file' {
    const s = p.status;
    if (s === 'accepted') return 'accepted';
    if (s === 'proposed') return 'proposed';
    if (s === 'suggested') return 'suggested';
    if (s === 'rejected') return 'rejected';
    return 'file';
}
// proposed = شغّالة في الحساب والأسهم ومستنية اعتماد المهندس؛ suggested/rejected = مش شغّالة
export const LINK_STATUS_LABEL: Record<'accepted' | 'proposed' | 'suggested' | 'rejected' | 'file', string> = { accepted: 'معتمدة', proposed: 'شغّالة — مستنية اعتمادك', suggested: 'مقترحة — مش شغّالة', rejected: 'مرفوضة — مش شغّالة', file: 'من الملف — شغّالة' };
/** تعريف واحد للرابط الشغّال في CPM والأسهم والعدّادات والتصدير. */
export const isActiveLink = (p: { status?: string } | null | undefined): boolean => !!p && p.status !== 'suggested' && p.status !== 'rejected';
export function linkStatusLabel(p: { status?: string }): string { return LINK_STATUS_LABEL[linkStatus(p)]; }
/** من فين الرابط جه — تفصيل تحت الحالة، مبيغيّرش الحالة */
export function linkSourceLabel(p: { src?: string; reason?: string }): string {
    // علاقات المشروع التجريبي المزروعة في الكود مش إدخال مستخدم — النسخ المحفوظة القديمة كانت موسومة user مع سبب تجريبي
    if (p.src === 'demo' || (p.src === 'user' && /تجريبي/.test(p.reason || ''))) return 'بيانات تجريبية';
    return p.src === 'user' ? 'إدخالك أنت' : p.src === 'kb' ? 'قاعدة التسلسل' : p.src === 'rules' ? 'قواعد المرحلة' : p.src === 'ai' ? 'مدقق النظام' : 'من الملف';
}
export const isDemoLink = (p: { src?: string; reason?: string }): boolean => p.src === 'demo' || (p.src === 'user' && /تجريبي/.test(p.reason || ''));

export interface FeedbackEntry { ts: string; itemId: string; predId: string; action: 'accept' | 'reject' | 'modify'; note?: string }
/** ساعات الشغل الفعلية لتقويم بريمافيرا (بالدقايق من بداية اليوم): dow بمفتاح 1=الأحد..7=السبت، وexc بتاريخ ISO (فاضي = إجازة) */
export interface CalHours { dow: Record<string, [number, number][]>; exc: Record<string, [number, number][]> }
export interface Calendar { id: string; name: string; weekend: number[]; holidays: string[]; hoursPerDay: number; hrs?: CalHours }

export interface Item {
    ac?: number;
    /** نقطة بداية معتمدة: البند ده مسموح له يبدأ مش مربوط بسابق لأنه بداية جبهة عمل موثّقة */
    entry?: boolean;
    /** سوابق مستنتجة رفضها المهندس صراحة — الاستنتاج ما يرجعش يربطها تاني */
    inferredRejected?: string[];
    prodOk?: boolean;
    id: string;
    code: string;
    trade: Trade;
    name: string;
    /** اختصار عرض للجانت — بيتحسب محليًا مرة واحدة وبيتخزن على البند. الاسم الأصلي في name ما بيتغيّرش */
    shortLabel?: string;
    /** تقويم البند لما ييجي من XER (id في Project.calendars) */
    cal?: string;
    /** قيد تاريخ البدء (Constraint) اللي جه من بريمافيرا — البند ما يبدأش قبل التاريخ ده */
    cstr?: string;
    /** المدة بالساعات من بريمافيرا (بتتتجاهل لو المدة اتعدّلت) */
    hrs?: number;
    /** قيد «يبدأ في» (CS_MSO) أو بداية إلزامية: بيثبّت البداية المتأخرة كمان فالفلوت صفر والبند حرج، زي بريمافيرا */
    cstrOn?: boolean;
    /** نوع القيد زي ما جه من الملف (CS_MFO / CS_MEOB / CS_SNLT / CS_FNLT / CS_MSO / CS_MSOA / CS_MSOB …) — بيتحفظ وبيتصدّر بنفس النوع */
    cstrType?: string;
    /** نوع المعلم من بريمافيرا: S = معلم بداية (تاريخه بداية اليوم)، F = معلم نهاية (تاريخه نهاية آخر يوم شغل قبله) */
    msKind?: 'S' | 'F';
    /** القسم/البند الرئيسي في المقايسة زي ما جه في الملف (أعمال مكافحة الحريق، أعمال الكهرباء...) */
    sec?: string;
    /** البند الفرعي جوه القسم (أعمال الخرسانات المسلحة...) */
    sub?: string;
    unit: string;
    /** الوحدة مش في المصدر: اتستنتجت من نموذج البند أو افتراضية — لازم تتراجع قبل الاعتماد */
    unitEst?: boolean;
    /** الوحدة زي ما جت في الملف لما مش معروفة (مش بتتخزن كوحدة شغالة) */
    unitRaw?: string;
    qty: number;
    crew: number;
    prod: number;
    stage: number;
    manual: number;
    /** المستخدم/الاستيراد حدّد المدة بنفسه — يعني 0 معناها «معلم» مش «احسبها تلقائي» */
    manualSet?: boolean;
    pin: number;
    preds: Pred[];
    rate?: number;
    rateSrc?: 'ai' | 'file' | 'db' | 'manual';
    fileRate?: number;
    /** مرجع مكتبة الأسعار وقت تطبيق السعر: القطاع والمصدر والتاريخ — بيوصف السعر ومش بيغيّره */
    libRef?: { sec: string; ref: string; date: string; name: string };
    prodSrc?: 'lib' | 'user' | 'est' | 'rules' | 'file';
    progress?: number;
    /** تاريخ بداية/نهاية فعلية زي ما اتسجلت في الملف المستورد — بتترجع زي ما هي عند التصدير */
    actStart?: string;
    actEnd?: string;
    workers?: number;
    equip?: number;
    extraCost?: number;
    /** تقسيم تكلفة البند مواد/عمالة/معدات بالنسبة المئوية — مجموعها 100، والتكلفة الكلية ما بتتغيرش */
    split?: { m: number; l: number; e: number };
    pay?: 'advance' | 'delivery';
    inclRebar?: boolean;
    /** المهندس حدد البند كمعلم (معلم) — بيترسم معيّن أخضر على الجانت بدل الشريط */
    milestone?: boolean;
}
export interface WhatIf { id: string; days: number }
export const RULES_VERSION = 4;
export interface Project { demoSeed?: string;
    /** المرجع الأصلي قبل تطبيق بديل: بيتحفظ جوه المشروع نفسه عشان يسافر مع نسخة السحابة ويشتغل على جهاز تاني */
    baseRef?: { key: string | null; base: Project } | null;
    /** تقويم اللاج (من إعدادات بريمافيرا): pred = السابق، succ = اللاحق، 24h = 24 ساعة. الافتراضي succ */
    lagCal?: 'pred' | 'succ' | '24h'; /** خط الأساس المجمّد للخطة الأصلية — بيتثبت بقرار المستخدم وما بيتغيرش مع المتابعة */ baselinePlan?: { at: string; total: number; items: Record<string, { es: number; ef: number; dur: number }> }; /** سجل تعديلات مختصر: آخر 200 تغيير مهم على المشروع */ log?: { at: string; text: string }[]; feedback?: FeedbackEntry[]; /** بصمة آخر تشغيل لمدقق العلاقات — بتخلي المدقق يشتغل مرة واحدة لكل تغيير */ auditStamp?: string; /** قيم خارج المدى المتوقع في مشروع محفوظ: بتتعلّم وتتعرض للمستخدم وتفضل زي ما هي — ممنوع تتغير بصمت */ sanityFlags?: { label: string; value: number; lo: number; hi: number; used?: number }[]; rulesV?: number; ratesDate?: string; /** اعتماد الجدول: مين اعتمده وامتى وبأي درجة، وسبب التجاوز لو الدرجة أقل من العتبة */ approval?: { at: string; score: number; by: string; reason?: string; /** قرار موثق للتأخير عن التسليم: خطة ضغط أو تمديد بمدد فعلية */ delayPlan?: string }; /** استيراد: التواريخ والمدد محمّلة من الملف زي ما هي — إعادة الحساب بتحصل بزر صريح بس */ importedAsIs?: boolean; deadline?: string; client?: string; location?: string; start: string; weekend: number[]; items: Item[]; whatIf: WhatIf | null; /** ملاحظات جودة قال المستخدم عنها «مش عيب» — بتطلع من القائمة ومن حساب الدرجة */ qDismissed?: string[]; name?: string; calendars?: Calendar[]; holidays?: string[]; /** تقويم الإجازات المصري: مفعّل/متعطّل لكل مشروع واستثناءات */ holidayPack?: { on: boolean; off: string[]; opt: string[] }; statusDate?: string; /** أسعار يوم الطقم لكل تخصص وأحجام الأطقم — بتسافر مع المشروع وبتغلب الافتراضي */ crewRates?: Record<string, number>; crewSizes?: Record<string, number>; curing?: number; capacity?: number; cash?: { advance: number; retention: number; tax: number; /** مدة السداد بالأيام من تقديم المستخلص */ payDays?: number; /** الحقول اللي المستخدم ثبّتها بنفسه — الباقي «تقدير» وبيتعرض للمستخدم */ set?: string[] }; delays?: DelayEntry[]; /** تأشيرات جاهزية التنفيذ لكل بند: readiness[itemId][checkKey] = 0 لسه / 1 جاهز / 2 مانع */ readiness?: Record<string, Record<string, number>>; /** شواهد حذف بنود: بتمنع رجوع بند محذوف من جهاز تاني وقت الدمج السحابي */ deletedIds?: string[] }
export interface DelayEntry { id: string; date: string; text: string; party: string; cls: 'excusable' | 'non' | 'compensable'; days: number }

export const TRADE_ORDER: Trade[] = ['civil', 'arch', 'plumbing', 'electrical', 'mech'];
export const TRADE_LABEL: Record<Trade, string> = {
    civil: 'أعمال مدنية',
    arch: 'أعمال معمارية',
    plumbing: 'أعمال صحية',
    electrical: 'أعمال كهربائية',
    mech: 'أعمال ميكانيكا وغاز',
};
export const TRADE_SHORT: Record<Trade, string> = { civil: 'مدني', arch: 'معماري', plumbing: 'صحي', electrical: 'كهرباء', mech: 'ميكانيكا' };
export const UNITS = ['م3', 'م2', 'م.ط', 'طن', 'عدد'];

// اسم مختصر للجانت: جوهر البند (النوع + المواصفة الأساسية) مع الوحدة، والاسم الكامل يفضل في الجدول والتلميح
export function shortUnit(unit: string): string {
    const u = `${unit || ''}`.trim();
    if (!u) return '';
    if (u.length <= 4) return u;
    if (/متر\s*مكعب|مكعب/.test(u)) return 'م3';
    if (/متر\s*مسطح|مسطح/.test(u)) return 'م2';
    if (/متر\s*طولي|طولي/.test(u)) return 'م.ط';
    if (/طن/.test(u)) return 'طن';
    if (/كيلو|كجم/.test(u)) return 'كجم';
    if (/عدد|قطعة/.test(u)) return 'عدد';
    return u.slice(0, 4);
}
export function shortName(name: string, unit: string, withUnit = true, maxWords = 7): string {
    // نشيل ذيل الوحدة («- بالمتر المكعب») وأفعال التوريد الافتتاحية، ونكثف الحشو الشائع، ونقفل بوحدة مختصرة
    let t = `${name || ''}`.replace(/\s+/g, ' ').trim();
    const tailParts = t.split(/\s[-–—]\s/);
    if (tailParts.length > 1 && /^(ب|ل)?(المتر|العدد|الطن|الكيلو|القطعة|المترا|م3|م2)/.test(tailParts[tailParts.length - 1].trim())) tailParts.pop();
    t = tailParts.join(' - ');
    // أغلب المقايسات بتكتب الوحدة في الأول: «بالمتر المكعب - حفر…» أو «بالمقطوعيه: فك…» — نشيلها
    t = t.replace(/^(ب|ل)?(المترا?\s*(المكعب|المسطح|الطولي|الطولى)?|العدد|الطن|الكيلو\s*جرام|الكيلوجرام|القطعة|المقطوعية|المقطوعيه|م3|م2)(\s*[-–—:ـ]+\s*|\s+)(?=\S)/, '');
    t = t.replace(/^((توريد|توربد|توربيد)\s+(و|وعمل|وتركيب|وتنفيذ|وصب|وبناء|ودهان|وتجهيز|وفرش)\s+)+/, '');
    // «تركيب/تنفيذ/صب» جزء من معنى البند (تركيب أبواب ≠ أبواب) — بنشيل «عمل» بس
    t = t.replace(/^عمل\s+/, '');
    t = t.replace(/في أي نوع من أنواع\s+(ال)?/g, 'بأي نوع ');
    t = t.replace(/\s{2,}/g, ' ').trim();
    const words = t.split(' ').filter(Boolean);
    // maxWords <= 0 معناها الاسم كامل: مفيش قص بالكلمات في أي حاجة بتتعرض للمستخدم
    if (maxWords > 0 && words.length > maxWords) t = `${words.slice(0, Math.max(1, maxWords - 1)).join(' ')}…`;
    const su = withUnit ? shortUnit(unit) : '';
    if (su && !t.includes(su)) t = `${t} ${su}`;
    return t || `${name}`;
}
export const TERM_TIP: Record<string, string> = {
    ES: 'Early Start: أبكر بداية', EF: 'Early Finish: أبكر نهاية', LS: 'Late Start: آخر بداية', LF: 'Late Finish: آخر نهاية',
    CP: 'Critical Path: المسار الحرج — البنود اللي أي تأخير فيها بيأخر نهاية المشروع',
    Normal: 'Normal: بند عادي — عنده سماحية، تأخيره في حدودها مش بيأثر على نهاية المشروع',
    Milestone: 'Milestone: معلم — نقطة محورية في الجدول',
    CPM: 'CPM: طريقة المسار الحرج — حساب تواريخ البنود من العلاقات والمدد',
    SPI: 'SPI: كفاءة الجدول — الفعلي ÷ المخطط، وأقل من 1 معناها متأخر عن الخطة',
    CPI: 'CPI: كفاءة التكلفة — قيمة الشغل ÷ التكلفة الفعلية، وأقل من 1 معناها بتصرف أكتر من الشغل',
    EVM: 'EVM: إدارة القيمة المكتسبة — بتقارن قيمة الشغل اللي اتعمل بالتكلفة الفعلية',
    TF: 'Total Float: السماحية الكلية', FF: 'Free Float: السماحية الحرة (الفلوت الحر)', Dur: 'Duration: المدة', Pred: 'Predecessors: السوابق', Succ: 'Successors: اللواحق', Lag: 'Lag: الفارق بالأيام',
};
export const LINK_LABEL: Record<LinkType, string> = {
    FS: 'نهاية ← بداية (FS)',
    SS: 'بداية ← بداية (SS)',
    FF: 'نهاية ← نهاية (FF)',
    SF: 'بداية ← نهاية (SF)',
};

export interface Norm { id: string; trade: Trade; name: string; unit: string; prod: number; crew: number }

export const NORMS: Norm[] = [
    { id: 'n1', trade: 'civil', name: 'حفر وردم', unit: 'م3', prod: 80, crew: 2 },
    { id: 'n2', trade: 'civil', name: 'خرسانة عادية (نظافة)', unit: 'م3', prod: 30, crew: 1 },
    { id: 'n3', trade: 'civil', name: 'حديد تسليح', unit: 'طن', prod: 2.5, crew: 1 },
    { id: 'n4', trade: 'civil', name: 'خرسانة مسلحة قواعد ولبشة', unit: 'م3', prod: 20, crew: 1 },
    { id: 'n5', trade: 'civil', name: 'خرسانة مسلحة أعمدة', unit: 'م3', prod: 12, crew: 1 },
    { id: 'n6', trade: 'civil', name: 'خرسانة مسلحة أسقف وبلاطات', unit: 'م3', prod: 15, crew: 2 },
    { id: 'n7', trade: 'civil', name: 'مباني طوب', unit: 'م2', prod: 20, crew: 3 },
    { id: 'n8', trade: 'civil', name: 'عزل مائي وحراري', unit: 'م2', prod: 100, crew: 3 },
    { id: 'n9', trade: 'civil', name: 'خرسانة مسلحة سلالم', unit: 'م3', prod: 8, crew: 1 },
    { id: 'a1', trade: 'arch', name: 'محارة (بياض)', unit: 'م2', prod: 30, crew: 3 },
    { id: 'a2', trade: 'arch', name: 'بلاط أرضيات', unit: 'م2', prod: 14, crew: 2 },
    { id: 'a3', trade: 'arch', name: 'سيراميك حوائط', unit: 'م2', prod: 12, crew: 2 },
    { id: 'a4', trade: 'arch', name: 'رخام', unit: 'م2', prod: 10, crew: 2 },
    { id: 'a5', trade: 'arch', name: 'جبس وأسقف معلقة', unit: 'م2', prod: 16, crew: 2 },
    { id: 'a6', trade: 'arch', name: 'دهانات', unit: 'م2', prod: 45, crew: 3 },
    { id: 'a7', trade: 'arch', name: 'نجارة أبواب', unit: 'عدد', prod: 4, crew: 2 },
    { id: 'a8', trade: 'arch', name: 'ألومنيوم وشبابيك', unit: 'عدد', prod: 3, crew: 2 },
    { id: 'p1', trade: 'plumbing', name: 'تمديدات مواسير التغذية والصرف', unit: 'م.ط', prod: 40, crew: 2 },
    { id: 'p2', trade: 'plumbing', name: 'أطقم صحية وخلاطات', unit: 'عدد', prod: 2, crew: 2 },
    { id: 'p3', trade: 'plumbing', name: 'خزانات وسخانات', unit: 'عدد', prod: 3, crew: 1 },
    { id: 'p4', trade: 'plumbing', name: 'اختبارات الشبكة والتسليم', unit: 'عدد', prod: 1, crew: 1 },
    { id: 'e1', trade: 'electrical', name: 'مواسير وعلب الكهرباء', unit: 'م.ط', prod: 45, crew: 2 },
    { id: 'e2', trade: 'electrical', name: 'أسلاك وكابلات', unit: 'م.ط', prod: 60, crew: 2 },
    { id: 'e3', trade: 'electrical', name: 'لوحات الكهرباء', unit: 'عدد', prod: 2, crew: 1 },
    { id: 'e4', trade: 'electrical', name: 'نقاط إنارة ومفاتيح', unit: 'عدد', prod: 12, crew: 2 },
    { id: 'n10', trade: 'civil', name: 'حفر قناة وخنادق', unit: 'م3', prod: 150, crew: 2 },
    { id: 'n11', trade: 'civil', name: 'ردم ودك حول المواسير', unit: 'م3', prod: 100, crew: 2 },
    { id: 'n12', trade: 'civil', name: 'رصف أسفلت طرق', unit: 'م2', prod: 500, crew: 4 },
    { id: 'n13', trade: 'civil', name: 'طبقات الأساس تحت الرصف', unit: 'م2', prod: 300, crew: 3 },
    { id: 'n14', trade: 'civil', name: 'غرف محابس وتفتيش', unit: 'عدد', prod: 1, crew: 3 },
    { id: 'n15', trade: 'civil', name: 'تركيب الهيكل المعدني', unit: 'طن', prod: 4, crew: 4 },
    { id: 'n16', trade: 'civil', name: 'تغطية السقف صاج', unit: 'م2', prod: 200, crew: 3 },
    { id: 'n25', trade: 'electrical', name: 'تركيب مصاعد', unit: 'عدد', prod: 0.03, crew: 2 },
    { id: 'n24', trade: 'civil', name: 'تغطية ساندوتش بانل وكلادينج', unit: 'م2', prod: 150, crew: 2 },
    { id: 'n17', trade: 'civil', name: 'أرضية خرسانية', unit: 'م3', prod: 40, crew: 2 },
    { id: 'n18', trade: 'civil', name: 'ردم الخنادق', unit: 'م3', prod: 100, crew: 2 },
    { id: 'n19', trade: 'electrical', name: 'كابلات كهرباء', unit: 'م.ط', prod: 80, crew: 2 },
    { id: 'n20', trade: 'civil', name: 'طبقة أساس', unit: 'م3', prod: 120, crew: 3 },
    { id: 'n21', trade: 'civil', name: 'أرصفة وبردورات', unit: 'م.ط', prod: 60, crew: 3 },
    { id: 'n22', trade: 'electrical', name: 'إنارة طرق', unit: 'عدد', prod: 6, crew: 2 },
    { id: 'n23', trade: 'plumbing', name: 'مواسير مياه وصرف', unit: 'م.ط', prod: 50, crew: 2 },
    { id: 'e5', trade: 'electrical', name: 'تأريض ومانعات صواعق', unit: 'م.ط', prod: 30, crew: 1 },
    // محطات تموين السيارات بالغاز الطبيعي (CNG)
    { id: 'g0', trade: 'civil', name: 'حفر في جميع أنواع التربة والأساسات', unit: 'م3', prod: 100, crew: 2 },
    { id: 'g1', trade: 'mech', name: 'مواسير غاز طبيعي صلب ولحام بولي إيثيلين', unit: 'م.ط', prod: 20, crew: 2 },
    { id: 'g1b', trade: 'mech', name: 'مواسير غاز ضغط عالي ستانلس ولحام', unit: 'م.ط', prod: 10, crew: 2 },
    { id: 'g2', trade: 'civil', name: 'غرف الغاز ومحابس الغاز خرسانية', unit: 'عدد', prod: 0.5, crew: 3 },
    { id: 'g3', trade: 'civil', name: 'تركيب قطاعات حديد مظلات التموين', unit: 'طن', prod: 1.2, crew: 4 },
    { id: 'g4', trade: 'civil', name: 'جزر التموين خرسانية', unit: 'عدد', prod: 0.5, crew: 3 },
    { id: 'g5a', trade: 'mech', name: 'تركيب كمبروسور ضاغط الغاز', unit: 'عدد', prod: 0.2, crew: 2 },
    { id: 'g5b', trade: 'mech', name: 'تركيب ديسبنسر ماكينة تموين الغاز', unit: 'عدد', prod: 0.5, crew: 2 },
    { id: 'g5c', trade: 'mech', name: 'تركيب خزانات تخزين الغاز الأسطوانات', unit: 'عدد', prod: 0.5, crew: 2 },
    { id: 'g5d', trade: 'mech', name: 'اختبار ضغط الغاز والتشغيل التجريبي والتسليم', unit: 'عدد', prod: 0.34, crew: 1 },
    { id: 'g6', trade: 'electrical', name: 'كاميرات مراقبة مخارج', unit: 'عدد', prod: 6, crew: 2 },
    { id: 'g7', trade: 'electrical', name: 'نظام إنذار الحريق وحدات الكشف واللوحة', unit: 'عدد', prod: 8, crew: 2 },
    { id: 'g8', trade: 'plumbing', name: 'صناديق وطفايات مكافحة الحريق', unit: 'عدد', prod: 8, crew: 2 },
    { id: 'g9', trade: 'electrical', name: 'كشافات إنارة المحطة ليد', unit: 'عدد', prod: 10, crew: 2 },
    { id: 'g10', trade: 'civil', name: 'تكسير وإزالة أرضيات خرسانية', unit: 'م2', prod: 60, crew: 3 },
    { id: 'g11', trade: 'civil', name: 'ترابيع خرسانية إنترلوك', unit: 'م2', prod: 60, crew: 3 },
];

// Stage numbers follow the usual site sequence: 1 excavation … 14 handover.
const STAGE_WORDS: { stage: number; words: string[] }[] = [
    { stage: 1, words: ['حفر', 'ردم', 'تربة', 'تربه', 'إحلال', 'احلال', 'أحلال', 'تسوية', 'تمهيد'] },
    { stage: 2, words: ['عادية', 'نظافة'] },
    { stage: 3, words: ['حديد', 'تسليح'] },
    { stage: 4, words: ['قواعد', 'لبشة'] },
    { stage: 5, words: ['أعمدة', 'سلالم'] },
    { stage: 6, words: ['أسقف', 'بلاطات', 'سقف'] },
    { stage: 7, words: ['مباني', 'طوب', 'تمديد', 'مواسير', 'علب', 'تأريض'] },
    { stage: 8, words: ['عزل', 'عازل', 'عازلة'] },
    { stage: 9, words: ['محارة', 'بياض'] },
    { stage: 10, words: ['بلاط', 'سيراميك', 'رخام', 'جبس', 'أسلاك', 'كابلات', 'دقشوم', 'أسفلت', 'اسفلت', 'طبقة أساس', 'موزايكو', 'أرضيات', 'ارضيات'] },
    { stage: 11, words: ['دهان', 'أبواب', 'نجارة', 'ألومنيوم', 'شبابيك', 'لوحات'] },
    { stage: 12, words: ['خزانات', 'سخانات'] },
    { stage: 13, words: ['أطقم', 'خلاطات', 'نقاط', 'إنارة', 'مفاتيح', 'مفتاح', 'مرحاض', 'حوض', 'سيفون', 'كشاف', 'مقبس', 'صندوق توصيل', 'لوحة توزيع', 'شفاط', 'جاليتراب', 'مزراب', 'برداية'] },
    { stage: 14, words: ['اختبار', 'تسليم'] },
];

const TRADE_WORDS: { trade: Trade; words: string[] }[] = [
    { trade: 'plumbing', words: ['صحي', 'صحية', 'مواسير', 'تغذية', 'صرف', 'خلاط', 'أطقم', 'سخان', 'خزان', 'حمام'] },
    { trade: 'electrical', words: ['كهرب', 'كهرباء', 'أسلاك', 'كابل', 'لوحات', 'إنارة', 'مفاتيح', 'تأريض', 'مواسير كهرباء'] },
    { trade: 'civil', words: ['حفر', 'ردم', 'خرسانة', 'حديد', 'تسليح', 'قواعد', 'أعمدة', 'أسقف', 'مباني', 'طوب', 'عزل', 'لبشة'] },
    { trade: 'arch', words: ['محارة', 'بياض', 'بلاط', 'سيراميك', 'رخام', 'دهان', 'جبس', 'أبواب', 'ألومنيوم', 'شبابيك', 'تشطيب'] },
];

const EN_TERMS: [RegExp, string][] = [
    [/plain concrete|blinding|lean concrete|\bPCC\b/gi, 'خرسانة عادية'], [/reinforced concrete|\bRCC?\b/gi, 'خرسانة مسلحة'], [/excavation|excavate/gi, 'حفر'], [/backfill/gi, 'ردم'],
    [/footings?|foundations?/gi, 'قواعد'], [/columns?/gi, 'أعمدة'], [/slabs?/gi, 'أسقف'], [/beams?/gi, 'كمرات'], [/rebar|reinforcement|steel bars?/gi, 'حديد تسليح'],
    [/masonry|brick(work)?|blockwork/gi, 'مباني طوب'], [/plaster(ing)?/gi, 'محارة'], [/paint(ing)?/gi, 'دهانات'], [/tiles?|flooring/gi, 'بلاط'], [/waterproofing/gi, 'عزل مائي'],
    [/pressure test(ing)?/gi, 'اختبار ضغط'], [/commissioning|handover/gi, 'تشغيل تجريبي'], [/compressors?/gi, 'كمبروسور'], [/dispensers?/gi, 'ديسبنسر'], [/tanks?/gi, 'خزانات'],
    [/\bgas\b/gi, 'غاز'], [/pip(e|es|ing)/gi, 'مواسير'], [/cables?/gi, 'كابلات'], [/fenc(e|ing)/gi, 'سور'], [/asphalt/gi, 'أسفلت'], [/canopy/gi, 'مظلة'], [/lighting/gi, 'إنارة'], [/demolition/gi, 'تكسير'],
];
/** أسماء إنجليزي: نضيف مرادفها العربي عشان قواعد التصنيف والتسلسل تفهمها (الاسم الأصلي ما يتغيرش). */
export function enTerms(name: string): string {
    if (!name || !/[A-Za-z]/.test(name)) return name;
    let out = name;
    EN_TERMS.forEach(([re, ar]) => { out = out.replace(re, ar); });
    return out;
}
export function guessStage(name: string, trade: Trade): number {
    const strict = strictStage(name);
    if (strict !== null) return strict;
    const text = name || '';
    // مرحلة 1 (حفر/ردم/تكسير) تتحدد من نشاط البند في أوله مش من ذكر عارض في وصف طويل
    for (const entry of STAGE_WORDS) {
        const scope = entry.stage === 1 ? text.slice(0, 60) : text;
        for (const word of entry.words) {
            if (scope.includes(word)) return entry.stage;
        }
    }
    // مطابقة على الاسم المعالج كمان (enTerms بتحوّل بعض الكلمات فمابتطابقش الاسم الأصلي)
    const alt = enTerms(text);
    if (alt && alt !== text) {
        for (const entry of STAGE_WORDS) {
            const scope = entry.stage === 1 ? alt.slice(0, 60) : alt;
            for (const word of entry.words) {
                if (scope.includes(word)) return entry.stage;
            }
        }
    }
    return trade === 'arch' ? 10 : 7;
}

export function guessTrade(name0: string): Trade | null {
    const name = enTerms(name0);
    const text = name || '';
    // المحارة والبياض معمار حتى لو الوصف فيه «سلك شبك» أو «حديد مجلفن»
    if (/محارة|بياض|لياسة|تخشين|طرطشة/.test(text.slice(0, 70)) && !/تكسير/.test(text.slice(0, 40))) return 'arch';
    // أعمال إنشائية واضحة في عنوان البند: مدني (حتى لو الوصف الطويل فيه «لوحات» أو «الغاز»)
    if (/خرس.?نة|حفر|ردم|تربة|تربه|دقشوم|قطاعات حديد|مظل(ة|ات)|هاوسينج|هيكل معدني|تكسير|دكة|عازلة|عزل/.test(text.slice(0, 70)) && !/كهرب|كابل/.test(text.slice(0, 70))) return 'civil';
    if (/كهرب|أسلاك|اسلاك|كابل|إنارة|انارة|مفاتيح|لوحات|تأريض|تاريض|لوحة|مصاعد|أسانسير|كاميرا|كاميرات|نذار|كاشف|الكشف عن|كشاف|فلاشر|جرس|تليفون|معلومات/.test(text)) return 'electrical';
    // ميكانيكا وغاز: الغاز والكمبروسور والديسبنسر والخزانات (مش صحي ولا مدني) إلا لو الاسم بيحدد غرف أو مباني أو خرسانة
    if (/غاز|كمبروسور|كمبرسور|كباس|ضاغط|ديسبنسر|دسبنسر|ماكين(ة|ات) (ال)?تموين|ضغط عالي|(اختبار|فحص)\s*(ال)?ضغط|تشغيل تجريبي/.test(text) && !/مباني|طوب|دهان|أبواب|بلاط|خرسانة|حفر|ردم|غرف|غرفة|مظل|جزر|كاميرا|نذار|حريق/.test(text)) return 'mech';
    if (/حريق|إطفاء|اطفاء|طفاي|محابس|رشاشات/.test(text) && !/مباني|طوب|دهان|أبواب|بلاط|خرسانة|حفر|ردم|غرف|غرفة/.test(text)) return 'plumbing';
    if (/مظل(ة|ات)|هيكل معدني|قطاعات حديد|تكسير|إزالة|ازالة/.test(text)) return 'civil';
    // التشطيبات معمارية حتى لو الاسم فيه كلمة مدنية زي «أسقف»
    if (/جبس|معلق|دهان|معجون|بلاط(?!ات)|سيراميك|رخام|جرانيت|بورسلين|أرضيات|ارضيات|باركيه|نجارة|أبواب|ابواب|ألومنيوم|الومنيوم|شبابيك|زجاج/.test(text) && !/صحي|صرف|مواسير|تغذية/.test(text)) return 'arch';
    // الاختبارات والتسليم العامة تتبع الأعمال المدنية إلا لو الاسم يحدد تخصص
    if (/اختبار|تسليم|استلام|تشغيل/.test(text) && !/صحي|صرف|مواسير|تغذية|كهرب|حريق|تكييف/.test(text)) return 'civil';
    if (/عزل|مباني|طوب|محارة|بياض/.test(text) && !/صحي|صرف|تغذية|سباكة/.test(text)) return /عزل|مباني|طوب/.test(text) ? 'civil' : 'arch';
    for (const entry of TRADE_WORDS) {
        for (const word of entry.words) {
            if (text.includes(word)) return entry.trade;
        }
    }
    return null;
}

export const MAX_QTY = 1e7;
export const MAX_DAYS = 3650;
export function durationOf(item: Item): number {
    // المدة المحددة بنفسها بتتحترم زي ما هي (بما فيها صفر = معلم). الصفر التلقائي بس هو اللي بيرجع للحساب.
    if (item.manualSet && typeof item.manual === 'number' && item.manual >= 0) return Math.min(MAX_DAYS, Math.round(item.manual * 100) / 100);
    if (item.manual && item.manual > 0) return Math.min(MAX_DAYS, Math.max(1, Math.round(item.manual)));
    const perDay = Math.max(0.0001, (item.prod || 0) * (item.crew || 0));
    const qty = Math.min(MAX_QTY, Math.max(0, item.qty || 0));
    // إنتاجية مشتقة من أيام الملف (prod=1/98) بتطلع 98.00000000000001 بالفاصلة العائمة فالـceil يزود يوم وهمي
    const d = Math.ceil(qty / perDay - 1e-9);
    return Math.min(MAX_DAYS, Math.max(1, Number.isFinite(d) ? d : 1));
}

/** يوم عمل فاضي: مفيش بند بيبدأ فيه ولا بند شغال فيه (نهاية البند غير شاملة) */
export function emptyWorkdays(schedule: Schedule): number[] {
    const total = Math.max(0, Math.round(schedule.total || 0));
    const busy = new Uint8Array(total);
    for (const it of schedule.items) {
        const start = Math.max(0, Math.round(it.es || 0));
        const end = Math.max(0, Math.round(it.ef || 0));
        if (start < total) busy[start] = 1;
        for (let d = start; d < Math.min(total, end); d += 1) busy[d] = 1;
    }
    const empty: number[] = [];
    busy.forEach((v, d) => { if (!v) empty.push(d); });
    return empty;
}
export type GapReason = 'pinned' | 'lag' | 'slack' | 'cycle' | 'linked' | 'unchanged' | 'unreachable';
export interface GapLeft { day: number; reason: GapReason }
/** سبب الفراغ: البند اللي ماسكه فعلًا، ولو فيه رابط آمن بيقلل الأيام الفاضية بيتقال العدد قبل وبعد.
 *  الكارت والزرار في الشاشة بيقروا من نفس الحساب ده — مفيش سببين متعارضين. */
export interface GapExplain {
    kind: GapReason | 'none' | 'ready';
    before?: string; after?: string;
    predName?: string; succName?: string; predCode?: string; succCode?: string;
    pinDay?: number; lagDays?: number;
    /** البند اللي بيمسك الفراغ: صاحب التثبيت، أو صاحب الفارق، أو السابق اللي بيخلص بعد الفراغ */
    holdId?: string; holdCode?: string; holdName?: string;
    /** الأيام الفاضية اللي الرابط بيشيلها (لما kind = ready بس) */
    drop?: number;
}
export interface GapProposal { project?: Project; explain: GapExplain; beforeCount: number; afterCount: number }
/** محاولة قفل فراغ: بتضيف رابط FS+0 من آخر بند خلص قبل الفراغ لأول بند هيبدأ بعده، وبعد إعادة الحساب
 *  بتقبل الرابط بس لو الأيام الفاضية قلت فعلًا من غير ما يتغيّر تثبيت أو فارق محفوظ ولا تطول نهاية المشروع.
 *  لو الرابط ملوش أثر، مفيش أي تعديل — والحساب بيرجّع سبب الفراغ الحقيقي. */
export function proposeGapClosure(project: Project, day: number, calculate: (p: Project) => Schedule = compute, baseline = calculate(project), days = emptyWorkdays(baseline)): GapProposal {
    const stop = (kind: GapExplain['kind'], extra: Omit<GapExplain, 'kind'> = {}): GapProposal => ({ explain: { kind, ...extra }, beforeCount: days.length, afterCount: days.length });
    if (baseline.cycle) return stop('cycle');
    if (!days.includes(day)) return stop('none');
    if (project.whatIf || project.importedAsIs) return stop('unreachable');
    const before = baseline.items.filter((x) => x.ef <= day && x.dur > 0).sort((a, b) => b.ef - a.ef)[0];
    const after = baseline.items.filter((x) => x.es > day).sort((a, b) => a.es - b.es)[0];
    const succ = project.items.find((x) => x.id === after?.id);
    if (!after || !succ) return stop('unreachable');
    const pairs = { after: succ.id, succName: succ.name, succCode: succ.code };
    // مين ماسك الفراغ فعلًا — بأرقام البنود
    const hold = (() => {
        if ((succ.pin || 0) > day) return { kind: 'pinned' as const, extra: { ...pairs, pinDay: succ.pin, holdId: succ.id, holdCode: succ.code, holdName: succ.name } };
        let best: { bound: number; lag: number; pred: Item } | null = null;
        for (const link of succ.preds || []) {
            if (link.status && link.status !== 'accepted') continue;
            const pred = baseline.items.find((x) => x.id === link.id);
            if (!pred) continue;
            const bound = link.type === 'FS' ? pred.ef + link.lag : link.type === 'SS' ? pred.es + link.lag : NaN;
            if (!Number.isFinite(bound)) continue;
            if (!best || bound > best.bound) best = { bound, lag: link.lag, pred };
        }
        if (!best || best.bound <= day) return null;
        const predItem = project.items.find((x) => x.id === best!.pred.id);
        if (best.lag > 0) return { kind: 'lag' as const, extra: { ...pairs, succCode: succ.code, before: best.pred.id, predName: best.pred.name, predCode: predItem?.code || best.pred.code, lagDays: best.lag, holdId: succ.id, holdCode: succ.code, holdName: succ.name } };
        return { kind: 'slack' as const, extra: { ...pairs, succCode: succ.code, before: best.pred.id, predName: best.pred.name, predCode: predItem?.code || best.pred.code, holdId: best.pred.id, holdCode: predItem?.code || best.pred.code, holdName: best.pred.name } };
    })();
    const why = hold ? hold.extra : pairs;
    if (!before || before.id === after.id) return stop(hold ? hold.kind : 'unreachable', why);
    // رابط مكرر أو معكوس هندسيًا: مش بنحاول حتى
    if (succ.preds.some((p) => p.id === before.id && p.type === 'FS' && !p.lag)) return stop(hold ? hold.kind : 'linked', why);
    if (illogicalLink(before, after, ctxOf(project.items))) return stop(hold ? hold.kind : 'unreachable', why);
    const link: Pred = { id: before.id, type: 'FS', lag: 0, src: 'rules', reason: 'قفل فراغ في الجدول', ruleRef: 'CONTINUITY', conf: 'high', status: 'accepted' };
    const candidate = { ...project, items: project.items.map((it) => (it.id === succ.id ? { ...it, preds: (it.preds || []).concat(link) } : it)) };
    const next = calculate(candidate);
    const remaining = emptyWorkdays(next);
    // القبول مشروط بالقياس: اليوم ده اتغطى، والعدد قل، ومفيش يوم فاضي جديد، والنهاية ما اتأخرتش، ومفيش حلقة
    const ok = !next.cycle && next.total <= baseline.total && !remaining.includes(day)
        && remaining.length < days.length && remaining.every((d) => days.includes(d));
    if (!ok) return stop(hold ? hold.kind : 'unchanged', why);
    return {
        project: candidate,
        explain: { kind: 'ready', before: before.id, after: succ.id, predName: before.name, succName: succ.name, holdId: before.id, holdCode: before.code, holdName: before.name, drop: days.length - remaining.length },
        beforeCount: days.length,
        afterCount: remaining.length,
    };
}
export function closeScheduleGaps(project: Project, maxIter = 24): { project: Project; closed: number; left: number; gaps: GapLeft[] } {
    let cur = project;
    let schedule = compute(cur);
    let days = emptyWorkdays(schedule);
    const count = days.length;
    const why = new Map<number, GapReason>();
    let checks = 0;
    for (let i = 0; i < days.length && checks < maxIter; i += 1) {
        const day = days[i];
        checks += 1;
        const attempt = proposeGapClosure(cur, day, compute, schedule, days);
        if (attempt.project) {
            cur = attempt.project; schedule = compute(cur); days = emptyWorkdays(schedule); why.clear(); i = -1;
        } else if (attempt.explain.kind !== 'none' && attempt.explain.kind !== 'ready') {
            why.set(day, attempt.explain.kind as GapReason);
        }
    }
    return { project: cur, closed: count - days.length, left: days.length, gaps: days.map((day) => ({ day, reason: why.get(day) || 'unchanged' })) };
}
export function autoSequence(project: Project): Project {
    const refined = applyCrossRules(refineLinks(autoSequenceBase(project)));
    // إزالة أي سابق مكرر لنفس البند (ممكن يتكرر من دمج القواعد المختلفة)
    const cleaned = {
        ...refined,
        items: refined.items.map((item) => {
            const byKey = new Map<string, Pred>();
            const rank = (p: Pred) => p.status === 'accepted' || p.src === 'user' ? 3 : isActiveLink(p) ? 2 : p.status === 'suggested' ? 1 : 0;
            item.preds.forEach((p) => {
                const key = `${p.id}|${p.type}`;
                const old = byKey.get(key);
                if (!old || rank(p) > rank(old)) byKey.set(key, p);
            });
            const preds = Array.from(byKey.values());
            return preds.length === item.preds.length ? item : { ...item, preds };
        }),
    };
    // القاعدة: مفيش يوم عمل فاضي في الجدول — بنقفل الفراغات بروابط FS وبعدها بنرجّع
    return closeScheduleGaps(cleaned).project;
}
/** عدد أيام العمل اللي مفيش فيها أي بند شغال أو بيبدأ */
export function scheduleGaps(project: Project): number {
    return emptyWorkdays(compute(project)).length;
}
export function autoSequenceBase(project: Project): Project {
    const stages = Array.from(new Set(project.items.map((item) => item.stage))).sort((a, b) => a - b);
    // تصنيف الصبّات من kindOf/elementOf (فيهم حماية من كلمات الوصف المضللة زي «تكسير المكعبات» و«رقاب الأعمدة»)
    const elOf = (it: Item) => (kindOf(it.name || '') === 'concrete' ? elementOf(it.name || '') : null);
    const isPour = (it: Item, el: string) => elOf(it) === el;
    return {
        ...project,
        items: project.items.map((item) => {
            const position = stages.indexOf(item.stage);
            // الاستيراد الإضافي ما يمسحش قرارات موجودة: روابط المهندس/المعتمدة/الملف تفضل، والتوليد يكمّل حواليها بس
            const kept = (item.preds || []).filter((p) => p.src === 'user' || p.status === 'accepted' || !p.status);
            const mergeKept = (generated: Pred[]) => kept.concat(generated.filter((p) => !kept.some((k) => k.id === p.id)));
            // الهيكل الخرساني بيتسلسل على نفسه: الأعمدة بعد القواعد بـ 3 أيام معالجة، والأسقف بعد الأعمدة بـ 7.
            // مفيش عمود أو سقف بيستنى عزل الأساسات أو الردم — دي أعمال بتتم بالتوازي حوالين الهيكل.
            const el = elOf(item);
            if (el === 'cols' || el === 'slab' || el === 'stairs') {
                const prevEl = el === 'cols' ? 'found' : 'cols';
                const pool = project.items.filter((o) => o.id !== item.id && isPour(o, prevEl));
                const fallback = !pool.length && prevEl === 'cols' ? project.items.filter((o) => o.id !== item.id && isPour(o, 'found')) : pool;
                if (fallback.length) return { ...item, preds: mergeKept(fallback.slice(0, 4).map((o) => ({ id: o.id, type: 'FS' as LinkType, lag: el === 'cols' ? 3 : 7, src: 'rules' as const, reason: 'تسلسل العناصر الإنشائية: كل عنصر بيعتمد على صب العنصر اللي قبله (قواعد ← أعمدة ← أسقف)', ruleRef: 'CUR', conf: 'high' as const, status: 'proposed' as const }))) };
            }
            // عزل الأساسات بييجي بعد القواعد/اللبشة مباشرة، مش بعد المباني
            const foundationSeal = item.stage === 8 && /أساس|اساس|قواعد|لبشة|لبشه|ميد|بدروم/.test(item.name || '');
            // نزول تدريجي لأقرب مرحلة سابقة فيها بنود صالحة للربط — مفيش بند في مرحلة متأخرة يبدأ من يوم 0 مش مربوط بسابق
            let preds: Pred[] = [];
            if (position > 0) {
                if (foundationSeal) {
                    const anchor = stages.filter((s) => s < 8 && s <= 4).pop() ?? stages[position - 1];
                    preds = project.items.filter((other) => other.stage === anchor && other.id !== item.id).slice(0, 3).map((other) => ({ id: other.id, type: 'FS' as LinkType, lag: 0, src: 'rules' as const, reason: 'عزل الأساسات بيتم بعد صب القواعد/اللبشة مباشرة، مش بعد المباني', conf: 'high' as const, status: 'proposed' as const }));
                } else {
                    for (let pi = position - 1; pi >= 0; pi--) {
                        const targets = linkTargets(project.items, item, stages[pi]);
                        if (targets.length) { preds = targets.map((other) => ({ id: other.id, type: 'FS' as LinkType, lag: 0, src: 'rules' as const, reason: 'ربط تلقائي بأقرب مرحلة سابقة (نفس التخصص والقسم أولاً)', ruleRef: 'STAGE', conf: 'med' as const, status: 'proposed' as const })); break; }
                    }
                    const smart = smartTargets(project.items, item);
                    if (smart.length) preds = smart.map((other) => ({ id: other.id, type: 'FS' as LinkType, lag: 0, src: 'rules' as const, reason: 'سوابق تلقائية: أقرب مرحلة سابقة في نفس التخصص', ruleRef: 'STAGE', conf: 'med' as const, status: 'proposed' as const }));
                }
            }
            // قواعد التسلسل الهندسي: العزل بعد اللي بيتعزل، المحارة بعد المباني، النجارة والألومنيوم قبل التشطيبات
            // الخزانات والسخانات بتتركّب قبل التشطيبات — شيل أي سابق من البلاط/السيراميك
            if (/خزان|سخان/.test(item.name || '')) preds = preds.filter((x) => !/بلاط|سيراميك/.test((project.items.find((o) => o.id === x.id) || { name: '' }).name || ''));
            const extra = geoLinks(project.items, item);
            if (extra.length) {
                // لو الرابط موجود أصلاً (من المرحلة) بنرقّيه لقاعدة هندسية مطلوبة بدل ما يتكرر
                const geoById = new Map(extra.map((x) => [x.id, x]));
                const upgraded = preds.map((x) => geoById.get(x.id) || x);
                const seen = new Set(upgraded.map((x) => x.id));
                preds = upgraded.concat(extra.filter((x) => !seen.has(x.id)));
            }
            return { ...item, preds: mergeKept(preds) };
        }),
    };
}

/** روابط هندسية إضافية مبنية على طبيعة البند (مش على رقم المرحلة) */
function geoLinks(items: Item[], item: Item): Pred[] {
    const nm = item.name || '';
    // المطابقة على موضوع البند (أول 60 حرف) مش على أي ذكر عرضي في نص طويل،
    // والأقرب للبند (آخر بند مطابق قبله في المقايسة) مش أول 3 في القايمة،
    // وبشرط إن مرحلة السابق أقدم فعلاً من اللاحق.
    const meIdx = items.findIndex((o) => o.id === item.id);
    const subj = (o: Item) => String(o.name || '').slice(0, 60);
    const pick = (re: RegExp, max = 1) => {
        const cand = items
            .map((o, i) => ({ o, i }))
            .filter((x) => x.o.id !== item.id && re.test(subj(x.o)))
            .filter((x) => meIdx < 0 || x.i < meIdx)
            .filter((x) => x.o.stage === undefined || item.stage === undefined || x.o.stage < item.stage);
        return cand.slice(-max).map((x) => x.o);
    };
    const link = (o: Item, reason: string): Pred => ({ id: o.id, type: 'FS' as LinkType, lag: 0, src: 'rules' as const, reason, ruleRef: 'GEO', conf: 'high' as const, status: 'proposed' as const });
    const out: Pred[] = [];
    // العزل بيتعمل بعد صب العنصر اللي بيتعزل (أساسات + أسقف)
    if (/عزل/.test(nm)) {
        const sealFound = /أساس|اساس|قواعد|لبشة|لبشه/.test(nm);
        const sealSlab = /سطح|أسطح|اسطح|سقف|بلاط/.test(nm);
        const founds = pick(/خرسانة.*(قواعد|لبشة|لبشه)|قواعد.*خرسانة/);
        const slabs = pick(/خرسانة.*(أسقف|اسقف|سقف|بلاطات)|سقف.*خرسانة/);
        (sealFound ? founds : []).forEach((o) => out.push(link(o, 'العزل بيتم بعد صب الأساسات/القواعد')));
        (sealSlab ? slabs : []).forEach((o) => out.push(link(o, 'العزل بيتم بعد صب الأسقف والبلاطات')));
        if (!sealFound && !sealSlab) [...founds, ...slabs].forEach((o) => out.push(link(o, 'العزل بيتم بعد صب العنصر اللي بيتعزل')));
    }
    // المحارة والبياض بعد مباني الطوب وبعد تركيب الأبواب والشبابيك
    if (/محار|بياض|مونة/.test(nm)) {
        pick(/مبان|طوب|بلوك/).forEach((o) => out.push(link(o, 'المحارة بتتم بعد مباني الطوب')));
        pick(/نجار|ألومنيوم|الومنيوم|شبابيك|أبواب|ابواب/).forEach((o) => out.push(link(o, 'المحارة بتتم بعد تركيب الأبواب والشبابيك')));
    }
    // الخزانات والسخانات بتتركّب بعد التأسيسات وقبل البلاط (مش بعد التشطيبات)
    if (/خزان|سخان/.test(nm)) pick(/تغذية|صرف|مواسير|تأسيس/).forEach((o) => out.push(link(o, 'الخزانات والسخانات بتتركّب بعد تمديدات التغذية والصرف')));
    // النجارة والألومنيوم (الأبواب والشبابيك) بعد المباني وقبل التشطيبات
    if (/نجار|ألومنيوم|الومنيوم|شبابيك|أبواب|ابواب/.test(nm)) pick(/مبان|طوب|بلوك/).forEach((o) => out.push(link(o, 'الأبواب والشبابيك بتتركّب بعد المباني وقبل التشطيبات')));
    // التشطيبات (بلاط/سيراميك/جبس/دهان) بعد النجارة والألومنيوم
    if (/بلاط(?!ات)|سيراميك|جبس|دهان|معجون/.test(nm)) pick(/نجار|ألومنيوم|الومنيوم|شبابيك|أبواب|ابواب/).forEach((o) => out.push(link(o, 'التشطيبات بتتم بعد تركيب الأبواب والشبابيك')));
    return out;
}

// أقصى 4 سوابق من المرحلة اللي قبلها (نفس التخصص الأول)، عشان الجدول يفضل سريع وواضح في المقايسات الكبيرة
const CTX = new WeakMap<object, string>();
const ctxOf = (items: Item[]): string => {
    const hit = CTX.get(items as unknown as object);
    if (hit !== undefined) return hit;
    const v = items.map((it) => it.name).join(' ');
    CTX.set(items as unknown as object, v);
    return v;
};

export function linkTargets(items: Item[], item: Item, earlierStage: number, cap = 4): Item[] {
    const ctx = ctxOf(items);
    const pool = items.filter((other) => other.stage === earlierStage && other.id !== item.id && !illogicalLink(other, item, ctx));
    // الأقرب منطقياً: نفس القسم ونفس التخصص الأول، وبعدها نفس التخصص، وبعدها نفس القسم، وأخيراً الباقي
    const key = (other: Item) => (other.trade === item.trade ? 0 : 2) + (item.sec && other.sec === item.sec ? 0 : 1);
    return pool.slice().sort((a, b) => key(a) - key(b)).slice(0, cap);
}

/** سوابق ذكية: أقرب مرحلة سابقة في نفس التخصص (ونفس القسم الأول). لو مفيش، أقرب مرحلة في تخصص تاني.
 *  الإزالات (مرحلة 1) مش سابق لتركيبات التأسيس والتشطيب في تخصص تاني. */
export function smartTargets(items: Item[], item: Item, cap = 3): Item[] {
    const ctx = ctxOf(items);
    const canopy = /تغطية|صاج|مظل|معدنية|هاوسينج/;
    const itemCanopy = canopy.test((item.name || '').slice(0, 70));
    const ok = (o: Item) => o.id !== item.id && o.stage < item.stage && (o.stage > 1 || item.stage <= 3) && !illogicalLink(o, item, ctx);
    const secKey = (o: Item) => (item.sec && o.sec === item.sec ? 0 : 1);
    const pick = (pool: Item[]) => {
        if (!pool.length) return [] as Item[];
        const top = Math.max(...pool.map((o) => o.stage));
        return pool.filter((o) => o.stage === top).sort((a, b) => secKey(a) - secKey(b)).slice(0, cap);
    };
    // مظلة/صاج/هيكل معدني مش سابق لأعمال تانية (مباني، تأسيسات، أرصفة) إلا لو البند نفسه من نفس النوع
    const earlier = items.filter(ok);
    const clean = itemCanopy ? earlier : earlier.filter((o) => !canopy.test((o.name || '').slice(0, 70)));
    const pool = clean.length ? clean : earlier;
    // الاختبار والتسليم النهائي بعد آخر أعمال المشروع من كل التخصصات، مش بعد تخصصه بس
    if (item.stage >= 14) {
        const lastStages = Array.from(new Set(pool.map((o) => o.stage))).sort((a, b) => b - a).slice(0, 2);
        return pool.filter((o) => lastStages.includes(o.stage)).sort((a, b) => b.stage - a.stage || secKey(a) - secKey(b)).slice(0, 8);
    }
    const own = pick(pool.filter((o) => o.trade === item.trade));
    if (own.length) return own;
    return pick(pool);
}

// يكمّل أي بند من غير سوابق (مثلاً بين دفعات النظام) بربطه بالمرحلة السابقة
export function linkOrphans(project: Project): Project {
    const stages = Array.from(new Set(project.items.map((item) => item.stage))).sort((a, b) => a - b);
    return {
        ...project,
        items: project.items.map((item) => {
            const position = stages.indexOf(item.stage);
            if ((item.preds || []).some(isActiveLink) || position <= 0) return item;
            const targets = linkTargets(project.items, item, stages[position - 1]);
            return { ...item, preds: (item.preds || []).concat(targets.filter((other) => !(item.preds || []).some((p) => p.id === other.id)).map((other) => ({ id: other.id, type: 'FS' as LinkType, lag: 0, src: 'rules' as const, reason: 'استكمال تلقائي: البند كان مش مربوط بسابق، اتربط بالمرحلة السابقة', conf: 'low' as const, status: 'proposed' as const }))) };
        }),
    };
}

export interface Computed extends Item {
    dur: number;
    es: number;
    ef: number;
    ls: number;
    lf: number;
    tf: number;
    ff: number;
    critical: boolean;
    /** تاريخ البداية حسب تقويم البند نفسه (بيتحدد لما المشروع يستورد تقاويم من بريمافيرا) */
    startISO?: string;
    /** تاريخ البند كما هو في الملف المستورد — للمقارنة مع المحسوب */ fileStart?: string; fileEnd?: string;
    /** آخر يوم شغل في البند حسب تقويمه (للمعلم = نفس يوم البداية) */
    endISO?: string;
    lateStartISO?: string;
    lateEndISO?: string;
}

/** هل target سابق (مباشر أو غير مباشر) لـ from؟ */
export function reachesPred(items: Item[], from: string, target: string): boolean {
    const seen = new Set<string>();
    const stack = [from];
    while (stack.length) {
        const id = stack.pop() as string;
        if (id === target) return true;
        if (seen.has(id)) continue;
        seen.add(id);
        const it = items.find((x) => x.id === id);
        (it ? it.preds : []).filter(isActiveLink).forEach((p) => stack.push(p.id));
    }
    return false;
}

/** إضافة رابط from -> to هتعمل حلقة مقفولة؟ */
export function wouldCycle(items: Item[], from: string, to: string): boolean {
    return from === to || reachesPred(items, from, to);
}

/** استخرج حلقة واحدة فعلية من مجموعة البنود الدائرية: [أ، ب، ج، أ] حيث كل تالٍ سابقُه اللي قبله. */
export function findCyclePath(items: Item[], cycleIds: string[]): string[] {
    const inSet = new Set(cycleIds);
    const map = new Map(items.map((it) => [it.id, it] as [string, Item]));
    const state = new Map<string, number>();
    const stack: string[] = [];
    const dfs = (id: string): string[] | null => {
        state.set(id, 1); stack.push(id);
        const it = map.get(id);
        for (const p of (it ? it.preds : []).filter(isActiveLink)) {
            if (!inSet.has(p.id)) continue;
            const st = state.get(p.id) || 0;
            if (st === 1) { const i = stack.indexOf(p.id); return stack.slice(i).concat([p.id]); }
            if (st === 0) { const r = dfs(p.id); if (r) return r; }
        }
        stack.pop(); state.set(id, 2);
        return null;
    };
    for (const id of cycleIds) {
        if (!(state.get(id) || 0)) { const r = dfs(id); if (r) return r; }
    }
    return cycleIds;
}

/** تاريخ بداية البند: بتقويم البند لو المشروع مستورد من بريمافيرا، وإلا بتقويم المشروع */
export function itemStart(project: Project, item: { es: number; startISO?: string }): Date {
    if (item.startISO) return new Date(item.startISO + 'T00:00:00Z');
    return dateFor(project.start, Math.max(0, item.es), project.weekend);
}
/** تاريخ نهاية البند (آخر يوم شغل) */
export function itemFinish(project: Project, item: { es: number; ef: number; endISO?: string }): Date {
    if (item.endISO) return new Date(item.endISO + 'T00:00:00Z');
    return dateFor(project.start, Math.max(item.es, item.ef - 1), project.weekend);
}
/** تاريخ يوم شغل قبل بداية المشروع (مؤشر سالب) — للفلوت السالب */
export function dateBefore(project: Project, workIndex: number): Date {
    let d = dateFor(project.start, 0, project.weekend);
    let n = -workIndex;
    for (let g = 0; n > 0 && g < 20000; g += 1) {
        d = new Date(d.getTime() - 86400000);
        if (isWorkday(d, project.weekend)) n -= 1;
    }
    return d;
}

export function itemLateStart(project: Project, item: { ls: number; lateStartISO?: string }): Date {
    if (item.lateStartISO) return new Date(item.lateStartISO + 'T00:00:00Z');
    if (item.ls < 0) return dateBefore(project, item.ls);
    return dateFor(project.start, item.ls, project.weekend);
}
export function itemLateFinish(project: Project, item: { ls: number; lf: number; lateEndISO?: string }): Date {
    if (item.lateEndISO) return new Date(item.lateEndISO + 'T00:00:00Z');
    return dateFor(project.start, Math.max(0, item.lf - 1), project.weekend);
}

export interface Schedule {
    items: Computed[];
    total: number;
    /** نقطة صفر محور التقويم (أول يوم شغل في المشروع) لما المشروع مستورد من بريمافيرا */
    calBaseISO?: string;
    /** طول المشروع بأيام تقويمية (نهاية غير شاملة) */
    calTotal?: number;
    cycle: boolean;
    cycleIds: string[];
    criticalIds: string[];
    /** بنود اتوصلت برابط مستنتج من ترتيب القسم (مش من المستخدم) */
    inferredLinkIds?: string[];
    /** عدد بنود المقايسة المخزّنة — من غير معلَم التسليم المولّد، عشان الأرقام المعروضة تطابق المقايسة */
    itemCount?: number;
    /** البند اللي تاريخ نهاية المشروع جاي منه فعلًا — الشاشة لازم تقول اسمه */
    endDriverId?: string;
    /** معلَم «تسليم المشروع» اللي بيتولد تلقائي لما فيه أكتر من نهاية مفتوحة */
    finishId?: string;
}

/** تجميع بنود الجانت في مراحل (نفس تقسيم شيتات المقايسة item.sec) مرتبة بأقرب بداية */
export interface GanttGroup { key: string; items: Computed[] }
export function ganttGroups(schedule: Schedule): GanttGroup[] {
    const groupMap = new Map<string, Computed[]>();
    schedule.items.forEach((item) => {
        const sub = item.sub && item.sub.trim();
        const key = sub || (item.sec && item.sec.trim()) || TRADE_LABEL[item.trade];
        const list = groupMap.get(key) || [];
        list.push(item);
        groupMap.set(key, list);
    });
    return Array.from(groupMap.entries())
        // ترتيب البنود جوه المرحلة = ترتيبها الأصلي في المقايسة عشان التسلسل (WBS) يطابق أكواد الملف ومتبقاش فيه لخبطة
        .map(([key, rows]) => ({ key, items: rows }))
        .sort((a, b) => Math.min(...a.items.map((item) => item.es)) - Math.min(...b.items.map((item) => item.es)));
}
/** ترقيم WBS زي برامج الجدولة: المرحلة «1.» والبنود جواها «1.1» «1.2» — مفاتيح المجموعات «g:الاسم» */
export function wbsOf(schedule: Schedule): Map<string, string> {
    const map = new Map<string, string>();
    ganttGroups(schedule).forEach((group, gi) => {
        map.set(`g:${group.key}`, `${gi + 1}.`);
        group.items.forEach((item, ii) => map.set(item.id, `${gi + 1}.${ii + 1}`));
    });
    return map;
}
/** لون مختلف لكل مرحلة في الجانت (بنود المرحلة كلها بلونها، والحرج أحمر) */
export const PHASE_COLORS = ['#4a90d9', '#9b7ede', '#f2a93b', '#3faf7a', '#e0709a', '#38b6c9', '#8d6e63', '#7c9a3f', '#d96459', '#5c6bc0'];
export function phaseColorOf(schedule: Schedule): Map<string, string> {
    const map = new Map<string, string>();
    ganttGroups(schedule).forEach((group, gi) => {
        const color = PHASE_COLORS[gi % PHASE_COLORS.length];
        group.items.forEach((item) => map.set(item.id, color));
        map.set(`g:${group.key}`, color);
    });
    return map;
}

// المسار الحرج الحقيقي: أطول سلسلة فعلية من البداية للنهاية (مش مجموع كل البنود الحرجة،
// لأن المسار ممكن يتفرّع لفرعين حرجين في نفس الوقت فالمجموع يطلع أكبر من مدة المشروع).
export function criticalPath(schedule: Schedule): { ids: string[]; days: number } {
    const items = schedule.items || [];
    if (!items.length) return { ids: [], days: 0 };
    const byId = new Map(items.map((item) => [item.id, item] as [string, Computed]));
    const total = schedule.total;
    const ends = items.filter((item) => item.critical && Math.round(item.ef) === Math.round(total));
    let cur: Computed | undefined = (ends.length ? ends : items.slice()).sort((a, b) => b.ef - a.ef || b.es - a.es)[0];
    const chain: Computed[] = [];
    let lagSum = 0;
    const seen = new Set<string>();
    while (cur && !seen.has(cur.id)) {
        seen.add(cur.id);
        chain.push(cur);
        let driver: Computed | undefined;
        let driverStart = -1;
        let driverLag = 0;
        (cur.preds || []).forEach((pred) => {
            const before = byId.get(pred.id);
            if (!before) return;
            const lag = pred.lag || 0;
            const start = pred.type === 'SS' ? before.es + lag
                : pred.type === 'FF' ? before.ef + lag - cur.dur
                    : pred.type === 'SF' ? before.es + lag - cur.dur
                        : before.ef + lag;
            if (start >= driverStart) { driverStart = start; driver = before; driverLag = lag; }
        });
        if (driver) lagSum += driverLag;
        cur = driver;
    }
    chain.reverse();
    // المعلَمان المولّدان تلقائيًا بيقفلوا الشبكة بس مش بنود في المسار المعروض
    const real = chain.filter((item) => item.id !== '__start' && item.id !== '__finish');
    // طول المسار = من بداية أول بند لنهاية آخر بند في السلسلة (بيتطابق مع مدة المشروع، حتى مع علاقات SS/FF والفواصل)
    const first = real[0];
    const last = real[real.length - 1];
    void lagSum;
    return { ids: real.map((item) => item.id), days: first && last ? Math.max(0, Math.round(last.ef - first.es)) : 0 };
}

/** وصف مدة المشروع: أيام عمل، ولو المشروع بتقاويم مختلفة نضيف الأيام التقويمية جنبها عشان مفيش رقم يتفهم غلط */
/** عدد أيام التقويم لمدة المشروع: من أول يوم لآخر يوم عمل شامل */
export function calendarDays(start: string, total: number, weekend: number[]): number {
    const s = Date.parse(start + 'T00:00:00Z');
    const e = dateFor(start, Math.max(0, Math.round(total) - 1), weekend).getTime();
    return Math.max(1, Math.round((e - s) / 86400000) + 1);
}

/** مدة المشروع بالنص: أيام العمل الأول وبعدها أيام التقويم جنبها دايمًا */
export function durText(project: Project, schedule: { total: number; calTotal?: number }): string {
    const w = Math.round(schedule.total);
    if (!(w > 0)) return '0 يوم عمل';
    const cal = Math.round(schedule.calTotal || calendarDays(project.start, w, project.weekend || []));
    // تقويم من غير راحة أسبوعية (7 أيام، زي مشاريع مستوردة بتقويمها): أيام العمل = أيام التقويم فعلًا، والجملة لازم تقول السبب
    if (!(project.weekend || []).length) return `${w} يوم عمل · تقويم 7 أيام (مفيش راحة أسبوعية)`;
    return cal > 0 ? `${w} يوم عمل · ${cal} يوم تقويمي` : `${w} يوم عمل`;
}

/** رقمين صريحين للمدة: أيام التقويم (الرقم الكبير) وأيام العمل اللي جواها — مصدر واحد لكل شاشة وكل تصدير */
export function durSplit(project: Project, schedule: { total: number; calTotal?: number }): { cal: number; work: number } {
    const work = Math.round(schedule.total);
    const cal = Math.max(work, Math.round(schedule.calTotal || calendarDays(project.start, work, project.weekend || [])));
    return { cal, work };
}

/** وصف مدة المشروع بكلام مفهوم: لو كل أيام التقويم شغل، ما نقولش «منها X يوم عمل» كأن فيه أيام مش شغل */
export function durNote(project: Project, schedule: { total: number; calTotal?: number }): string {
    const { cal, work } = durSplit(project, schedule);
    if (work <= 0) return 'مفيش مدة محسوبة';
    if (cal <= work) return `${work} يوم عمل — كل يوم في التقويم يوم عمل`;
    return `منها ${work} يوم عمل`;
}

export function durLabel(schedule: { total: number; calTotal?: number }): string {
    const w = Math.round(schedule.total);
    return schedule.calTotal && Math.round(schedule.calTotal) !== w ? `${w} يوم عمل · ${Math.round(schedule.calTotal)} يوم تقويمي` : `${w} يوم عمل`;
}

/** صف تعديل سعري على بند سابق («شرح البند السابق»، «علاوة على البند السابق»…) — مش نشاط بيتجدول. */
export function isAdjustmentName(name: string): boolean {
    // الاسم في المقايسات المصرية بيبدأ بالوحدة: «بالمتر المكعب علاوة على البند…»، «بالعدد شرح البند السابق…»
    // فبنشيل مقدمة الوحدة الأول، وبعدها بنشوف إذا كان صف تعديل سعري على بند سابق
    const raw = String(name || '').trim();
    const t = raw.replace(/^ب(?:ال)?(?:متر|عدد|مقطوعية|كيلو|طن|لتر)[^\s]*\s*[-–—:]?\s*/u, '').trim();
    // بعد شيل مقدمة الوحدة، أول 80 حرف كفاية للحكم — «علاوة على البند…» أو «شرح البند السابق…» أو «بند مرادف»
    const head = t.slice(0, 80);
    return /^(?:علاوة|شرح|إضافة|اضافة|إضافي|اضافي|كما\s+سبق|البند\s+السابق|بند\s+مرادف)/.test(t)
        || /(?:علاوة|شرح)\s+(?:على|علي|علی)\s+(?:البند|بند)/.test(head)
        || /(?:شرح|إضافة|اضافة)\s+(?:البند|بند)/.test(head)
        || /^بند\s+مرادف/.test(head);
}

export function compute(project: Project, constraints?: Record<string, number>): Schedule {
    const items = project.items;
    const byId = new Map(items.map((item) => [item.id, item] as [string, Item]));
    // صفوف التعديل السعري مالهاش مدة ومالهاش علاقات: بتفضل في المقايسة والتكلفة، بس مش أنشطة في الشبكة
    const adjust = new Set(items.filter((item) => isAdjustmentName(item.name)).map((item) => item.id));
    const dur = new Map(items.map((item) => [item.id, adjust.has(item.id) ? 0 : durationOf(item)] as [string, number]));
    const preds = new Map<string, Pred[]>();
    items.forEach((item) => {
        // مقترحات قاعدة التسلسل ('suggested') مش بتدخل حساب الجدول قبل اعتماد المهندس
        if (adjust.has(item.id)) { preds.set(item.id, []); return; }
        preds.set(item.id, (item.preds || []).filter((pred) => pred && pred.id !== item.id && byId.has(pred.id) && isActiveLink(pred) && !adjust.has(pred.id)));
    });

    // استنتاج الترتيب داخل القسم: البند اللي مش مربوط بسابق، ومش معلّم كبداية معتمدة، بيتوصل بالبند اللي قبله
    // في نفس القسم — مبدأ المقايسة المصرية إن البنود جوه القسم مرتبة بترتيب التنفيذ. الرابط بيتعلّم «مستنتج»
    // عشان المستخدم يعرف إن التطبيق استنتجه، ويقدر يغيّره من مراجعة العلاقات.
    const inferredIds: string[] = [];
    const importedCal = Array.isArray((project as unknown as { calendars?: unknown[] }).calendars) && ((project as unknown as { calendars?: unknown[] }).calendars as unknown[]).length > 0;
    const importedAsIs = !!(project as unknown as { importedAsIs?: boolean }).importedAsIs;
    if (!importedCal && !importedAsIs) {
        const lastInSec = new Map<string, string>();
        for (const item of items) {
            if (adjust.has(item.id)) continue;
            const sec = String(item.sec || '').trim();
            const cur = preds.get(item.id) || [];
            if (!cur.length && !(item.preds || []).length && !item.entry && sec && lastInSec.has(sec) && !(item.inferredRejected || []).includes(lastInSec.get(sec) as string)) {
                const prev = lastInSec.get(sec) as string;
                // ممنوع الاستنتاج يعمل حلقة: لو البند الحالي سابق للبند اللي قبله في الشبكة، منربطهمش
                const cycle = prev === item.id || reachesPred(items, prev, item.id);
                if (!cycle) {
                    preds.set(item.id, [{ id: prev, type: 'FS' as LinkType, lag: 0, src: 'rules' as const, reason: 'استنتاج ترتيب القسم: البند اللي قبله في نفس القسم', inferred: true, status: 'accepted' as const }]);
                    inferredIds.push(item.id);
                }
            }
            if (sec) lastInSec.set(sec, item.id);
        }
    }

    // Kahn topological order; whatever is left sits in a cycle and has its links dropped.
    const indegree = new Map<string, number>();
    items.forEach((item) => indegree.set(item.id, (preds.get(item.id) || []).length));
    const queue = items.filter((item) => (indegree.get(item.id) || 0) === 0).map((item) => item.id);
    const order: string[] = [];
    while (queue.length) {
        const id = queue.shift() as string;
        order.push(id);
        items.forEach((item) => {
            const list = preds.get(item.id) || [];
            const hits = list.filter((pred) => pred.id === id).length;
            if (hits > 0) {
                const value = (indegree.get(item.id) || 0) - hits;
                indegree.set(item.id, value);
                if (value === 0) queue.push(item.id);
            }
        });
    }
    const cycleIds = items.filter((item) => !order.includes(item.id)).map((item) => item.id);
    const cycle = cycleIds.length > 0;
    cycleIds.forEach((id) => {
        preds.set(id, []);
        order.push(id);
    });

    const es = new Map<string, number>();
    const ef = new Map<string, number>();
    order.forEach((id) => {
        const d = dur.get(id) as number;
        let start = Math.max(0, (byId.get(id) as Item).pin || 0, constraints?.[id] ?? 0);
        (preds.get(id) || []).forEach((pred) => {
            const pEs = es.get(pred.id) || 0;
            const pEf = ef.get(pred.id) || 0;
            const lag = pred.lag || 0;
            if (pred.type === 'SS') start = Math.max(start, pEs + lag);
            else if (pred.type === 'FF') start = Math.max(start, pEf + lag - d);
            // SF: نهاية اللاحق = بداية السابق + الفارق. الحدود هنا حصرية (ef = es + d وLS/FS بيقابلوا الحدود بالظبط)،
            // فالصح es(اللاحق) = es(السابق) + lag − d. الـ+1 القديم كان بيخلي اللاحق يتداخل يوم مع بداية السابق.
            else if (pred.type === 'SF') start = Math.max(start, pEs + lag - d);
            else start = Math.max(start, pEf + lag);
        });
        start = Math.min(Math.max(0, start), 20000);
        es.set(id, start);
        ef.set(id, start + d);
    });

    const total = items.reduce((max, item) => Math.max(max, ef.get(item.id) || 0), 0);
    const ls = new Map<string, number>();
    const lf = new Map<string, number>();
    order.slice().reverse().forEach((id) => {
        const d = dur.get(id) as number;
        let finish = total;
        items.forEach((other) => {
            (preds.get(other.id) || []).forEach((pred) => {
                if (pred.id !== id) return;
                const lag = pred.lag || 0;
                const oLs = ls.has(other.id) ? (ls.get(other.id) as number) : total;
                const oLf = lf.has(other.id) ? (lf.get(other.id) as number) : total;
                if (pred.type === 'SS') finish = Math.min(finish, oLs - lag + d);
                else if (pred.type === 'FF') finish = Math.min(finish, oLf - lag);
                else if (pred.type === 'SF') finish = Math.min(finish, oLf - lag + d);
                else finish = Math.min(finish, oLs - lag);
            });
        });
        lf.set(id, finish);
        ls.set(id, finish - d);
    });

    // صفوف التعديل السعري مالهاش زمن، فبنتحرك تاريخها على البند اللي قبلها عشان ما يطلعش نهاية قبل البداية
    const anchorEs = new Map<string, number>();
    const anchorEf = new Map<string, number>();
    const anchorLs = new Map<string, number>();
    const anchorLf = new Map<string, number>();
    {
        let lastEs = 0; let lastEf = 0; let lastLs = 0; let lastLf = 0;
        for (const item of items) {
            if (adjust.has(item.id)) { anchorEs.set(item.id, lastEs); anchorEf.set(item.id, lastEf); anchorLs.set(item.id, lastLs); anchorLf.set(item.id, lastLf); continue; }
            lastEs = es.get(item.id) || 0; lastEf = ef.get(item.id) || 0;
            lastLs = ls.get(item.id) || 0; lastLf = lf.get(item.id) || 0;
        }
    }
    const out: Computed[] = items.map((item) => {
        // صف التعديل بياخد مدة البند اللي بيشرحه — مش صفر مع امتداد أيام على التواريخ
        // صف التعديل السعري مش نشاط: مالوش مدة ومبيتحركش في الزمن — بيقف على بداية البند اللي بيشرحه
        const d = adjust.has(item.id) ? 0 : (dur.get(item.id) as number);
        const start = adjust.has(item.id) ? (anchorEs.get(item.id) || 0) : (es.get(item.id) || 0);
        const finish = adjust.has(item.id) ? ((anchorEs.get(item.id) || 0) + 1) : (ef.get(item.id) || 0);
        // شرط ثابت في المخرجات لكل صف: مدة أي نشاط 1 يوم على الأقل، والنهاية مبتقلش عن البداية أبدًا.
        // الشاشات كلها بتحسب تاريخ النهاية بـ(ef - 1)، فالحارس هنا بيغطي الجدول والبنود والجانت والتصدير مع بعض.
        // المشاريع المستوردة بتقاويم بند-بند (startISO/endISO) تواريخها من الملف ومبتتلمسش — الحارس للصفوف اللي بنحسبها
        const imported = importedCal;
        const durSafe = imported ? d : ((item.milestone || adjust.has(item.id)) ? 0 : Math.max(1, Math.round(d)));
        const finishSafe = imported ? finish : ((item.milestone || adjust.has(item.id)) ? start + 1 : Math.max(start + durSafe, Math.round(finish)));
        // صف التعديل بياخد سماحية البند اللي بيشرحه، مش سماحية محسوبة على صفر مدة
        const lateStart = adjust.has(item.id) ? (anchorLs.get(item.id) ?? 0) : (ls.get(item.id) || 0);
        const lateFinish = adjust.has(item.id) ? (anchorLf.get(item.id) ?? 0) : (lf.get(item.id) || 0);
        const tf = Math.max(0, Math.round(lateStart - start));
        return {
            ...item,
            // البند اللي اتوصل برابط مستنتج لازم يظهر بيه في الشاشة عشان المستخدم يشوف إن التطبيق استنتجه
            ...(inferredIds.includes(item.id) ? { preds: preds.get(item.id) || item.preds } : {}),
            dur: durSafe,
            es: start,
            ef: finishSafe,
            ls: lateStart,
            lf: lateFinish,
            tf,
            ff: 0,
            critical: tf === 0 && total > 0,
        };
    });

    const byIdOut = new Map(out.map((item) => [item.id, item] as [string, Computed]));
    out.forEach((item) => {
        let free = total - item.ef;
        out.forEach((other) => {
            (other.preds || []).forEach((pred) => {
                if (pred.id !== item.id) return;
                if (!isActiveLink(pred as { status?: string })) return; // المعلّق/المرفوض مش بيأثر على السماحية الحرة
                if (adjust.has(other.id)) return; // صف التعديل السعري مش نشاط لاحق
                const lag = pred.lag || 0;
                const candidate = pred.type === 'SS' ? other.es - lag - item.es
                    : pred.type === 'FF' ? other.ef - lag - item.ef
                        : pred.type === 'SF' ? other.ef - lag - item.es
                            : other.es - lag - item.ef;
                free = Math.min(free, candidate);
            });
        });
        item.ff = Math.max(0, Math.round(free));
    });

    const criticalIds = out.filter((item) => item.critical).sort((a, b) => a.es - b.es).map((item) => item.id);
    void byIdOut;
    // مين البند اللي بيحدد نهاية المشروع: أعلى نهاية بين البنود الحقيقية (مش صفوف التعديل)
    let endDriverId: string | undefined;
    {
        let best = -1;
        for (const item of out) {
            if (adjust.has(item.id) || item.milestone) continue;
            const finish = item.ef || 0;
            if (finish >= best && finish > 0) { best = finish; endDriverId = item.id; }
        }
    }
    // معلَم «بداية المشروع»: بيتولد تلقائي، وأي بند ملهوش سابق بيتربط بيه FS
    // عشان مفيش بند يبقى «سايب» في أول الشبكة من غير جذر واضح.
    let startId: string | undefined;
    if (!cycle && out.length) {
        const looseStarts = out.filter((it) => !adjust.has(it.id) && !it.milestone && (it.preds || []).length === 0);
        if (looseStarts.length) {
            startId = '__start';
            const base = looseStarts[0] as Computed;
            const at = 0;
            const startMs: Computed = {
                ...base, id: startId, code: '', name: 'بداية المشروع', milestone: true,
                dur: 0, es: at, ef: at + 1, ls: at, lf: at + 1, tf: 0, ff: 0, critical: true,
                preds: [], manual: 0, manualSet: true, prod: 0, qty: 0,
            };
            out.forEach((it, i) => {
                if (it.id === startId || adjust.has(it.id) || it.milestone) return;
                if ((it.preds || []).length) return;
                out[i] = { ...it, preds: [{ id: startId, type: 'FS' as LinkType, lag: 0, src: 'rules' as const, reason: 'ربط ببداية المشروع: البند ملهوش سابق', status: 'accepted' as const }] };
            });
            out.push(startMs);
        }
    }
    // معلَم «تسليم المشروع»: بيتولد تلقائي عشان النهاية تبقى أقصى نهاية فعلية لكل الأنشطة،
    // مش صدفة بند واحد سايب من غير لاحق. ده التغيير التلقائي الوحيد في الربط.
    let finishId: string | undefined;
    if (!cycle && out.length) {
        const hasSucc = new Set<string>();
        // صفوف التعديل السعري مش أنشطة في الشبكة، فسابقها المعلن مش بيعتبر لاحق حقيقي لأي بند
        // (كانت بتخلي بند 7 يبان «ليه لاحق» وهو مش متوصل بأي نشاط)
        out.forEach((item) => { if (adjust.has(item.id)) return; (item.preds || []).forEach((pred) => { if (pred && pred.id) hasSucc.add(pred.id); }); });
        const openEnds = out.filter((item) => !adjust.has(item.id) && !item.milestone && !hasSucc.has(item.id));
        if (openEnds.length >= 1) {
            finishId = '__finish';
            // المعلَم على حد نهاية المشروع: بدايته = نهايته، وef = es + 1 عشان كل الشاشات اللي بتحسب
            // تاريخ النهاية بـ(ef - 1) تطلع نفس اليوم مش اليوم اللي قبله
            const at = Math.max(0, Math.round(total) - 1);
            const milestone: Computed = {
                ...(openEnds[0] as Computed),
                id: finishId,
                code: '',
                name: 'تسليم المشروع',
                milestone: true,
                dur: 0,
                es: at,
                ef: at + 1,
                ls: at,
                lf: at + 1,
                tf: 0,
                ff: 0,
                critical: true,
                preds: openEnds.map((item) => ({ id: item.id, type: 'FS' as LinkType, lag: 0 })),
                manual: 0,
                manualSet: true,
                prod: 0,
                qty: 0,
            };
            out.push(milestone);
        }
    }
    return { items: out, total, cycle, cycleIds, criticalIds, endDriverId, finishId, inferredLinkIds: inferredIds, itemCount: items.length };
}

const DAY_NAMES = ['الأحد', 'الاتنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

let HOLIDAYS = new Set<string>();
let HOL_VER = 0;
let HOL_SIG = '';
export function setHolidays(list: string[] | undefined): void {
    const sig = (list || []).slice().sort().join(',');
    if (sig !== HOL_SIG) { HOL_SIG = sig; HOL_VER += 1; }
    HOLIDAYS = new Set(list || []);
}

function isWorkday(date: Date, weekend: number[]): boolean {
    return weekend.indexOf(date.getUTCDay()) === -1 && !HOLIDAYS.has(date.toISOString().slice(0, 10));
}

function parseStart(start: string): Date {
    const parts = (start || '2026-12-06').split('-').map(Number);
    return new Date(Date.UTC(parts[0] || 2026, (parts[1] || 12) - 1, parts[2] || 6));
}

// كاش أيام الشغل: dateFor بقت O(1) بدل ما تمشي يوم بيوم لكل استدعاء (400 بند كانت بتاخد ثواني)
const dfCache = new Map<string, { times: number[]; next: number }>();
export function dateFor(start: string, workIndex: number, weekend: number[]): Date {
    if (weekend.length >= 7) return dateForSlow(start, workIndex, weekend);
    const key = `${HOL_VER}|${start}|${weekend.join(',')}`;
    let c = dfCache.get(key);
    if (!c) {
        if (dfCache.size > 40) dfCache.clear();
        const cursor = parseStart(start);
        let guard = 0;
        while (!isWorkday(cursor, weekend) && guard < 90) { cursor.setUTCDate(cursor.getUTCDate() + 1); guard += 1; }
        c = { times: [cursor.getTime()], next: cursor.getTime() };
        dfCache.set(key, c);
    }
    const need = workIndex > 0 ? Math.ceil(workIndex) : 0;
    if (need > 200000) return dateForSlow(start, workIndex, weekend);
    if (c.times.length <= need) {
        const cursor = new Date(c.next);
        let guard = 0;
        while (c.times.length <= need && guard < 2000000) {
            cursor.setUTCDate(cursor.getUTCDate() + 1);
            if (isWorkday(cursor, weekend)) c.times.push(cursor.getTime());
            guard += 1;
        }
        c.next = cursor.getTime();
    }
    return new Date(c.times[Math.min(need, c.times.length - 1)]);
}
function dateForSlow(start: string, workIndex: number, weekend: number[]): Date {
    const cursor = parseStart(start);
    let guard = 0;
    while (!isWorkday(cursor, weekend) && guard < 90) {
        cursor.setUTCDate(cursor.getUTCDate() + 1);
        guard += 1;
    }
    let counted = 0;
    // السقف بيتحسب من عدد أيام العمل المطلوب (أسبوع كامل لكل يوم شغل في أسوأ حالة) — مفيش سقف ثابت بيقص التاريخ
    const cap = Math.max(400, Math.floor(Math.max(0, workIndex)) * 7 + 400);
    while (counted < workIndex && guard < cap) {
        cursor.setUTCDate(cursor.getUTCDate() + 1);
        if (isWorkday(cursor, weekend)) counted += 1;
        guard += 1;
    }
    return cursor;
}

// Working-day index of a calendar date; negative when it falls before the project start.
// كل تواريخ أيام الشغل من أول المشروع في مسار واحد (بدل استدعاء dateFor لكل يوم)
export function workdayCalendar(start: string, weekend: number[], total: number): string[] {
    const out: string[] = [];
    const cursor = parseStart(start);
    let guard = 0;
    while (!isWorkday(cursor, weekend) && guard < 90) { cursor.setUTCDate(cursor.getUTCDate() + 1); guard += 1; }
    while (out.length < total && guard < 400000) {
        if (isWorkday(cursor, weekend)) out.push(fmtISO(cursor));
        cursor.setUTCDate(cursor.getUTCDate() + 1);
        guard += 1;
    }
    const last = out[out.length - 1] || fmtISO(cursor);
    while (out.length < total) out.push(last);
    return out;
}

export function workIndexFor(start: string, dateISO: string, weekend: number[]): number {
    const target = parseStart(dateISO);
    const cursor = parseStart(start);
    if (target.getTime() < cursor.getTime()) return -1;
    let index = -1;
    let guard = 0;
    while (cursor.getTime() <= target.getTime() && guard < 200000) {
        if (isWorkday(cursor, weekend)) index += 1;
        cursor.setUTCDate(cursor.getUTCDate() + 1);
        guard += 1;
    }
    return index;
}

export function fmtShort(date: Date): string {
    return `${date.getUTCDate()}/${date.getUTCMonth() + 1}`;
}

export function fmtDate(date: Date): string {
    const day = `${date.getUTCDate()}`.padStart(2, '0');
    const month = `${date.getUTCMonth() + 1}`.padStart(2, '0');
    return `${day}/${month}/${date.getUTCFullYear()}`;
}

export const MONTH_SHORT = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

export function fmtMonth(date: Date): string {
    return `${MONTH_SHORT[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

export function fmtFull(date: Date): string {
    return `${DAY_NAMES[date.getUTCDay()]} ${`${date.getUTCDate()}`.padStart(2, '0')}/${`${date.getUTCMonth() + 1}`.padStart(2, '0')}/${date.getUTCFullYear()}`;
}

export function fmtISO(date: Date): string {
    const month = `${date.getUTCMonth() + 1}`.padStart(2, '0');
    const day = `${date.getUTCDate()}`.padStart(2, '0');
    return `${date.getUTCFullYear()}-${month}-${day}`;
}

export function weekendLabel(weekend: number[]): string {
    const set = weekend.slice().sort().join(',');
    if (set === '5,6') return 'الجمعة والسبت';
    if (set === '5') return 'الجمعة';
    if (set === '0,6') return 'السبت والأحد';
    if (!weekend.length) return 'من غير راحة أسبوعية';
    return weekend.map((day) => DAY_NAMES[day]).join(' و');
}

function csvCell(value: string): string {
    // حماية من حقن الصيغ: أي خلية تبدأ بعلامة صيغة تتسبق بعلامة تنصيص عشان الإكسل يقراها كنص
    const t = `${value}`;
    const safe = /^[\t\r ]*[=+\-@]/.test(t) ? `'${t}` : t;
    return `"${safe.replace(/"/g, '""')}"`;
}

export function csvFor(schedule: Schedule, project: Project): string {
    const rows: string[] = [[
        'الرمز', 'البند', 'النشاط', 'الوحدة', 'الكمية', 'المدة (يوم)', 'أبكر بداية ES', 'أبكر نهاية EF', 'أخر بداية LS', 'أخر نهاية LF',
        'السماحية الكلية', 'السماحية الحرة (الفلوت الحر)', 'حرج Critical', 'البداية', 'النهاية', 'السوابق',
    ].join(',')];
    const byId = new Map(schedule.items.map((item) => [item.id, item] as [string, Computed]));
    const stored = new Set(project.items.map((item) => item.id));
    schedule.items.filter((item) => stored.has(item.id)).forEach((item) => {
        const startDate = dateFor(project.start, item.es, project.weekend);
        const endDate = dateFor(project.start, Math.max(item.es, item.ef - 1), project.weekend);
        // النوع واللاج من كائن الرابط نفسه، مش من البند المحسوب (كان بيطلع undefined ويفقد اللاج)
        const preds = (item.preds || [])
            .filter((pred) => byId.has(pred.id) && isActiveLink(pred) && !String(pred.id).startsWith('__'))
            .map((pred) => { const c = byId.get(pred.id) as Computed; return `${c.code || c.name} (${pred.type || 'FS'}${pred.lag ? `${pred.lag > 0 ? '+' : ''}${pred.lag}` : ''}${pred.inferred ? ' مستنتج' : ''})`; })
            .join(' + ');
        rows.push([
            item.code, item.name, TRADE_SHORT[item.trade], item.unit, `${item.qty}`, `${item.dur}`,
            `${item.es}`, `${item.ef}`, `${item.ls}`, `${item.lf}`, `${item.tf}`, `${item.ff}`,
            item.critical ? 'نعم' : 'لا',
            `${startDate.getUTCDate()}/${startDate.getUTCMonth() + 1}/${startDate.getUTCFullYear()}`,
            `${endDate.getUTCDate()}/${endDate.getUTCMonth() + 1}/${endDate.getUTCFullYear()}`,
            preds,
        ].map(csvCell).join(','));
    });
    return rows.join('\n');
}

export function jsonFor(project: Project, schedule: Schedule): string {
    const stored = new Set(project.items.map((item) => item.id));
    const rows = schedule.items.filter((item) => stored.has(item.id));
    return JSON.stringify({
        project: { start: project.start, weekend: project.weekend, whatIf: project.whatIf },
        totals: { days: schedule.total, activities: rows.length, critical: schedule.criticalIds.length },
        activities: rows.map((item) => ({
            code: item.code,
            name: item.name,
            trade: item.trade,
            unit: item.unit,
            qty: item.qty,
            crew: item.crew,
            productivity: item.prod,
            duration: item.dur,
            es: item.es,
            ef: item.ef,
            ls: item.ls,
            lf: item.lf,
            totalFloat: item.tf,
            freeFloat: item.ff,
            critical: item.critical,
            predecessors: (item.preds || []).map((pred) => ({ code: (schedule.items.find((other) => other.id === pred.id) || {}).code || pred.id, type: pred.type, lag: pred.lag })),
        })),
    }, null, 2);
}

// ---- BOQ paste parser -------------------------------------------------------
const UNIT_ALIASES: { unit: string; words: string[] }[] = [
    { unit: 'م3', words: ['م3', 'م³', 'm3', 'متر مكعب', 'مكعب'] },
    { unit: 'م2', words: ['م2', 'م²', 'm2', 'متر مسطح', 'مسطح'] },
    { unit: 'م.ط', words: ['م.ط', 'م ط', 'م', 'متر', 'م.ل', 'متر طولي', 'طولى', 'ml', 'م.طولى'] },
    { unit: 'طن', words: ['طن', 'ton'] },
    { unit: 'عدد', words: ['عدد', 'no', 'pc', 'قطعة', 'وحدات'] },
];

// مطابقة صارمة: كلمة واحدة ضعيفة (زي «اختبار») ماتكفيش — لازم كلمتين على الأقل،
// أو بند من كلمة واحدة تطابق كلمة مميزة في اسم النموذج.
export function normFor(name: string): Norm | null {
    let best: Norm | null = null;
    let score = 0;
    // كلمات حشو («اعمال/بند/توريد») كانت بتخلي «اعمال الحفر» مالوش نموذج فيقع على التقدير العام بالوحدة
    const GENERIC = new Set(['اعمال', 'أعمال', 'إعمال', 'عمل', 'بند', 'بنود', 'توريد', 'جميع', 'كامل', 'كاملة']);
    const words = name.split(/[\s,()/\\-]+/).map((word) => word.replace(/^(وال|فال|بال|كال|لل|ال|و)/, '')).filter((word) => word.length > 2 && word !== 'أسفل' && word !== 'اسفل' && !GENERIC.has(word));
    if (!words.length) return null;
    // معدلات موثقة من قاعدة المعرفة المنظمة src/kb/productivity.ts (مراجعة Noor، خبرة سوق مصر 2024-2026، حالتها «راجعها خبير»)
    {
        const h = name.slice(0, 90);
        for (const rule of PROD_RULES) {
            if (rule.status !== 'active') continue;
            const text = rule.scope === 'name' ? name : h;
            if (rule.match.test(text) && !(rule.not && rule.not.test(text))) return rule.norm;
        }
    }
    // الكشافات ووحدات الإضاءة ليها نموذج مخصوص (g9): كلمة «تركيب» مع «الغاز» في الوصف كانت بتخطفها لنموذج الكمبروسور
    if (/كشاف|كشافات|سبوت|لمب(ة|ات)/.test(name)) { const lamp = NORMS.find((n) => n.id === 'g9'); if (lamp) return lamp; }
    NORMS.forEach((norm) => {
        let hits = 0;
        words.forEach((word) => {
            if (norm.name.includes(word)) hits += 1;
        });
        if (hits > score) {
            score = hits;
            best = norm;
        }
    });
    if (score >= 2) return best;
    if (score === 1 && words.length === 1 && words[0].length >= 3) return best;
    return null;
}

// إنتاجية مبدئية بالوحدة لما مفيش نموذج مطابق (متوسط طقم واحد في مصر) — بتتعلّم «تقدير مبدئي»
export const DEFAULT_PROD_BY_UNIT: Record<string, number> = { 'م3': 25, 'م2': 20, 'م.ط': 30, 'طن': 2, 'عدد': 4 };

// بنود من غير نموذج مطابق: نزوّد الأطقم لحد 6 عشان الكميات الكبيرة ماتطلعش مدد غير منطقية (أكتر من ~30 يوم)
function estCrew(qty: number, unit: string, prod: number): number {
    const days = qty / Math.max(0.0001, prod);
    return days > 30 ? Math.min(6, Math.ceil(days / 30)) : 1;
}

export interface ParseResult { items: Item[]; matched: number; unmatched: number; unresolved: string[]; zeroProd: number; zeroCrew: number; lump: number }

export function parseBOQ(text: string): ParseResult {
    const earlyUnresolved: string[] = [];
    const splitCsv = (line: string): string[] => {
        const out: string[] = []; let cur = ''; let quoted = false;
        for (let i = 0; i < line.length; i += 1) {
            const ch = line[i];
            if (quoted) { if (ch === '"') { if (line[i + 1] === '"') { cur += '"'; i += 1; } else quoted = false; } else cur += ch; }
            else if (ch === '"') quoted = true;
            else if (ch === ',') { out.push(cur); cur = ''; }
            else cur += ch;
        }
        out.push(cur); return out;
    };
    const drafts: { item: Item; predsTag?: string; hasQty: boolean; hadNorm: boolean; veto: boolean; qtyBad?: boolean; raw: string; zeroProd?: boolean; zeroCrew?: boolean; lump?: boolean }[] = [];
    let counter = 0;
    text.split(/\r?\n/).forEach((line) => {
        const raw = line.trim();
        if (!raw) return;
        if (raw.length < 3) { earlyUnresolved.push(raw); return; }
        let cells = raw.split('\t');
        if (cells.length < 2 && raw.includes(',')) cells = splitCsv(raw);
        if (cells.length < 2) cells = raw.split(/\s{2,}/);
        if (cells.length < 2) cells = raw.split(/\s+-\s+|\s+–\s+/);
        cells = cells.map((cell) => cell.trim()).filter(Boolean);
        if (!cells.length) return;
        if (cells.length < 2) {
            // سطر واحد بمسافات عادية: نفصل الكلمات، والرقم والوحدة يتعرفوا في أي مكان
            const words = cells[0].split(/\s+/);
            const isNum = (w: string) => /^[\d.,٬]+$/.test(w);
            const isUnit = (w: string) => UNIT_ALIASES.some((entry) => entry.words.some((word) => w === word || w.toLowerCase() === word));
            const numAt = words.findIndex(isNum);
            const unitAt = words.findIndex(isUnit);
            if (numAt >= 0 || unitAt >= 0) {
                const name = words.filter((_, at) => at !== numAt && at !== unitAt).join(' ');
                cells = [name, numAt >= 0 ? words[numAt] : '', unitAt >= 0 ? words[unitAt] : ''].filter(Boolean);
            }
        }

        let qty = 0;
        let unit = '';
        const rest: string[] = [];
        let rate = 0;
        let fileCode = '';
        let secHint = '';
        let subHint = '';
        let qtyBadTag = false;
        let crewTagV = 0;
        let zeroCrewSeen = false;
        let lumpSeen = false;
        let zeroProdSeen = false;
        let prodTagV = 0;
        let stageTagV = 0;
        let predsTag = '';
        let unitRawTag = '';
        const hasRateTag = cells.some((cell) => /^#rate=/.test(cell));
        const hasQtyBadTag = cells.some((cell) => /^#qtybad=1$/.test(cell));
        const numericCells: number[] = [];
        cells.forEach((cell) => {
            const secTag = /^#sec=(.*)$/.exec(cell);
            if (secTag) { secHint = secTag[1]; return; }
            const subTag = /^#sub=(.*)$/.exec(cell);
            if (subTag) { subHint = subTag[1]; return; }
            if (/^#qtybad=1$/.test(cell)) { qtyBadTag = true; return; }
            const unitRawM = /^#unitraw=(.+)$/.exec(cell);
            if (unitRawM) { unitRawTag = unitRawM[1]; return; }
            const codeTag = /^#code=(.+)$/.exec(cell);
            if (codeTag) { fileCode = codeTag[1]; return; }
            const rateTag = /^#rate=([\d.]+)$/.exec(cell);
            if (rateTag) { rate = Number(rateTag[1]); return; }
            if (/^#lump=1$/.test(cell)) { lumpSeen = true; return; }
            const crewTag = /^#crew=([\d.]+)$/.exec(cell);
            if (crewTag) { crewTagV = Number(crewTag[1]); if (!(crewTagV > 0)) zeroCrewSeen = true; return; }
            const prodTag = /^#prod=([\d.]+)$/.exec(cell);
            if (prodTag) { prodTagV = Number(prodTag[1]); if (!(prodTagV > 0)) zeroProdSeen = true; return; }
            const stageTag = /^#stage=(\d+)$/.exec(cell);
            if (stageTag) { stageTagV = Number(stageTag[1]); return; }
            const predsTagM = /^#preds=(.+)$/.exec(cell);
            if (predsTagM) { predsTag = predsTagM[1]; return; }
            const numeric = Number(cell.replace(/[,٬\s]/g, ''));
            if (qty && !rate && Number.isFinite(numeric) && numeric > 0 && /^[\d.,٬\s]+$/.test(cell)) { rate = numeric; return; }
            if (!qty && Number.isFinite(numeric) && (numeric > 0 || (numeric === 0 && (hasRateTag || hasQtyBadTag))) && /^[\d.,٬\s]+$/.test(cell)) {
                qty = numeric;
                numericCells.push(numeric);
                return;
            }
            const unitHit = UNIT_ALIASES.find((entry) => entry.words.some((word) => cell === word || cell.toLowerCase() === word));
            if (!unit && unitHit) {
                unit = unitHit.unit;
                return;
            }
            rest.push(cell);
        });
        // حماية من البند الوهمي: رقم وحيد شكله سنة (1900-2100) في سطر مفيهوش وحدة = تاريخ/عنوان مش كمية
        let veto = false;
        if (qty >= 1900 && qty <= 2100 && !unit && !rate && numericCells.length === 1) { qty = 0; veto = true; }
        const name = rest.join(' ').replace(/\s+/g, ' ').trim();
        if (!name) { earlyUnresolved.push(raw); return; }
        const norm = normFor(name);
        const trade = guessTrade(name) || (norm ? norm.trade : (secHint ? guessTrade(secHint) : null) || 'civil');
        counter += 1;
        drafts.push({ raw, predsTag, hasQty: qty > 0, hadNorm: !!norm, veto, qtyBad: qtyBadTag, zeroProd: zeroProdSeen, zeroCrew: zeroCrewSeen, lump: lumpSeen, item: {
            id: `p${Date.now().toString(36)}${counter}`,
            code: fileCode || `${TRADE_SHORT[trade].slice(0, 2)}-${counter}`,
            trade,
            name,
            unit: unit || (norm ? norm.unit : 'م2'),
            ...(!unit ? { unitEst: true } : {}),
            ...(unitRawTag ? { unitRaw: unitRawTag } : {}),
            qty: qty > 0 ? qty : 0,
            crew: crewTagV > 0 ? crewTagV : (norm ? norm.crew : estCrew(qty || 1, unit || 'م2', DEFAULT_PROD_BY_UNIT[unit] || 10)),
            prod: prodTagV > 0 ? prodTagV : (norm ? norm.prod : (DEFAULT_PROD_BY_UNIT[unit] || 10)),
            ...(norm || prodTagV > 0 ? {} : { prodSrc: 'est' as const }),
            stage: stageTagV > 0 ? stageTagV : guessStage(name, trade),
            manual: 0,
            pin: 0,
            preds: [],
            ...(rate > 0 ? { rate, rateSrc: 'file' as const } : {}),
            ...(secHint ? { sec: secHint } : {}),
            ...(subHint ? { sub: subHint } : {}),
        } });
    });
    // سطر مالوش كمية ولا سعر ولا علامة كمية تالفة = سطر مش مفهوم (عنوان/ملحوظة/زبالة)،
    // مايتحوّلش لبند بكمية مخترعة — بيظهر في «سطور مش هتتضاف» قبل الاستيراد.
    const items: Item[] = [];
    const unresolved: string[] = [...earlyUnresolved];
    let matched = 0;
    let unmatched = 0;
    let zeroProd = 0;
    let zeroCrew = 0;
    let lump = 0;
    drafts.forEach((draft) => {
        if (draft.veto) { unresolved.push(draft.raw); return; }
        const keep = draft.hasQty || (draft.item.rate || 0) > 0 || draft.qtyBad;
        if (!keep) { unresolved.push(draft.raw); return; }
        // «نفس مواصفات البند السابق...» بند تابع: بيرث المرحلة والتخصص من البند اللي قبله مش من كلمات وصفه
        const prev = items[items.length - 1];
        if (prev && /^(بال\S+\s*[-–:]?\s*)?(نفس\s+مواصفات\s+البند\s+السابق|تعلية\s+(فى|في)\s+البند\s+السابق)/.test(draft.item.name)) {
            draft.item.stage = prev.stage; draft.item.trade = prev.trade;
        }
        items.push(draft.item);
        if (draft.zeroProd) zeroProd += 1;
        if (draft.zeroCrew) zeroCrew += 1;
        if (draft.lump) lump += 1;
        if (draft.hadNorm) matched += 1; else unmatched += 1;
    });
    // عمود السوابق من الملف: أكواد بنود (+ نوع وفارق اختياري) بتتحول لعلاقات حقيقية بدل إعادة توليد الشبكة
    {
        const byCode = new Map(items.map((it) => [it.code, it]));
        drafts.forEach((draft) => {
            const tag = (draft as { predsTag?: string }).predsTag;
            if (!tag || !items.includes(draft.item)) return;
            tag.split(/[,،;]/).map((x) => x.trim()).filter(Boolean).forEach((part) => {
                const m = /^([A-Za-z0-9\-_]+)(?:\s+(FS|SS|FF|SF)([+-]?\d+)?)?$/i.exec(part);
                if (!m) return;
                const target = byCode.get(m[1]);
                if (!target || target.id === draft.item.id) return;
                const type = (m[2] ? m[2].toUpperCase() : 'FS') as LinkType;
                if (draft.item.preds.some((q) => q.id === target.id && q.type === type)) return;
                draft.item.preds.push({ id: target.id, type, lag: m[3] ? Number(m[3]) : 0, reason: 'من عمود السوابق في ملف الاستيراد' });
            });
        });
    }
    return { items, matched, unmatched, unresolved, zeroProd, zeroCrew, lump };
}

/** اضمن إن أكواد البنود الجديدة مبتتكررش مع الموجود (الاستيراد بيبدأ العد من 1 كل مرة) */
export function uniqueCodes(existing: Item[], incoming: Item[]): Item[] {
    const used = new Set(existing.map((item) => item.code).filter(Boolean));
    return incoming.map((item) => {
        let code = item.code;
        if (code && !used.has(code)) { used.add(code); return item; }
        if (!code) return item;
        const prefix = code.split('-')[0];
        let n = 1;
        while (used.has(`${prefix}-${n}`)) n += 1;
        code = `${prefix}-${n}`;
        used.add(code);
        return { ...item, code };
    });
}

function makeSample(): Project {
    const raw: Omit<Item, 'preds' | 'manual' | 'pin'>[] = [
        { id: 'c1', code: 'C01', entry: true, trade: 'civil', name: 'حفر الأساسات', unit: 'م3', qty: 850, crew: 2, prod: 80, stage: 1 },
        { id: 'c2', code: 'C02', trade: 'civil', name: 'خرسانة عادية (نظافة) للقواعد', unit: 'م3', qty: 45, crew: 1, prod: 30, stage: 2 },
        { id: 'c3', code: 'C03', trade: 'civil', name: 'حديد تسليح القواعد واللبشة', unit: 'طن', qty: 18, crew: 1, prod: 2.5, stage: 3 },
        { id: 'c4', code: 'C04', trade: 'civil', name: 'خرسانة مسلحة للقواعد', unit: 'م3', qty: 120, crew: 1, prod: 20, stage: 4 },
        { id: 'c8', code: 'C05', trade: 'civil', name: 'عزل الأساسات والقواعد', unit: 'م2', qty: 520, crew: 2, prod: 60, stage: 5 },
        { id: 'c5', code: 'C06', trade: 'civil', name: 'خرسانة مسلحة الأعمدة', unit: 'م3', qty: 55, crew: 1, prod: 12, stage: 6 },
        { id: 'c6', code: 'C07', trade: 'civil', name: 'خرسانة مسلحة الأسقف والبلاطات', unit: 'م3', qty: 150, crew: 2, prod: 15, stage: 7 },
        { id: 'c7', code: 'C08', trade: 'civil', name: 'مباني الطوب للحوائط', unit: 'م2', qty: 1450, crew: 3, prod: 20, stage: 8 },
        { id: 'a1', code: 'A01', trade: 'arch', name: 'محارة الحوائط والأسقف', unit: 'م2', qty: 2600, crew: 3, prod: 30, stage: 9 },
        { id: 'a2', code: 'A02', trade: 'arch', name: 'بلاط الأرضيات', unit: 'م2', qty: 480, crew: 2, prod: 14, stage: 10 },
        { id: 'a3', code: 'A03', trade: 'arch', name: 'سيراميك حوائط الحمامات والمطابخ', unit: 'م2', qty: 260, crew: 2, prod: 12, stage: 10 },
        { id: 'a4', code: 'A04', trade: 'arch', name: 'أعمال الجبس والأسقف المعلقة', unit: 'م2', qty: 420, crew: 2, prod: 16, stage: 10 },
        { id: 'a5', code: 'A05', trade: 'arch', name: 'نجارة الأبواب', unit: 'عدد', qty: 34, crew: 2, prod: 4, stage: 8 },
        { id: 'a6', code: 'A06', trade: 'arch', name: 'الألومنيوم والشبابيك', unit: 'عدد', qty: 42, crew: 2, prod: 3, stage: 8 },
        { id: 'a7', code: 'A07', trade: 'arch', name: 'دهانات (معجون ووجهين)', unit: 'م2', qty: 2400, crew: 3, prod: 45, stage: 11 },
        { id: 'p1', code: 'P01', trade: 'plumbing', name: 'تمديدات مواسير التغذية والصرف', unit: 'م.ط', qty: 780, crew: 2, prod: 40, stage: 7 },
        { id: 'p2', code: 'P02', trade: 'plumbing', name: 'خزانات وسخانات', unit: 'عدد', qty: 6, crew: 1, prod: 3, stage: 9 },
        { id: 'p3', code: 'P03', trade: 'plumbing', name: 'الأطقم الصحية والخلاطات', unit: 'عدد', qty: 22, crew: 2, prod: 2, stage: 13 },
        { id: 'p4', code: 'P04', trade: 'plumbing', name: 'اختبار الشبكة والتسليم', unit: 'عدد', qty: 1, crew: 1, prod: 1, stage: 14 },
        { id: 'e1', code: 'E01', trade: 'electrical', name: 'مواسير وعلب الكهرباء', unit: 'م.ط', qty: 1200, crew: 2, prod: 45, stage: 7 },
        { id: 'e2', code: 'E02', trade: 'electrical', name: 'أسلاك وكابلات', unit: 'م.ط', qty: 1800, crew: 2, prod: 60, stage: 10 },
        { id: 'e3', code: 'E03', trade: 'electrical', name: 'لوحات الكهرباء', unit: 'عدد', qty: 8, crew: 1, prod: 2, stage: 11 },
        { id: 'e4', code: 'E04', trade: 'electrical', name: 'نقاط الإنارة والمفاتيح', unit: 'عدد', qty: 190, crew: 2, prod: 12, stage: 13 },
    ];
    const SAMPLE_RATES: Record<string, number> = { 'م3': 2500, 'م2': 250, 'م.ط': 120, 'طن': 38000, 'عدد': 1800 };
    // أسعار الديمو جاية من قاعدة الأسعار — بنوسمها بمصدرها الحقيقي، فبتتحسب تقديري وبتوري ميزة المصدر بدل ما تخبيها
    // The demo is a published example, not new input for the automatic linker.
    // Working-day lags here are demo assumptions for concrete curing before follow-on work.
    const chain: Record<string, readonly (readonly [string, number?])[]> = {
        c1: [], c2: [['c1']], c3: [['c2']], c4: [['c3']],
        c8: [['c4', 3]], c5: [['c4', 7], ['c2']], c6: [['c5', 7]], c7: [['c6', 7]],
        p1: [['c7']], e1: [['c7']], a1: [['p1'], ['e1']],
        a2: [['a1'], ['c8']], a3: [['a1'], ['c8']], a4: [['a1']],
        a5: [['a2']], a6: [['a2']], e2: [['a1'], ['e1']], e3: [['e2']],
        a7: [['a2'], ['a3'], ['a4'], ['e2']], p2: [['p1'], ['a3']],
        p3: [['p1'], ['a2'], ['a3'], ['a7']], e4: [['e3'], ['a7']],
        p4: [['p2'], ['p3'], ['e4'], ['a5'], ['a6']],
    };
    const finishStage: Record<string, number> = { p1: 9, e1: 9, a1: 10, a2: 11, a3: 11, a4: 11, a5: 12, a6: 12, e2: 11, e3: 12, a7: 12, p2: 13 };
    const items: Item[] = raw.map((item) => ({
        ...item, stage: finishStage[item.id] ?? item.stage, manual: 0, pin: 0,
        preds: chain[item.id].map(([id, lag = 0]) => ({ id, type: 'FS', lag, src: 'demo' as const, reason: 'تسلسل المشروع التجريبي', status: 'accepted' })),
        // أسعار المثال مكتوبة في الكود مش جاية من قاعدة الأسعار — لازم تتوسم بإنها تقديرية
        // بدل ما تقول «من قاعدة أسعارك» والقاعدة فاضية على الجهاز.
        rate: SAMPLE_RATES[item.unit] || 0, rateSrc: 'ai' as const,
    }));
    // الديمو لازم يوري ميزة المقترحات من أول دخول: مقترحات غير معتمدة (مش داخلة حساب الجدول)
    const demoSuggest: Record<string, string> = { a6: 'c8', a7: 'e3', e4: 'a4', p4: 'e3' };
    const withSuggest: Item[] = items.map((it) => {
        const from = demoSuggest[it.id];
        if (!from) return it;
        if ((it.preds || []).some((p) => p.id === from)) return it;
        return { ...it, preds: [...(it.preds || []), { id: from, type: 'FS' as LinkType, lag: 0, src: 'kb' as const, status: 'suggested' as const, conf: 'low' as const, ruleRef: 'RANK', reason: 'قاعدة التسلسل: النمط ده اتكرر في 14 مشروع منفذ — محتاج اعتمادك' }] };
    });
    // Freeze the demo calendar. Updates to the shared holiday pack must not move this example.
    const holidays = ['2027-01-07', '2027-01-25', '2027-03-09', '2027-03-10', '2027-03-11', '2027-04-25', '2027-05-01', '2027-05-03', '2027-05-15', '2027-05-16', '2027-05-17', '2027-05-18', '2027-06-06', '2027-06-30', '2027-07-23', '2027-08-14', '2027-10-06'];
    // الديمو بيبدأ في المستقبل عشان مايقراش كإنه متأخر — التاريخ ثابت مع الـseed عشان المثال مايتغيّرش
    return { demoSeed: DEMO_SEED, start: '2027-01-03', weekend: [5, 6], items: withSuggest, whatIf: null, rulesV: RULES_VERSION, holidays, holidayPack: { on: false, off: [], opt: [] } };
}

export const DEMO_SEED = 'demo-2026-12-v2';
export const SAMPLE: Project = makeSample();

export function emptyProject(): Project {
    return { start: '2026-12-06', weekend: [5, 6], items: [], whatIf: null, rulesV: RULES_VERSION };
}

// تقدير بالقواعد الهندسية (بدون إنترنت): إنتاجية من المكتبة + مرحلة بالكلمات + علاقات من تسلسل المراحل
export function rulesEstimate(project: Project): Project {
    const items = project.items.map((item) => {
        const norm = normFor(item.name);
        const trade = guessTrade(item.name) || (norm ? norm.trade : item.trade);
        const prod = norm ? norm.prod : item.prod;
        let crew = norm ? norm.crew : item.crew;
        // مقياس أطقم للكميات الكبيرة: من غيره بند زي حديد 2400 طن ياخد 960 يوم؛ الهدف إن البند الواحد ميتعداش ~90 يوم عمل بحد أقصى أطقم واقعي
        const cap = trade === 'civil' ? 12 : trade === 'arch' ? 10 : 8;
        if (prod > 0 && item.qty / (prod * crew) > 90) crew = Math.min(cap, Math.ceil(item.qty / (prod * 90)));
        return {
            ...item,
            trade,
            code: /^(مد|مع|صح|كه|مي)-\d+$/.test(item.code || '') ? `${TRADE_SHORT[trade].slice(0, 2)}-${(item.code as string).split('-')[1]}` : item.code,
            prod,
            crew,
            prodSrc: norm ? ('rules' as const) : item.prodSrc,
            stage: guessStage(item.name, trade),
            manual: 0,
        };
    });
    return { ...enforceLogic(autoSequence({ ...project, whatIf: null, items })).project, rulesV: RULES_VERSION };
}

/** عدد + معدود بالعربي: 1 مفرد، 2 مثنى، من 3 لـ10 جمع، من 11 فوق مفرد بعد الرقم */
export function arNoun(n: number, one: string, two: string, few: string, many: string): string {
    // الرقم بيوصل أحيانًا منسّق من العرض («1,190») — Math.round على نص بفاصلة بيرجّع NaN
    // وكان بيطبع «اتعرفنا على 1,190 من NaN بند» للمستخدم
    const raw = typeof n === 'number' ? n : Number(String(n).replace(/[,\u066C\s]/g, ''));
    if (!Number.isFinite(raw)) return `${String(n)} ${many}`;
    const v = Math.abs(Math.round(raw));
    return v === 1 ? one : v === 2 ? two : v >= 3 && v <= 10 ? `${v} ${few}` : `${v} ${many}`;
}
export const arBand = (n: number | string): string => arNoun(n, 'بند واحد', 'بندين', 'بنود', 'بند');
export const arDay = (n: number | string): string => arNoun(n, 'يوم واحد', 'يومين', 'أيام', 'يوم');

/**
 * المدة المعروضة: أيام كاملة لما تكون كاملة، وأيام + ساعات لما تبقى كسرية على تقويم البند.
 * المدة الأصلية بالساعات ما بتتغيرش — ده عرض بس، عشان «4.44 يوم» ما يتقريش «5».
 */
export function itemDurLabel(it: { dur: number; durMin?: number; durHpd?: number; hrs?: number; cal?: string }, project?: { calendars?: { id: string; hoursPerDay?: number }[] }): string {
    let hours: number | undefined;
    let hpd = 0;
    if (typeof it.durMin === 'number' && typeof it.durHpd === 'number' && it.durHpd > 0) {
        hours = it.durMin / 60; hpd = it.durHpd;
    } else if (typeof it.hrs === 'number' && project) {
        const c = (project.calendars || []).find((x) => String(x.id) === String(it.cal || ''));
        hpd = Number(c && c.hoursPerDay) || 8; hours = it.hrs;
    }
    if (hours === undefined || !hpd || !Number.isFinite(hours)) return arDay(it.dur);
    const whole = Math.floor(hours / hpd + 1e-9);
    const rem = Math.round((hours - whole * hpd) * 100) / 100;
    if (Math.abs(rem) < 0.05) return arDay(whole);
    const remTxt = Math.abs(rem - Math.round(rem)) < 0.05 ? `${Math.round(rem)}` : rem.toFixed(1);
    if (whole === 0) return `${remTxt} س`;
    return `${arDay(whole)} ${remTxt} س`;
}
export const arRel = (n: number): string => arNoun(n, 'علاقة واحدة', 'علاقتين', 'علاقات', 'علاقة');
export const arProj = (n: number): string => arNoun(n, 'مشروع واحد', 'مشروعين', 'مشاريع', 'مشروع');
export const arVal = (n: number): string => arNoun(n, 'قيمة واحدة', 'قيمتين', 'قيم', 'قيمة');
export const arRow = (n: number): string => arNoun(n, 'صف واحد', 'صفين', 'صفوف', 'صف');

/**
 * عدّاد القرارات المعلّقة — مصدر واحد للتلاتة: شريط القرارات (ديسكتوب)، پيل الموبايل، وطابور المراجعة.
 * قبل كده الشريط كان بيعدّ من `schedule.items` (المحسوب) والطابور من `project.items` (المخزّن)،
 * فكانوا يطلعوا رقمين مختلفين على نفس المشروع. المرجع دلوقتي هو البيانات المخزّنة بس.
 */
/** البنود المش مربوطة بسابق شغّال فعلًا — نفس تعريف عدّاد القرارات وطابور المراجعة.
 *  suggested/rejected مش ربط، واللي هيتوصّل برابط مستنتج من ترتيب قسمه مش مانع. */
export function unlinkedItems<T extends { id?: string; sec?: string; entry?: boolean; milestone?: boolean; inferredRejected?: string[]; preds?: { id?: string; type?: string; status?: string }[] }>(project: { items: T[] }): T[] {
    const items = (project && project.items) || [];
    const lastInSec = new Map<string, string>();
    const out: T[] = [];
    items.forEach((it) => {
        const sec = String(it.sec || '').trim();
        const active = (it.preds || []).some((p) => isActiveLink(p));
        const prev = sec ? lastInSec.get(sec) : undefined;
        const inferred = !active && !it.entry && !!prev && !(it.inferredRejected || []).includes(prev);
        if (!it.entry && !it.milestone && !active && !inferred && !String(it.id || '').startsWith('__')) out.push(it);
        if (sec && it.id) lastInSec.set(sec, it.id);
    });
    return out;
}

export function pendingDecisions(project: { items: { id?: string; sec?: string; entry?: boolean; milestone?: boolean; preds?: { id?: string; type?: string; status?: string }[] }[] }): { links: number; lonely: number; total: number; blocking: number; suggested: number } {
    const items = (project && project.items) || [];
    let links = 0;
    items.forEach((it) => {
        // اقتراح لنفس الرابط الموجود أصلًا من الملف = تأكيد مش قرار: الرابط بيحكم الجدول بالفعل
        const fileKeys = new Set((it.preds || []).filter((p) => !p.status).map((p) => `${p.id}|${p.type}`));
        (it.preds || []).forEach((p) => { if ((p.status === 'suggested' || p.status === 'proposed') && !fileKeys.has(`${p.id}|${p.type}`)) links += 1; });
    });
    const lonely = unlinkedItems(project).length;
    // blocking = بنود مش مربوط بسابق (بتمنع الاعتماد). suggested = روابط مقترحة (مكانها الطابور)
    return { links, lonely, total: links + lonely, blocking: lonely, suggested: links };
}
