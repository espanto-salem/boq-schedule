import { readFileSync } from 'node:fs';
import { compute } from '../src/boq';
import { scheduleQuality } from '../src/quality';
const proj = JSON.parse(readFileSync('/tmp/proj.json','utf8'));
const before = compute(proj);
const repB = scheduleQuality(before, proj);
const ofB = repB.issues.find(i=>i.kind==='open-finish');
const after = compute(proj);
const ofA = scheduleQuality(after, proj).issues.find(i=>i.kind==='open-finish');
const fin = after.items.find(i=>i.id==='__finish');
console.log(JSON.stringify({
  itemsBefore: before.items.length, itemsAfter: after.items.length,
  openFinishBefore: ofB?.count || 0, openFinishAfter: ofA?.count || 0,
  finish: fin?{es:fin.es, ef:fin.ef, dur:fin.dur, preds:(fin.preds||[]).length}:null,
  total: after.total, critical: after.criticalIds.length
}, null, 1));
