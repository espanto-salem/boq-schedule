import { DOMParser as XD } from '@xmldom/xmldom';
(globalThis as any).DOMParser = XD;
import { SAMPLE, setHolidays } from '../src/boq';
import { effectiveHolidays } from '../src/egHolidays';
import { exportMspdi, exportXer, validateExport, importMspdi } from '../src/interop';
setHolidays(effectiveHolidays(SAMPLE));
for (const k of ['xml','xer'] as const) {
  const text = k==='xml' ? exportMspdi(SAMPLE,'t') : exportXer(SAMPLE,'t');
  const v = validateExport(k, text, SAMPLE);
  console.log(k, JSON.stringify({ok:v.ok, problems:v.problems, want:SAMPLE.items.length, got:v.items, links:v.links}));
}
const back = importMspdi(exportMspdi(SAMPLE,'t'));
const orig = new Set(SAMPLE.items.map(i=>i.id));
console.log('extra items after reimport:', back.project.items.filter(i=>!SAMPLE.items.some(o=>o.name===i.name)).map(i=>[i.name,i.milestone,(i.preds||[]).length]));
