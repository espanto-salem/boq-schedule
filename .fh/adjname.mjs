import { readFileSync } from 'node:fs';
import { isAdjustmentName, compute } from '../src/boq';
const proj = JSON.parse(readFileSync('/tmp/proj.json','utf8'));
const s = compute(proj);
const miss = s.items.filter(i=>/علاو|شرح|مرادف|إضافة|اضافة/.test(i.name||'') && !isAdjustmentName(i.name||''));
const hit = s.items.filter(i=>isAdjustmentName(i.name||''));
console.log(JSON.stringify({hitCount:hit.length, missCount:miss.length, miss:miss.slice(0,10).map(i=>({code:i.code, dur:i.dur, name:(i.name||'').slice(0,55)}))}, null, 1));
