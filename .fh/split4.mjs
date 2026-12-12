import { readFileSync } from 'node:fs';
import { compute, isAdjustmentName } from '../src/boq';
const proj = JSON.parse(readFileSync('/tmp/proj.json','utf8'));
const s = compute(proj);
const fin = s.items.find(i=>i.id==='__finish');
const items = s.items.filter(i=>!isAdjustmentName(i.name||''));
const byId = new Map(items.map(i=>[i.id,i]));
const succ = new Map();
items.forEach(i=>(i.preds||[]).forEach(p=>{ if(!byId.has(p.id)) return; succ.set(p.id,(succ.get(p.id)||0)+1); }));
const open = items.filter(i=>!i.milestone && (succ.get(i.id)||0)===0 && i.ef < s.total);
console.log(JSON.stringify({
  finPreds: (fin?.preds||[]).slice(0,3),
  finInItems: items.some(i=>i.id==='__finish'),
  succOfFirstPred: succ.get((fin?.preds||[])[0]?.id),
  openCount: open.length,
  openSample: open.slice(0,3).map(i=>({code:i.code, ef:i.ef, succ:succ.get(i.id)||0}))
}, null, 1));
