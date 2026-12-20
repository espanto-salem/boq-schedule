/**
 * وصل محرّك الحل الأمثل ببيانات التطبيق
 * Adapter: the app's Project -> the optimiser's Plan, and the crew plan back out.
 *
 * Durations come from the app's own durationOf(), so the optimiser starts from
 * exactly the numbers the scheduler shows and never re-invents them.
 */
import type { Project } from '../boq.ts';
import { durationOf, compute, dateFor, fmtDate, isActiveLink } from '../boq.ts';
import { CREW_SIZE_BY_TRADE } from '../analysis.ts';
import type { OptItem, OptLink, Plan, Pool } from './model.ts';
import type { Point } from './frontier.ts';
import { optionLabel } from './frontier.ts';

/**
 * أسعار يوم الطقم الافتراضية — سوق القاهرة، ديسمبر ٢٠٢٦، شاملة المصاريف الإدارية.
 * دي أرقام مبدئية للعرض، والمستخدم بيعدّلها؛ والتكلفة بتتحسب على الطقم مش على الفرد.
 */
export const RATE_DEFAULT: Record<string, { rate: number; team: string; size: number }> = {
    civil: { rate: 4500, team: 'نجار + حداد + 2 مساعد', size: 4 },
    arch: { rate: 1900, team: 'طقم تشطيبات من عاملين', size: 2 },
    plumbing: { rate: 1850, team: 'طقم صحي من عاملين', size: 2 },
    electrical: { rate: 2100, team: 'طقم كهرباء من عاملين', size: 2 },
    mech: { rate: 2300, team: 'طقم ميكانيكا من عاملين', size: 2 },
};

/** سعر يوم الطقم لكل تخصص */
export function defaultRates(): Record<string, number> {
    const out: Record<string, number> = {};
    Object.keys(RATE_DEFAULT).forEach((k) => { out[k] = RATE_DEFAULT[k].rate; });
    return out;
}

/** عمال الطقم الواحد لكل تخصص — نفس الافتراضي اللي التطبيق بيعرض بيه العمالة */
export function defaultCrewSizes(): Record<string, number> {
    return { ...CREW_SIZE_BY_TRADE };
}

export function planFromProject(project: Project): Plan {
    const ids = new Set(project.items.map((it) => it.id));
    const items: OptItem[] = project.items.map((it) => {
        const preds: OptLink[] = (it.preds || [])
            .filter((p) => p && p.id !== it.id && ids.has(p.id) && isActiveLink(p))
            .map((p) => ({ id: p.id, type: p.type, lag: p.lag || 0 }));
        return {
            id: it.id,
            code: it.code,
            trade: it.trade,
            name: it.name,
            crew: Math.max(1, Math.round(it.crew || 1)),
            dur: durationOf(it),
            preds,
            minStart: Math.max(0, Math.round(it.pin || 0)),
            qty: it.qty,
            prod: it.prod,
        };
    });
    return { items };
}

/** أقصى عدد أطقم كل مجموعة بيشتغل في نفس اليوم في الخطة الحالية — يعني الأطقم اللي الخطة بتفترضها */
export function peakCrews(project: Project): Record<string, number> {
    const s = compute(project);
    let days = 0;
    s.items.forEach((it) => { if (it.ef > days) days = it.ef; });
    const peak: Record<string, number> = {};
    const used = new Array<number>(days + 1).fill(0);
    const trades = new Set<string>();
    s.items.forEach((it) => trades.add(it.trade));
    trades.forEach((tr) => {
        used.fill(0);
        s.items.forEach((it) => {
            if (it.trade !== tr) return;
            for (let d = it.es; d < it.ef; d += 1) used[d] += Math.max(1, it.crew || 1);
        });
        peak[tr] = Math.max(0, ...used);
    });
    return peak;
}

/** مجموعة أطقم مبدئية من الخطة نفسها، بأسعار وأحجام أطقم افتراضية */
export function poolFromProject(project: Project, crews?: Record<string, number>): Pool {
    return {
        crews: crews || peakCrews(project),
        costPerCrewDay: defaultRates(),
        workersPerCrew: defaultCrewSizes(),
    };
}

function csvCell(value: string | number): string {
    const t = `${value}`;
    const safe = /^[\t\r ]*[=+\-@]/.test(t) ? `'${t}` : t;
    return `"${safe.replace(/"/g, '""')}"`;
}

/**
 * خطة الأطقم كنقطة معيّنة، كجدول يتفتح في إكسل يوم السبت الصبح:
 * بند ببند، الأطقم اللي عليه، بدايته ونهايته بالتواريخ، وهل اتكسّر.
 */
export function crewPlanCsv(point: Point, project: Project, tradeLabels?: Record<string, string>): string {
    const label = (t: string): string => (tradeLabels && tradeLabels[t]) || t;
    const day = (n: number): string => fmtDate(dateFor(project.start, Math.max(0, n), project.weekend));
    const head = ['الرمز', 'البند', 'المجموعة', 'عدد الأطقم', 'العمالة (فرد)', 'المدة (يوم عمل)', 'البداية', 'النهاية', 'التكسير'];
    const rows = point.rows
        .slice()
        .sort((a, b) => a.start - b.start || a.trade.localeCompare(b.trade) || (a.code || '').localeCompare(b.code || ''))
        .map((r) => [
            csvCell(r.code || ''), csvCell(r.name || ''), csvCell(label(r.trade)),
            csvCell(r.crew), csvCell(r.workers), csvCell(r.dur), csvCell(day(r.start)), csvCell(day(Math.max(0, r.finish - 1))),
            csvCell(r.extraCrews || r.overtime ? optionLabel(r) : ''),
        ].join(','));
    return [head.join(','), ...rows].join('\n');
}
