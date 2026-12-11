/**
 * المسار الحرج بدون قيود موارد (CPM) — بيتخدم كأساس للمقارنة وللحد الأدنى
 * Unconstrained CPM: forward/backward pass over the compiled plan.
 * Used for the lower bounds and for the priority keys, never as the answer.
 */
import type { Compiled } from './model.ts';

export interface CpmResult {
    es: number[];
    ef: number[];
    ls: number[];
    lf: number[];
    total: number;
    critical: boolean[];
    topo: number[];
}

/** forward + backward pass. dur is passed in so crashing can reuse the same graph. */
export function cpmTimes(c: Compiled, dur: number[]): CpmResult {
    const n = c.n;
    const topo = topoOf(c);
    const es = new Array<number>(n).fill(0);
    const ef = new Array<number>(n).fill(0);

    for (let k = 0; k < topo.length; k += 1) {
        const i = topo[k];
        let start = c.minStart[i] || 0;
        const list = c.preds[i];
        for (let j = 0; j < list.length; j += 1) {
            const { p, t, lag } = list[j];
            const ps = es[p];
            const pf = ef[p];
            const cand = t === 0 ? pf + lag : t === 1 ? ps + lag : t === 2 ? pf + lag - dur[i] : ps + lag - dur[i];
            if (cand > start) start = cand;
        }
        es[i] = Math.max(0, start);
        ef[i] = es[i] + dur[i];
    }

    let total = 0;
    for (let i = 0; i < n; i += 1) if (ef[i] > total) total = ef[i];

    const ls = new Array<number>(n).fill(total);
    const lf = new Array<number>(n).fill(total);
    for (let k = topo.length - 1; k >= 0; k -= 1) {
        const i = topo[k];
        let finish = total;
        const list = c.succs[i];
        for (let j = 0; j < list.length; j += 1) {
            const { s, t, lag } = list[j];
            const cand = t === 0 ? ls[s] - lag : t === 1 ? ls[s] - lag + dur[i] : t === 2 ? lf[s] - lag : lf[s] - lag + dur[i];
            if (cand < finish) finish = cand;
        }
        lf[i] = finish;
        ls[i] = finish - dur[i];
    }

    const critical = new Array<boolean>(n).fill(false);
    for (let i = 0; i < n; i += 1) critical[i] = total > 0 && Math.abs(ls[i] - es[i]) < 1e-9;
    return { es, ef, ls, lf, total, critical, topo };
}

/** topological order over the compiled graph, computed once and cached on the object */
export function topoOf(c: Compiled): number[] {
    const cached = (c as unknown as { _topo?: number[] })._topo;
    if (cached) return cached;
    const n = c.n;
    const indeg = new Array<number>(n).fill(0);
    for (let i = 0; i < n; i += 1) indeg[i] = c.preds[i].length;
    const queue: number[] = [];
    for (let i = 0; i < n; i += 1) if (indeg[i] === 0) queue.push(i);
    const out: number[] = [];
    let head = 0;
    while (head < queue.length) {
        const i = queue[head];
        head += 1;
        out.push(i);
        const list = c.succs[i];
        for (let j = 0; j < list.length; j += 1) {
            const s = list[j].s;
            indeg[s] -= 1;
            if (indeg[s] === 0) queue.push(s);
        }
    }
    (c as unknown as { _topo?: number[] })._topo = out;
    return out;
}
