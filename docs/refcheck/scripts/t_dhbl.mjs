import fs from 'node:fs';
import { importXer } from './src/interop.ts';
import { compute } from './src/boq.ts';
import { applyCalDates } from './src/calplan.ts';
const DAY = 86400000;
const f = '/downloads/ref-xer/' + (process.argv[2] || 'OIL&GAZ TIME SCHEDULE/DHBL-24FEB13_VER-7.0.xer');
const text = fs.readFileSync(f, 'utf8');
const L = text.split(/\r?\n/);
function tab(keys) { const i = L.findIndex(l => l.startsWith('%F\t') && keys.every(k => l.split('\t').includes(k))); if (i < 0) return []; const h = L[i].split('\t'); const rows = []; for (let j = i + 1; j < L.length; j++) { if (!L[j].startsWith('%R\t')) break; const c = L[j].split('\t'); const o = {}; h.forEach((k, n) => o[k] = c[n] || ''); rows.push(o); } return rows; }
function parseCal(data) { const dow = new Set(); const hol = new Set(); const work = new Set(); const XL = Date.parse('1899-12-30T00:00:00Z') / DAY; for (const m of data.matchAll(/\(0\|\|(\d)\(\)\([\s\S]{0,40}?\(0\|\|0\(s\|/g)) dow.add(Number(m[1])); for (const m of data.matchAll(/\(d\|(\d+)\)\(\(/g)) work.add(new Date((XL + Number(m[1])) * DAY).toISOString().slice(0, 10)); for (const m of data.matchAll(/\(d\|(\d+)\)\(\)\)/g)) hol.add(new Date((XL + Number(m[1])) * DAY).toISOString().slice(0, 10)); return { dow, hol, work }; }
const T = tab(['task_id', 'task_code']), P = tab(['task_id', 'pred_task_id']), C = tab(['clndr_id', 'clndr_data']), PR = tab(['proj_id', 'last_recalc_date']);
const pr = PR[0] || {};
console.log('FILE start=' + pr.plan_start_date + ' DD=' + pr.last_recalc_date + ' projCal=' + pr.clndr_id + ' cals=' + C.length);
C.forEach(c => { const pc = parseCal(c.clndr_data || ''); console.log('  CAL ' + c.clndr_id + ' ' + (c.clndr_name || '').slice(0, 20).padEnd(20) + ' dow=[' + [...pc.dow].sort().join(',') + '] hol=' + pc.hol.size + ' workExc=' + pc.work.size + ' dayHrs=' + c.day_hr_cnt); });
const cals = new Map(); C.forEach(c => cals.set(c.clndr_id, parseCal(c.clndr_data || '')));
const linkCount = new Map(), single = new Map();
P.forEach(l => { linkCount.set(l.task_id, (linkCount.get(l.task_id) || 0) + 1); single.set(l.task_id, l); });
const isoOf = (n) => new Date(n * DAY).toISOString().slice(0, 10);
const isWork = (cal, n) => { if (cal.hol.has(isoOf(n))) return false; if (cal.work.has(isoOf(n))) return true; return cal.dow.has(new Date(n * DAY).getUTCDay() + 1); };
const cons = new Set();
for (const r of T) {
  if ((r.task_type || '').includes('WBS')) continue;
  const ct = (r.cstr_type || '').trim().toUpperCase(); if (ct) continue;
  if ((linkCount.get(r.task_id) || 0) !== 1) continue;
  const l = single.get(r.task_id); const es = (r.early_start_date || '').slice(0, 10);
  if ((l.pred_type || '') !== 'PR_FS' || (Number(l.lag_hr_cnt) || 0) !== 0 || !l.aref || !es) continue;
  const cal = cals.get(r.clndr_id) || cals.get(pr.clndr_id) || { dow: new Set([1,2,3,4,5,6,7]), hol: new Set(), work: new Set() };
  let n = Math.round(Date.parse(l.aref.slice(0, 10) + 'T00:00:00Z') / DAY) + 1, g = 0; while (!isWork(cal, n) && g < 400) { n++; g++; }
  if (isoOf(n) === es) cons.add(r.task_id);
}
console.log('CONSISTENT=' + cons.size + ' of ' + T.length);
const proj = importXer(text).project;
console.log('APP start=' + proj.start + ' items=' + proj.items.length + ' cals=' + (proj.calendars || []).length + ' holidays=' + (proj.holidays || []).length);
const sched = applyCalDates(proj, compute(proj));
const byCode = new Map(); T.forEach(r => { const k = String(r.task_code || '').trim(); if (k && !byCode.has(k)) byCode.set(k, r); });
const rows = [];
for (const it of sched.items) { const r = byCode.get(String(it.code || '').trim()); if (!r || !it.startISO || !cons.has(r.task_id)) continue; const want = (r.early_start_date || '').slice(0, 10); if (!want) continue; rows.push({ code: r.task_code, cal: r.clndr_id, dur: r.target_drtn_hr_cnt, aref: (single.get(r.task_id) || {}).aref, want, got: it.startISO, dS: Math.round((Date.parse(it.startISO) - Date.parse(want)) / DAY) }); }
const h = new Map(); rows.forEach(o => h.set(o.dS, (h.get(o.dS) || 0) + 1));
console.log('ENGINE on consistent n=' + rows.length + ' exact=' + (h.get(0) || 0) + ' hist=' + JSON.stringify([...h.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8)));
rows.filter(o => o.dS !== 0).slice(0, 5).forEach(o => console.log('  diff ' + JSON.stringify(o)));
