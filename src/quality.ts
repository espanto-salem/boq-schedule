// فاحص جودة الجدول: بيقرا الجدول المحسوب ويطلع ملاحظات هندسية مفهومة (أطراف مفتوحة، منطق ناقص، تأخيرات طويلة، عوم عالي).
import type { Computed, Project, Schedule } from './boq';
import { auditLinks, DEFAULT_CURING } from './logic';
import { arBand, isAdjustmentName, arRel, isActiveLink } from './boq';
import { findEntry } from './prodlib';
import { GLOBAL_PROD } from './globalseed';

// أنواع «معلومات» مش عيوب: نص الملاحظة نفسه بيقول إنها مش غلط، فمينفعش تنزّل الدرجة
export const INFORMATIONAL: QualityKind[] = ['high-float', 'duplicate-name', 'milestone-only'];
export type QualityKind = 'cycle' | 'reversed' | 'absurd-duration' | 'absurd-prod' | 'end-driver' | 'dayzero' | 'open-start' | 'open-finish' | 'no-logic' | 'long-lag' | 'high-float' | 'zero-duration' | 'duplicate-name' | 'unplaced' | 'prod-rule' | 'milestone-only' | 'lib-drift' | 'pending-links' | 'estimated-prices';

export interface QualityIssue {
    kind: QualityKind;
    text: string;
    count: number;
    items: string[];
    short?: string;
    /** أزواج العلاقات المعكوسة (سابق حالي، لاحق حالي) — بتحتاجها زر «صلح» عشان يقلب الرابط بالظبط */
    pairs?: { a: string; b: string }[];
    /** بنود الملاحظة بأرقامها — زر «صلح» بيفتح البند نفسه لما الإصلاح التلقائي مش آمن */
    ids?: string[];
}

export interface QualityReport {
    score: number;
    issues: QualityIssue[];
    total: number;
    summary: string;
    /** الدرجة المحسوبة قبل سقف الاعتماد، وكلام يشرح السقف جنب الرقم نفسه */
    rawScore?: number;
    scoreNote?: string;
}
/** الحد الأقصى للدرجة طول ما فيه ملاحظة مانعة للاعتماد — الرقم مينفعش يقول «تمام» والكلام تحته يقول «لأ» */
export const BLOCKED_SCORE_CAP = 89;

const MAX_LIST = 6;
// متوسط المدة للبند اللي بعده الجدول بيبقى مستحيل عمليًا — نفس الحد اللي بيطلّع الكارت الأحمر في تاب الجدول
export const ABSURD_DAYS_PER_ITEM = 120;
const nameOf = (item: Computed) => (item.code ? `${item.code} ${item.name}` : item.name);

