/**
 * محرّك الحل الأمثل — أنواع البيانات والتجميع (compile)
 * Optimisation engine — data model and compilation.
 *
 * Pure module: no imports from the app. The caller passes durations, trades and
 * crew counts that the existing scheduler already computed, so the optimiser
 * never disagrees with the app about how long an activity takes.
 */

export type LinkKind = 'FS' | 'SS' | 'FF' | 'SF';

// عدّاد البنود بالعربي الصح (الوحدة/المثنى/3–10/11+) — الملف ده من غير imports من التطبيق
const band = (n: number): string => n === 1 ? 'بند واحد' : n === 2 ? 'بندين' : n <= 10 ? `${n} بنود` : `${n} بند`;

export interface OptLink { id: string; type: LinkKind; lag: number }

export interface OptItem {
    id: string;
    /** trade key — must exist in Pool.crews */
    trade: string;
    name?: string;
    /** كود البند في المقايسة — بيتطبع في تصدير خطة الأطقم */
    code?: string;
    /** crews the item keeps busy while it runs (>= 1) */
    crew: number;
    /** normal duration in working days (the scheduler's own number) */
    dur: number;
    preds: OptLink[];
    /** earliest start the plan already imposes (pin / constraint), in working-day index */
    minStart?: number;
    /** when qty and prod are both given, an extra crew shortens the duration with the app formula */
    qty?: number;
    prod?: number;
}

export interface Plan { items: OptItem[] }

export interface Pool {
    /** crews available per trade */
    crews: Record<string, number>;
    /** cost of one crew for one day, per trade. Omitted => costs are counted in crew-days */
    costPerCrewDay?: Record<string, number>;
    /** extra crew on an activity costs this much more than a normal crew (percent, default 25) */
    extraCrewPremiumPct?: number;
    /** overtime hours cost this much more per hour (percent, default 40) */
    overtimePremiumPct?: number;
    /** optional site-wide cap on workers per day */
    maxWorkers?: number;
    /** عمال الطقم الواحد: رقم واحد لكل التخصصات، أو رقم لكل تخصص (مدني 4 والباقي 2 افتراضي) */
    workersPerCrew?: number | Record<string, number>;
    /** Arabic labels for the trades, so notes read like the rest of the app */
    labels?: Record<string, string>;
}

export interface Mode { extraCrews: number; overtime: number }

export const NO_MODE: Mode = { extraCrews: 0, overtime: 0 };

export interface CrashOption {
    mode: Mode;
    dur: number;
    /** crews the activity holds while running under this option */
    crewsUsed: number;
    /** multiplier on the activity's work (premium paid for crashing) */
    factor: number;
}

export interface OptimiseOptions {
    /** overtime steps to offer, as fractions of the duration (default [0.15, 0.3]) */
    overtimeSteps?: number[];
    /** how many extra crews to offer per activity (default 2) */
    maxExtraCrews?: number;
    /** serial-SGS evaluations for the resource-constrained search (default 600) */
    searchSteps?: number;
    /** frontier iterations, each one crash decision (default 60) */
    frontierSteps?: number;
    /** seed for the local search (default 20261211) */
    seed?: number;
    /** priority rules tried before local search */
    rules?: PriorityRule[];
    /** الأطقم جاية من الخطة نفسها (ذروة اللي بتشتغل) مش من رقم كتبه المستخدم */
    poolFromPlan?: boolean;
}

export type PriorityRule = 'lft' | 'est' | 'succ';

