import { readFileSync } from 'node:fs';
import { compute } from '/tmp/wt9/src/boq.ts';
const openOf=(sch)=>{const succ=new Map(); sch.items.forEach(i=>(i.preds||[]).forEach(p=>{if(!p||!p.id)return; const a=succ.get(p.id)||[]; a.push(i.id); succ.set(p.id,a);}));
  return sch.items.filter(i=>!i.milestone && i.id!==sch.finishId && (succ.get(i.id)||[]).filter(x=>x!==sch.finishId).length===0);};
function propose(proj){
  const items=proj.items;
  const secOrder=[]; const bySec=new Map();
  items.forEach((it,i)=>{const s=(it.sec||'').trim(); if(!s) return; if(!bySec.has(s)){bySec.set(s,[]); secOrder.push(s);} bySec.get(s).push(i);});
  const hasPred=new Set(items.filter(it=>(it.preds||[]).length).map(it=>it.id));
  const add=new Map();
  // 1) تسلسل المفتوحين جوه القسم بترتيب المقايسة
  for(const s of secOrder){ const idx=bySec.get(s); let prev=null;
    for(const i of idx){ const it=items[i];
      if(!hasPred.has(it.id) && prev && !(it.preds||[]).some(p=>p.id===prev.id)) add.set(it.id,{id:prev.id,type:'FS',lag:0,status:'suggested',ruleRef:'SEQOPEN'});
      prev=it; } }
  // 2) جسر بين الأقسام: آخر بند في قسم → أول بند في القسم اللي بعده
  for(let k=0;k+1<secOrder.length;k++){ const a=bySec.get(secOrder[k]).at(-1); const b=bySec.get(secOrder[k+1])[0];
    const it=items[b]; if(it && !add.has(it.id) && !(it.preds||[]).some(p=>p.id===items[a].id)) add.set(it.id,{id:items[a].id,type:'FS',lag:0,status:'suggested',ruleRef:'XSEC'}); }
  return {items: items.map(it=> add.has(it.id) ? {...it, preds:[...(it.preds||[]), add.get(it.id)]} : it), n: add.size};
}
for (const [label,f] of [['الخصوص','/tmp/proj.json'],['سونج','/tmp/musong.json']]) {
  const proj=JSON.parse(readFileSync(f,'utf8'));
  const base=compute(proj); const open0=openOf(base); const openIds=new Set(open0.map(i=>i.id));
  const {items,n}=propose(proj);
  const sugItems=items; // كلها مقترحات
  const covered=sugItems.filter(it=>openIds.has(it.id)&&(it.preds||[]).some(p=>p.status==='suggested')).length;
  const accepted={...proj, items: sugItems.map(it=>({...it, preds:(it.preds||[]).map(p=>p.status==='suggested'?{...p,status:'accepted'}:p)}))};
  const after=compute(accepted); const open1=openOf(after);
  console.log(`${label}: مقترحات ${n} | تغطية المفتوحة ${covered}/${open0.length} | بعد الاعتماد: مفتوحة ${open1.length} | حلقة: ${after.cycle?'أيوة':'لأ'} | المدة ${Math.round(base.total)}→${Math.round(after.total)} | حرجة ${base.criticalIds.length}→${after.criticalIds.length}`);
}
