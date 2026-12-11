/**
 * البنود الحرجة في جدول مقيَّد بالموارد
 * Critical activities of a resource-constrained schedule.
 *
 * The precedence graph alone is not enough once crews are the limit: an activity
 * can be late because the trade's crews were busy, not because of a link. So the
 * backward pass also walks a chain of "the activity that held the crews next",
 * which is what makes the crash search look at the right candidates.
 */
import type { Compiled } from './model.ts';
import type { Run } from './sgs.ts';

export function criticalSet(c: Compiled, dur: number[], run: Run): boolean[] {
    const n = c.n;
    const T = run.T;

    // successors = precedence links + the resource chain of each trade
    const succ: { s: number; t: number; lag: number }[][] = c.succs.map((l) => l.slice());
    c.tradeNames.forEach((_, tr) => {
        const ids: number[] = [];
        for (let i = 0; i < n; i += 1) if (c.trade[i] === tr) ids.push(i);
        // لكل بند: اللي بياخد مكانه في نفس المجموعة = أول بنود بتبدأ بعد ما يخلص.
        // مهم مع الأطقم المتوازية: بندان شغالين مع بعض بيتفرّعوا لللي بعدهم، مش واحد بس.
        for (let k = 0; k < ids.length; k += 1) {
            const a = ids[k];
            let best = Infinity;
            const targets: number[] = [];
            for (let j = 0; j < ids.length; j += 1) {
                const b = ids[j];
                if (b === a || run.start[b] < run.finish[a]) continue;
                if (run.start[b] < best) { best = run.start[b]; targets.length = 0; targets.push(b); }
                else if (run.start[b] === best) targets.push(b);
            }
            for (let j = 0; j < targets.length; j += 1) succ[a].push({ s: targets[j], t: 0, lag: 0 });
        }
    });

    // كل الروابط بتروح من بداية أبكر لبداية ألحق، فالترتيب بالبداية ترتيب طوبولوجي صالح
    const order: number[] = [];
    for (let i = 0; i < n; i += 1) order.push(i);
    order.sort((a, b) => run.start[a] - run.start[b] || a - b);

    const lf = new Array<number>(n).fill(T);
    const ls = new Array<number>(n).fill(T);
    for (let k = order.length - 1; k >= 0; k -= 1) {
        const i = order[k];
        let finish = T;
        const list = succ[i];
        for (let j = 0; j < list.length; j += 1) {
            const { s, t, lag } = list[j];
            const cand = t === 0 ? ls[s] - lag : t === 1 ? ls[s] - lag + dur[i] : t === 2 ? lf[s] - lag : lf[s] - lag + dur[i];
            if (cand < finish) finish = cand;
        }
        lf[i] = finish;
        ls[i] = finish - dur[i];
    }

    const critical = new Array<boolean>(n).fill(false);
    for (let i = 0; i < n; i += 1) critical[i] = ls[i] - run.start[i] <= 0.5;
    return critical;
}
