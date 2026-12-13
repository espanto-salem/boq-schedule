import { readFileSync } from 'node:fs';
import { compute, isAdjustmentName } from '/tmp/wt9/src/boq.ts';
for (const [label,f] of [['الخصوص','/tmp/proj.json'],['سونج','/tmp/musong.json']]) {
  const proj=JSON.parse(readFileSync(f,'utf8'));
  const sch=compute(proj);
  const adj=proj.items.filter(it=>isAdjustmentName(it.name));
  const real=proj.items.filter(it=>!isAdjustmentName(it.name));
  const adjInNetwork=sch.items.filter(i=>isAdjustmentName(i.name) && ((i.preds||[]).length||0)>0).length;
  const adjDur=sch.items.filter(i=>isAdjustmentName(i.name)&&i.dur>0).length;
  const costAdj=adj.reduce((s,it)=>s+(it.qty||0)*(it.rate||0),0);
  console.log(`${label}: بنود ${proj.items.length} | صفوف علاوة/شرح ${adj.length} | بنود فعلية ${real.length} | علاوة في الشبكة ${adjInNetwork} | علاوة بمدة>0 ${adjDur} | قيمتها ${Math.round(costAdj).toLocaleString()}`);
  console.log(`   المدة ${sch.total} | حرجة ${sch.criticalIds.length} | نهاية ${sch.items.length} صف`);
}