export function scheduleQuality(schedule: Schedule, project: Project): QualityReport {
    // معلَم «تسليم المشروع» بيتولد تلقائي عشان المسار يبقى متماسك — مش رابط حقيقي،
    // فمش بنحسبه لاحق للبنود وإلا ملاحظة «بند بيخلص من غير لاحق» هتختفي وهي لسه موجودة
    // المعلمان المحسوبان مش بنود: وجودهم (وروابطهم المولّدة لبنود بلا سابق/لاحق) كان بيخفي
    // البند المعزول والبدايات غير الموثقة من الفحص خالص. الفحص على روابط البنود الحقيقية بس.
    const items = (schedule.items || [])
        .filter((item) => item.id !== '__start' && item.id !== '__finish' && !isAdjustmentName((item as unknown as { name?: string }).name || ''))
        .map((item) => ({ ...item, preds: (item.preds || []).filter((pred) => pred.id !== '__start' && pred.id !== '__finish') }));
    const total = Math.max(1, schedule.total || 1);
    const byId = new Map(items.map((item) => [item.id, item]));
    // لاحق «حقيقي»: بنستثني معلَم التسليم المولّد تلقائي — المعلَم بيقفل الشبكة،
    // بس مش رابط عمل حقيقي، فمينفعش يخفي بند معزول ولا يخفي نهاية مفتوحة في التحليل
    const successors = new Map<string, number>();
    const realSucc = new Map<string, number>();
    items.forEach((item) => (item.preds || []).forEach((pred) => {
        if (!byId.has(pred.id) || !isActiveLink(pred)) return;
        successors.set(pred.id, (successors.get(pred.id) || 0) + 1);
        if (item.id !== '__finish') realSucc.set(pred.id, (realSucc.get(pred.id) || 0) + 1);
    }));

    // معلَم المشروع (اللي التطبيق نفسه بيولّده) مش بند مقايسة: نهايته مفيش بعدها حاجة بحكم التعريف، فمش ملاحظة
    // سابق «حقيقي»: رابط __start المولّد تلقائيًا مش سابق عمل، زي ما رابط __finish مش لاحق عمل.
    // من غير الاستثناء ده كل بند سايب كان بيبان مربوط، فاختفت ملاحظات العزل والبدايات غير الموثقة.
    const realPreds = (item: Computed) => (item.preds || []).filter((pred) => byId.has(pred.id) && pred.id !== '__start' && isActiveLink(pred));
    const openStart = items.filter((item) => !item.milestone && !item.entry && realPreds(item).length === 0 && (item.es || 0) > 0);
    // معلَم النهاية ملهوش لاحق بحكم التعريف — العكس هو الملاحظة: معلَم نهاية بيتربط بعده حاجة
    // نهاية مفتوحة قبل آخر المشروع مش عيب لوحدها: معلَم التسليم بيقفل الشبكة، والفرع القصير
    // سماحيته هي المعلومة (high-float). العيب الحقيقي معلَم نهاية مربوط بعده بند (تحت).
    const openFinish: typeof items = [];
    // مقياس تاني منفصل: بند لاحقه الوحيد هو معلَم التسليم — الشبكة سليمة، بس مفيش علاقة عمل حقيقية بعده
    const milestoneOnly = items.length > 1
        ? items.filter((item) => !item.milestone && (realSucc.get(item.id) || 0) === 0 && item.id !== schedule.endDriverId)
        : [];
    // items فوق مستثنية __finish وروابطه، ففحص «حاجة بعد معلَم التسليم» لازم على الجدول الخام
    const finishHasSucc = (schedule.items || []).filter((item) => item.id === '__finish' && (schedule.items || []).some((other) => (other.preds || []).some((pred) => pred.id === '__finish')));
    const noLogic = items.filter((item) => !item.milestone && realPreds(item).length === 0 && (realSucc.get(item.id) || 0) === 0 && items.length > 1);
    // بند من مرحلة لاحقة من غير أي سابق: ده مش ملاحظة، ده الجدول مش جاهز. أول مرحلة في المشروع مش بتتحسب
    // (الحفر مالهوش سابق بحكم التعريف)، وأي مرحلة بعدها لازم تتربط بحاجة قبلها.
    // الإعفاء بقى أضيق: أول نشاط واحد بس (الأول بدايةً) هو اللي مسموح له يبدأ مش مربوط بسابق.
    // الإعفاء القديم كان بالمرحلة، فكان بيعفي أي بند في أول مرحلة — يعني بندين بيبدأوا يوم واحد
    // مش مربوط بسابق كانوا بيعدّوا، وواحد منهم ناقصه رابط.
    const noPred = items.filter((item) => !item.milestone && realPreds(item).length === 0);
    // مش بنستنتج مين «أول بند» من ترتيب الصفوف: البند مش مربوط بسابق لازم يكون معلّم صراحةً
    // إنه نقطة بداية معتمدة (entry). غير كده يظهر كملاحظة مع العلاج، عشان ما نسمحش لبند تايه يعدّي
    // بالغلط، وما نسقّفش جدول شغال على جبهتين بشكل غلط.
    // الجذر الحقيقي مش «ناقص سابق»: بند مالوش أي رابط داخل وبيبدأ مع أول يوم في المشروع = بداية جبهة عمل،
    // وده حال صحيح (تصميم/جسات/رفع مساحي في أول المشروع مثلًا). اللي بيتحاسب هو البند اللي بيفضل مفتوح
    // وهو مش في البداية (بيطفو) — واللي بيبدأ أول يوم وهو من مرحلة لاحقة بيتحاسب من مسار dayzero.
    // جذر واحد غير موثّق = بداية المشروع الطبيعية. أكتر من جذر = جبهات عمل، وكل جبهة
    // لازم تتوثّق بـentry وإلا تتوقف (حالة الأنترلوك) — حتى لو بدأت أول يوم.
    const unplaced = noPred.filter((item) => !(item as unknown as { entry?: boolean }).entry && ((item.es || 0) > 0 || noPred.length > 1));
    // التأخير الطويل عيب بس لما الفارق يبقى أطول من مدة البند اللي قبله: ساعتها الفجوة مش وقت شغل (بند ناقص أو رابط غلط).
    // الفارق اللي جوه مدة البند = انتظار معتاد، فمش ملاحظة أصلاً ومش بيتعرض ولا بيتحسب.
    // أطول فترة معالجة معروفة في قاعدة المعرفة: الفارق اللي جواها انتظار معالجة، مش بند ناقص.
    // قاعدة «التأخير الطويل» كانت بتعلّم على اللاج اللي محرك المعالجة نفسه بيضيفه (7 أيام بين صبتين) —
    // يعني الجدول يطلع من «اربطهم تلقائي» وفيه عيب من قواعده.
    const curingMax = Math.max(0, project.curing ?? DEFAULT_CURING);
    const gapDefect = (item: { preds?: { id: string; lag?: number; status?: string }[] }) => (item.preds || []).filter(isActiveLink).some((pred) => {
        const lag = Math.abs(pred.lag || 0);
        const P = byId.get(pred.id);
        if (lag <= curingMax) return false;
        return lag > 5 && lag > Math.max(1, P?.dur || 0);
    });
    const longLags = items.filter(gapDefect);
    // إنتاجية مستحيلة: بند معدّيته أقل من عُشر الافتراضي لوحدته = رقم مش حقيقي، ومينفعش يحدد نهاية المشروع
    const DEFAULT_PROD: Record<string, number> = { 'م3': 25, 'م2': 20, 'م.ط': 30, 'طن': 2, 'عدد': 4 };
    const absurdProd = items.filter((item) => {
        const base = DEFAULT_PROD[(item as unknown as { unit?: string }).unit || ''] || 0;
        const prod = (item as unknown as { prod?: number }).prod || 0;
        // إنتاجية مشتقة من أيام الملف مش تقدير غلط — ماليهاش علاقة بقاعدة الأسعار
        if ((item as unknown as { prodSrc?: string }).prodSrc === 'file') return false;
        return base > 0 && prod > 0 && prod < base * 0.1;
    });
    // البند اللي بيحدد نهاية المشروع: لو إنتاجيته مستحيلة أو مدته طويلة من إنتاجية، النهاية مش رقم صالح —
    // لازم يتقال اسمه على الشاشة والقرار يبقى للمستخدم: يصحح الإنتاجية أو يعلّمه توريد طويل الأجل.
    const driver = (schedule.items || []).find((item) => item.id === schedule.endDriverId);
    const driverProd = driver ? ((driver as unknown as { prod?: number }).prod || 0) : 0;
    const driverCrew = driver ? ((driver as unknown as { crew?: number }).crew || 0) : 0;
    const driverManual = !!(driver as unknown as { manualSet?: boolean } | undefined)?.manualSet;
    const driverDur = driver ? (driver.dur || 0) : 0;
    const driverFromFile = !!driver && (driver as unknown as { prodSrc?: string }).prodSrc === 'file';
    const driverBad = !!driver && !driverManual && !driverFromFile && driverDur >= 45 && (driverProd <= 0 || driverProd * Math.max(1, driverCrew) < 1);
    const driverText = driver ? `${nameOf(driver)} — ${driverDur} يوم، إنتاجيته ${driverProd || 0} × طاقم ${driverCrew || 0}، وهو اللي بيحدد تاريخ النهاية. إما صحّح الإنتاجية، أو علّمه بند توريد طويل الأجل وحدد مدة التوريد بدل الإنتاجية` : '';
    // حارس على مستوى قاعدة الأسعار: قيمة إنتاجية بتطلّع مدة طويلة لبند بكمية صغيرة = القيمة غلط،
    // والمشكلة مش في البند ده بس — أي قيمة غلط في القاعدة بتطلّع نفس العيب في أي مشروع.
    const prodRule = items.filter((item) => {
        const src = (item as unknown as { prodSrc?: string }).prodSrc;
        const qty = (item as unknown as { qty?: number }).qty || 0;
        const unit = (item as unknown as { unit?: string }).unit || '';
        return src === 'lib' && (item.dur || 0) >= 30 && qty <= 10 && (unit === 'عدد' || unit === 'مقطوعية');
    });
    // قيمة قديمة من قاعدة الأسعار: البند متحفظ بقيمة مختلفة عن القاعدة الحالية — بيظهر على مستوى المشروع
    // عشان المستخدم يعرف من غير ما يفتح البند بالبند. وزن خفيف: القرار قراره ومش عيب في الجدول.
    const libDrift = items.filter((item) => {
        if ((item as unknown as { prodSrc?: string }).prodSrc !== 'lib') return false;
        const e = findEntry(GLOBAL_PROD, item.name, (item as unknown as { unit?: string }).unit);
        if (!e) return false;
        return Math.abs((e.prod || 0) - ((item as unknown as { prod?: number }).prod || 0)) > 1e-9
            || Math.abs((e.crew || 0) - ((item as unknown as { crew?: number }).crew || 0)) > 1e-9;
    });
    const highFloatLimit = Math.max(5, Math.round(total * 0.2));
    const highFloat = items.filter((item) => (item.tf || 0) > highFloatLimit);
    // مدة صفر في بند مش معلم = بتكسر منطق التسلسل، فبتتحسب؛ المعلم مقصود ومش عيب
    const zeroDuration = items.filter((item) => (item.dur || 0) <= 0 && !item.milestone);
    const seen = new Map<string, number>();
    items.forEach((item) => seen.set(item.name, (seen.get(item.name) || 0) + 1));
    const duplicateName = items.filter((item) => (seen.get(item.name) || 0) > 1);

    const issue = (kind: QualityKind, list: Computed[], text: string): QualityIssue | null => list.length === 0 ? null : {
        kind,
        text,
        count: list.length,
        items: list.slice(0, MAX_LIST).map(nameOf),
        ids: list.map((it) => it.id),
    };
    // فحص العلاقات نفسه (حلقات مقفولة وروابط معكوسة) لازم يدخل في الدرجة، وإلا الجدول بيطلع «سليم» وفيه عيب قاتل
    // فحص العلاقات بيتشغّل على البنود بس — صفوف التعديل السعري مالهاش علاقات أصلًا
    // جذور الشبكة من الجدول المحسوب: بند مالوش رابط داخل وبدايته = أول يوم في الجدول
    const minEs = items.length ? Math.min(...items.map((it) => (it as unknown as { es?: number }).es || 0)) : 0;
    const rootIds = new Set(items.filter((it) => !it.milestone && realPreds(it).length === 0 && ((it as unknown as { es?: number }).es || 0) <= minEs + 0.01).map((it) => it.id));
    const logic = auditLinks({ ...(project as object), items: (project.items || []).filter((item) => !isAdjustmentName(item.name)) } as typeof project, rootIds);
    const cycles = logic.filter((entry) => entry.kind === 'cycle');
    const reversed = logic.filter((entry) => entry.kind === 'reversed');
    const dayZero = logic.filter((entry) => entry.kind === 'dayzero');
    const raw = (kind: QualityKind, list: { text: string; ids?: string[] }[], text: string, short?: string): QualityIssue | null => list.length === 0 ? null : {
        kind,
        text,
        count: list.length,
        items: list.slice(0, MAX_LIST).map((entry) => entry.text),
        short,
        ...(kind === 'reversed' ? { pairs: list.filter((e) => (e.ids || []).length >= 2).map((e) => ({ a: (e.ids as string[])[0], b: (e.ids as string[])[1] })) } : {}),
    };
    // مدة مستحيلة = نفس سبب الكارت الأحمر، فلازم تنزل الدرجة كمان عشان الاتنين ميتناقضوش
    const perItem = items.length ? total / items.length : 0;
    const absurd = items.length >= 3 && perItem > ABSURD_DAYS_PER_ITEM;
    const absurdText = `المدة الكلية ${total} يوم عمل على ${arBand(items.length)} — حوالي ${Math.round(perItem)} يوم للبند، وده مستحيل عمليًا (إنتاجية أو أطقم ناقصة)`;
    const absurdShort = `المدة الكلية مش منطقية (${Math.round(perItem)} يوم للبند)`;
    const pendingLinks = (project.items || []).reduce((n, it) => n + (it.preds || []).filter((pr) => pr.status === 'proposed' || pr.status === 'suggested').length, 0);
    const pendingOff = (project.items || []).reduce((n, it) => n + (it.preds || []).filter((pr) => pr.status === 'suggested').length, 0);
    const estPriced = (project.items || []).filter((it) => (it.rate || 0) > 0 && it.rateSrc !== 'file' && it.rateSrc !== 'manual').length;
    const issues = [
        raw('cycle', cycles, 'روابط دائرية (حلقة مقفولة): الحلقة بتعطّل حساب الجدول'),
        raw('dayzero', dayZero, 'بنود بتبدأ أول يوم ومش مربوطة بسابق'),
        raw('reversed', reversed, 'روابط معكوسة: السابق واللاحق مقلوبين حسب قواعد التسلسل'),
        absurd ? raw('absurd-duration', [{ text: absurdText }], 'المدة الكلية مش منطقية: الجدول طالع أيام أكتر بكتير من طاقة البنود', absurdShort) : null,
        issue('open-start', openStart, 'بنود بتبدأ بعد بداية المشروع ومش مربوطة بسابق: ممكن تتحرك من غير ما تستنى حاجة، فراجع لو ليها سابق منطقي'),
        issue('open-finish', [...openFinish, ...finishHasSucc], 'بنود بتخلص قبل نهاية المشروع من غير لاحق: مش مربوطة بأي بند بعدها — أو معلَم نهاية بيتربط بعده بند'),
        issue('no-logic', noLogic, 'بنود ملهاش سابق ولا لاحق خالص (منطق ناقص)'),
        issue('unplaced', unplaced, 'بنود من مرحلة لاحقة بتبدأ من غير أي سابق: الجدول مش جاهز للاعتماد قبل ما تتربط'),
        issue('long-lag', longLags, 'علاقات فارقها أطول من مدة البند اللي قبلها: الفجوة مش وقت شغل، فغالبًا بند ناقص أو رابط غلط'),
        issue('high-float', highFloat, `بنود بسماحية واسعة (أكتر من ${highFloatLimit} يوم): مش على المسار الحرج، وده مرونة مش عيب — بتقدر تتأجل من غير ما تأثر على التسليم`),
        issue('absurd-prod', absurdProd, 'بنود بإنتاجية مستحيلة: المعدّل أقل من عُشر الافتراضي لوحدتها — راجع الكمية أو الطقم أو الإنتاجية قبل ما تعتمد الجدول'),
        driverBad && driver ? { kind: 'end-driver' as QualityKind, text: driverText, count: 1, items: [], short: `نهاية المشروع جاية من ${nameOf(driver)} بمدة ${driverDur} يوم`, ids: [driver.id] } : null,
        issue('prod-rule', prodRule, 'بنود إنتاجيتها جاية من قاعدة الأسعار ومطلعاليها مدة طويلة لكمية صغيرة: قيمة الإنتاجية في القاعدة غالبًا غلط — صحّحها في قاعدة الأسعار عشان متتكررش في أي مشروع تاني'),
        issue('lib-drift', libDrift, 'بنود قيمتها متحفظة من نسخة قديمة من قاعدة الأسعار: افتح البند وشوف الأثر قبل ما تطبّق القيمة الجديدة'),
        issue('milestone-only', milestoneOnly, 'بنود متوصلة بتسليم المشروع بس: مفيش علاقة عمل حقيقية ببند بعدها — الربط بين التخصصات هو اللي بيقفلها'),
        issue('zero-duration', zeroDuration, 'بنود مدتها صفر'),
        issue('duplicate-name', duplicateName, 'بنود بنفس الاسم متكررة: ممكن تكون مكررة بالغلط'),
        pendingLinks ? { kind: 'pending-links' as QualityKind, text: `${pendingLinks} علاقة مستنية قرارك في «العلاقات ← مراجعة المقترحات»${pendingOff ? ` — منها ${pendingOff} مقترحة مش شغّالة في الجدول لحد الاعتماد، والباقي شغّال ومستني اعتمادك` : ' — وهي شغّالة في الجدول ومستنية اعتمادك'}`, count: pendingLinks, items: [] } : null,
        estPriced ? { kind: 'estimated-prices' as QualityKind, text: `${arBand(estPriced)} بسعر تقديري مش مؤكد — إجمالي التكلفة مش رقم نهائي للاعتماد`, count: 1, items: [] } : null,
    ].filter(Boolean) as QualityIssue[];

    // الملاحظة اللي اتقال عنها «مش عيب» بتطلع من القائمة ومن الحساب — والملاحظات المعلوماتية مش بتخصم من الأصل
    const dismissed = new Set<string>(project.qDismissed || []);
    const shown = issues.filter((entry) => !dismissed.has(entry.kind));
    // الجملة الملخّصة بتتكلم عن الملاحظات اللي بتخصم من الدرجة بس — ملاحظات زي «سماحية واسعة» مش عيب
    // ومينفعش تتقرا كأنها مشكلة في تقرير بيتسلّم لعميل
    const named = shown.filter((entry) => !INFORMATIONAL.includes(entry.kind));
    const weight = (kind: QualityKind) => INFORMATIONAL.includes(kind) ? 0 : kind === 'cycle' ? 8 : kind === 'absurd-duration' ? 6 : kind === 'end-driver' ? 5 : kind === 'absurd-prod' ? 4 : kind === 'milestone-only' ? 1 : kind === 'reversed' || kind === 'dayzero' ? 3 : kind === 'no-logic' ? 3 : kind === 'open-start' || kind === 'open-finish' ? 2 : kind === 'pending-links' ? 1 : kind === 'estimated-prices' ? 2 : 1;
    const penalty = shown.reduce((sum, entry) => sum + entry.count * weight(entry.kind), 0);
    const denom = Math.max(1, items.length);
    const baseScore = Math.max(0, Math.round(100 - (penalty / denom) * 26));
    // حلقة مقفولة معناها الجدول نفسه مش محسوب، فالدرجة مينفعش تبقى عالية
    const baseAfterCycle = schedule.cycle ? Math.min(baseScore, 30) : baseScore;
    // أي ملاحظة مانعة للاعتماد (حلقة، رابط معكوس، مدة مستحيلة) بتحط سقف على الدرجة نفسها، فالرقم مايخالفش الحكم
    const blocking = shown.filter((entry) => entry.kind === 'cycle' || entry.kind === 'reversed' || entry.kind === 'dayzero' || entry.kind === 'no-logic' || entry.kind === 'unplaced' || entry.kind === 'end-driver');
    const score = blocking.length ? Math.min(baseAfterCycle, BLOCKED_SCORE_CAP) : baseAfterCycle;
    // قاعدة العدد بالعربي: 1 مفرد، 2 مثنى، من 3 لـ10 جمع، من 11 فوق المفرد تاني بعد الرقم
    const one = (n: number, single: string, many: string, dual = '', big = '') => (n === 1 ? single : n === 2 && dual ? dual : n > 10 && big ? big.replace('#', String(n)) : many.replace('#', String(n)));
    const phrase = (entry: QualityIssue): string => {
        const n = entry.count;
        switch (entry.kind) {
            case 'cycle': return one(n, 'حلقة دائرية واحدة', '# حلقات دائرية', 'حلقتين دائريتين', '# حلقة دائرية');
            case 'reversed': return one(n, 'علاقة معكوسة واحدة', '# علاقات معكوسة', 'علاقتين معكوستين', '# علاقة معكوسة');
            case 'absurd-duration': return entry.short || 'المدة الكلية مش منطقية';
            case 'absurd-prod': return entry.short || one(n, 'بند واحد إنتاجيته مستحيلة', '# بند إنتاجيتهم مستحيلة', 'بندين إنتاجيتهم مستحيلة', '# بند إنتاجيتهم مستحيلة');
            case 'dayzero': return one(n, 'بند بيبدأ أول يوم ومش مربوط بسابق', '# بنود بتبدأ أول يوم ومش مربوطة بسابق', 'بندين من مراحل لاحقة بيبدأوا أول يوم مش مربوط بسابق', '# بند من مراحل لاحقة بيبدأوا أول يوم مش مربوط بسابق');
            case 'open-start': return one(n, 'بند واحد بيبدأ بعد البداية ومش مربوط بسابق', '# بنود بتبدأ بعد البداية ومش مربوطة بسابق', 'بندين بيبدأوا بعد البداية ومش مربوطين بسابق', '# بند بيبدأوا مش مربوط بسابق');
            case 'open-finish': return one(n, 'بند واحد بيخلص من غير لاحق', '# بنود بتخلص من غير لاحق', 'بندين بيخلصوا من غير لاحق', '# بند بيخلصوا من غير لاحق');
            case 'no-logic': return one(n, 'بند واحد معزول — مفيش سابق ولا لاحق', '# بنود معزولة — مفيش سابق ولا لاحق', 'بندين معزولين مش مربوط بسابق ولا لاحق', '# بند معزولين مش مربوط بسابق ولا لاحق');
            case 'long-lag': return one(n, 'علاقة واحدة بتأخير أكتر من 5 أيام عمل', '# علاقات بتأخير أكتر من 5 أيام عمل', 'علاقتين بتأخير أكتر من 5 أيام عمل', '# علاقة بتأخير أكتر من 5 أيام عمل');
            case 'high-float': return one(n, `بند واحد بسماحية أكتر من ${highFloatLimit} يوم`, `# بنود بسماحية أكتر من ${highFloatLimit} يوم`, `بندين بسماحية أكتر من ${highFloatLimit} يوم`, `# بند بسماحية أكتر من ${highFloatLimit} يوم`);
            case 'unplaced': return one(n, 'بند واحد بيبدأ بعد البداية ومش مربوط بسابق', '# بنود بتبدأ بعد البداية ومش مربوطة بسابق', 'بندين من مراحل لاحقة بيبدأوا مش مربوط بسابق', '# بند من مراحل لاحقة بيبدأ مش مربوط بسابق');
            case 'end-driver': return n === 1 ? 'نهاية المشروع بقت من بند إنتاجيته مش واقعية' : '# بند بيحددوا نهاية المشروع بإنتاجية مش واقعية';
            case 'milestone-only': return one(n, 'بند واحد متوصل بتسليم المشروع بس', '# بند متوصلين بتسليم المشروع بس', 'بندين متوصلين بتسليم المشروع بس', '# بند متوصلين بتسليم المشروع بس');
            case 'lib-drift': return one(n, 'بند واحد قيمته مختلفة عن قاعدة الأسعار', '# بنود قيمتها مختلفة عن قاعدة الأسعار', 'بندين قيمتهم مختلفة عن قاعدة الأسعار', '# بند قيمتها مختلفة عن قاعدة الأسعار');
            case 'prod-rule': return one(n, 'بند إنتاجيته من قاعدة الأسعار بتطلّع مدة مش منطقية', '# بند إنتاجيتهم من قاعدة الأسعار بتطلّع مدة مش منطقية', 'بندين إنتاجيتهم من قاعدة الأسعار بتطلّع مدة مش منطقية', '# بند إنتاجيتهم من قاعدة الأسعار بتطلّع مدة مش منطقية');
            case 'pending-links': return one(n, 'علاقة مقترحة واحدة مستنية قرارك', '# علاقات مقترحة مستنية قرارك', 'علاقتين مقترحتين مستنيين قرارك', '# علاقة مقترحة مستنية قرارك');
            case 'estimated-prices': return 'أسعار تقديرية أو ناقصة — الإجمالي مش نهائي';
            case 'zero-duration': return one(n, 'بند واحد مدته صفر', '# بنود مدتها صفر', 'بندين مدتهم صفر', '# بند مدتهم صفر');
            default: return one(n, 'بند واحد بنفس اسم بند تاني', '# بنود بأسماء متكررة', 'بندين بنفس الاسم', '# بند بأسماء متكررة');
        }
    };
    const joinAr = (parts: string[]) => (parts.length <= 1 ? parts.join('') : `${parts.slice(0, -1).join('، ')} و${parts[parts.length - 1]}`);
    // الأهم مش الأكتر عددًا: الحلقة المقفولة هي السبب الجذري، فتتسمّى الأول
    const rank = (kind: QualityKind) => kind === 'cycle' ? 0 : kind === 'reversed' ? 1 : kind === 'absurd-duration' ? 2 : kind === 'absurd-prod' ? 2 : kind === 'no-logic' ? 3 : kind === 'unplaced' ? 3 : kind === 'open-start' || kind === 'open-finish' ? 4 : 5;
    const top = named.filter((entry) => weight(entry.kind) > 0).sort((x, y) => (rank(x.kind) - rank(y.kind)) || (y.count * weight(y.kind) - x.count * weight(x.kind)))[0];
    const why = top && named.length > 1 ? ` أكتر حاجة نزّلت الدرجة: ${phrase(top)}.` : '';
    const summary = named.length === 0
        ? `الجدول سليم: ${arBand(schedule.itemCount || items.filter((i) => !i.milestone).length)} كلهم متوصلين بمنطق سليم ومفيش تأخيرات طويلة.`
        : `في الجدول ${joinAr(named.map(phrase))}، من أصل ${arBand(schedule.itemCount || items.filter((i) => !i.milestone).length)}.${why}`;
    // كلام السقف بيتحسب هنا لأن phrase معرّفة بعد حساب الدرجة
    const scoreNote = blocking.length && baseAfterCycle > BLOCKED_SCORE_CAP ? `الدرجة الحقيقية ${baseAfterCycle.toFixed(1)} — والحد الأقصى ${BLOCKED_SCORE_CAP} لحد ما ${blocking.map((entry) => phrase(entry)).join(' و')} تتصلح` : undefined;
    return { score, issues: shown, total: schedule.itemCount || items.length, summary, rawScore: baseAfterCycle, ...(scoreNote ? { scoreNote } : {}) };
}

