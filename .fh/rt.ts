import { DOMParser as XD } from '@xmldom/xmldom';
(globalThis as any).DOMParser = XD;
import { readFileSync } from 'node:fs';
import { compute, setHolidays, dateFor } from '../src/boq';
import { effectiveHolidays } from '../src/egHolidays';
import { applyCalDates } from '../src/calplan';
import { exportMspdi, exportXer, importMspdi, importXer, validateExport } from '../src/interop';
const src = readFileSync(process.argv[2],'utf8');
const imp = importMspdi(src); const P:any = imp.project; setHolidays(effectiveHolidays(P));
const S = (p:any)=>{ setHolidays(effectiveHolidays(p)); return applyCalDates(p, compute(p)); };
const sch0 = S(P);
const synth=(i:any)=>(i.name==='بداية المشروع'||i.name==='تسليم المشروع')&&!(P.items.some((o:any)=>o.name===i.name&&(o.code||'')===(i.code||'')));
for (const kind of ['xml','xer'] as const) {
  const text = kind==='xml'?exportMspdi(P,'t'):exportXer(P,'t');
  const back:any = (kind==='xml'?importMspdi(text):importXer(text)).project;
  const sch1 = S(back);
  const key=(i:any)=>`${i.code||''}|${i.name}`;
  const m0=new Map<string,any>(); sch0.items.forEach((i:any)=>m0.set(key(i),i));
  const idk0=new Map<string,string>(); P.items.forEach((i:any)=>idk0.set(i.id,key(i)));
  const idk1=new Map<string,string>(); back.items.forEach((i:any)=>idk1.set(i.id,key(i)));
  const linkSet=(items:any[],idk:Map<string,string>)=>{const s=new Map<string,number>(); items.forEach((it:any)=>{ if(synth(it)) return; (it.preds||[]).forEach((p:any)=>{ const pk=idk.get(p.id)||''; if(/^(بداية|تسليم) المشروع\|/.test('|'+pk)&&false) return; const k=`${idk.get(it.id)}<-${pk}|${p.type}|${p.lag||0}`; s.set(k,(s.get(k)||0)+1); }); }); return s;};
  const L0=linkSet(P.items,idk0), L1=linkSet(back.items,idk1);
  let lost=0, added=0; const addS:string[]=[], lostS:string[]=[];
  L0.forEach((n,k)=>{ if((L1.get(k)||0)<n){lost+=n-(L1.get(k)||0); lostS.push(k);} });
  L1.forEach((n,k)=>{ if((L0.get(k)||0)<n){added+=n-(L0.get(k)||0); addS.push(k);} });
  // dates
  let diffDates=0, cmp=0; const ds:string[]=[];
  sch1.items.forEach((i:any)=>{ if(synth(i)) return; const a=m0.get(key(i)); if(!a) return; cmp++; if(a.es!==i.es||a.ef!==i.ef){ diffDates++; if(ds.length<3) ds.push(`${key(i).slice(0,30)} ${a.es}-${a.ef} -> ${i.es}-${i.ef}`);} });
  const v=validateExport(kind,text,P);
  console.log(JSON.stringify({kind, items:P.items.length, back:back.items.length, totalBefore:sch0.total, totalAfter:sch1.total, lostLinks:lost, addedLinks:added, lostS:lostS.slice(0,2), addS:addS.slice(0,3), compared:cmp, diffDates, ds, validate:{ok:v.ok,problems:v.problems}}));
}
{
  const text = exportMspdi(P,'t'); const back:any = importMspdi(text).project;
  const a = P.items.find((i:any)=>i.code==='20'), b = back.items.find((i:any)=>i.code==='20');
  const nm=(items:any[],id:string)=>{const x=items.find((i:any)=>i.id===id); return x?(x.code||x.name.slice(0,20)):id;};
  console.log('ITEM20 orig', JSON.stringify(a.preds.map((p:any)=>[nm(P.items,p.id),p.type,p.lag,p.src])), 'back', JSON.stringify(b.preds.map((p:any)=>[nm(back.items,p.id),p.type,p.lag,p.src,p.inferred])), 'entry', a.entry, 'sec', a.sec);
  const idx=text.indexOf('<Name>'+a.name.slice(0,20)); 
}
