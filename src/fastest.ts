// محرك واحد لأقصى ضغط ممكن على الجدول (fastest plan).
// كل من كارت «الموعد النهائي» وبديل «الأسرع» في شاشة البدائل بيستخدموا الدالة دي،
// فمستحيل يطلع رقمين مختلفين لنفس المشروع.
import { compute, dateFor, durationOf, type Project } from './boq';

export type MoveKind = 'زيادة طقم' | 'تقصير مدة' | 'تشغيل متوازي';

export interface FastMove {
    id: string;
    name: string;
    action: MoveKind;
    detail: string;
    days: number;
    risk: boolean;
}

export interface FastestPlan {
    /** المشروع بعد تطبيق كل الإجراءات */
    project: Project;
    /** الإجراءات بالترتيب */
    rows: FastMove[];
    /** إجمالي أيام العمل بعد الضغط */
    total: number;
    /** البنود اللي اتغيرت */
    changed: Set<string>;
    /** تاريخ النهاية (آخر يوم عمل شامل) بعد الضغط */
    end: Date;
}

const MAX_CREW = 6;
const MIN_DUR_TO_SPEED = 3;

function cloneProject(project: Project): Project {
    return { ...project, items: project.items.map((item) => ({ ...item, preds: (item.preds || []).map((pred) => ({ ...pred })) })) };
}

/**
 * أقصى ضغط ممكن: في كل خطوة بيختار الإجراء اللي بيوفّر أكتر أيام على المسار الحرج
 * (زيادة طقم لحد 6 أطقم للبنود اللي مدتها 3 أيام أو أكتر، تقصير مدة يدوية، تحويل FS لـSS بدون فارق)،
 * وبيوقف لما مفيش إجراء بيوفّر وقت. النتيجة حتمية ومفيش أي تقدير من نموذج خارجي.
 */
function* fastestSteps(project: Project, maxSteps: number): Generator<void, FastestPlan, void> {
    const start = compute(project);
    if (start.cycle || !project.items.length) {
        const end = dateFor(project.start, Math.max(0, start.total - 1), project.weekend);
        return { project, rows: [], total: start.total, changed: new Set<string>(), end };
    }

    let working = cloneProject(project);
    let current = start;
    const rows: FastMove[] = [];
    const changed = new Set<string>();

    for (let step = 0; step < maxSteps; step += 1) {
        const critical = current.items.filter((item) => item.critical).sort((a, b) => b.dur - a.dur);
        let best: { next: Project; total: number; row: FastMove } | null = null;

        for (const item of critical.slice(0, 16)) {
            const source = working.items.find((x) => x.id === item.id);
            if (!source) continue;

            // (1) زيادة طقم — أسرع إجراء وأكثره واقعية
            if ((source.crew || 1) < MAX_CREW && durationOf(source) >= MIN_DUR_TO_SPEED) {
                const next = { ...working, items: working.items.map((x) => (x.id === source.id ? { ...x, crew: (x.crew || 1) + 1, manual: 0 } : x)) };
                const sched = compute(next);
                yield;
                const saved = current.total - sched.total;
                if (saved > 0 && (!best || saved > best.row.days)) {
                    best = { next, total: sched.total, row: { id: source.id, name: source.name, action: 'زيادة طقم', detail: `الطقم ${source.crew || 1} ← ${(source.crew || 1) + 1}`, days: saved, risk: false } };
                }
            }

            // (2) تقصير المدة اليدوية
            if ((source.manual || 0) > 1) {
                const next = { ...working, items: working.items.map((x) => (x.id === source.id ? { ...x, manual: Math.max(1, (x.manual || 1) - 1) } : x)) };
                const sched = compute(next);
                yield;
                const saved = current.total - sched.total;
                if (saved > 0 && (!best || saved > best.row.days)) {
                    best = { next, total: sched.total, row: { id: source.id, name: source.name, action: 'تقصير مدة', detail: `المدة ${source.manual} ← ${Math.max(1, (source.manual || 1) - 1)} يوم`, days: saved, risk: (source.manual || 1) - 1 < Math.ceil(durationOf(source) * 0.5) } };
                }
            }

            // (3) تحويل علاقة FS لـSS بدون فارق — تسريع بالتوازي
            const fsPred = (source.preds || []).find((pred) => pred.type === 'FS' && !pred.lag);
            if (fsPred) {
                const next = { ...working, items: working.items.map((x) => (x.id === source.id ? { ...x, preds: x.preds.map((pred) => (pred.id === fsPred.id ? { ...pred, type: 'SS' as const } : pred)) } : x)) };
                const sched = compute(next);
                yield;
                const saved = current.total - sched.total;
                if (saved > 0 && (!best || saved > best.row.days)) {
                    best = { next, total: sched.total, row: { id: source.id, name: source.name, action: 'تشغيل متوازي', detail: 'العلاقة FS ← SS (بداية مع بداية)', days: saved, risk: true } };
                }
            }
        }

        if (!best) break;
        working = best.next;
        current = compute(working);
        yield;
        rows.push(best.row);
        changed.add(best.row.id);
    }

    return {
        project: working,
        rows,
        total: current.total,
        changed,
        end: dateFor(project.start, Math.max(0, current.total - 1), project.weekend),
    };
}

const fastCache = new WeakMap<Project, Map<number, FastestPlan>>();
function fastGet(project: Project, maxSteps: number): FastestPlan | undefined { const m = fastCache.get(project); return m ? m.get(maxSteps) : undefined; }
function fastPut(project: Project, maxSteps: number, plan: FastestPlan): FastestPlan { let m = fastCache.get(project); if (!m) { m = new Map(); fastCache.set(project, m); } m.set(maxSteps, plan); return plan; }

/** نفس النتيجة بالظبط، متخزنة على نفس كائن المشروع. */
export function fastestPlan(project: Project, maxSteps = 40): FastestPlan {
    const hit = fastGet(project, maxSteps);
    if (hit) return hit;
    const g = fastestSteps(project, maxSteps);
    for (;;) { const r = g.next(); if (r.done) return fastPut(project, maxSteps, r.value); }
}
/** نفس الحساب على شرائح قصيرة بتسيب الشاشة تتحرك بين الشريحة والتانية. */
export function fastestPlanCached(project: Project, maxSteps = 40): FastestPlan | undefined { return fastGet(project, maxSteps); }
export async function fastestPlanAsync(project: Project, maxSteps = 40, cancelled?: () => boolean): Promise<FastestPlan | null> {
    const hit = fastGet(project, maxSteps);
    if (hit) return hit;
    await new Promise<void>((res) => setTimeout(res, 1200));
    if (cancelled && cancelled()) return null;
    const g = fastestSteps(project, maxSteps);
    let t0 = Date.now();
    for (;;) {
        const r = g.next();
        if (r.done) return fastPut(project, maxSteps, r.value);
        if (Date.now() - t0 > 10) {
            await new Promise<void>((res) => setTimeout(res, 35));
            if (cancelled && cancelled()) return null;
            t0 = Date.now();
        }
    }
}

/** قرار الخطة: نفس الحالة اللي البانر والكارت بيعرضوها — مصدر واحد للاتساق */
export type PlanVerdict = 'ontime' | 'reachable' | 'impossible' | 'invalid';

export function planVerdict(currentTotal: number, targetIndex: number, fastestTotal: number): PlanVerdict {
    if (!Number.isFinite(targetIndex) || targetIndex < 0) return 'invalid';
    if (currentTotal <= targetIndex) return 'ontime';
    if (fastestTotal <= targetIndex) return 'reachable';
    return 'impossible';
}
