import fs from 'node:fs';
import { importXer } from './src/interop.ts';
import { compute } from './src/boq.ts';
import { applyCalDates } from './src/calplan.ts';
const DAY = 86400000;
const f = '/downloads/ref-xer/HOSPITALS/CCA R03 dt 24Oct11SC.xer';
const text = fs.readFileSync(f, 'utf8');
const L = text.split(/\r?\n/);
function tab(keys) { const i = L.findIndex(l => l.startsWith('%F\t') && keys.every(k => l.split('\t').includes(k))); if (i < 0) return []; const h = L[i].split('\t'); const rows = []; for (let j = i + 1; j < L.length; j++) { if (!L[j].startsWith('%R\t')) break; const c = L[j].split('\t'); const o = {}; h.forEach((k, n) => o[k] = c[n] || ''); rows.push(o); } return rows; }
const T = tab(['task_id', 'task_code']), P = tab(['task_id', 'pred_task_id']), PR = tab(['proj_id', 'last_recalc_date']), SO = tab(['schedoptions_id', 'sched_calendar_on_relationship_lag']);
const pr = PR[0] || {};
console.log('FILE proj: start=' + pr.plan_start_date + ' dataDate=' + pr.last_recalc_date + ' mustFinish=' + pr.finish_date + ' clndr=' + pr.clndr_id + ' lagOpt=' + (SO[0] && SO[0].sched_calendar_on_relationship_lag));
const esList = T.map(r => (r.early_start_date || '').slice(0, 10)).filter(Boolean).sort();
console.log('FILE earliestES=' + esList[0] + ' latestEF=' + T.map(r => (r.early_end_date || '').slice(0, 10)).filter(Boolean).sort().pop());
const noPred = new Set(T.map(r => r.task_id)); P.forEach(l => noPred.delete(l.task_id));
const esNoPred = T.filter(r => noPred.has(r.task_id)).map(r => (r.early_start_date || '').slice(0, 10)).filter(Boolean).sort();
const cnt = new Map(); esNoPred.forEach(s => cnt.set(s, (cnt.get(s) || 0) + 1));
console.log('noPred items=' + noPred.size + ' theirES top=' + JSON.stringify([...cnt.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5)));
const proj = importXer(text).project;
console.log('APP start=' + proj.start + ' items=' + proj.items.length + ' lagCal=' + (proj.lagCal || 'succ') + ' holidays=' + (proj.holidays || []).length + ' cals=' + (proj.calendars || []).length);
const sched = applyCalDates(proj, compute(proj));
const byCode = new Map(); T.forEach(r => { const k = String(r.task_code || '').trim(); if (k && !byCode.has(k)) byCode.set(k, r); });
const dump = {};
for (const it of sched.items) { const r = byCode.get(String(it.code || '').trim()); if (!r) continue; dump[r.task_id] = { s: it.startISO, e: it.endISO, ls: it.lateStartISO, lf: it.lateEndISO, crit: it.critical }; }
fs.writeFileSync('/tmp/cca-engine.json', JSON.stringify(dump));
const byId = new Map(T.map(r => [r.task_id, r]));
const single = new Map(); const lc = new Map();
P.forEach(l => { lc.set(l.task_id, (lc.get(l.task_id) || 0) + 1); single.set(l.task_id, l); });
const samples = [];
let matched = 0, tot = 0;
for (const r of T) {
  const e = dump[r.task_id]; if (!e || !e.s) continue;
  const want = (r.early_start_date || '').slice(0, 10); if (!want) continue;
  tot++;
  if (e.s === want) matched++;
}
console.log('ALL matched=' + matched + '/' + tot);
const mode = new Map();
for (const r of T) { const e = dump[r.task_id]; if (!e || !e.s) continue; const want = (r.early_start_date || '').slice(0, 10); if (!want) continue; const d = Math.round((Date.parse(e.s) - Date.parse(want)) / DAY); mode.set(d, (mode.get(d) || 0) + 1); }
const top = [...mode.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
console.log('diff histogram top ' + JSON.stringify(top) + ' distinct=' + mode.size);
// status histogram
const st = new Map(); T.forEach(r => st.set(r.status_code, (st.get(r.status_code) || 0) + 1));
console.log('status ' + JSON.stringify([...st.entries()].sort((a, b) => b[1] - a[1])));
const pctHist = new Map();
T.forEach(r => { const p = Number(r.phys_complete_pct || 0); const b = p === 0 ? '0' : p >= 100 ? '100' : 'partial'; pctHist.set(b, (pctHist.get(b) || 0) + 1); });
console.log('phys% buckets ' + JSON.stringify([...pctHist.entries()]));
