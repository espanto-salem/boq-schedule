import { readFileSync } from 'node:fs';
import { isAdjustmentName, compute } from '/tmp/wt9/src/boq.ts';
for (const [label,f] of [['الخصوص','/tmp/proj.json'],['سونج','/tmp/musong.json']]) {
  const proj=JSON.parse(readFileSync(f,'utf8'));
  const sch=compute(proj);
  const cand=sch.items.filter(i=>/علاوة|علاوه|شرح البند|كما سبق|بند مرادف/.test(i.name||''));
  console.log(`\n${label}: مرشحين ${cand.length}`);
  cand.forEach(i=>console.log(`   dur=${i.dur} adj=${isAdjustmentName(i.name)?'Y':'N'} | ${String(i.name).slice(0,90)}`));
}
