import { readFileSync } from 'node:fs';
import { normFor } from '/tmp/wt9/src/boq.ts';
const proj=JSON.parse(readFileSync('/tmp/proj.json','utf8'));
const names=proj.items.filter(it=>it.prodSrc==='lib').map(it=>it.name);
const hit=names.filter(n=>normFor(n));
console.log('بنود مصدرها lib:', names.length, '| منها لاقت قاعدة:', hit.length);
const seen=new Set();
proj.items.filter(it=>it.prodSrc==='lib' && (it.prod||0)<1).forEach(it=>{
  const n=normFor(it.name); console.log('\nاسم:', it.name.slice(0,80));
  console.log('norm:', n && JSON.stringify({prod:n.prod, unit:n.unit, crew:n.crew, src:n.src||n.ref||''}).slice(0,200));
});
