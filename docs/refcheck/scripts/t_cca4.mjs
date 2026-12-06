import fs from 'node:fs';
import { importXer } from './src/interop.ts';
import { compute } from './src/boq.ts';
import { applyCalDates } from './src/calplan.ts';
const DAY = 86400000;
const f = '/downloads/ref-xer/HOSPITALS/CCA R03 dt 24Oct11SC.xer';
const text = fs.readFileSync(f, 'utf8');
const L = text.split(/\r?\n/);
function tab(keys) { const i = L.findIndex(l => l.startsWith('%F\t') && keys.every(k => l.split('\t').includes(k))); if (i < 0) return []; const h = L[i].split('\t'); const rows = []; for (let j = i + 1; j < L.length; j++) { if (!L[j].startsWith('%R\t')) break; const c = L[j].split('\t'); const o = {}; h.forEach((k, n) => o[k] = c[n] || ''); rows.push(o); } return rows; }
function parseCal(data) { const dow = new Set(); const hol = new Set(); const work = new Set(); const XL = Date.parse('1899-12-30T00:00:00Z') / DAY; for (const m of data.matchAll(/\(0\|\|(\d)\(\)\([\s\S]{0,40}?\(0\|\|0\(s\|/g)) dow.add(Number(m[1])); for (const m of data.matchAll(/\(d\|(\d+)\)\(\(/g)) work.add(new Date((XL + Number(m[1])) * DAY).toISOString().slice(0, 10)); for (const m of data.matchAll(/\(d\|(\d+)\)\(\)\)/g)) hol.add(new Date((XL + Number(m[1])) * DAY).toISOString().slice(0, 10)); return { dow, hol, work }; }
const T = tab(['task_id', 'task_code']), P = tab(['task_id', 'pred_task_id']), C = tab(['clndr_id', 'clndr_data']), PR = tab(['proj_id', 'last_recalc_date']);
const dataDate = '2011-09-30';
const cals = new Map(); C.forEach(c => cals.set(c.clndr_id, parseCal(c.clndr_data || '')));
const projCal = PR[0].clndr_id;
const linkCount = new Map(), single = new Map();
P.forEach(l => { linkCount.set(l.task_id, (linkCount.get(l.task_id) || 0) + 1); single.set(l.task_id, l); });
const isoOf = (n) => new Date(n * DAY).toISOString().slice(0, 10);
const isWork = (cal, n) => { if (cal.hol.has(isoOf(n))) return false; if (cal.work.has(isoOf(n))) return true; return cal.dow.has(new Date(n * DAY).getUTCDay() + 1); };
const cons = new Set();
for (const r of T) {
  if ((r.task_type || '').includes('WBS') || (r.status_code || '') !== 'TK_NotStart') continue;
  const ct = (r.cstr_type || '').trim().toUpperCase(), cd = (r.cstr_date || '').slice(0, 10);
  if (ct) continue;
  if ((linkCount.get(r.task_id) || 0) !== 1) continue;
  const l = single.get(r.task_id); const es = (r.early_start_date || '').slice(0, 10);
  if ((l.pred_type || '') !== 'PR_FS' || (Number(l.lag_hr_cnt) || 0) !== 0 || !l.aref || !es) continue;
  const cal = cals.get(r.clndr_id) || cals.get(projCal) || { dow: new Set([1,2,3,4,5,6,7]), hol: new Set(), work: new Set() };
  let n = Math.round(Date.parse(l.aref.slice(0, 10) + 'T00:00:00Z') / DAY) + 1, g = 0; while (!isWork(cal, n) && g < 400) { n++; g++; }
  if (isoOf(n) === es) cons.add(r.task_id);
}
const proj = importXer(text).project;
proj.start = dataDate;
const byCode = new Map(); T.forEach(r => { const k = String(r.task_code || '').trim(); if (k && !byCode.has(k)) byCode.set(k, r); });
let comp = 0, act = 0;
for (const it of proj.items) {
  const r = byCode.get(String(it.code || '').trim()); if (!r) continue;
  const st = r.status_code || '';
  if (st === 'TK_Complete') { it.dur = 0; it.hrs = 0; comp++; }
  else if (st === 'TK_Active') { const remH = Number(r.remain_drtn_hr_cnt || 0); it.dur = Math.max(0, Math.ceil(remH / 8)); it.hrs = remH; act++; }
}
console.log('model: start=' + proj.start + ' complete0=' + comp + ' activeRemain=' + act);
const sched = applyCalDates(proj, compute(proj));
const dump = {}; for (const it of sched.items) { const r = byCode.get(String(it.code || '').trim()); if (r) dump[r.task_id] = { s: it.startISO, e: it.endISO }; }
const rows = [];
for (const r of T) { const e = dump[r.task_id]; if (!e || !e.s) continue; const want = (r.early_start_date || '').slice(0, 10); if (!want) continue; rows.push({ tid: r.task_id, st: r.status_code, code: r.task_code, want, got: e.s, dS: Math.round((Date.parse(e.s) - Date.parse(want)) / DAY), dE: Math.round((Date.parse(e.e) - Date.parse((r.early_end_date || '').slice(0, 10))) / DAY), cons: cons.has(r.task_id) }); }
const hist = (a) => JSON.stringify([...a.reduce((m, o) => m.set(o.dS, (m.get(o.dS) || 0) + 1), new Map()).entries()].sort((x, y) => y[1] - x[1]).slice(0, 6));
const ns = rows.filter(o => o.st === 'TK_NotStart');
console.log('DATA-DATE MODEL all n=' + rows.length + ' exact=' + rows.filter(o => o.dS === 0).length + ' hist=' + hist(rows));
console.log('  notStarted n=' + ns.length + ' exact=' + ns.filter(o => o.dS === 0).length + ' hist=' + hist(ns));
const nsc = ns.filter(o => o.cons);
console.log('  notStarted+consistent n=' + nsc.length + ' exact=' + nsc.filter(o => o.dS === 0).length + ' endExact=' + nsc.filter(o => o.dE === 0).length + ' hist=' + hist(nsc));
nsc.slice(0, 3).forEach(o => console.log('   sample ' + JSON.stringify(o)));