// حالة الاعتماد: بتتحسب من نفس قائمة الملاحظات، ومعادلة الدرجة نفسها ما اتغيرتش.
// الأرقام ثابتة ومعلنة: مدة مستحيلة = أكتر من ABSURD_DAYS_PER_ITEM (120) يوم عمل للبند بعد 3 بنود فأكتر،
// وحد المراجعة = REVIEW_SHARE (10%) من البنود، والتأخير الطويل = أكتر من 5 أيام عمل.
export const REVIEW_SHARE = 0.1;
export type ApprovalKey = 'invalid' | 'review' | 'prelim' | 'ok';
export interface ApprovalState { key: ApprovalKey; label: string; reasons: string[]; hardBlock: boolean; needsOverride: boolean }
export function approvalState(report: QualityReport, gate: number): ApprovalState {
    const n = Math.max(1, report.total);
    const cnt = (kind: QualityKind) => report.issues.find((i) => i.kind === kind)?.count || 0;
    const pct = (c: number) => Math.round((c / n) * 100);
    const hard: string[] = [];
    // الحلقة والرابط المعكوس والبند المعزول بقوا بيسقّفوا الدرجة نفسها (تحت 90)، فمش محتاجين حكم تاني بيتخانق مع الرقم
    if (cnt('absurd-duration')) hard.push(`المدة الكلية أكتر من ${ABSURD_DAYS_PER_ITEM} يوم عمل للبند`);
    const endDriver = report.issues.find((i) => i.kind === 'end-driver');
    if (endDriver) hard.push(`${endDriver.short || endDriver.text} — تاريخ النهاية مش رقم صالح للاعتماد قبل ما البند ده يتصلح أو يتعلّم كتوريد طويل الأجل`);
    // بند من مرحلة لاحقة مش مربوط بسابق: مفيش اعتماد قبل ما يتربط — ده اللي بيمنع البند العايم من إنه يعدّي
    if (cnt('unplaced')) hard.push(`${arBand(cnt('unplaced'))} مش مربوطين بسابق ومش معلّمين كنقطة بداية — اربطه من «تعديل العلاقات»، أو علّم عليه «نقطة بداية معتمدة» لو هو فعلًا بداية جبهة عمل`);
    if (hard.length) return { key: 'invalid', label: 'غير صالح للاعتماد', reasons: hard, hardBlock: true, needsOverride: false };
    const rev: string[] = [];
    if (cnt('no-logic')) rev.push(`${arBand(cnt('no-logic'))} معزولين — مفيش سابق ولا لاحق`);
    if (cnt('absurd-prod')) rev.push(`${arBand(cnt('absurd-prod'))} بإنتاجية أقل من عُشر الافتراضي لوحدته — رقم مش حقيقي، ومينفعش يحدد نهاية المشروع`);
    const openEnds = cnt('open-start') + cnt('open-finish');
    if (openEnds / n >= REVIEW_SHARE) rev.push(`${openEnds} طرف مفتوح (${pct(openEnds)}% من البنود، الحد ${Math.round(REVIEW_SHARE * 100)}%)`);
    if (cnt('long-lag') / n >= REVIEW_SHARE) rev.push(`${cnt('long-lag')} بند بعلاقة تأخير أكتر من 5 أيام (${pct(cnt('long-lag'))}% من البنود، الحد ${Math.round(REVIEW_SHARE * 100)}%)`);
    if (rev.length) return { key: 'review', label: 'يحتاج مراجعة', reasons: rev, hardBlock: false, needsOverride: true };
    // الدرجة هي اللي بتحكم: تحت العتبة يبقى «غير صالح للاعتماد» — مش حكم تاني بيتخانق مع الرقم
    if (report.score < gate) return { key: 'invalid', label: 'غير صالح للاعتماد', reasons: [`الدرجة ${report.score} أقل من ${gate}`], hardBlock: false, needsOverride: true };
    return report.issues.length ? { key: 'prelim', label: 'صالح مبدئيًا', reasons: [report.summary], hardBlock: false, needsOverride: false } : { key: 'ok', label: 'صالح للاعتماد', reasons: [], hardBlock: false, needsOverride: false };
}


