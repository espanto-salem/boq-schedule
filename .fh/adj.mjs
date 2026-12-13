import { readFileSync } from 'node:fs';
import { isAdjustmentName, compute } from '/tmp/wt9/src/boq.ts';
for (const [label,f] of [['الخصوص','/tmp/proj.json'],['سونج','/tmp/musong.json']]) {
  const proj=JSON.parse(readFileSync(f,'utf8'));
  const sch=compute(proj);
  const zero=sch.items.filter(i=>i.dur===0&&!i.milestone);
  const flagged=proj.items.filter(it=>isAdjustmentName(it.name)).length;
  const zeroNotFlagged=zero.filter(i=>!isAdjustmentName(i.name));
  console.log(`\n${label}: صفوف مدة صفر ${zero.length} | أسماء معروفة كعلاوة ${flagged} | مدة صفر ومش معروفة ${zeroNotFlagged.length}`);
  zeroNotFlagged.slice(0,8).forEach(i=>console.log('   •', String(i.name).slice(0,95)));
}