/** deterministic PRNG (mulberry32) — the same seed gives the same sequence on every machine */
export function prng(seed: number): () => number {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/** link type as the scheduler reads it: 0 FS, 1 SS, 2 FF, 3 SF */
export function linkCode(kind: LinkKind): number {
    return kind === 'FS' ? 0 : kind === 'SS' ? 1 : kind === 'FF' ? 2 : 3;
}

export interface Compiled {
    n: number;
    items: OptItem[];
    /** normal durations */
    dur: number[];
    crew: number[];
    trade: number[];
    tradeNames: string[];
    /** crews available per trade (Infinity when the pool does not limit it) */
    cap: number[];
    rate: number[];
    moneyKnown: boolean;
    preds: { p: number; t: number; lag: number }[][];
    succs: { s: number; t: number; lag: number }[][];
    minStart: number[];
    /** [0] is always the normal option */
    options: CrashOption[][];
    /** عمال الطقم لكل تخصص (بنفس ترتيب tradeNames) */
    crewSize: number[];
    maxWorkers: number;
    cycle: boolean;
    /** items whose links had to be dropped to break a cycle */
    cycleIds: string[];
    /** trades the pool does not mention at all */
    missing: string[];
    /** items that need more crews than their trade has */
    overCapacity: string[];
    notes: string[];
}

const num = (v: unknown, d: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : d);

/**
 * Turn a plan + resource pool into the flat arrays the scheduler walks.
 * Everything is computed once here so a schedule run is pure arithmetic.
 */
export function compile(plan: Plan, pool: Pool, opts: OptimiseOptions = {}): Compiled {
    const items = plan.items;
    const n = items.length;
    const notes: string[] = [];

    const idx = new Map<string, number>();
    items.forEach((it, i) => { if (!idx.has(it.id)) idx.set(it.id, i); });

    const tradeNames: string[] = [];
    const tradeOf = new Map<string, number>();
    const trade: number[] = items.map((it) => {
        const key = `${it.trade || ''}`;
        let t = tradeOf.get(key);
        if (t === undefined) { t = tradeNames.length; tradeOf.set(key, t); tradeNames.push(key); }
        return t;
    });

    const crewSize: number[] = tradeNames.map((name) => {
        const v = pool.workersPerCrew;
        if (typeof v === "number") return num(v, 4);
        if (v && typeof v === "object" && typeof v[name] === "number") return num(v[name], 4);
        return 4;
    });
    const maxWorkers = num(pool.maxWorkers, 0);

    const label = (key: string): string => (pool.labels && pool.labels[key]) || key;
    const missing: string[] = [];
    const cap: number[] = tradeNames.map((name) => {
        const v = pool.crews ? pool.crews[name] : undefined;
        if (typeof v === 'number' && Number.isFinite(v)) return Math.max(0, Math.floor(v));
        missing.push(name);
        notes.push(`مفيش عدد أطقم محدَّد لمجموعة «${label(name)}» — مفيش خطة ممكنة غير لما تحدد الأطقم`);
        return 0;
    });
    tradeNames.forEach((name, t) => { if (cap[t] === 0 && !missing.includes(name)) notes.push(`عدد أطقم «${label(name)}» صفر — البنود دي مش هتتشغّل`); });

    const moneyKnown = !!(pool.costPerCrewDay && Object.keys(pool.costPerCrewDay).length);
    const rate: number[] = tradeNames.map((name) => {
        const v = pool.costPerCrewDay ? pool.costPerCrewDay[name] : undefined;
        return typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 1;
    });

    const dur: number[] = items.map((it) => Math.max(1, Math.round(num(it.dur, 1))));
    const crew: number[] = items.map((it) => Math.max(1, Math.round(num(it.crew, 1))));

    const preds: { p: number; t: number; lag: number }[][] = items.map(() => []);
    const succs: { s: number; t: number; lag: number }[][] = items.map(() => []);
    items.forEach((it, i) => {
        const seen = new Set<string>();
        (it.preds || []).forEach((link) => {
            if (!link) return;
            const p = idx.get(link.id);
            if (p === undefined || p === i) return;
            const key = `${link.id}|${link.type}`;
            if (seen.has(key)) return;
            seen.add(key);
            const t = linkCode(link.type);
            const lag = Math.round(num(link.lag, 0));
            preds[i].push({ p, t, lag });
            succs[p].push({ s: i, t, lag });
        });
    });

    // cycles: drop the links of whatever is left over after a topological pass, and say so
    const order = topoOrder(n, preds);
    const cycleIds: string[] = [];
    if (order.length < n) {
        const inCycle = new Set<number>();
        for (let i = 0; i < n; i += 1) if (order.indexOf(i) < 0) inCycle.add(i);
        inCycle.forEach((i) => {
            cycleIds.push(items[i].id);
            preds[i] = [];
        });
        succs.forEach((list, p) => { succs[p] = list.filter((e) => !inCycle.has(e.s)); });
        notes.push(`فيه ${band(cycleIds.length)} في حلقة مقفولة — اتشالت روابطهم عشان الجدول يتحسب`);
    }

    const overtimeSteps = (opts.overtimeSteps || [0.15, 0.3]).slice();
    const maxExtra = Math.max(0, Math.floor(num(opts.maxExtraCrews, 2)));
    const premExtra = num(pool.extraCrewPremiumPct, 25) / 100;
    const premOt = num(pool.overtimePremiumPct, 40) / 100;

    const options: CrashOption[][] = items.map((it, i) => {
        const base: CrashOption[] = [{ mode: NO_MODE, dur: dur[i], crewsUsed: crew[i], factor: 1 }];
        const d0 = dur[i];
        const c0 = crew[i];
        for (let k = 1; k <= maxExtra; k += 1) {
            const used = c0 + k;
            if (Number.isFinite(cap[trade[i]]) && used > cap[trade[i]]) break;
            if (!(num(it.qty, 0) > 0 && num(it.prod, 0) > 0)) break;
            const nd = shorten(it, d0, c0, used);
            if (nd >= base[base.length - 1].dur) continue;
            // نفس كمية الشغل، بس الطقم الزيادة بيتدفع أغلى — والعلاوة على نسبة الأطقم الزيادة
            base.push({ mode: { extraCrews: k, overtime: 0 }, dur: nd, crewsUsed: used, factor: 1 + (premExtra * k) / used });
        }
        overtimeSteps.forEach((o) => {
            const nd = Math.max(1, Math.ceil(d0 * (1 - o)));
            if (nd >= base[base.length - 1].dur) return;
            // ساعات إضافية: نفس الشغل، وعلاوة على ساعات الوقت الإضافي بس
            base.push({ mode: { extraCrews: 0, overtime: o }, dur: nd, crewsUsed: c0, factor: 1 + premOt * o });
        });
        return base;
    });

    const overCapacity: string[] = [];
    items.forEach((it, i) => {
        if (Number.isFinite(cap[trade[i]]) && crew[i] > cap[trade[i]]) overCapacity.push(it.id);
    });
    if (overCapacity.length) notes.push(`${band(overCapacity.length)} محتاج أطقم أكتر من المتاح في مجموعته — مفيش خطة ممكنة بالأطقم دي`);

    return {
        n, items, dur, crew, trade, tradeNames, cap, rate, moneyKnown,
        preds, succs,
        minStart: items.map((it) => Math.max(0, Math.round(num(it.minStart, 0)))),
        options, crewSize, maxWorkers,
        cycle: cycleIds.length > 0, cycleIds, missing, overCapacity, notes,
    };
}

/** duration with one more crew, using the app's own productivity formula.
 *  With no quantity/productivity there is nothing honest to scale, so the
 *  activity simply offers no extra-crew option. */
function shorten(it: OptItem, d0: number, c0: number, used: number): number {
    const qty = num(it.qty, 0);
    const prod = num(it.prod, 0);
    if (qty > 0 && prod > 0) return Math.max(1, Math.ceil(qty / (prod * used)));
    return d0;
}

/** topological order over the precedence graph (Kahn); shorter than n when there is a cycle */
export function topoOrder(n: number, preds: { p: number }[][]): number[] {
    const indeg = new Array<number>(n).fill(0);
    preds.forEach((list) => list.forEach(() => { /* counted below */ }));
    for (let i = 0; i < n; i += 1) indeg[i] = preds[i].length;
    const queue: number[] = [];
    for (let i = 0; i < n; i += 1) if (indeg[i] === 0) queue.push(i);
    const out: number[] = [];
    let head = 0;
    while (head < queue.length) {
        const i = queue[head]; head += 1;
        out.push(i);
        // successors are rebuilt from preds so the order stays independent of the succ list
        for (let j = 0; j < n; j += 1) {
            if (preds[j].some((p) => p.p === i)) {
                indeg[j] -= preds[j].filter((p) => p.p === i).length;
                if (indeg[j] === 0) queue.push(j);
            }
        }
    }
    return out;
}

/** تكلفة بند واحد تحت خيار: نفس شغله الأصلي، بس بضرب علاوة التكسير */
export function optionCost(c: Compiled, i: number, opt: CrashOption): number {
    const work = c.crew[i] * c.dur[i];
    return c.rate[c.trade[i]] * work * opt.factor;
}

/** تكلفة الشغل بوحدات «طقم-يوم» بعد العلاوات — مش فلوس، ومستقلة عن الأسعار */
export function planWorkCost(c: Compiled, choice: number[]): number {
    let total = 0;
    for (let i = 0; i < c.n; i += 1) {
        const opt = c.options[i][choice[i]] || c.options[i][0];
        total += c.crew[i] * c.dur[i] * opt.factor;
    }
    return total;
}

/** أيام الأطقم الحقيقية على الأرض تحت الخيارات المختارة */
export function planCrewDays(c: Compiled, choice: number[]): number {
    let total = 0;
    for (let i = 0; i < c.n; i += 1) {
        const opt = c.options[i][choice[i]] || c.options[i][0];
        total += opt.crewsUsed * opt.dur;
    }
    return total;
}

/** التكلفة بالفلوس — نفس planWorkCost لما مفيش أسعار مدخلة */
export function planMoney(c: Compiled, choice: number[]): number {
    let total = 0;
    for (let i = 0; i < c.n; i += 1) total += optionCost(c, i, c.options[i][choice[i]] || c.options[i][0]);
    return total;
}

export function dursFor(c: Compiled, choice: number[]): number[] {
    return c.items.map((_, i) => (c.options[i][choice[i]] || c.options[i][0]).dur);
}
