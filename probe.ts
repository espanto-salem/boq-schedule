import fs from 'node:fs';
import { compute, criticalPath } from './src/boq';
const raw = JSON.parse(fs.readFileSync('/tmp/proj.json','utf8'));
const arr = raw.list;
const rec: any = arr.find((p:any)=>p && p.project && p.project.items && p.project.items.length>10) || arr[0];
const prj = rec.project;
const sch: any = compute(prj);
const path = criticalPath(sch);
const byId = new Map(sch.items.map((i:any)=>[i.id,i]));
const chain = path.ids.map(id=>byId.get(id));
console.log('total', sch.total, 'items', sch.items.length, 'criticalFlagged', sch.items.filter((i:any)=>i.critical).length);
console.log('path.ids', path.ids.length, 'path.days', path.days);
console.log('sumDur', chain.reduce((s:number,i:any)=>s+Math.max(1,i.dur),0));
let prev:any=null; let lagSum=0;
for (const it of chain as any[]) {
  const gap = prev ? Math.round((it.es - prev.ef)*100)/100 : 0;
  lagSum += gap;
  console.log([it.code||it.id, String(it.name).slice(0,42), 'dur='+it.dur, 'es='+Math.round(it.es), 'ef='+Math.round(it.ef), 'gapAfterPrev='+gap, 'preds='+JSON.stringify((it.preds||[]).map((p:any)=>p.id+':'+p.type+':'+(p.lag||0)))].join(' | '));
  prev = it;
}
console.log('startOfChain', Math.round((chain as any[])[0].es), 'endOfChain', Math.round((chain as any[]).slice(-1)[0].ef), 'gapSum', lagSum);
console.log('keys', Object.keys((sch.items as any[])[0]).join(','));
