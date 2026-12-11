/**
 * منحنى الوقت/التكلفة — التكسير التكراري لأرخص بند حرج مع سقف الأطقم
 * Time/cost frontier by iterative crashing of the cheapest critical activity,
 * with the crew pool acting as a hard constraint.
 *
 * This is a heuristic. It never claims to be optimal: every point it reports is
 * a plan that really satisfies the links and the crew pool, and each point is
 * compared with a lower bound (the same crash model with the crew pool removed)
 * so the gap is visible.
 *
 * Every point carries three numbers the screen shows side by side:
 *   finish    — working days
 *   crewDays  — real crew-days on site under this plan
 *   money     — what those crew-days cost, when the user gave day rates
 */
import type { Compiled } from './model.ts';
import { dursFor, planWorkCost, planCrewDays, planMoney, optionCost } from './model.ts';
import { serialSGS, type Run } from './sgs.ts';
import { cpmTimes } from './cpm.ts';
import { criticalSet } from './critical.ts';
import { searchSchedule } from './local.ts';

export interface AssignRow {
    id: string;
    name?: string;
    code?: string;
    trade: string;
    /** crews the activity holds while it runs */
    crew: number;
    /** workers on site for this activity = crew × حجم الطقم بتاع التخصص */
    workers: number;
    dur: number;
    start: number;
    finish: number;
    extraCrews: number;
    overtime: number;
}

export interface Point {
    /** نهاية المشروع بأيام العمل */
    finish: number;
    /** أيام أطقم فعلية على الأرض في الخطة دي */
    crewDays: number;
    /** تكلفة الشغل بوحدات «طقم-يوم» بعد علاوات التكسير (مش فلوس) */
    workCost: number;
    /** التكلفة بالفلوس — null لو المستخدم مدخلش أسعار يوم الطقم */
    money: number | null;
    extraCrewDays: number;
    extraWorkCost: number;
    extraMoney: number | null;
    rows: AssignRow[];
    crashed: { id: string; code?: string; extraCrews: number; overtime: number; daysSaved: number; cost: number }[];
    /** حد أدنى مضمون للتكلفة عند نفس التاريخ (بوحدات طقم-يوم، مش تقدير) */
    lowerBoundCost: number;
    gap: number;
    gapPct: number;
    /** نفس الموديل بدون قيد الأطقم — مرجع للمقارنة، مش حد أدنى */
    refCost: number;
    refPct: number;
}

export interface Bounds { finish: number; workCost: number }

export interface FrontierResult {
    points: Point[];
    /** أقل مدة ممكنة لو الأطقم مش قيد */
    floor: number;
    /** أقل مدة ممكنة مع سقف الأطقم (حد نظري من الشغل الكلي) */
    resourceFloor: number;
    /** منحنى المرجع بدون قيد أطقم (مش حد أدنى) */
    bounds: Bounds[];
    /** أرخص تكلفة ممكنة لقصّر يوم واحد (بوحدات طقم-يوم) */
    minRatio: number;
    evaluations: number;
}

/** منحنى المرجع: نفس موديل التكسير بدون أي قيد موارد */
export function unconstrainedFrontier(c: Compiled): { points: Bounds[]; evaluations: number } {
    const choice = new Array<number>(c.n).fill(0);
    let dur = dursFor(c, choice);
    const points: Bounds[] = [];
    let evals = 0;

    for (let step = 0; step < c.n * 3 + 10; step += 1) {
        const cpm = cpmTimes(c, dur);
        evals += 1;
        const T = cpm.total;
        points.push({ finish: T, workCost: planWorkCost(c, choice) });
        if (T <= 1) break;

        let best: { i: number; o: number; score: number; gain: number } | null = null;
        for (let i = 0; i < c.n; i += 1) {
            if (!cpm.critical[i]) continue;
            const cur = c.options[i][choice[i]];
            for (let o = choice[i] + 1; o < c.options[i].length; o += 1) {
                const opt = c.options[i][o];
                if (opt.dur >= cur.dur) continue;
                const trial = dur.slice();
                trial[i] = opt.dur;
                const t2 = cpmTimes(c, trial).total;
                evals += 1;
                if (t2 >= T) continue;
                const gain = T - t2;
                const dCost = optionCost(c, i, opt) - optionCost(c, i, cur);
                const score = dCost / gain;
                if (!best || score < best.score || (score === best.score && gain > best.gain)) best = { i, o, score, gain };
            }
        }
        if (!best) break;
        choice[best.i] = best.o;
        dur = dursFor(c, choice);
    }
    return { points, evaluations: evals };
}

