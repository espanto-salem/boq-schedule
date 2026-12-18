/**
 * محرّك الحل الأمثل لـ «جدول» — الواجهة العامة
 * Optimisation engine for Gadwal — public entry point.
 *
 * Two questions, one engine:
 *   1. أقصر مدة ممكنة بالأطقم اللي عندك فعلاً (resource-constrained schedule).
 *   2. أقل تكلفة إضافية للوصول لتاريخ نهاية معيّن (time/cost frontier).
 *
 * وعد مهم: كل رقم هنا جاي من خطة ممكن تنفيذها فعلاً، والمحرك بيقول الفرق عن
 * الحد الأدنى بدل ما يدّعي إنه الحل الأمثل.
 */
import type { OptimiseOptions, Plan, Pool } from './model.ts';
import { compile, planWorkCost, planCrewDays, planMoney, dursFor } from './model.ts';
import { cpmTimes } from './cpm.ts';
import { buildFrontier, startsByDay, dailyDemand, type AssignRow, type Bounds, type Point } from './frontier.ts';

export type { Plan, Pool, OptItem, OptLink, OptimiseOptions, CrashOption, Mode } from './model.ts';
export type { Point, AssignRow, Bounds } from './frontier.ts';

export interface OptimiseStats {
    /** عدد الجداول اللي اتحسبت */
    evaluations: number;
    /** زمن الحساب بالمللي ثانية — معلومة قياس بس، مش بتأثر على النتيجة */
    ms: number;
}

/**
 * الحكم اللي الشاشة بتفتح بيه: هل الأطقم هي القيد ولا لأ؟
 * وده أهم حاجة في الميزة كلها — بتقول للمستخدم فين المكسب قبل أي رقم.
 */
export interface Verdict {
    /** أقصر مدة بالأطقم دي أطول من المسار الحرج؟ يعني الأطقم هي اللي بتحكم */
    crewBound: boolean;
    /** كام يوم الأطقم بتزوّد على المسار الحرج (صفر لو مش قيد) */
    crewDaysLost: number;
    /** كام يوم أقصى ممكن نكسّبهم بالفلوس */
    compressibleDays: number;
    headline: 'logic-bound' | 'crew-bound';
    /** جمل جاهزة للعرض زي ما هي */
    lines: string[];
}

export interface OptimiseResult {
    feasible: boolean;
    notes: string[];
    /** التكلفة بالفلوس متاحة (المستخدم مدخل أسعار يوم الطقم) */
    money: boolean;
    /** نهاية المشروع بالمسار الحرج العادي (بدون قيد أطقم) */
    baseFinish: number;
    /** المسار الحرج بوحدات طقم-يوم (أساس المقارنة) */
    baseCost: number;
    baseMoney: number | null;
    baseCrewDays: number;
    /** أفضل جدول مقيَّد بالأطقم بدون أي تكسير */
    constrained: Point;
    /** منحنى الوقت/التكلفة: كل نقطة خطة كاملة قابلة للتنفيذ */
    frontier: Point[];
    /** أقل مدة ممكنة لو الأطقم مش قيد */
    floor: number;
    /** أقل مدة ممكنة مع سقف الأطقم (حد نظري) */
    resourceFloor: number;
    /** منحنى المرجع بدون قيد أطقم (للمقارنة، مش حد أدنى) */
    bounds: Bounds[];
    /** أرخص تكلفة لقصّر يوم واحد — أساس الحد الأدنى المضمون */
    minRatio: number;
    verdict: Verdict;
    stats: OptimiseStats;
}

const n0 = (v: number): string => `${Math.round(v)}`;
const egp = (v: number): string => `${Math.round(v).toLocaleString('en-EG')} ج.م`;

