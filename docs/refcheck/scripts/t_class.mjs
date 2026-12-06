import fs from 'node:fs';
import path from 'node:path';
import { importXer } from './src/interop.ts';
import { compute } from './src/boq.ts';
import { applyCalDates } from './src/calplan.ts';
const DAY = 86400000;
function walk(d, acc = []) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p, acc); else if (p.endsWith('.xer')) acc.push(p); } return acc; }
const all = walk('/downloads/ref-xer');
const want = ['badra oil.xer', 'PJ.xer', 'Beyti plant baseline -b(fm-baseline).xer', 'cleopatra elmohandesen.xer', 'schedule of Medor.xer', 'ragab sons.xer', 'V30.xer', 'baseline of jungle.xer'];
function tab(L, keys) { const i = L.findIndex(l => l.startsWith('%F\t') && keys.every(k => l.split('\t').includes(k))); if (i < 0) return []; const h = L[i].split('\t'); const rows = []; for (let j = i + 1; j < L.length; j++) { if (!L[j].startsWith('%R\t')) break; const c = L[j].split('\t'); const o = {}; h.forEach((k, n) => o[k] = c[n] || ''); rows.push(o); } return rows; }
const XL = Date.parse('1899-12-30T00:00:00Z') / DAY;
const isoOf = (n) => new Date(n * DAY).toISOString().slice(0, 10);
function parseCal(data) { const dow = new Set(); const hol = new Set(); const work = new Set(); const nodes = [...data.matchAll(/\(0\|\|(\d)\(\)\(/g)]; nodes.forEach((m, i) => { const s = m.index, e = i + 1 < nodes.length ? nodes[i + 1].index : data.length; if (data.slice(s, e).includes('(0||0(s|')) dow.add(Number(m[1])); }); for (const m of data.matchAll(/\(d\|(\d+)\)\(\(/g)) work.add(isoOf(XL + Number(m[1]))); for (const m of data.matchAll(/\(d\|(\d+)\)\(\)\)/g)) hol.add(isoOf(XL + Number(m[1]))); return { dow, hol, work }; }
for (const name of want) {
  const f = all.find(p => path.basename(p) === name); if (!f) { console.log('MISSING ' + name); continue; }
  const text = fs.readFileSync(f, 'utf8'); const L = text.split(/\r?\n/);
  const T = tab(L, ['task_id', 'task_code']), P = tab(L, ['task_id', 'pred_task_id']), C = tab(L, ['clndr_id', 'clndr_data']), PR = tab(L, ['proj_id', 'last_recalc_date']);
  const cals = new Map(); C.forEach(c => cals.set(c.clndr_id, parseCal(c.clndr_data || '')));
  const projCal = PR[0] && PR[0].clndr_id;
  const lc = new Map(), single = new Map();
  P.forEach(l => { lc.set(l.task_id, (lc.get(l.task_id) || 0) + 1); single.set(l.task_id, l); });
  const isWork = (cal, n) => { if (cal.hol.has(isoOf(n))) return false; if (cal.work.has(isoOf(n))) return true; return cal.dow.has(new Date(n * DAY).getUTCDay() + 1); };
  const cons = new Set();
  for (const r of T) {
    if ((r.task_type || '').includes('WBS')) continue;
    const ct = (r.cstr_type || '').trim().toUpperCase(); if (ct) continue;
    if ((lc.get(r.task_id) || 0) !== 1) continue;
    const l = single.get(r.task_id); const es = (r.early_start_date || '').slice(0, 10);
    if ((l.pred_type || '') !== 'PR_FS' || (Number(l.lag_hr_cnt) || 0) !== 0 || !l.aref || !es) continue;
    const cal = cals.get(r.clndr_id) || cals.get(projCal) || { dow: new Set([1,2,3,4,5,6,7]), hol: new Set(), work: new Set() };
    let n = Math.round(Date.parse(l.aref.slice(0, 10) + 'T00:00:00Z') / DAY) + 1, g = 0; while (!isWork(cal, n) && g < 400) { n++; g++; }
    if (isoOf(n) === es) cons.add(r.task_id);
  }
  const proj = importXer(text).project;
  const sched = applyCalDates(proj, compute(proj));
  const byCode = new Map(); T.forEach(r => { const k = String(r.task_code || '').trim(); if (k && !byCode.has(k)) byCode.set(k, r); });
  const fails = [];
  for (const it of sched.items) { const r = byCode.get(String(it.code || '').trim()); if (!r || !it.startISO || !cons.has(r.task_id)) continue; const fS = (r.early_start_date || '').slice(0, 10), fE = (r.early_end_date || '').slice(0, 10); if (!fS || !fE) continue; const dS = Math.round((Date.parse(it.startISO) - Date.parse(fS)) / DAY), dE = Math.round((Date.parse(it.endISO) - Date.parse(fE)) / DAY); if (dS === 0 && dE === 0) continue; fails.push({ dS, dE, cal: String(r.clndr_id), cstr: (r.cstr_type || '').trim() || 'none' }); }
  const sOnly = fails.filter(x => x.dS === 0).length, eOnly = fails.filter(x => x.dE === 0).length, both = fails.filter(x => x.dS !== 0 && x.dE !== 0).length;
  const ds = [...new Set(fails.map(x => x.dS))].sort((a, b) => a - b);
  const calsUsed = {}; fails.forEach(x => calsUsed[x.cal] = (calsUsed[x.cal] || 0) + 1);
  const cstrUsed = {}; fails.forEach(x => cstrUsed[x.cstr] = (cstrUsed[x.cstr] || 0) + 1);
  console.log('== ' + name.slice(0, 30) + ' consistent=' + cons.size + ' fails=' + fails.length + ' | startOnly=' + sOnly + ' endOnly=' + eOnly + ' both=' + both + ' | distinct dS=' + ds.length + ' range=[' + (ds[0] ?? '-') + '..' + (ds[ds.length - 1] ?? '-') + '] dS=' + JSON.stringify(ds.slice(0, 8)) + ' | cals=' + JSON.stringify(calsUsed) + ' | cstr=' + JSON.stringify(cstrUsed));
}