/** أقل تكلفة في منحنى المرجع لتحقيق تاريخ ≤ T */
export function lowerBoundAt(bounds: Bounds[], T: number): number {
    let best = Infinity;
    for (const b of bounds) if (b.finish <= T && b.workCost < best) best = b.workCost;
    return best;
}

/**
 * حد أدنى مضمون للتكلفة: كل يوم بتقصّره لازم يتحقق بقصّر بند، وأرخص قصّر
 * متاح بيكلّف minRatio للبند-يوم. ده حد رياضي (مش تقدير) — وبيبقى متحفظ.
 */
export function cheapestRatio(c: Compiled): number {
    let best = Infinity;
    for (let i = 0; i < c.n; i += 1) {
        const base = c.options[i][0];
        const work = c.crew[i] * c.dur[i];
        for (let o = 1; o < c.options[i].length; o += 1) {
            const opt = c.options[i][o];
            const saved = base.dur - opt.dur;
            if (saved <= 0) continue;
            // بوحدات طقم-يوم مش فلوس — عشان الحد الأدنى يتقاس بنفس وحدة workCost مهما كانت الأسعار
            const ratio = (work * (opt.factor - base.factor)) / saved;
            if (ratio < best) best = ratio;
        }
    }
    return Number.isFinite(best) ? best : 0;
}

export interface FrontierOpts {
    frontierSteps?: number;
    searchSteps?: number;
    reorderSteps?: number;
    seed?: number;
}

