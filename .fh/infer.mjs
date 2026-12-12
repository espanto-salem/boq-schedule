import { readFileSync } from 'node:fs';
import { compute, isAdjustmentName } from '../src/boq';
const proj = JSON.parse(readFileSync('/tmp/proj.json','utf8'));
const s = compute(proj);
const it20 = s.items.find(i=>i.code==='20');
console.log(JSON.stringify({
  inferred: (s.inferredLinkIds||[]).length,
  inferredCodes: (s.inferredLinkIds||[]).map(id=>{const i=s.items.find(x=>x.id===id);return i?i.code+'→'+(i.preds[0]?.id?'prev':''):''}).slice(0,10),
  item20: it20?{es:it20.es, ef:it20.ef, dur:it20.dur, tf:it20.tf, preds:(it20.preds||[]).length}:null,
  total: s.total, calTotal: s.calTotal
}, null, 1));