// ===== إصلاح الملاحظات =====
// كل نوع ملاحظة ليه طريقة إصلاح مختلفة. اللي مش بيتصلح بأمان بيتقال للمستخدم إنه محتاج مراجعة يدوية،
// ومفيش زر بيعمل حاجة وهو مش متأكد إنها صح.
export interface RepairPair { a: string; b: string; aName: string; bName: string; type: string; lag: number }
export interface LagFix { to: string; from: string; fromName: string; toName: string; lag: number }
/** رابط جديد مقترح: من — إلى، وليه */
export interface LinkFix { from: string; to: string; fromName: string; toName: string; why: string; /** بديل من اتنين: بيتنفذ بزراره لوحده، مش مع الدفعة */ alt?: boolean }
export interface RepairPlan {
    kind: QualityKind;
    /** الأزواج اللي هنقلبها — بتتعرض للمستخدم قبل التنفيذ */
    pairs: RepairPair[];
    /** روابط هنقصّر فارقها لصفر — بتتعرض بالاسم والفارق القديم قبل التنفيذ */
    lags: LagFix[];
    /** روابط جديدة هنضيفها (بند معلّق أو معزول) — بتتعرض بالاسم والسبب قبل التنفيذ */
    links: LinkFix[];
    /** أزواج مفيش قاعدة بتحكم اتجاهها: بتتعرض للمستخدم يقرر بنفسه «اقلبها» أو «سيبها»، مش بنحوّله لشاشة تانية */
    choices: RepairPair[];
    /** حاجات مش هتتنفذ، بسبب مكتوب */
    blocked: string[];
    /** الاقتراح الافتراضي: رابط واحد لكل بند محتاج، عشان الدفعة تتنفذ مرة واحدة */
    defaults?: LinkFix[];
    /** عدد البنود اللي الملاحظة بتتكلم عنها (غير عدد صفوف الاقتراحات) */
    itemsCount?: number;
    /** مفيش إصلاح تلقائي آمن للنوع ده */
    manual?: string;
}

