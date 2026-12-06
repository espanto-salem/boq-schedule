import fs from 'node:fs';
import { importXer } from './src/interop.ts';
const text = fs.readFileSync('/downloads/ref-xer/ADMIN BUILDINGS/Baseline Zone 2 Rev.01.xer', 'utf8');
const L = text.split(/\r?\n/);
const i = L.findIndex(l => l.startsWith('%F\t') && l.split('\t').includes('task_code'));
const h = L[i].split('\t'); const rows = [];
for (let j = i + 1; j < L.length; j++) { if (!L[j].startsWith('%R\t')) break; const c = L[j].split('\t'); const o = {}; h.forEach((k, n) => o[k] = c[n] || ''); rows.push(o); }
const proj = importXer(text).project;
const calMap = new Map((proj.calendars || []).map(c => [String(c.id), c]));
const DAY = 86400000;
const isWork = (cal, n) => { const s = new Date(n * DAY).toISOString().slice(0, 10); const dow = new Date(n * DAY).getUTCDay() + 1; if (!cal.hrs) return false; const exc = cal.hrs.exc[s]; if (exc !== undefined) return exc.length > 0; return (cal.hrs.dow[String(dow)] || []).length > 0; };
const hist = new Map(); const monthBad = new Map(); const monthAll = new Map(); let n = 0; const samples = [];
for (const r of rows) {
  if ((r.task_type || '').includes('WBS')) continue;
  const es = (r.early_start_date || '').slice(0, 10), ef = (r.early_end_date || '').slice(0, 10);
  const durH = Number(r.target_drtn_hr_cnt || 0); if (!es || !ef || durH <= 0) continue;
  const cal = calMap.get(String(r.clndr_id)); if (!cal) continue;
  const a = Date.parse(es + 'T00:00:00Z') / DAY, b = Date.parse(ef + 'T00:00:00Z') / DAY;
  let wd = 0; for (let d = a; d <= b; d++) if (isWork(cal, d)) wd++;
  const need = durH / 8; const k = wd - need;
  hist.set(k, (hist.get(k) || 0) + 1); n++;
  const m = es.slice(0, 7); monthAll.set(m, (monthAll.get(m) || 0) + 1); if (Math.abs(k) > 0.01) monthBad.set(m, (monthBad.get(m) || 0) + 1);
  if (samples.length < 3 && Math.abs(k) > 1) samples.push({ code: r.task_code, cal: r.clndr_id, durH, es, ef, workdays: wd, need, k });
}
console.log('BZ2 items=' + n + ' workdays(ES..EF incl) minus durH/8: ' + JSON.stringify([...hist.entries()].sort((x, y) => y[1] - x[1]).slice(0, 8)));
samples.forEach(s => console.log('  ' + JSON.stringify(s)));
const months = [...monthAll.keys()].sort();
console.log('month: total / mismatched');
months.forEach(m => console.log('  ' + m + ' ' + String(monthAll.get(m)).padStart(4) + ' / ' + String(monthBad.get(m) || 0).padStart(4)));
