import { readFileSync } from 'node:fs';
import { kbProposals } from '/tmp/wt9/src/linkkb.ts';
import { compute as computeSchedule } from '/tmp/wt9/src/boq.ts';
for (const [label,f] of [['الخصوص','/tmp/proj.json'],['سونج','/tmp/musong.json']]) {
  const proj=JSON.parse(readFileSync(f,'utf8'));
  const sug=await kbProposals(proj);
  const sch=computeSchedule(proj);
  const succ=new Map();
  sch.items.forEach(i=>(i.preds||[]).forEach(p=>{ if(!p||!p.id) return; const a=succ.get(p.id)||[]; a.push(i.id); succ.set(p.id,a); }));
  const open=sch.items.filter(i=>!i.milestone && i.id!==sch.finishId && (succ.get(i.id)||[]).filter(x=>x!==sch.finishId).length===0);
  const openIds=new Set(open.map(i=>i.id));
  let covered=0; const perSec=new Map();
  sug.items.forEach(it=>{ const s=(it.preds||[]).filter(p=>p.status==='suggested'); if(!s.length) return; const k=it.sec||'—'; perSec.set(k,(perSec.get(k)||0)+s.length); if(openIds.has(it.id)) covered++; });
  const totalSug=sug.items.reduce((n,it)=>n+(it.preds||[]).filter(p=>p.status==='suggested').length,0);
  console.log(label, 'بنود', sch.itemCount, '| مفتوحة', open.length, '| مقترحات', totalSug, '| منهم على بند مفتوح', covered);
  console.log('  بالأقسام:', [...perSec.entries()].map(([k,v])=>`${k}=${v}`).join(' · '));
}