export function buildFrontier(c: Compiled, opts: FrontierOpts = {}): FrontierResult {
    const maxSteps = Math.max(1, Math.floor(opts.frontierSteps ?? 60));
    const reorder = Math.max(0, Math.floor(opts.reorderSteps ?? 0));
    const seed = opts.seed ?? 20261211;

    const baseChoice = new Array<number>(c.n).fill(0);
    const baseDur = dursFor(c, baseChoice);
    const baseWork = planWorkCost(c, baseChoice);
    const baseCrewDays = planCrewDays(c, baseChoice);

    const un = unconstrainedFrontier(c);
    const bounds = un.points;
    let evals = un.evaluations;
    const minRatio = cheapestRatio(c);
    const baseCpm = cpmTimes(c, baseDur).total;

    const first = searchSchedule(c, baseDur, { steps: opts.searchSteps ?? 600, seed });
    evals += first.evaluations;

    const choice = baseChoice.slice();
    let dur = baseDur.slice();
    let keys = first.keys.slice();
    let run: Run = first.run;

    // الأرضية النظرية: المسار الحرج بعد أقصى تكسير، وأرضية الشغل لكل مجموعة أطقم
    const fullyCrashed = dursFor(c, c.items.map((_, i) => c.options[i].length - 1));
    const floor = cpmTimes(c, fullyCrashed).total;
    let resourceFloor = floor;
    c.tradeNames.forEach((_, tr) => {
        if (!Number.isFinite(c.cap[tr]) || c.cap[tr] <= 0) return;
        let work = 0;
        for (let i = 0; i < c.n; i += 1) if (c.trade[i] === tr) work += c.crew[i] * c.items[i].dur;
        resourceFloor = Math.max(resourceFloor, Math.ceil(work / c.cap[tr]));
    });

    const points: Point[] = [];
    const push = (): void => {
        const rows: AssignRow[] = [];
        const crashed: Point['crashed'] = [];
        for (let i = 0; i < c.n; i += 1) {
            const opt = c.options[i][choice[i]];
            const it = c.items[i];
            rows.push({
                id: it.id, name: it.name, code: (it as { code?: string }).code,
                trade: c.tradeNames[c.trade[i]], crew: opt.crewsUsed,
                workers: opt.crewsUsed * c.crewSize[c.trade[i]],
                dur: opt.dur, start: run.start[i], finish: run.finish[i],
                extraCrews: opt.mode.extraCrews, overtime: opt.mode.overtime,
            });
            if (opt.mode.extraCrews || opt.mode.overtime) {
                crashed.push({
                    id: it.id, code: (it as { code?: string }).code,
                    extraCrews: opt.mode.extraCrews, overtime: opt.mode.overtime,
                    daysSaved: c.options[i][0].dur - opt.dur,
                    cost: optionCost(c, i, opt) - optionCost(c, i, c.options[i][0]),
                });
            }
        }
        const workCost = planWorkCost(c, choice);
        const crewDays = planCrewDays(c, choice);
        const money = c.moneyKnown ? planMoney(c, choice) : null;
        const baseMoney = c.moneyKnown ? planMoney(c, baseChoice) : null;
        const lb = baseWork + Math.max(0, baseCpm - run.T) * minRatio;
        const ref = lowerBoundAt(bounds, run.T);
        points.push({
            finish: run.T, crewDays, workCost, money,
            extraCrewDays: crewDays - baseCrewDays,
            extraWorkCost: workCost - baseWork,
            extraMoney: money !== null && baseMoney !== null ? money - baseMoney : null,
            rows, crashed,
            lowerBoundCost: lb, gap: workCost - lb,
            gapPct: lb > 0 ? ((workCost - lb) / lb) * 100 : 0,
            refCost: ref, refPct: Number.isFinite(ref) && ref > 0 ? ((workCost - ref) / ref) * 100 : 0,
        });
    };

    push();

    for (let step = 0; step < maxSteps; step += 1) {
        const T = run.T;
        const crit = criticalSet(c, dur, run);
        let best: { i: number; o: number; score: number; gain: number; dCost: number; run: Run } | null = null;

        for (let i = 0; i < c.n; i += 1) {
            if (!crit[i]) continue;
            const cur = c.options[i][choice[i]];
            for (let o = choice[i] + 1; o < c.options[i].length; o += 1) {
                const opt = c.options[i][o];
                if (opt.dur >= cur.dur) continue;
                const trial = dur.slice();
                trial[i] = opt.dur;
                const r = serialSGS(c, trial, keys);
                evals += 1;
                if (r.T >= T) continue;
                const gain = T - r.T;
                const dCost = optionCost(c, i, opt) - optionCost(c, i, cur);
                const score = dCost / gain;
                if (!best || score < best.score || (score === best.score && gain > best.gain)) best = { i, o, score, gain, dCost, run: r };
            }
        }
        if (!best || T <= floor) break;

        choice[best.i] = best.o;
        dur = dursFor(c, choice);
        run = best.run;

        if (reorder > 0) {
            const again = searchSchedule(c, dur, { steps: reorder, seed: seed + step + 1, warm: keys });
            evals += again.evaluations;
            if (again.T < run.T) { keys = again.keys; run = again.run; }
        }
        push();
    }

    return { points, floor, resourceFloor, bounds, minRatio, evaluations: evals };
}

/** البنود اللي بتبدأ في يوم معيّن — لشاشة اليوم */
export function startsByDay(point: Point): Record<number, AssignRow[]> {
    const out: Record<number, AssignRow[]> = {};
    point.rows.forEach((r) => {
        if (!out[r.start]) out[r.start] = [];
        out[r.start].push(r);
    });
    return out;
}

/** استهلاك كل مجموعة يوم بيوم في النقطة دي — للرسم والشاشة اللي بتلف على الأيام */
export function dailyDemand(point: Point): { day: number; byTrade: Record<string, number>; workers: number; starting: string[] }[] {
    const out: { day: number; byTrade: Record<string, number>; workers: number; starting: string[] }[] = [];
    const starting = startsByDay(point);
    for (let d = 0; d < point.finish; d += 1) {
        const byTrade: Record<string, number> = {};
        let workers = 0;
        point.rows.forEach((r) => {
            if (d >= r.start && d < r.finish) { byTrade[r.trade] = (byTrade[r.trade] || 0) + r.crew; workers += r.workers; }
        });
        out.push({ day: d, byTrade, workers, starting: (starting[d] || []).map((r) => r.id) });
    }
    return out;
}

export function optionLabel(o: { extraCrews: number; overtime: number }): string {
    if (o.extraCrews) return `+${o.extraCrews} طقم`;
    if (o.overtime) return `وقت إضافي ${Math.round(o.overtime * 100)}%`;
    return 'عادي';
}
