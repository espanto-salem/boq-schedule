import fs from 'node:fs';
import { importXer } from './src/interop.ts';
import { compute } from './src/boq.ts';
import { applyCalDates } from './src/calplan.ts';
const f = '/downloads/ref-xer/ADMIN BUILDINGS/Baseline Zone 2 Rev.01.xer';
const text = fs.readFileSync(f, 'utf8');
const L = text.split(/\r?\n/);
const hi = L.findIndex(l => l.startsWith('%F\ttask_id\t'));
const hdr = L[hi].split('\t'); const idx = k => hdr.indexOf(k);
const T = new Map(); const t2c = new Map();
for (let i = hi + 1; i < L.length; i++) { const l = L[i]; if (!l.startsWith('%R\t')) break; const c = l.split('\t'); const g = k => c[idx(k)] || ''; const code = g('task_code').trim(); if (!code) continue; T.set(g('task_id'), { code, es: g('early_start_date').slice(0, 10), ef: g('early_end_date').slice(0, 10), cstr: g('cstr_type') }); t2c.set(g('task_id'), code); }
const pi = L.findIndex(l => l.startsWith('%F\t') && l.includes('pred_task_id'));
const ph = L[pi].split('\t'); const pidx = k => ph.indexOf(k);
const links = new Map();
for (let i = pi + 1; i < L.length; i++) { const l = L[i]; if (!l.startsWith('%R\t')) break; const c = l.split('\t'); const g = k => c[pidx(k)] || ''; const s = g('task_id'); const arr = links.get(s) || []; arr.push({ pred: g('pred_task_id'), type: g('pred_type'), lag: Number(g('lag_hr_cnt')) || 0, aref: g('aref').slice(0, 10) }); links.set(s, arr); }
const proj = importXer(text).project;
const sched = applyCalDates(proj, compute(proj));
const byCode = new Map(sched.items.map(i => [String(i.code || '').trim(), i]));
const dayDiff = (a, b) => (!a || !b) ? null : Math.round((Date.parse(a + 'T00:00:00Z') - Date.parse(b + 'T00:00:00Z')) / 86400000);
const D = new Map();
for (const [tid, v] of T) { const it = byCode.get(v.code); if (!it || !it.startISO) continue; D.set(tid, { dS: dayDiff(it.startISO, v.es), appES: it.startISO }); }
// origins: item has diff, all preds have dS 0
let origins = 0, fileESeqAref = 0, appESeqAref = 0, fileLater = 0; const samples = [];
for (const [tid, v] of T) { const d = D.get(tid); if (!d || d.dS === 0) continue; const ls = links.get(tid) || []; if (!ls.length) continue; if (!ls.every(l => { const pd = D.get(l.pred); return pd && pd.dS === 0; })) continue; origins++; const arefMax = ls.map(l => l.aref).filter(Boolean).sort().pop() || ''; const fES = v.es, aES = d.appES; if (arefMax && fES === arefMax) fileESeqAref++; if (arefMax && aES === arefMax) appESeqAref++; if (arefMax && fES > arefMax) fileLater++; if (samples.length < 5) samples.push({ code: v.code, fES, aES, aref: arefMax, gapFileVsAref: dayDiff(fES, arefMax), gapAppVsAref: dayDiff(aES, arefMax), dS: d.dS, lag: ls.map(l => l.lag).join('/'), cstr: v.cstr }); }
console.log('origins=' + origins + ' fileES==aref=' + fileESeqAref + ' appES==aref=' + appESeqAref + ' fileES>aref=' + fileLater);
samples.forEach(s => console.log(JSON.stringify(s)));
