/**
 * توليد جدول بقيود الموارد — SGS تسلسلي بقاعدة أولوية
 * Serial schedule generation scheme with a priority rule.
 *
 * كل بند بياخد أطقم من مجموعته طول مدته، ومجموعة الشغل ما تشتغلش أكتر من
 * عدد أطقمها في نفس اليوم. النتيجة دايماً جدول ممكن تنفيذه (لو الأطقم موجودة).
 */
import type { Compiled } from './model.ts';

export interface Run {
    start: number[];
    finish: number[];
    T: number;
    /** أول بند اتأجل بسبب الموارد بدل العلاقات */
    blockedByResource: number;
}

export function serialSGS(c: Compiled, dur: number[], keys: number[]): Run {
    const n = c.n;
    const start = new Array<number>(n).fill(0);
    const finish = new Array<number>(n).fill(0);

    let horizon = 0;
    let maxLag = 0;
    for (let i = 0; i < n; i += 1) {
        horizon += dur[i];
        const list = c.preds[i];
        for (let j = 0; j < list.length; j += 1) if (list[j].lag > maxLag) maxLag = list[j].lag;
    }
    horizon += 2 * maxLag + 2;

    const used: Int32Array[] = c.tradeNames.map(() => new Int32Array(horizon));
    const capInf: boolean[] = c.cap.map((v) => !Number.isFinite(v));
    const work = c.maxWorkers > 0 ? new Int32Array(horizon) : null;


    const indeg = new Array<number>(n).fill(0);
    for (let i = 0; i < n; i += 1) indeg[i] = c.preds[i].length;
    const ready: number[] = [];
    for (let i = 0; i < n; i += 1) if (indeg[i] === 0) ready.push(i);

    let blocked = 0;

    while (ready.length) {
        // اختيار البند صاحب أقل مفتاح أولوية، والتعادل بالأصغر فهرساً — عشان النتيجة تبقى واحدة في كل تشغيل
        let pick = 0;
        for (let j = 1; j < ready.length; j += 1) {
            const a = ready[j];
            const b = ready[pick];
            if (keys[a] < keys[b] || (keys[a] === keys[b] && a < b)) pick = j;
        }
        const i = ready.splice(pick, 1)[0];
        const d = dur[i];

        let est = c.minStart[i] || 0;
        const list = c.preds[i];
        for (let j = 0; j < list.length; j += 1) {
            const { p, t, lag } = list[j];
            const cand = t === 0 ? finish[p] + lag : t === 1 ? start[p] + lag : t === 2 ? finish[p] + lag - d : start[p] + lag - d;
            if (cand > est) est = cand;
        }
        if (est < 0) est = 0;

        const tr = c.trade[i];
        const need = c.crew[i];
        const cap = c.cap[tr];
        const u = used[tr];
        let t = est;
        let waited = false;
        for (;;) {
            let bad = -1;
            const end = Math.min(t + d, horizon);
            for (let day = t; day < end; day += 1) {
                if (!capInf[tr] && u[day] + need > cap) { bad = day; break; }
                if (work && work[day] + need * c.crewSize[tr] > c.maxWorkers) { bad = day; break; }
            }
            if (bad < 0) break;
            t = bad + 1;
            waited = true;
            if (t + d >= horizon) break;
        }
        if (waited) blocked += 1;

        start[i] = t;
        finish[i] = t + d;
        for (let day = t; day < Math.min(t + d, horizon); day += 1) {
            u[day] += need;
            if (work) work[day] += need * c.crewSize[tr];
        }

        const succ = c.succs[i];
        for (let j = 0; j < succ.length; j += 1) {
            const s = succ[j].s;
            indeg[s] -= 1;
            if (indeg[s] === 0) ready.push(s);
        }
    }

    let T = 0;
    for (let i = 0; i < n; i += 1) if (finish[i] > T) T = finish[i];
    return { start, finish, T, blockedByResource: blocked };
}

/** استهلاك الأطقم يوم بيوم من جدول — بيتخدم في الفحص وفي شاشة اليوم */
export function usageByDay(c: Compiled, run: { start: number[]; finish: number[] }, dur: number[]): { crews: number[][]; workers: number[] } {
    let T = 0;
    for (let i = 0; i < c.n; i += 1) if (run.finish[i] > T) T = run.finish[i];
    const crews = c.tradeNames.map(() => new Array<number>(T).fill(0));
    const workers = new Array<number>(T).fill(0);
    for (let i = 0; i < c.n; i += 1) {
        for (let d = run.start[i]; d < run.start[i] + dur[i]; d += 1) {
            crews[c.trade[i]][d] += c.crew[i];
            workers[d] += c.crew[i] * c.crewSize[c.trade[i]];
        }
    }
    return { crews, workers };
}