const MANUAL_REASON: Partial<Record<QualityKind, string>> = {
    cycle: 'الحلقة المقفولة محتاجة قرار منك: أنهي رابط في الدورة يتشال. مفيش قاعدة تقول أنهي واحد الصح، فأنا مش هشيل واحد بالعشوائية.',
    'open-start': 'البند اللي بيبدأ بعد البداية ومش مربوط بسابق محتاج تعرف هو بيستنى مين فعلاً — ده قرار هندسي مش حسابي.',
    'open-finish': 'البند اللي بيخلص من غير لاحق محتاج تعرف مين اللي بيستناه بعد كده.',
    'no-logic': 'البند المعزول ملهوش سابق ولا لاحق: ربطه بمين قرار هندسي.',
    'long-lag': 'التأخير الطويل غالباً بيعوّض بند ناقص. تقصير الفارق لوحده هيغيّر الخطة، فمحتاج قرار منك.',
    'high-float': 'السماحية العالية مش غلط في حد ذاتها — بتقول البند مش على المسار الحرج. مش هعدّل حاجة عشان رقم.',
    'zero-duration': 'مدة صفر بتكون معلم مقصود. لو مش مقصود عدّلها بنفسك.',
    'duplicate-name': 'الأسماء المتكررة مش غلط بالضرورة (بنود متكررة في أدوار مختلفة).',
    'absurd-duration': 'المدة المستحيلة سببها إنتاجية أو أطقم، مش رابط. محتاجة قرار على البنود نفسها.',
};