function verdictOf(r: Omit<OptimiseResult, 'verdict'>, opts: OptimiseOptions): Verdict {
    const crewDaysLost = Math.max(0, r.constrained.finish - r.baseFinish);
    const fastest = r.frontier[r.frontier.length - 1] || r.constrained;
    const compressibleDays = Math.max(0, r.constrained.finish - fastest.finish);
    const crewBound = crewDaysLost > 0;
    const lines: string[] = [];

    if (crewBound) {
        lines.push(`أطقمك هي اللي بتحكم: بنفس الخطة ونفس التكلفة، أقصر مدة ممكنة ${n0(r.constrained.finish)} يوم عمل، أطول من المسار الحرج (${n0(r.baseFinish)}) بـ${n0(crewDaysLost)} يوم.`);
    } else {
        lines.push(`من غير تكسير (نفس مدد بنودك)، سقف الأطقم مش بيطوّل خطتك: المدة ${n0(r.baseFinish)} يوم عمل زي المسار الحرج. الأطقم مش هي القيد — المكسب في منحنى الوقت/التكلفة تحت.`);
    }

    if (compressibleDays > 0) {
        // العلاوة بوحدات طقم-يوم بتفضل موجبة دايماً، وأيام وجود الأطقم مش مقياس للتكلفة (الوقت الإضافي بيقلّلها)
        const extra = fastest.extraMoney !== null
            ? `+${egp(fastest.extraMoney)}`
            : `+${(Math.round(fastest.extraWorkCost * 10) / 10).toFixed(1)} طقم-يوم علاوة تكسير`;
        lines.push(`أفضل خطة لقيناها هنا (بأطقم خطتك الحالية وسقف العمالة، ومن غير تغيير أي علاقة) بتوصّل لـ${n0(fastest.finish)} يوم عمل، ${n0(compressibleDays)} يوم أقل، بتكلفة إضافية ${extra}. بديل «الأسرع» في شاشة البدائل بقيود أوسع، فرقمه مختلف ومش بيتناقض مع الرقم ده.`);
    } else {
        lines.push('مفيش خطة أسرع من اللي عندك بخيارات التكسير المتاحة.');
    }

    lines.push(`الفرق عن الحد الأدنى المضمون: ${fastest.gapPct.toFixed(1)}٪ — دي خطة لقيناها، مش إثبات إنها الأمثل.`);

    if (opts.poolFromPlan) {
        const atOnce = peakAtOnce(r.constrained);
        lines.push(`«الأطقم اللي الخطة بتفترضها» = أقصى عدد أطقم بتشتغل في نفس اليوم في خطتك (${n0(atOnce)} طقم)، لأن المشروع مش مسجّل فيه عدد الأطقم اللي عندك فعلاً.`);
    }

    return { crewBound, crewDaysLost, compressibleDays, headline: crewBound ? 'crew-bound' : 'logic-bound', lines };
}

/** أقصى عدد أطقم بتشتغل في نفس اليوم في الخطة دي */
function peakAtOnce(point: Point): number {
    let peak = 0;
    for (let d = 0; d < point.finish; d += 1) {
        let sum = 0;
        for (const row of point.rows) if (d >= row.start && d < row.finish) sum += row.crew;
        if (sum > peak) peak = sum;
    }
    return peak;
}

export function optimise(plan: Plan, pool: Pool, opts: OptimiseOptions = {}): OptimiseResult {
    const started = Date.now();
    const c = compile(plan, pool, opts);
    const notes = c.notes.slice();

    const emptyPoint: Point = {
        finish: 0, crewDays: 0, workCost: 0, money: null, extraCrewDays: 0, extraWorkCost: 0, extraMoney: null,
        rows: [], crashed: [], lowerBoundCost: 0, gap: 0, gapPct: 0, refCost: 0, refPct: 0,
    };
    const empty: OptimiseResult = {
        feasible: false, notes, money: c.moneyKnown, baseFinish: 0, baseCost: 0, baseMoney: null, baseCrewDays: 0,
        constrained: emptyPoint, frontier: [], floor: 0, resourceFloor: 0, bounds: [], minRatio: 0,
        verdict: { crewBound: false, crewDaysLost: 0, compressibleDays: 0, headline: 'logic-bound', lines: [] },
        stats: { evaluations: 0, ms: 0 },
    };

    const missing = c.missing.slice();
    const blocked = missing.length || c.overCapacity.length || c.n === 0;
    if (blocked) {
        if (missing.length) notes.push(`مفيش أطقم لمجموعة: ${missing.join('، ')} — مفيش خطة ممكنة`);
        return { ...empty, notes, stats: { evaluations: 0, ms: Date.now() - started } };
    }

    const baseChoice = new Array<number>(c.n).fill(0);
    const baseDur = dursFor(c, baseChoice);
    const baseCpm = cpmTimes(c, baseDur);
    const baseCost = planWorkCost(c, baseChoice);
    const baseMoney = c.moneyKnown ? planMoney(c, baseChoice) : null;
    const baseCrewDays = planCrewDays(c, baseChoice);

    const fr = buildFrontier(c, opts);
    const frontier = fr.points;
    const constrained = frontier[0];

    const partial = {
        feasible: true,
        notes,
        money: c.moneyKnown,
        baseFinish: baseCpm.total,
        baseCost,
        baseMoney,
        baseCrewDays,
        constrained,
        frontier,
        floor: fr.floor,
        resourceFloor: fr.resourceFloor,
        bounds: fr.bounds,
        minRatio: fr.minRatio,
        stats: { evaluations: fr.evaluations, ms: Date.now() - started },
    };
    return { ...partial, verdict: verdictOf(partial, opts) };
}

/** البنود اللي بتبدأ في يوم معيّن في نقطة معيّنة — للشاشة اللي بتلف على الأيام */
export function whoStartsOn(point: Point, day: number): AssignRow[] {
    return point.rows.filter((r) => r.start === day);
}

/** أقل خطة تكلفةً بتوصل لتاريخ نهاية معيّن (بأيام العمل) */
export function planForTarget(frontier: Point[], targetFinish: number): Point | null {
    let best: Point | null = null;
    for (const p of frontier) {
        if (p.finish > targetFinish) continue;
        if (!best || p.workCost < best.workCost) best = p;
    }
    return best;
}

export { startsByDay, dailyDemand };
export { planFromProject, peakCrews, poolFromProject, crewPlanCsv, defaultRates, defaultCrewSizes, RATE_DEFAULT } from './adapter.ts';
