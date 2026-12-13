import { readFileSync } from 'node:fs';
import { kbProposals, crossSectionProposals } from '/tmp/wt9/src/linkkb.ts';
import { compute as computeSchedule } from '/tmp/wt9/src/boq.ts';
const openOf=(sch)=>{const succ=new Map(); sch.items.forEach(i=>(i.preds||[]).forEach(p=>{if(!p||!p.id)return; const a=succ.get(p.id)||[]; a.push(i.id); succ.set(p.id,a);}));
  return sch.items.filter(i=>!i.milestone && i.id!==sch.finishId && (succ.get(i.id)||[]).filter(x=>x!==sch.finishId).length===0);};
for (const [label,f] of [['الخصوص','/tmp/proj.json'],['سونج','/tmp/musong.json']]) {
  const proj=JSON.parse(readFileSync(f,'utf8'));
  const base=computeSchedule(proj); const open0=openOf(base);
  const s0=await kbProposals(proj); const sug=crossSectionProposals(s0);
  const kbN=s0.items.reduce((n,it)=>n+(it.preds||[]).filter(p=>p.status==='suggested').length,0);
  const xsN=sug.items.reduce((n,it)=>n+(it.preds||[]).filter(p=>p.status==='suggested'&&p.ruleRef==='XSEC').length,0);
  const openIds=new Set(open0.map(i=>i.id));
  const coveredOpen=sug.items.filter(it=>openIds.has(it.id)&&(it.preds||[]).some(p=>p.status==='suggested')).length;
  // اعتماد كل المقترحات ومقارنة الجدول
  const accepted={...sug, items: sug.items.map(it=>({...it, preds:(it.preds||[]).map(p=>p.status==='suggested'?{...p,status:'accepted'}:p)}))};
  const after=computeSchedule(accepted); const open1=openOf(after);
  const cyc=after.cycle? 'حلقة':'مفيش حلقة';
  console.log(`${label}: بنود ${base.itemCount} | مفتوحة قبل ${open0.length} | مقترحات KB ${kbN} + أقسام ${xsN} | بتغطي ${coveredOpen} من المفتوحة`);
  console.log(`   لو اتعمدت كلها: مفتوحة ${open1.length} | ${cyc} | حرجة ${base.criticalIds.length}→${after.criticalIds.length} | نهاية ${base.total}→${after.total} يوم عمل`);
}
