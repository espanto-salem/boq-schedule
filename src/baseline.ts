// خط الأساس: لقطة مجمّدة للخطة الأصلية — ما بتتغيرش أبدًا مع المتابعة أو التعديلات، إلا لو المستخدم ثبّت خطة جديدة بنفسه.
import type { Schedule } from './boq';

export interface BaselineItem { es: number; ef: number; dur: number }
export interface BaselinePlan { at: string; total: number; items: Record<string, BaselineItem> }

// معلَما البداية/التسليم المولّدان تلقائيًا (__start/__finish) مش بنود مستخدم:
// دخولهم اللقطة كان بيعدّهم بنودًا جديدة/متشالة في كل مقارنة.
const isComputedMilestone = (id: string) => id === '__start' || id === '__finish';

export function freezeBaseline(schedule: Schedule, at: string = new Date().toISOString()): BaselinePlan {
    const items: Record<string, BaselineItem> = {};
    (schedule.items || []).filter((item) => !isComputedMilestone(item.id)).forEach((item) => {
        items[item.id] = { es: item.es, ef: item.ef, dur: item.dur };
    });
    return { at, total: schedule.total, items };
}

export interface BaselineDiff {
    baseTotal: number;
    nowTotal: number;
    totalDelta: number;
    slipped: { id: string; name: string; days: number }[];
    gained: { id: string; name: string; days: number }[];
    added: number;
    removed: number;
    onPlan: boolean;
}

export function compareBaseline(baseline: BaselinePlan | undefined, schedule: Schedule): BaselineDiff | null {
    if (!baseline || !baseline.items) return null;
    const nowTotal = schedule.total;
    const slipped: BaselineDiff['slipped'] = [];
    const gained: BaselineDiff['gained'] = [];
    let added = 0;
    let removed = 0;
    const seen = new Set<string>();
    (schedule.items || []).filter((item) => !isComputedMilestone(item.id)).forEach((item) => {
        seen.add(item.id);
        const base = baseline.items[item.id];
        if (!base) { added += 1; return; }
        const shift = Math.round(item.es - base.es);
        if (shift > 0) slipped.push({ id: item.id, name: item.code ? `${item.code} ${item.name}` : item.name, days: shift });
        else if (shift < 0) gained.push({ id: item.id, name: item.code ? `${item.code} ${item.name}` : item.name, days: -shift });
    });
    Object.keys(baseline.items).forEach((id) => { if (!isComputedMilestone(id) && !seen.has(id)) removed += 1; });
    slipped.sort((a, b) => b.days - a.days);
    gained.sort((a, b) => b.days - a.days);
    const totalDelta = nowTotal - baseline.total;
    return { baseTotal: baseline.total, nowTotal, totalDelta, slipped, gained, added, removed, onPlan: totalDelta === 0 && slipped.length === 0 && gained.length === 0 && added === 0 && removed === 0 };
}
