// فاحص جودة الجدول: بيقرا الجدول المحسوب ويطلع ملاحظات هندسية مفهومة (أطراف مفتوحة، منطق ناقص، تأخيرات طويلة، عوم عالي).
import type { Computed, Project, Schedule } from './boq';
import { auditLinks } from './logic';

export type QualityKind = 'cycle' | 'reversed' | 'absurd-duration' | 'open-start' | 'open-finish' | 'no-logic' | 'long-lag' | 'high-float' | 'zero-duration' | 'duplicate-name';

export interface QualityIssue {
    kind: QualityKind;
    text: string;
    count: number;
    items: string[];
    short?: string;
}

export interface QualityReport {
    score: number;
    issues: QualityIssue[];
    total: number;
    summary: string;
}

const MAX_LIST = 6;
// متوسط المدة للبند اللي بعده الجدول بيبقى مستحيل عمليًا — نفس الحد اللي بيطلّع الكارت الأحمر في تاب الجدول
export const ABSURD_DAYS_PER_ITEM = 120;
const nameOf = (item: Computed) => (item.code ? `${item.code} ${item.name}` : item.name);

export function scheduleQuality(schedule: Schedule, project: Project): QualityReport {
    const items = schedule.items || [];
    const total = Math.max(1, schedule.total || 1);
    const byId = new Map(items.map((item) => [item.id, item]));
    const successors = new Map<string, number>();
    items.forEach((item) => (item.preds || []).forEach((pred) => {
        if (byId.has(pred.id)) successors.set(pred.id, (successors.get(pred.id) || 0) + 1);
    }));

    const openStart = items.filter((item) => (item.preds || []).filter((pred) => byId.has(pred.id)).length === 0 && (item.es || 0) > 0);
    const openFinish = items.filter((item) => (successors.get(item.id) || 0) === 0 && (item.ef || 0) < total);
    const noLogic = items.filter((item) => (item.preds || []).filter((pred) => byId.has(pred.id)).length === 0 && (successors.get(item.id) || 0) === 0 && items.length > 1);
    const longLags = items.filter((item) => (item.preds || []).some((pred) => Math.abs(pred.lag || 0) > 5));
    const highFloatLimit = Math.max(5, Math.round(total * 0.2));
    const highFloat = items.filter((item) => (item.tf || 0) > highFloatLimit);
    const zeroDuration = items.filter((item) => (item.dur || 0) <= 0);
    const seen = new Map<string, number>();
    items.forEach((item) => seen.set(item.name, (seen.get(item.name) || 0) + 1));
    const duplicateName = items.filter((item) => (seen.get(item.name) || 0) > 1);

    const issue = (kind: QualityKind, list: Computed[], text: string): QualityIssue | null => list.length === 0 ? null : {
        kind,
        text,
        count: list.length,
        items: list.slice(0, MAX_LIST).map(nameOf),
    };
    // فحص العلاقات نفسه (حلقات مقفولة وروابط معكوسة) لازم يدخل في الدرجة، وإلا الجدول بيطلع «سليم» وفيه عيب قاتل
    const logic = auditLinks(project);
    const cycles = logic.filter((entry) => entry.kind === 'cycle');
    const reversed = logic.filter((entry) => entry.kind === 'reversed');
    const raw = (kind: QualityKind, list: { text: string }[], text: string, short?: string): QualityIssue | null => list.length === 0 ? null : {
        kind,
        text,
        count: list.length,
        items: list.slice(0, MAX_LIST).map((entry) => entry.text),
        short,
    };
    // مدة مستحيلة = نفس سبب الكارت الأحمر، فلازم تنزل الدرجة كمان عشان الاتنين ميتناقضوش
    const perItem = items.length ? total / items.length : 0;
    const absurd = items.length >= 3 && perItem > ABSURD_DAYS_PER_ITEM;
    const absurdText = `المدة الكلية ${total} يوم عمل على ${items.length} بند — حوالي ${Math.round(perItem)} يوم للبند، وده مستحيل عمليًا (إنتاجية أو أطقم ناقصة)`;
    const absurdShort = `المدة الكلية مش منطقية (${Math.round(perItem)} يوم للبند)`;
    const issues = [
        raw('cycle', cycles, 'روابط دائرية (حلقة مقفولة): الحلقة بتعطّل حساب الجدول'),
        raw('reversed', reversed, 'روابط معكوسة: السابق واللاحق مقلوبين حسب قواعد التسلسل'),
        absurd ? raw('absurd-duration', [{ text: absurdText }], 'المدة الكلية مش منطقية: الجدول طالع أيام أكتر بكتير من طاقة البنود', absurdShort) : null,
        issue('open-start', openStart, 'بنود بتبدأ من غير سابق: ممكن تتحرك من غير ما تستنى حاجة، فراجع لو ليها سابق منطقي'),
        issue('open-finish', openFinish, 'بنود بتخلص قبل نهاية المشروع من غير لاحق: مش مربوطة بأي بند بعدها'),
        issue('no-logic', noLogic, 'بنود ملهاش سابق ولا لاحق خالص (منطق ناقص)'),
        issue('long-lag', longLags, 'علاقات بتأخير أكتر من 5 أيام عمل: التأخير الطويل بيخفي منطق حقيقي المفروض يبقى بند'),
        issue('high-float', highFloat, `بنود بسماحية عالية (أكتر من ${highFloatLimit} يوم): مش على المسار الحرج وممكن تتأجل من غير ما تأثر`),
        issue('zero-duration', zeroDuration, 'بنود مدتها صفر'),
        issue('duplicate-name', duplicateName, 'بنود بنفس الاسم متكررة: ممكن تكون مكررة بالغلط'),
    ].filter(Boolean) as QualityIssue[];

    const weight = (kind: QualityKind) => kind === 'cycle' ? 8 : kind === 'absurd-duration' ? 6 : kind === 'reversed' ? 3 : kind === 'no-logic' ? 3 : kind === 'open-start' || kind === 'open-finish' ? 2 : 1;
    const penalty = issues.reduce((sum, entry) => sum + entry.count * weight(entry.kind), 0);
    const denom = Math.max(1, items.length);
    const baseScore = Math.max(0, Math.round(100 - (penalty / denom) * 26));
    // حلقة مقفولة معناها الجدول نفسه مش محسوب، فالدرجة مينفعش تبقى عالية
    const score = schedule.cycle ? Math.min(baseScore, 30) : baseScore;
    // قاعدة العدد بالعربي: 1 مفرد، 2 مثنى، من 3 لـ10 جمع، من 11 فوق المفرد تاني بعد الرقم
    const one = (n: number, single: string, many: string, dual = '', big = '') => (n === 1 ? single : n === 2 && dual ? dual : n > 10 && big ? big.replace('#', String(n)) : many.replace('#', String(n)));
    const phrase = (entry: QualityIssue): string => {
        const n = entry.count;
        switch (entry.kind) {
            case 'cycle': return one(n, 'حلقة دائرية واحدة', '# حلقات دائرية', 'حلقتين دائريتين', '# حلقة دائرية');
            case 'reversed': return one(n, 'علاقة معكوسة واحدة', '# علاقات معكوسة', 'علاقتين معكوستين', '# علاقة معكوسة');
            case 'absurd-duration': return entry.short || 'المدة الكلية مش منطقية';
            case 'open-start': return one(n, 'بند واحد بيبدأ من غير سابق', '# بنود بتبدأ من غير سابق', 'بندين بيبدأوا من غير سابق', '# بند بيبدأوا من غير سابق');
            case 'open-finish': return one(n, 'بند واحد بيخلص من غير لاحق', '# بنود بتخلص من غير لاحق', 'بندين بيخلصوا من غير لاحق', '# بند بيخلصوا من غير لاحق');
            case 'no-logic': return one(n, 'بند واحد معزول من غير سابق ولا لاحق', '# بنود معزولة من غير سابق ولا لاحق', 'بندين معزولين من غير سابق ولا لاحق', '# بند معزولين من غير سابق ولا لاحق');
            case 'long-lag': return one(n, 'علاقة واحدة بتأخير أكتر من 5 أيام عمل', '# علاقات بتأخير أكتر من 5 أيام عمل', 'علاقتين بتأخير أكتر من 5 أيام عمل', '# علاقة بتأخير أكتر من 5 أيام عمل');
            case 'high-float': return one(n, `بند واحد بسماحية أكتر من ${highFloatLimit} يوم`, `# بنود بسماحية أكتر من ${highFloatLimit} يوم`, `بندين بسماحية أكتر من ${highFloatLimit} يوم`, `# بند بسماحية أكتر من ${highFloatLimit} يوم`);
            case 'zero-duration': return one(n, 'بند واحد مدته صفر', '# بنود مدتها صفر', 'بندين مدتهم صفر', '# بند مدتهم صفر');
            default: return one(n, 'بند واحد بنفس اسم بند تاني', '# بنود بأسماء متكررة', 'بندين بنفس الاسم', '# بند بأسماء متكررة');
        }
    };
    const joinAr = (parts: string[]) => (parts.length <= 1 ? parts.join('') : `${parts.slice(0, -1).join('، ')} و${parts[parts.length - 1]}`);
    // الأهم مش الأكتر عددًا: الحلقة المقفولة هي السبب الجذري، فتتسمّى الأول
    const rank = (kind: QualityKind) => kind === 'cycle' ? 0 : kind === 'reversed' ? 1 : kind === 'absurd-duration' ? 2 : kind === 'no-logic' ? 3 : kind === 'open-start' || kind === 'open-finish' ? 4 : 5;
    const top = issues.slice().sort((x, y) => (rank(x.kind) - rank(y.kind)) || (y.count * weight(y.kind) - x.count * weight(x.kind)))[0];
    const why = top && issues.length > 1 ? ` أكتر حاجة نزّلت الدرجة: ${phrase(top)}.` : '';
    const summary = issues.length === 0
        ? `الجدول سليم: ${items.length} بند كلهم متوصلين بمنطق سليم ومفيش تأخيرات طويلة.`
        : `في الجدول ${joinAr(issues.map(phrase))}، من أصل ${items.length} بند.${why}`;
    return { score, issues, total: items.length, summary };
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
    if (cnt('cycle')) hard.push(`${cnt('cycle')} حلقة دائرية في العلاقات`);
    if (cnt('reversed')) hard.push(`${cnt('reversed')} علاقة معكوسة`);
    if (cnt('absurd-duration')) hard.push(`المدة الكلية أكتر من ${ABSURD_DAYS_PER_ITEM} يوم عمل للبند`);
    if (hard.length) return { key: 'invalid', label: 'غير صالح للاعتماد', reasons: hard, hardBlock: true, needsOverride: false };
    const rev: string[] = [];
    if (cnt('no-logic')) rev.push(`${cnt('no-logic')} بند معزول من غير سابق ولا لاحق`);
    const openEnds = cnt('open-start') + cnt('open-finish');
    if (openEnds / n >= REVIEW_SHARE) rev.push(`${openEnds} طرف مفتوح (${pct(openEnds)}% من البنود، الحد ${Math.round(REVIEW_SHARE * 100)}%)`);
    if (cnt('long-lag') / n >= REVIEW_SHARE) rev.push(`${cnt('long-lag')} بند بعلاقة تأخير أكتر من 5 أيام (${pct(cnt('long-lag'))}% من البنود، الحد ${Math.round(REVIEW_SHARE * 100)}%)`);
    if (rev.length) return { key: 'review', label: 'يحتاج مراجعة', reasons: rev, hardBlock: false, needsOverride: true };
    if (report.score < gate) return { key: 'review', label: 'يحتاج مراجعة', reasons: [`الدرجة ${report.score} أقل من ${gate}`], hardBlock: false, needsOverride: true };
    return report.issues.length ? { key: 'prelim', label: 'صالح مبدئيًا', reasons: [report.summary], hardBlock: false, needsOverride: false } : { key: 'ok', label: 'صالح للاعتماد', reasons: [], hardBlock: false, needsOverride: false };
}
