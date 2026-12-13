import { readFileSync } from 'node:fs';
import { computeSchedule } from '/tmp/wt9/src/boq.ts';
const proj=JSON.parse(readFileSync('/tmp/proj.json','utf8'));
const sch=computeSchedule(proj);
const byId=new Map(sch.items.map(i=>[i.id,i]));
const succ=new Map();
sch.items.forEach(i=>(i.preds||[]).forEach(p=>{ if(!p||!p.id) return; const a=succ.get(p.id)||[]; a.push(i.id); succ.set(p.id,a); }));
const real=(id)=> (succ.get(id)||[]).filter(x=>x!==sch.finishId);
const open=sch.items.filter(i=>!i.milestone && i.id!==sch.finishId && real(i.id).length===0);
console.log('open',open.length,'of',sch.itemCount);
const bySec=new Map();
open.forEach(i=>{ const k=i.sec||'(بلا قسم)'; const a=bySec.get(k)||[]; a.push(i); bySec.set(k,a); });
for(const [k,v] of [...bySec.entries()].sort((a,b)=>b[1].length-a[1].length)){
  console.log('\n== '+k+' ('+v.length+')');
  v.slice(0,40).forEach(i=>console.log(`  ${i.code||''} | ${String(i.name).slice(0,70)} | ${i.dur}ي | es=${i.es}`));
}
