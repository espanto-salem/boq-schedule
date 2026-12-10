// «لو اتأخر»: بنحسب الجدول تاني بعد ما نأخّر بند بعدد أيام عمل — مفيش موديل ولا تخمين،
// نفس محرك الحساب (compute) بس بقيد بداية على البند المختار.
import { compute, dateFor, type Computed, type Project, type Schedule } from './boq';

export interface LateBar { id: string; name: string; es: number; ef: number; dur: number; critical: boolean; isItem: boolean }
export interface LateCase {
    itemId: string;
    name: string;
    dur: number;
    delay: number;
    /** فلوت البند في الجدول الأصلي — لو التأخير أقل منه، المشروع مش بيتأثر */
    float: number;
    baseTotal: number;
    afterTotal: number;
    /** كام يوم عمل اتزادوا على نهاية المشروع */
    shift: number;
    baseFinish: string;
    afterFinish: string;
    newCritical: { id: string; name: string }[];
    droppedCritical: { id: string; name: string }[];
    baseBars: LateBar[];
    afterBars: LateBar[];
    cycle: boolean;
    /** أقصى يوم في المحورين — عشان اللوحتين على نفس المقياس */
    axis: number;
}

const short = (name: string) => {
    const text = (name || '').trim();
    return text.length > 40 ? `${text.slice(0, 39)}…` : text;
};

const finishLabel = (project: Project, total: number) => {
    const d = dateFor(project.start, Math.max(0, Math.round(total) - 1), project.weekend || [5, 6]);
    return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
};

const barsOf = (schedule: Schedule, itemId: string): LateBar[] => (schedule.items || []).map((item) => ({
    id: item.id,
    name: item.name || '',
    es: Math.max(0, item.es || 0),
    ef: Math.max(0, item.ef || 0),
    dur: Math.max(0, item.dur || 0),
    critical: !!item.critical,
    isItem: item.id === itemId,
})).sort((a, b) => (a.es - b.es) || (a.ef - b.ef));

/** البنود اللي بتتأخر فعلًا لو البند ده اتأخر: هو نفسه + كل اللي بعده */
export function lateCase(project: Project, schedule: Schedule, itemId: string, delay: number): LateCase | null {
    const base = schedule.items.find((item) => item.id === itemId);
    if (!base || !(delay > 0)) return null;
    const after = compute(project, { [itemId]: Math.round(base.es) + Math.round(delay) });
    const baseCritical = new Set((schedule.items || []).filter((item) => item.critical).map((item) => item.id));
    const afterCritical = new Set((after.items || []).filter((item) => item.critical).map((item) => item.id));
    const pick = (item: Computed) => ({ id: item.id, name: short(item.name) });
    const newCritical = (after.items || []).filter((item) => item.critical && !baseCritical.has(item.id)).sort((a, b) => a.es - b.es).map(pick);
    const droppedCritical = (schedule.items || []).filter((item) => item.critical && !afterCritical.has(item.id)).sort((a, b) => a.es - b.es).map(pick);
    const baseTotal = Math.max(1, Math.round(schedule.total || 1));
    const afterTotal = Math.max(1, Math.round(after.total || 1));
    return {
        itemId,
        name: short(base.name),
        dur: Math.max(0, Math.round(base.dur || 0)),
        delay: Math.round(delay),
        float: Math.max(0, Math.round(base.tf || 0)),
        baseTotal,
        afterTotal,
        shift: afterTotal - baseTotal,
        baseFinish: finishLabel(project, baseTotal),
        afterFinish: finishLabel(project, afterTotal),
        newCritical,
        droppedCritical,
        baseBars: barsOf(schedule, itemId),
        afterBars: barsOf(after, itemId),
        cycle: !!after.cycle,
        axis: Math.max(baseTotal, afterTotal),
    };
}

/** البند اللي نبدأ بيه: أطول بند على المسار الحرج (أوضح مثال للمستخدم) */
export function defaultLateItem(schedule: Schedule): string {
    const items = schedule.items || [];
    const critical = items.filter((item) => item.critical);
    const pool = critical.length ? critical : items;
    const pick = pool.slice().sort((a, b) => (b.dur || 0) - (a.dur || 0))[0];
    return pick ? pick.id : '';
}

/** قائمة الاختيار: الحرج الأول (الأطول أولًا) وبعده الباقي — عشان اللي بيفكر فيه غالبًا بند حرج */
export function lateOptions(schedule: Schedule): { id: string; label: string; critical: boolean }[] {
    const items = (schedule.items || []).slice();
    const critical = items.filter((item) => item.critical).sort((a, b) => (b.dur || 0) - (a.dur || 0));
    const rest = items.filter((item) => !item.critical).sort((a, b) => (b.dur || 0) - (a.dur || 0));
    return [...critical, ...rest].map((item) => ({ id: item.id, label: `${short(item.name)} — ${Math.round(item.dur || 0)} يوم ${item.critical ? '· على المسار الحرج' : '· مش على المسار الحرج'}`, critical: !!item.critical }));
}

export const LATE_DELAYS = [1, 3, 5, 10, 20];
