import { readFileSync } from 'node:fs';
import { compute, isAdjustmentName } from '../src/boq';
const proj = JSON.parse(readFileSync('/tmp/proj.json','utf8'));
const s = compute(proj);
const bad = s.items.filter(i => !isAdjustmentName(i.name) && (i.ef - 1) < i.es);
const fin = s.items.find(i=>i.id==='__finish');
const zero = s.items.filter(i => !isAdjustmentName(i.name) && !i.milestone && i.dur === 0);
console.log(JSON.stringify({total:s.total, rows:s.items.length, endBeforeStart:bad.map(i=>i.code+' '+i.es+'→'+i.ef), milestone: fin?{es:fin.es, ef:fin.ef, dur:fin.dur, endIdx:fin.ef-1}:null, zeroDurActivities:zero.length}, null, 1));
