import { SAMPLE, compute, durationOf } from '../src/boq';
const p: any = SAMPLE;
const c: any = compute(p);
const byId = new Map(p.items.map((i: any) => [i.id, i]));
const sched = new Map((c.items || []).map((i: any) => [i.id, i]));
for (const it of p.items) {
  for (const pr of (it.preds || [])) {
    const pred: any = byId.get(pr.id);
    if (!pred) continue;
    const pd = durationOf(pred) ?? pred.days ?? 0;
    const lag = Math.abs(pr.lag || 0);
    if (lag > pd) {
      const s: any = sched.get(it.id) || {};
      console.log(`${it.code} ${it.name} | stage ${it.stage} | pred ${pred.code} ${pred.name} (dur ${pd}) | lag ${pr.lag} | type ${pr.type || 'FS'}`);
    }
  }
}
console.log('--- items ---');
for (const it of p.items) console.log(`${it.code} | st${it.stage} | ${it.name} | days ${durationOf(it)} | preds ${(it.preds||[]).map((x:any)=>x.id).join(',')}`);
