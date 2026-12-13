import { readFileSync } from 'node:fs';
import { crossSectionProposals } from '/tmp/wt9/src/linkkb.ts';
import { compute as computeSchedule } from '/tmp/wt9/src/boq.ts';
const openOf=(sch)=>{const succ=new Map(); sch.items.forEach(i=>(i.preds||[]).forEach(p=>{if(!p||!p.id)return; const a=succ.get(p.id)||[]; a.push(i.id); succ.set(p.id,a);}));
  return sch.items.filter(i=>!i.milestone && i.id!==sch.finishId && (succ.get(i.id)||[]).filter(x=>x!==sch.finishId).length===0);};
for (const [label,f] of [['الخصوص','/tmp/proj.json'],['سونج','/tmp/musong.json']]) {
  const proj=JSON.parse(readFileSync(f,'utf8'));
  const base=computeSchedule(proj); const open0=openOf(base);
  const sug=crossSectionProposals(proj);
  const xs=sug.items.flatMap(it=>(it.preds||[]).filter(p=>p.ruleRef==='XSEC').map(p=>({item:it.name.slice(0,40),pred:p.id})));
  const accepted={...sug, items: sug.items.map(it=>({...it, preds:(it.preds||[]).map(p=>p.status==='suggested'?{...p,status:'accepted'}:p)}))};
  const after=computeSchedule(accepted); const open1=openOf(after);
  console.log(`${label}: مقترحات أقسام ${xs.length} | مفتوحة ${open0.length}→${open1.length} | حلقة: ${after.cycle?'أيوة':'لأ'} | نهاية ${base.total}→${after.total} | حرجة ${base.criticalIds.length}→${after.criticalIds.length}`);
  xs.forEach(x=>console.log('   →', x.item));
}
