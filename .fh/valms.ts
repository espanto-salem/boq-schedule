import { DOMParser as XD } from '@xmldom/xmldom';
(globalThis as any).DOMParser = XD;
import { SAMPLE, setHolidays } from '../src/boq';
import { effectiveHolidays } from '../src/egHolidays';
import { exportMspdi, exportXer, validateExport } from '../src/interop';
const P:any = structuredClone(SAMPLE); setHolidays(effectiveHolidays(P));
const first = P.items[0];
P.items.push({ ...first, id:'own1', code:'M1', name:'بداية المشروع', milestone:true, qty:0, preds:[{id:first.id,type:'FS',lag:0}] });
P.items.push({ ...first, id:'own2', code:'M2', name:'تسليم المشروع', milestone:true, qty:0, preds:[{id:P.items[3].id,type:'FS',lag:0}] });
for (const k of ['xml','xer'] as const) { const t=k==='xml'?exportMspdi(P,'t'):exportXer(P,'t'); const v=validateExport(k,t,P); console.log(k, JSON.stringify({ok:v.ok,problems:v.problems,want:P.items.length,got:v.items})); }
