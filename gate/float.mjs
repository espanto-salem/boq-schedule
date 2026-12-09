// بوابة D13: الفلوت والأنشطة الحرجة لازم تساوي بريمافيرا (total_float_hr_cnt) على الملفات اللي مفيهاش ساعات جزئية.
import fs from 'node:fs'; import { DOMParser } from '@xmldom/xmldom'; globalThis.DOMParser = DOMParser;
import { importProjectFile } from '../src/interop.ts';
import { applyCalDates } from '../src/calplan.ts';
import { compute, setHolidays } from '../src/boq.ts';
let bad = 0;
for (const f of ['Project_Schedule', 'MDL4D', 'Expressway-Project']) {
  const p = `gate/samples/${f}.xer`; if (!fs.existsSync(p)) { console.log('تخطي', p); continue; }
  const text = fs.readFileSync(p, 'utf8'); const proj = importProjectFile(f + '.xer', text).project; setHolidays(proj.holidays);
  const sch = applyCalDates(proj, compute(proj)); const by = new Map(sch.items.map((i) => [i.code, i]));
  const tabs = {}; let cur;
  for (const l of text.split('\n')) { const c = l.split('\t'); if (c[0] === '%T') { cur = c[1]; tabs[cur] = { h: [], r: [] }; } else if (c[0] === '%F' && cur) tabs[cur].h = c.slice(1).map((x) => x.trim()); else if (c[0] === '%R' && cur) { const o = {}; tabs[cur].h.forEach((k, i) => { o[k] = (c[i + 1] || '').trim(); }); tabs[cur].r.push(o); } }
  const calH = new Map(tabs.CALENDAR.r.map((r) => [r.clndr_id, Number(r.day_hr_cnt) || 8]));
  let n = 0, tfBad = 0, critBad = 0;
  for (const r of tabs.TASK.r) {
    if (/WBS/i.test(r.task_type) || r.total_float_hr_cnt === '') continue; const a = by.get(r.task_code); if (!a) continue; n += 1;
    const p6 = Math.round(Number(r.total_float_hr_cnt) / calH.get(r.clndr_id)) || 0;
    if (a.tf !== Math.max(0, p6)) tfBad += 1;
    // العلم الحرج في بريمافيرا هو driving_path_flag (المسار من غير القيود الإجبارية)،
    // مش total_float_hr_cnt. الاتنين بيتفقوا في أغلب الملفات وبيختلفوا لما يكون فيه قيد إجباري:
    // MDL4D عنده 54 بند بصفر فلوت مع القيود، و6 بس على المسار الحرج. القرار (2026-12-09): 6.
    // متغيّرش السطر ده لـ total_float_hr_cnt تاني.
    if ((String(r.driving_path_flag || '').toUpperCase() === 'Y') !== !!a.critical) critBad += 1;
  }
  if (tfBad || critBad) { console.log(`خلل: ${f} فلوت مختلف ${tfBad} وحرج مختلف ${critBad} من ${n}`); bad += 1; }
  else console.log(`${f}: ${n} بند فلوت وحرج مطابقين لبريمافيرا`);
}
console.log(`FLOAT-GATE defects: ${bad}`);
