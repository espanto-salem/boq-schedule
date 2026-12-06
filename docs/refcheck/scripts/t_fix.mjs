import fs from 'node:fs';
import { importXer } from './src/interop.ts';
import { compute } from './src/boq.ts';
import { applyCalDates } from './src/calplan.ts';
const DAY = 86400000; const XL = Date.parse('1899-12-30T00:00:00Z') / DAY;
const isoOf = (n) => new Date(n * DAY).toISOString().slice(0, 10);
function tab(L, keys) { const i = L.findIndex(l => l.startsWith('%F\t') && keys.every(k => l.split('\t').includes(k))); if (i < 0) return []; const h = L[i].split('\t'); const rows = []; for (let j = i + 1; j < L.length; j++) { if (!L[j].startsWith('%R\t')) break; const c = L[j].split('\t'); const o = {}; h.forEach((k, n) => o[k] = c[n] || ''); rows.push(o); } return rows; }
function parseCalFixed(data) {
  const dow = new Set(); const hol = new Set(); const work = new Set();
  const nodes = [...data.matchAll(/\(0\|\|(\d)\(\)\(/g)];
  nodes.forEach((m, i) => { const start = m.index; const end = i + 1 < nodes.length ? nodes[i + 1].index : data.length; const body = data.slice(start, end); if (body.includes('(0||0(s|')) dow.add(Number(m[1])); });
  for (const m of data.matchAll(/\(d\|(\d+)\)\(\(/g)) work.add(isoOf(XL + Number(m[1])));
  for (const m of data.matchAll(/\(d\|(\d+)\)\(\)\)/g)) hol.add(isoOf(XL + Number(m[1])));
  return { dow, hol, work };
}
for (const rel of ['ADMIN BUILDINGS/Baseline Zone 2 Rev.01.xer', 'RESIDENTIAL PROJECTS/DHBL-24FEB13_VER-7.0.xer']) {
  const f = '/downloads/ref-xer/' + rel;
  const text = fs.readFileSync(f, 'utf8');
  const L = text.split(/\r?\n/);
  const T = tab(L, ['task_id', 'task_code']), P = tab(L, ['task_id', 'pred_task_id']), C = tab(L, ['clndr_id', 'clndr_data']), PR = tab(L, ['proj_id', 'last_recalc_date']);
  const cals = new Map(); C.forEach(c => cals.set(c.clndr_id, parseCalFixed(c.clndr_data || '')));
  const projCal = PR[0] && PR[0].clndr_id;
  const proj = importXer(text).project;
  // compare fixed parse vs app parse on 5 cals
  let same = 0, diff = 0;
  (proj.calendars || []).forEach(ac => { const m = cals.get(String(ac.id)); if (!m || !ac.hrs) return; const appW = new Set(Object.keys(ac.hrs.dow).filter(k => (ac.hrs.dow[k] || []).length).map(Number)); const eq = appW.size === m.dow.size && [...appW].every(x => m.dow.has(x)); eq ? same++ : diff++; });
  const lc = new Map(), single = new Map();
  P.forEach(l => { lc.set(l.task_id, (lc.get(l.task_id) || 0) + 1); single.set(l.task_id, l); });
  const isWork = (cal, n) => { if (cal.hol.has(isoOf(n))) return false; if (cal.work.has(isoOf(n))) return true; return cal.dow.has(new Date(n * DAY).getUTCDay() + 1); };
  const cons = new Set(); let checked = 0, ok = 0;
  for (const r of T) {
    if ((r.task_type || '').includes('WBS')) continue;
    const ct = (r.cstr_type || '').trim().toUpperCase(); if (ct) continue;
    if ((lc.get(r.task_id) || 0) !== 1) continue;
    const l = single.get(r.task_id); const es = (r.early_start_date || '').slice(0, 10);
    if ((l.pred_type || '') !== 'PR_FS' || (Number(l.lag_hr_cnt) || 0) !== 0 || !l.aref || !es) continue;
    const cal = cals.get(r.clndr_id) || cals.get(projCal) || { dow: new Set([1,2,3,4,5,6,7]), hol: new Set(), work: new Set() };
    let n = Math.round(Date.parse(l.aref.slice(0, 10) + 'T00:00:00Z') / DAY) + 1, g = 0; while (!isWork(cal, n) && g < 400) { n++; g++; }
    checked++; if (isoOf(n) === es) { ok++; cons.add(r.task_id); }
  }
  const sched = applyCalDates(proj, compute(proj));
  const byCode = new Map(); T.forEach(r => { const k = String(r.task_code || '').trim(); if (k && !byCode.has(k)) byCode.set(k, r); });
  const rows = [];
  for (const it of sched.items) { const r = byCode.get(String(it.code || '').trim()); if (!r || !it.startISO) continue; const want = (r.early_start_date || '').slice(0, 10); if (!want) continue; rows.push({ cons: cons.has(r.task_id), dS: Math.round((Date.parse(it.startISO) - Date.parse(want)) / DAY), dE: Math.round((Date.parse(it.endISO) - Date.parse((r.early_end_date || '').slice(0, 10))) / DAY) }); }
  const h = (a) => JSON.stringify([...a.reduce((m, o) => m.set(o.dS, (m.get(o.dS) || 0) + 1), new Map()).entries()].sort((x, y) => y[1] - x[1]).slice(0, 6));
  const cs = rows.filter(o => o.cons);
  console.log('== ' + rel);
  console.log('  calParse fixedVsApp same=' + same + ' diff=' + diff);
  console.log('  consistency ' + ok + '/' + checked + ' = ' + Math.round(ok / checked * 1000) / 10 + '%');
  console.log('  engine all n=' + rows.length + ' exact=' + rows.filter(o => o.dS === 0).length + ' hist=' + h(rows));
  console.log('  engine consistent n=' + cs.length + ' exact=' + cs.filter(o => o.dS === 0).length + ' endExact=' + cs.filter(o => o.dE === 0).length + ' hist=' + h(cs));
}
