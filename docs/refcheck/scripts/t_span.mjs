import fs from 'node:fs';
import { importXer } from './src/interop.ts';
import { compute } from './src/boq.ts';
import { applyCalDates } from './src/calplan.ts';
const DAY = 86400000;
const text = fs.readFileSync('/downloads/ref-xer/RESIDENTIAL PROJECTS/DHBL-24FEB13_VER-7.0.xer', 'utf8');
const L = text.split(/\r?\n/);
function tab(keys) { const i = L.findIndex(l => l.startsWith('%F\t') && keys.every(k => l.split('\t').includes(k))); if (i < 0) return []; const h = L[i].split('\t'); const rows = []; for (let j = i + 1; j < L.length; j++) { if (!L[j].startsWith('%R\t')) break; const c = L[j].split('\t'); const o = {}; h.forEach((k, n) => o[k] = c[n] || ''); rows.push(o); } return rows; }
const T = tab(['task_id', 'task_code']);
const proj = importXer(text).project;
const sched = applyCalDates(proj, compute(proj));
const byCode = new Map(); T.forEach(r => { const k = String(r.task_code || '').trim(); if (k && !byCode.has(k)) byCode.set(k, r); });
const spanH = new Map(); const samples = [];
for (const it of sched.items) { const r = byCode.get(String(it.code || '').trim()); if (!r || !it.startISO) continue; const fS = (r.early_start_date || '').slice(0, 10), fE = (r.early_end_date || '').slice(0, 10); if (!fS || !fE) continue; const dS = Math.round((Date.parse(it.startISO) - Date.parse(fS)) / DAY); if (dS !== 0) continue; const fs = Math.round((Date.parse(fE) - Date.parse(fS)) / DAY), es = Math.round((Date.parse(it.endISO) - Date.parse(it.startISO)) / DAY); spanH.set(es - fs, (spanH.get(es - fs) || 0) + 1); if (samples.length < 5 && es !== fs) samples.push({ code: r.task_code, cal: r.clndr_id, durH: r.target_drtn_hr_cnt, file: fS + '..' + fE + ' span=' + fs, eng: it.startISO + '..' + it.endISO + ' span=' + es }); }
console.log('spanDiff(engine-file) for dS=0 items: ' + JSON.stringify([...spanH.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8)));
samples.forEach(s => console.log('  ' + JSON.stringify(s)));
const w = (proj.calendars || []).find(c => String(c.id) === '13662');
console.log('cal13662 app dow: ' + JSON.stringify(w.hrs.dow) + ' exc=' + Object.keys(w.hrs.exc).length + ' hpd=' + w.hoursPerDay);
