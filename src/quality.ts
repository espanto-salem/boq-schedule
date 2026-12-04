// فاحص جودة الجدول: بيقرا الجدول المحسوب ويطلع ملاحظات هندسية مفهومة (أطراف مفتوحة، منطق ناقص، تأخيرات طويلة، عوم عالي).
import type { Computed, Project, Schedule } from './boq';

export type QualityKind = 'open-start' | 'open-finish' | 'no-logic' | 'long-lag' | 'high-float' | 'zero-duration' | 'duplicate-name';

export interface QualityIssue {
    kind: QualityKind;
    text: string;
    count: number;
    items: string[];
}

export interface QualityReport {
    score: number;
    issues: QualityIssue[];
    total: number;
    summary: string;
}

const MAX_LIST = 6;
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
    const issues = [
        issue('open-start', openStart, 'بنود بتبدأ من غير سابق: ممكن تتحرك من غير ما تستنى حاجة، فراجع لو ليها سابق منطقي'),
        issue('open-finish', openFinish, 'بنود بتخلص قبل نهاية المشروع من غير لاحق: مش مربوطة بأي بند بعدها'),
        issue('no-logic', noLogic, 'بنود ملهاش سابق ولا لاحق خالص (منطق ناقص)'),
        issue('long-lag', longLags, 'علاقات بتأخير أكتر من 5 أيام عمل: التأخير الطويل بيخفي منطق حقيقي المفروض يبقى بند'),
        issue('high-float', highFloat, `بنود بعوم عالي (أكتر من ${highFloatLimit} يوم): مش على المسار الحرج وممكن تتأجل من غير ما تأثر`),
        issue('zero-duration', zeroDuration, 'بنود مدتها صفر'),
        issue('duplicate-name', duplicateName, 'بنود بنفس الاسم متكررة: ممكن تكون مكررة بالغلط'),
    ].filter(Boolean) as QualityIssue[];

    const weight = (kind: QualityKind) => kind === 'no-logic' ? 3 : kind === 'open-start' || kind === 'open-finish' ? 2 : 1;
    const penalty = issues.reduce((sum, entry) => sum + entry.count * weight(entry.kind), 0);
    const denom = Math.max(1, items.length);
    const score = Math.max(0, Math.round(100 - (penalty / denom) * 26));
    const top = issues.slice().sort((a, b) => b.count * weight(b.kind) - a.count * weight(a.kind))[0];
    const why = top && score < 100 ? ` أكتر حاجة نزّلت الدرجة: ${top.text.split(':')[0]} (${top.count} من ${items.length}).` : '';
    const summary = issues.length === 0
        ? `الجدول سليم: ${items.length} بند كلهم متوصلين بمنطق سليم ومفيش تأخيرات طويلة.`
        : `درجة الجودة ${score}/100 — ${issues.length === 1 ? 'نوع ملاحظة واحد' : issues.length === 2 ? 'نوعين ملاحظات' : `${issues.length} أنواع ملاحظات`} على ${items.length} بند: ${issues.map((entry) => `${entry.text.split(':')[0]} (${entry.count})`).join('، ')}.${why}`;
    return { score, issues, total: items.length, summary };
}
