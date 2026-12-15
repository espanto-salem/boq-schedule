import { DOMParser as XD } from '@xmldom/xmldom';
(globalThis as any).DOMParser = XD;
import { readFileSync } from 'node:fs';
import { SAMPLE, setHolidays } from '../src/boq';
import { effectiveHolidays } from '../src/egHolidays';
import { unpackLib } from '../src/pack';
import { exportMspdi, exportXer, importMspdi, validateExport } from '../src/interop';
const load=(a:string):any=>{ if(a==='SAMPLE') return structuredClone(SAMPLE); if(a.endsWith('.json')){const lib:any=unpackLib(JSON.parse(readFileSync(a,'utf8'))); return (lib.list.find((x:any)=>x.id===lib.current)||lib.list[lib.list.length-1]).project;} return importMspdi(readFileSync(a,'utf8')).project; };
for (const a of process.argv.slice(2)) {
  const P=load(a); setHolidays(effectiveHolidays(P));
  for (const kind of ['xml','xer'] as const) {
    const text = kind==='xml'?exportMspdi(P,'t'):exportXer(P,'t');
    const v = validateExport(kind,text,P);
    const out:any={sample:a.split('/').pop(), kind, ok:v.ok, problems:v.problems, saved:v.saved, effective:v.effective, dates:v.dates, notes:v.notes};
    // نقص متعمّد: شيل رابط واحد من الملف
    let bad=text;
    if(kind==='xml'){ const i=text.indexOf('<PredecessorLink>'); const j=text.indexOf('</PredecessorLink>',i)+'</PredecessorLink>'.length; bad=text.slice(0,i)+text.slice(j); }
    else { const lines=text.split('\n'); const k=lines.findIndex((l,ix)=>ix>0&&lines[ix-1]===undefined?false:false); const ti=lines.findIndex(l=>l.startsWith('%T\tTASKPRED')); const ri=lines.findIndex((l,ix)=>ix>ti+1&&l.startsWith('%R')); if(ri>0){ lines.splice(ri,1); bad=lines.join('\n'); } }
    const vb=validateExport(kind,bad,P); out.dropOneLink={ok:vb.ok, problems:vb.problems};
    console.log(JSON.stringify(out));
  }
}
