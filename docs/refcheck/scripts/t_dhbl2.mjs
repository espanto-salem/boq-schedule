import fs from 'node:fs';
import { importXer } from './src/interop.ts';
import { compute } from './src/boq.ts';
import { applyCalDates } from './src/calplan.ts';
const DAY = 86400000;
const text = fs.readFileSync('/downloads/ref-xer/RESIDENTIAL PROJECTS/DHBL-24FEB13_VER-7.0.xer', 'utf8');
const L = text.split(/\r?\n/);
function tab(keys) { const i = L.findIndex(l => l.startsWith('%F\t') && keys.every(k => l.split('\t').includes(k))); if (i < 0) return []; const h = L[i].split('\t'); const rows = []; for (let j = i + 1; j < L.length; j++) { if (!L[j].startsWith('%R\t')) break; const c = L[j].split('\t'); const o = {}; h.forEach((k, n) => o[k] = c[n] || ''); rows.push(o); } return rows; }
const T = tab(['task_id', 'task_code']), P = tab(['task_id', 'pred_task_id']), C = tab(['clndr_id', 'clndr_data']);
console.log('fileCals=' + C.length + ' taskRows=' + T.length + ' links=' + P.length);
const single = new Map(); const lc = new Map();
P.forEach(l => { lc.set(l.task_id, (lc.get(l.task_id) || 0) + 1); single.set(l.task_id, l); });
const proj = importXer(text).project;
console.log('appCals=' + (proj.calendars || []).length + ' appHrsCals=' + (proj.calendars || []).filter(c => c.hrs).length);
const sched = applyCalDates(proj, compute(proj));
const byCode = new Map(); T.forEach(r => { const k = String(r.task_code || '').trim(); if (k && !byCode.has(k)) byCode.set(k, r); });
const tid = new Map(); for (const it of sched.items) { const r = byCode.get(String(it.code || '').trim()); if (r) tid.set(r.task_id, it); }
const d = (a, b) => (!a || !b) ? null : Math.round((Date.parse(a) - Date.parse(b)) / DAY);
// roots
const roots = T.filter(r => !lc.has(r.task_id) && !(r.task_type || '').includes('WBS'));
const rootDiffs = new Map();
roots.forEach(r => { const it = tid.get(r.task_id); if (!it || !it.startISO) return; const k = d(it.startISO, (r.early_start_date || '').slice(0, 10)); rootDiffs.set(k, (rootDiffs.get(k) || 0) + 1); });
console.log('roots=' + roots.length + ' rootStartDiffHist=' + JSON.stringify([...rootDiffs.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6)));
// pred EF diff vs own diff for consistent single-pred FS lag0 items
const pairs = [];
for (const r of T) {
  if ((r.task_type || '').includes('WBS')) continue;
  if ((lc.get(r.task_id) || 0) !== 1) continue;
  const l = single.get(r.task_id);
  if ((l.pred_type || '') !== 'PR_FS' || (Number(l.lag_hr_cnt) || 0) !== 0) continue;
  const it = tid.get(r.task_id), pit = tid.get(l.pred_task_id);
  const pr = T.find(x => x.task_id === l.pred_task_id);
  if (!it || !pit || !pr || !it.startISO || !pit.endISO) continue;
  pairs.push({ own: d(it.startISO, (r.early_start_date || '').slice(0, 10)), predEF: d(pit.endISO, (pr.early_end_date || '').slice(0, 10)), arefOK: !!l.aref, dur: Number(r.target_drtn_hr_cnt || 0), predDur: Number(pr.target_drtn_hr_cnt || 0), cal: r.clndr_id, predCal: pr.clndr_id });
}
const hh = new Map(); pairs.forEach(p => { const k = p.predEF + '/' + p.own; hh.set(k, (hh.get(k) || 0) + 1); });
console.log('predEFdiff/owndiff top ' + JSON.stringify([...hh.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8)));
const bothZero = pairs.filter(p => p.predEF === 0 && p.own === 0).length;
console.log('pairs=' + pairs.length + ' predOK&ownOK=' + bothZero + ' predOK_ownBad=' + pairs.filter(p => p.predEF === 0 && p.own !== 0).length + ' predBad=' + pairs.filter(p => p.predEF !== 0).length);
// duration in hours vs days
const durHist = new Map(); T.forEach(r => { const h = Number(r.target_drtn_hr_cnt || 0); const k = h === 0 ? '0' : (h % 8 === 0 ? 'mult8' : 'other'); durHist.set(k, (durHist.get(k) || 0) + 1); });
console.log('durH buckets ' + JSON.stringify([...durHist.entries()]));
const nonMult = T.filter(r => { const h = Number(r.target_drtn_hr_cnt || 0); return h > 0 && h % 8 !== 0; }).slice(0, 4).map(r => ({ code: r.task_code, durH: r.target_drtn_hr_cnt, es: r.early_start_date, ef: r.early_end_date }));
console.log('nonMult8 samples ' + JSON.stringify(nonMult));
