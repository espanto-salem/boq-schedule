import { readFileSync } from 'node:fs';
import { compute, isAdjustmentName } from '../src/boq';
const proj = JSON.parse(readFileSync('/tmp/proj.json','utf8'));
const s = compute(proj);
const it = s.items.find(i=>i.code==='20');
const starts = s.items.filter(i=>!isAdjustmentName(i.name) && i.es===0 && !i.milestone).map(i=>i.code+' | '+(i.name||'').slice(0,45));
const candidates = s.items.filter(i=>/ردم|تسوية|أحلال|احلال|دك/.test(i.name||'')&&!isAdjustmentName(i.name||'')).map(i=>({code:i.code, es:i.es, ef:i.ef, dur:i.dur, name:(i.name||'').slice(0,50)}));
console.log(JSON.stringify({item20: it?{es:it.es, ef:it.ef, dur:it.dur, preds:(it.preds||[]).length, tf:it.tf}:null, startsAtZero:starts, backfillCandidates:candidates}, null, 1));