/** فحص حلقة على مجموعة سوابق (كشف دائرة قبل ما نطبّق أي قلب) */
const cyclic = (nodes: string[], predsOf: Map<string, Set<string>>): boolean => {
    const state = new Map<string, number>();
    const walk = (id: string): boolean => {
        const st = state.get(id) || 0;
        if (st === 1) return true;
        if (st === 2) return false;
        state.set(id, 1);
        for (const p of predsOf.get(id) || []) if (walk(p)) return true;
        state.set(id, 2);
        return false;
    };
    for (const n of nodes) if (walk(n)) return true;
    return false;
};

export function planRepair(kind: QualityKind, project: Project, report: QualityReport): RepairPlan {
    const issue = report.issues.find((i) => i.kind === kind);
    if (!issue) return { kind, pairs: [], lags: [], links: [], choices: [], blocked: [], manual: 'الملاحظة دي مش موجودة في الفحص الحالي.' };
    if (kind === 'long-lag') {
        const lags: LagFix[] = [];
        const blocked: string[] = [];
        const byIdL = new Map(project.items.map((it) => [it.id, it]));
        // مدة البند من كميته وإنتاجيته وأطقمه — البند المخزّن مفيهوش مدة محسوبة
        const durOf = (it: Project['items'][0]) => (it.prod > 0 && it.crew > 0 ? it.qty / (it.prod * it.crew) : 0);
        project.items.forEach((it) => (it.preds || []).forEach((pred) => {
            const lag = Math.abs(pred.lag || 0);
            if (lag <= 5) return;
            const P = byIdL.get(pred.id);
            if (!P) return;
            // الفارق أطول من مدة البند السابق نفسه: الفجوة مش وقت شغل، فهي بند ناقص أو رقم قديم — نقصّره لصفر ونقول بالظبط كام يوم هيتحرك
            if (lag > Math.max(1, durOf(P))) lags.push({ to: it.id, from: pred.id, fromName: P.name, toName: it.name, lag: pred.lag || 0 });
            else blocked.push(`«${P.name}» → «${it.name}»: الفارق ${lag} يوم جوه مدة البند نفسه (${Math.round(durOf(P))} يوم) — ده انتظار معقول مش رقم غلط، فمش هلمسه.`);
        }));
        return { kind, pairs: [], lags, links: [], choices: [], blocked, ...(lags.length || blocked.length ? {} : { manual: MANUAL_REASON[kind] }) };
    }
    if (kind === 'open-finish' || kind === 'no-logic') {
        // بند معلّق أو معزول: بنقترح رابط بالاسم والسبب. لو فيه أكتر من احتمال معقول، بنعرضهم كلهم والمستخدم يختار
        const all = project.items;
        const defaults: LinkFix[] = [];
        const stage = (it: typeof all[0]) => it.stage || 0;
        const links: LinkFix[] = [];
        const blocked: string[] = [];
        (issue.ids || []).forEach((id) => {
            const it = all.find((x) => x.id === id);
            if (!it) { blocked.push('بند مش موجود في المشروع — اتخطّى.'); return; }
            const sameSec = (x: typeof it) => (x.sec || '') === (it.sec || '');
            if (kind === 'open-finish') {
                const later = all.filter((x) => x.id !== it.id && stage(x) > stage(it));
                const inSec = later.filter(sameSec).sort((a, b) => stage(a) - stage(b))[0];
                const finish = all.filter((x) => x.id !== it.id).sort((a, b) => stage(b) - stage(a))[0];
                if (inSec) links.push({ from: it.id, to: inSec.id, fromName: it.name, toName: inSec.name, why: 'أقرب بند في نفس القسم بعده في ترتيب الشغل', alt: true });
                if (finish && finish.id !== inSec?.id) links.push({ from: it.id, to: finish.id, fromName: it.name, toName: finish.name, why: 'نهاية المشروع (آخر مرحلة)', alt: true });
                // الافتراضي واحد لكل بند: أقرب بند بعده في نفس القسم، وإلا نهاية المشروع
                if (inSec) defaults.push({ from: it.id, to: inSec.id, fromName: it.name, toName: inSec.name, why: 'أقرب بند في نفس القسم بعده في ترتيب الشغل', alt: true });
                else if (finish) defaults.push({ from: it.id, to: finish.id, fromName: it.name, toName: finish.name, why: 'نهاية المشروع (آخر مرحلة)', alt: true });
                if (!links.length) blocked.push(`«${it.name}» مفيش بند تاني في المشروع يتربط بيه.`);
            } else {
                const earlier = all.filter((x) => x.id !== it.id && stage(x) <= stage(it));
                const start = earlier.filter(sameSec).sort((a, b) => stage(a) - stage(b))[0] || all.filter((x) => x.id !== it.id).sort((a, b) => stage(a) - stage(b))[0];
                if (start) links.push({ from: start.id, to: it.id, fromName: start.name, toName: it.name, why: (start.sec || '') === (it.sec || '') ? 'بداية القسم' : 'أول بند في المشروع' });
                if (start) defaults.push({ from: start.id, to: it.id, fromName: start.name, toName: it.name, why: (start.sec || '') === (it.sec || '') ? 'بداية القسم' : 'أول بند في المشروع' });
                const next = all.filter((x) => x.id !== it.id && stage(x) > stage(it)).sort((a, b) => stage(a) - stage(b))[0];
                if (next) links.push({ from: it.id, to: next.id, fromName: it.name, toName: next.name, why: 'أقرب بند بعده في ترتيب الشغل', alt: true });
                if (!links.length) blocked.push(`«${it.name}» مفيش بند تاني في المشروع يتربط بيه.`);
            }
        });
        return { kind, pairs: [], lags: [], links, choices: [], blocked, defaults, itemsCount: (issue.ids || []).length, ...(links.length || blocked.length ? {} : { manual: MANUAL_REASON[kind] }) };
    }
    if (kind !== 'reversed') return { kind, pairs: [], lags: [], links: [], choices: [], blocked: [], manual: MANUAL_REASON[kind] || 'مفيش إصلاح تلقائي آمن للنوع ده.' };
    const byId = new Map(project.items.map((it) => [it.id, it]));
    const nodes = project.items.map((it) => it.id);
    const predsOf = new Map<string, Set<string>>();
    project.items.forEach((it) => predsOf.set(it.id, new Set((it.preds || []).filter((p) => byId.has(p.id)).map((p) => p.id))));
    const pairs: RepairPair[] = [];
    const choices: RepairPair[] = [];
    const blocked: string[] = [];
    const seen = new Set<string>();
    (issue.pairs || []).forEach(({ a, b }) => {
        const key = `${a}|${b}`;
        if (seen.has(key)) return;
        seen.add(key);
        const A = byId.get(a), B = byId.get(b);
        if (!A || !B) { blocked.push('بند مش موجود في المشروع — اتخطّى.'); return; }
        const link = (B.preds || []).find((p) => p.id === a);
        // القرار مش محسوم: بنعرضه للمستخدم يقلبها بنفسه بدل ما نوديه شاشة تانية
        if (!link) { choices.push({ a, b, aName: A.name, bName: B.name, type: 'FS', lag: 0 }); blocked.push('الرابط اللي الفحص شافه مش موجود بالشكل ده — ممكن تقلبها بنفسك.'); return; }
        if ((A.preds || []).some((p) => p.id === b)) { choices.push({ a, b, aName: A.name, bName: B.name, type: link.type || 'FS', lag: link.lag || 0 }); blocked.push('البنود دي مربوطة في الاتجاهين — القلب محتاج قرارك.'); return; }
        // جرّب القلب على الخريطة: لو هيعمل حلقة، ارفض الزوج ده ومتقولش إنه اتصلح
        const bp = predsOf.get(b) as Set<string>, ap = predsOf.get(a) as Set<string>;
        bp.delete(a); ap.add(b);
        if (cyclic(nodes, predsOf)) {
            bp.add(a); ap.delete(b);
            choices.push({ a, b, aName: A.name, bName: B.name, type: link.type || 'FS', lag: link.lag || 0 });
            blocked.push('قلب الرابط ده هيعمل حلقة في التسلسل — سيبناه زي ما هو إلا لو انت اخترت.');
            return;
        }
        pairs.push({ a, b, aName: A.name, bName: B.name, type: link.type || 'FS', lag: link.lag || 0 });
    });
    return { kind, pairs, lags: [], links: [], choices, blocked };
}

