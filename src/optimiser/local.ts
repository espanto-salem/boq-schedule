/**
 * بحث محلي على ترتيب الأولويات
 * Local search over the priority keys of the serial SGS.
 *
 * The SGS picks, among the activities that are ready, the one with the lowest
 * key. Any key vector therefore produces a feasible, precedence-correct
 * schedule, so keys can be swapped freely while searching. The search is a
 * seeded hill climb with a fixed number of evaluations — no wall clock, no
 * randomness that depends on the machine, so the answer is identical every run.
 */
import type { Compiled } from './model.ts';
import { prng } from './model.ts';
import { serialSGS, type Run } from './sgs.ts';
import { cpmTimes } from './cpm.ts';

export interface SearchResult {
    keys: number[];
    run: Run;
    T: number;
    evaluations: number;
}

export function searchSchedule(c: Compiled, dur: number[], opts: { steps?: number; seed?: number; warm?: number[] } = {}): SearchResult {
    const n = c.n;
    const steps = Math.max(0, Math.floor(opts.steps ?? 600));
    const seed = opts.seed ?? 20261211;
    const cpm = cpmTimes(c, dur);

    let evals = 0;
    const evalKeys = (keys: number[]): Run => { evals += 1; return serialSGS(c, dur, keys); };

    const better = (a: Run, b: Run | null): boolean => {
        if (!b) return true;
        if (a.T !== b.T) return a.T < b.T;
        return a.blockedByResource < b.blockedByResource;
    };

    const candidates: number[][] = [];
    // قاعدة الكلاسيك: أقل نهاية متأخرة الأول (LFT)
    const lft: number[] = [];
    for (let i = 0; i < n; i += 1) lft.push(cpm.lf[i]);
    candidates.push(lft);
    // أقل بداية مبكرة
    const est: number[] = [];
    for (let i = 0; i < n; i += 1) est.push(cpm.es[i] + 1e-6 * i);
    candidates.push(est);
    // البنود اللي وراها شغل أكتر الأول
    const succ: number[] = [];
    for (let i = 0; i < n; i += 1) succ.push(-c.succs[i].length + 1e-6 * i);
    candidates.push(succ);
    if (opts.warm) candidates.push(opts.warm.slice());

    let bestKeys: number[] | null = null;
    let bestRun: Run | null = null;
    for (const keys of candidates) {
        const run = evalKeys(keys);
        if (better(run, bestRun)) { bestRun = run; bestKeys = keys.slice(); }
    }

    // لو وصلنا لطول المسار الحرج بدون قيود، مفيش ترتيب أحسن — نوقف على طول
    const optimal = bestRun !== null && bestRun.T <= cpm.total;
    if (steps > 0 && bestKeys && bestRun && !optimal) {
        const rand = prng(seed);
        const keys = bestKeys.slice();
        let cur = bestRun;
        let sinceImprove = 0;
        for (let s = 0; s < steps; s += 1) {
            const i = Math.floor(rand() * n);
            const j = Math.floor(rand() * n);
            if (i === j) continue;
            const ki = keys[i];
            keys[i] = keys[j];
            keys[j] = ki;
            const run = evalKeys(keys);
            if (better(run, cur)) {
                cur = run;
                bestKeys = keys.slice();
                bestRun = run;
                sinceImprove = 0;
            } else {
                keys[j] = keys[i];
                keys[i] = ki;
                sinceImprove += 1;
                // لو وقفنا نحسّن فترة، نبدأ من أحسن حل معروف بدل ما نلف في نفس المكان
                if (sinceImprove > 120) {
                    for (let k = 0; k < n; k += 1) keys[k] = bestKeys[k];
                    sinceImprove = 0;
                }
            }
        }
    }

    const finalRun = bestRun as Run;
    return { keys: bestKeys as number[], run: finalRun, T: finalRun.T, evaluations: evals };
}
