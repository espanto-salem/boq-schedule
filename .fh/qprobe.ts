import { SAMPLE, compute } from '../src/boq';
import { scheduleQuality, approvalState } from '../src/quality';
import { auditLinks } from '../src/logic';
const p: any = SAMPLE;
const c: any = compute(p);
const q: any = scheduleQuality(c, p);
const a: any = approvalState(q, 90);
const iss = auditLinks(p);
console.log(JSON.stringify({
  items: p.items.length, total: c.total,
  score: q.score, approval: a.label, reasons: a.reasons, hard: a.hardBlock,
  kinds: (q.issues || []).map((i: any) => `${i.kind} x${i.count} | ${(i.text || '').slice(0, 80)}`),
  audit: iss.map((i: any) => `${i.kind}:${(i.text || '').slice(0, 70)}`),
  floating: p.items.filter((i: any) => !(i.preds || []).length).map((i: any) => `${i.code} ${i.name} | stage ${i.stage}`),
}, null, 1));
