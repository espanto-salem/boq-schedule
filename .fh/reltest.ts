const { compute } = await import('../src/boq');
const demo = JSON.parse(await (await fetch('demo.json')).text());
const clone = (p: any) => JSON.parse(JSON.stringify(p));
const base = clone(demo);
base.items = base.items.slice(0, 3).map((it: any, i: number) => ({ ...it, preds: [], manual: 2, manualSet: true, pin: 0 }));
const [A, B, C] = base.items;
const withLink = (succId: string, predId: string, type: string) => {
  const p = clone(base);
  const s = p.items.find((x: any) => x.id === succId);
  s.preds = [{ id: predId, type, lag: 0, src: 'user', reason: 'يدوي', conf: 'high', status: 'confirmed' }];
  return p;
};
const es = (p: any) => Object.fromEntries((compute(p) as any).items.map((i: any) => [i.id, { es: i.es, ef: i.ef }]));
const ssForward = es(withLink(B.id, A.id, 'SS'));
const ssBackward = es(withLink(B.id, A.id, 'SS')); // نفس الرابط لو اتعمل من البند المتأخر
const fsForward = es(withLink(B.id, A.id, 'FS'));
const ssSameDay = ssForward[B.id].es === ssForward[A.id].es;
const reverseSame = JSON.stringify(ssForward) === JSON.stringify(ssBackward);
(window as any).__rel = { A: A.code, B: B.code, ssForward, fsForward, ssSameDay, reverseSame };