/** بيطبّق الإصلاحات المتفق عليها بس (قلب روابط + تقصير فروق). بيرجع البنود الجديدة + كلام يتقال للمستخدم */
export function applyRepair(project: Project, plan: RepairPlan): { items: Project['items']; note: string } {
    type Pred = Project['items'][0]['preds'][0];
    // أمان: أي رابط جديد بيعمل حلقة في التسلسل مبيتضافش — لا من صف واحد ولا من الدفعة
    const nodes = project.items.map((it) => it.id);
    const known = new Set(nodes);
    const graph = new Map<string, Set<string>>(project.items.map((it) => [it.id, new Set((it.preds || []).filter((p) => known.has(p.id)).map((p) => p.id))]));
    let skipped = 0;
    const items = project.items.map((it) => {
        let preds: Pred[] = it.preds || [];
        const dropIds = plan.pairs.filter((pair) => pair.b === it.id).map((pair) => pair.a);
        if (dropIds.length) preds = preds.filter((p) => !dropIds.includes(p.id));
        const lagFrom = new Set(plan.lags.filter((f) => f.to === it.id).map((f) => f.from));
        if (lagFrom.size) preds = preds.map((p) => (lagFrom.has(p.id) ? { ...p, lag: 0 } : p));
        const newFrom = plan.links.filter((f) => f.to === it.id).map((f) => f.from);
        if (newFrom.length) {
            const have2 = new Set(preds.map((p) => p.id));
            newFrom.forEach((fid) => {
                if (have2.has(fid) || !known.has(fid)) return;
                const set = graph.get(it.id) as Set<string>;
                set.add(fid);
                if (cyclic(nodes, graph)) { set.delete(fid); skipped += 1; return; }
                have2.add(fid);
                preds = preds.concat([{ id: fid, type: 'FS' as Pred['type'], lag: 0 } as Pred]);
            });
        }
        const adds = plan.pairs.filter((pair) => pair.a === it.id);
        if (adds.length) {
            const have = new Set(preds.map((p) => p.id));
            adds.forEach((pair) => { if (!have.has(pair.b)) preds = preds.concat([{ id: pair.b, type: pair.type as Pred['type'], lag: pair.lag } as Pred]); });
        }
        if (preds === it.preds) return it;
        return { ...it, preds };
    });
    const n = plan.pairs.length;
    const m = plan.lags.length;
    const k = plan.links.length;
    const skipNote = skipped ? ` ${arRel(skipped)} اتجاهه بيعمل حلقة في التسلسل فمتضافش.` : '';
    if (k) return { items, note: (k === 1 ? 'اتضاف رابط واحد للبند اللي كان معلّق — الدرجة اتحدّثت.' : `اتضافت ${k} روابط للبنود اللي كانت معلّقة — الدرجة اتحدّثت.`) + skipNote };
    if (m && n) return { items, note: `اتصلح ${n + m} حاجة: اتحوّل اتجاه ${arRel(n)} واتقصّر فارق ${arRel(m)} لصفر — الدرجة اتحدّثت.` };
    if (m) return { items, note: m === 1 ? 'اتقصّر فارق رابط واحد لصفر — الدرجة اتحدّثت، والبنود اللاحقة اتحركت.' : `اتقصّرت ${m} فروق روابط لصفر — الدرجة اتحدّثت، والبنود اللاحقة اتحركت.` };
    return { items, note: n === 1 ? 'اتقلبت علاقة واحدة لاتجاهها الصح — الدرجة اتحدّثت.' : `اتقلبت ${n} علاقات لاتجاهها الصح — الدرجة اتحدّثت.` };
}
