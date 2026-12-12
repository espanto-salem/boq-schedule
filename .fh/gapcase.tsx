import { SAMPLE, compute, closeScheduleGaps, scheduleGaps, autoSequence, type Project } from '../src/boq';
const clone = (p: any): Project => JSON.parse(JSON.stringify(p));
const mk = (base: Project, n: number) => {
    const items = clone(SAMPLE).items.slice(0, n).map((it: any, i: number) => ({ ...it, id: `g${i}`, preds: [], manual: 3, manualSet: true, pin: 0, cstr: undefined, cstrOn: undefined, cstrType: undefined }));
    return { ...clone(SAMPLE), items };
};
// A) فراغ قابل للقفل: بندين متسلسلين + بند تالت متأخر بسابق بيخلص بدري
const A = mk(SAMPLE, 3);
A.items[1].preds = [{ id: 'g0', type: 'FS', lag: 0, src: 'user', status: 'approved' } as any];
A.items[2].preds = [{ id: 'g1', type: 'FS', lag: 6, src: 'user', status: 'approved' } as any]; // انتظار مقصود بفارق ٦
// B) نفس المشروع بس البند الأخير مثبّت
const B = mk(SAMPLE, 3);
B.items[1].preds = [{ id: 'g0', type: 'FS', lag: 0, src: 'user', status: 'approved' } as any];
B.items[2].pin = 9;
B.items[2].preds = [{ id: 'g1', type: 'FS', lag: 0, src: 'user', status: 'approved' } as any];
const run = (p0: Project) => {
    const before = scheduleGaps(p0);
    const r = closeScheduleGaps(p0);
    const pinsAfter = r.project.items.reduce((n, it) => n + ((it.pin || 0) > 0 ? 1 : 0), 0);
    const pinsBefore = p0.items.reduce((n, it) => n + ((it.pin || 0) > 0 ? 1 : 0), 0);
    return { before, closed: r.closed, left: r.left, gaps: r.gaps, pinsBefore, pinsAfter, total: compute(r.project).total };
};
(window as any).__gap = { A: run(A), B: run(B), seq: scheduleGaps(autoSequence(A)) };
