import { readFileSync } from 'node:fs';
import { compute, isAdjustmentName } from '../src/boq';
const proj = JSON.parse(readFileSync('/tmp/proj.json','utf8'));
const s = compute(proj);
const adj = s.items.filter(i=>isAdjustmentName(i.name||''));
const adjWithDur = adj.filter(i=>i.dur>0);
const codes = ['4.6','9.6','11.2','12','15-1','39'];
const named = s.items.filter(i=>codes.includes(i.code)).map(i=>({code:i.code, dur:i.dur, adj:isAdjustmentName(i.name||''), name:(i.name||'').slice(0,45)}));
console.log(JSON.stringify({adjRows:adj.length, adjWithDur:adjWithDur.length, adjDurList:adj.slice(0,12).map(i=>i.code+':'+i.dur), total:s.total, named}, null, 1));
