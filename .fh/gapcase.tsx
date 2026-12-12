import { SAMPLE, compute, closeScheduleGaps, scheduleGaps, type Project } from '../src/boq';
const clone = (p: any): Project => JSON.parse(JSON.stringify(p));
const base = clone(SAMPLE);
const mk = (n: number) => clone(SAMPLE).items.slice(0, n).map((it: any, i: number) => ({ ...it, id: `g${i}`, preds: [], manual: 3, manualSet: true, pin: 0, cstr: undefined, cstrOn: undefined, cstrType: undefined }));
const P = (items: any[]): Project => ({ ...clone(SAMPLE), items });
const startsOf = (p: Project) => compute(p).items.map((i: any) => ({ id: i.id, es: i.es, ef: i.ef, pin: i.pin || 0 }));
// C) بند متأخر بفارق انتظار: هل إضافة FS من اللي قبله بتقدّمه؟
const cItems = mk(3);
cItems[1].preds = [{ id: 'g0', type: 'FS', lag: 0, src: 'user', status: 'approved' }];
cItems[2].preds = [{ id: 'g1', type: 'FS', lag: 10, src: 'user', status: 'approved' }];
const C0 = P(cItems);
const C1 = P(cItems.map((it: any, i: number) => (i === 2 ? { ...it, preds: it.preds.concat([{ id: 'g0', type: 'FS', lag: 0, src: 'user', status: 'approved' }]) } : it)));
// D) نفس المشروع من غير الفارق → الفراغ بيختفي لما الفارق يتشال
const D0 = P(cItems.map((it: any, i: number) => (i === 2 ? { ...it, preds: [{ id: 'g1', type: 'FS', lag: 0, src: 'user', status: 'approved' }] } : it)));
const r = closeScheduleGaps(C0);
(window as any).__gap = {
  C: { gaps: scheduleGaps(C0), starts: startsOf(C0) },
  C_withExtraFS: { gaps: scheduleGaps(C1), starts: startsOf(C1) },
  D_noLag: { gaps: scheduleGaps(D0), starts: startsOf(D0) },
  closerOnC: { closed: r.closed, left: r.left, gaps: r.gaps },
};
