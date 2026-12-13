import { readFileSync } from 'node:fs';
import { compute, normFor } from '/tmp/wt9/src/boq.ts';
const proj=JSON.parse(readFileSync('/tmp/proj.json','utf8'));
const sch=compute(proj);
const byId=new Map(proj.items.map(i=>[i.id,i]));
// البند اللي بيحدد النهاية
const drv=sch.items.find(i=>i.id===sch.endDriverId);
console.log('endDriver', drv && {id:drv.id, code:drv.code, name:(drv.name||'').slice(0,50), dur:drv.dur, prod:drv.prod, crew:drv.crew, manual:drv.manual});
const raw=byId.get(drv.id);
console.log('raw fields', raw && {qty:raw.qty, unit:raw.unit, prod:raw.prod, prodSrc:raw.prodSrc, crew:raw.crew, manual:raw.manual, dur:raw.dur, norm:!!normFor(raw.name)});
// كل البنود اللي إنتاجيتها < 1
const low=proj.items.filter(it=>(it.prod||0)>0 && (it.prod||0)<1);
console.log('بنود إنتاجيتها <1:', low.length);
low.slice(0,6).forEach(it=>console.log('  •', (it.name||'').slice(0,45), '| prod', it.prod, '| src', it.prodSrc||'(فاضي)', '| crew', it.crew, '| unit', it.unit, '| qty', it.qty));
const noProd=proj.items.filter(it=>!(it.prod>0)).length;
console.log('بنود من غير إنتاجية:', noProd, 'من', proj.items.length);
