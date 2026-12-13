import { readFileSync } from 'node:fs';
import { compute } from '/tmp/wt9/src/boq.ts';
const proj=JSON.parse(readFileSync('/tmp/proj.json','utf8'));
const sch=compute(proj);
sch.items.filter(i=>i.dur>0 && /علاوة|علاوه/.test(i.name||'')).forEach(i=>{
  const n=i.name||''; const at=n.indexOf('علاو');
  console.log(`\ndur=${i.dur} code=${i.code} | ${n.slice(0,60)} ... [علاوة عند ${at}] ... ${n.slice(Math.max(0,at-40),at+70)}`);
});
