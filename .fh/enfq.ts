import { SAMPLE, compute, setHolidays, durationOf } from '../src/boq';
import { enforceLogic } from '../src/logic';
import { scheduleQuality, approvalState } from '../src/quality';
import { effectiveHolidays } from '../src/egHolidays';
setHolidays(effectiveHolidays(SAMPLE));
const r: any = enforceLogic(SAMPLE);
const p: any = r.project;
const q: any = scheduleQuality(compute(p), p);
const a: any = approvalState(q, 90);
const byId = new Map(p.items.map((i: any) => [i.id, i]));
const lags: string[] = [];
for (const it of p.items) for (const pr of (it.preds || [])) {
  const pred: any = byId.get(pr.id); if (!pred) continue;
  const pd = durationOf(pred) ?? 0; const lag = Math.abs(pr.lag || 0);
  if (lag > pd) lags.push(`${it.code} <- ${pred.code} dur ${pd} lag ${lag}`);
}
console.log(JSON.stringify({score: q.score, approval: a.label, reasons: a.reasons, kinds: (q.issues||[]).map((i:any)=>`${i.kind} x${i.count}`), lags, total: compute(p).total}, null, 1));
