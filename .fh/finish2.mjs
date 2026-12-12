import { readFileSync } from 'node:fs';
import { compute, isAdjustmentName } from '../src/boq';
const proj = JSON.parse(readFileSync('/tmp/proj.json','utf8'));
const s = compute(proj);
const items = s.items.filter(i=>!isAdjustmentName(i.name));
const succ = new Map();
items.forEach(i=>(i.preds||[]).forEach(p=>succ.set(p.id,(succ.get(p.id)||0)+1)));
const openF = items.filter(i=>!i.milestone && !(succ.get(i.id)||0) && i.ef < s.total);
console.log(JSON.stringify({total:s.total, openFinish:openF.map(i=>i.code+' | '+i.name.slice(0,40)+' | ef '+i.ef)}));
