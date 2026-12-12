import { SAMPLE, compute, type Project } from '../src/boq';
const clone = (p: any): Project => JSON.parse(JSON.stringify(p));
const mk = (n: number) => clone(SAMPLE).items.slice(0, n).map((it: any, i: number) => ({ ...it, id: `g${i}`, preds: [], manual: 3, manualSet: true, pin: 0, cstr: undefined, cstrOn: undefined, cstrType: undefined }));
const P = (items: any[]): Project => ({ ...clone(SAMPLE), items });
const st = (p: Project) => compute(p).items.map((i: any) => ({ id: i.id, es: i.es, ef: i.ef, pin: i.pin || 0 }));
// SF حقيقي: اللاحق (g0) بيخلص بعد ما السابق (g1) يبدأ. السابق مثبّت على يوم ٩
const a = mk(2);
a[1] = { ...a[1], pin: 9 };
const A0 = P(a);
const A1 = P(a.map((it: any, i: number) => (i === 0 ? { ...it, preds: [{ id: 'g1', type: 'SF', lag: 0, src: 'user' }] } : it)));
// نفس الحالة بـ FS: اللاحق بيبدأ بعد ما السابق يبدأ + مدته
const B1 = P(a.map((it: any, i: number) => (i === 0 ? { ...it, preds: [{ id: 'g1', type: 'FS', lag: 0, src: 'user' }] } : it)));
(window as any).__gap = {
  base: { starts: st(A0) },
  sf: { starts: st(A1), total: compute(A1).total },
  fs: { starts: st(B1), total: compute(B1).total },
};
