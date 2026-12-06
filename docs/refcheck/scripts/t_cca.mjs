import fs from 'node:fs';
import { importXer } from './src/interop.ts';
import { compute } from './src/boq.ts';
import { applyCalDates } from './src/calplan.ts';
const DAY = 86400000; const XL = Date.parse('1899-12-30T00:00:00Z') / DAY;
const dnum = (s) => (s ? Date.parse(s.slice(0, 10) + 'T00:00:00Z') / DAY : NaN);
const iso = (n) => new Date(n * DAY).toISOString().slice(0, 10);
const f = '/downloads/ref-xer/CCA/CCA R03 dt 24Oct11SC.xer';
const alt = '/downloads/ref-xer/HOSPITALS/CCA R03 dt 24Oct11SC.xer';
const p = fs.existsSync(f) ? f : alt;
const text = fs.readFileSync(p, 'utf8');
const L = text.split(/\r?\n/);
function tab(keys) { const i = L.findIndex(l => l.startsWith('%F\t') && keys.every(k => l.split('\t').includes(k))); if (i < 0) return []; const h = L[i].split('\t'); const rows = []; for (let j = i + 1; j < L.length; j++) { if (!L[j].startsWith('%R\t')) break; const c = L[j].split('\t'); const o = {}; h.forEach((k, n) => o[k] = c[n] || ''); rows.push(o); } return rows; }
function parseCal(data) { const dow = new Set(); const hol = new Set(); const work = new Set(); for (const m of data.matchAll(/\(0\|\|(\d)\(\)\([\s\S]{0,40}?\(0\|\|0\(s\|/g)) dow.add(Number(m[1])); for (const m of data.matchAll(/\(d\|(\d+)\)\(\(/g)) work.add(iso(XL + Number(m[1]))); for (const m of data.matchAll(/\(d\|(\d+)\)\(\)\)/g)) hol.add(iso(XL + Number(m[1]))); return { dow, hol, work }; }
const T = tab(['task_id', 'task_code']), P = tab(['task_id', 'pred_task_id']), C = tab(['clndr_id', 'clndr_data']), PR = tab(['proj_id', 'last_recalc_date']);
const cals = new Map(); C.forEach(c => cals.set(c.clndr_id, parseCal(c.clndr_data || '')));
const projCal = PR[0] ? PR[0].clndr_id : '';
const linkCount = new Map(), single = new Map();
for (const l of P) { linkCount.set(l.task_id, (linkCount.get(l.task_id) || 0) + 1); single.set(l.task_id, l); }
const isWork = (cal, n) => { if (cal.hol.has(iso(n))) return false; if (cal.work.has(iso(n))) return true; return cal.dow.has(new Date(n * DAY).getUTCDay() + 1); };
const cons = new Set(); let checked = 0, ok = 0;
for (const r of T) {
  if ((r.task_type || '').includes('WBS')) continue;
  const ct = (r.cstr_type || '').trim().toUpperCase(), cd = (r.cstr_date || '').slice(0, 10);
  const es = (r.early_start_date || '').slice(0, 10), ef = (r.early_end_date || '').slice(0, 10);
  if (ct === 'CS_ALAP') { if (es === (r.late_start_date || '').slice(0, 10)) cons.add(r.task_id); continue; }
  if (ct && cd) { let g = false; if (ct === 'CS_MSO' || ct === 'CS_MANDSTART') g = es === cd; else if (ct === 'CS_MSOA') g = es >= cd; else if (ct === 'CS_MEO' || ct === 'CS_MEOB' || ct === 'CS_MFO') g = ef <= cd; else if (ct === 'CS_MEOA') g = ef >= cd; if (g) cons.add(r.task_id); continue; }
  if (ct) continue;
  if ((linkCount.get(r.task_id) || 0) !== 1) continue;
  const l = single.get(r.task_id);
  if ((l.pred_type || '') !== 'PR_FS' || (Number(l.lag_hr_cnt) || 0) !== 0 || !l.aref || !es) continue;
  const cal = cals.get(r.clndr_id) || cals.get(projCal) || { dow: new Set([1,2,3,4,5,6,7]), hol: new Set(), work: new Set() };
  let n = dnum(l.aref) + 1, g = 0; while (!isWork(cal, n) && g < 400) { n++; g++; }
  checked++; if (iso(n) === es) { ok++; cons.add(r.task_id); }
}
console.log('CONSIST checked=' + checked + ' ok=' + ok + ' pct=' + Math.round(ok / checked * 1000) / 10 + ' consistentSet=' + cons.size + ' tasks=' + T.length);
const prog = T.filter(r => (r.act_start_date || '').slice(0, 10) && (r.act_start_date || '').slice(0, 10) > '1900');
console.log('PROGRESS items=' + prog.length + ' of whichConsistent=' + prog.filter(r => cons.has(r.task_id)).length);
const proj = importXer(text).project;
const sched = applyCalDates(proj, compute(proj));
console.log('ENGINE done items=' + sched.items.length + ' sampleKeys=' + JSON.stringify(Object.keys(sched.items[0] || {}).filter(k => /ISO|start|end|float|crit/i.test(k))));
const byCode = new Map(); T.forEach(r => { const k = String(r.task_code || '').trim(); if (k && !byCode.has(k)) byCode.set(k, r); });
const rows = [];
for (const it of sched.items) { const r = byCode.get(String(it.code || '').trim()); if (!r || !it.startISO) continue; const want = (r.early_start_date || '').slice(0, 10); if (!want) continue; rows.push({ tid: r.task_id, dS: Math.round((Date.parse(it.startISO + 'T00:00:00Z') - Date.parse(want + 'T00:00:00Z')) / DAY), dE: Math.round((Date.parse(it.endISO + 'T00:00:00Z') - Date.parse((r.early_end_date || '').slice(0, 10) + 'T00:00:00Z')) / DAY), prog: !!(r.act_start_date || '').slice(0, 10), cons: cons.has(r.task_id) }); }
const hist = (list) => { const h = new Map(); list.forEach(o => h.set(o.dS, (h.get(o.dS) || 0) + 1)); return JSON.stringify([...h.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6)); };
const cs = rows.filter(o => o.cons);
console.log('ALL n=' + rows.length + ' startExact=' + rows.filter(o => o.dS === 0).length + ' hist=' + hist(rows));
console.log('CONSISTENT-ONLY n=' + cs.length + ' startExact=' + cs.filter(o => o.dS === 0).length + ' endExact=' + cs.filter(o => o.dE === 0).length + ' hist=' + hist(cs));
const cp = cs.filter(o => o.prog), cn = cs.filter(o => !o.prog);
console.log('CONS+progress n=' + cp.length + ' exact=' + cp.filter(o => o.dS === 0).length + ' | CONS-noProgress n=' + cn.length + ' exact=' + cn.filter(o => o.dS === 0).length + ' histNoProg=' + hist(cn));
