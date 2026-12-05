// D-16: مقارنة الحساب الجديد (تقويم لكل بند) بتواريخ بريمافيرا المخزنة في نفس XER
import fs from 'node:fs';
import { importProjectFile } from './src/interop.ts';
import { computeCal, calendarIndex, calOf, workDaysBetween } from './src/calplan.ts';

const DAY = 86400000;
const f = process.argv[2];
const text = fs.readFileSync(f, 'utf8');
const imp = importProjectFile(f.split('/').pop(), text);
const proj = imp.project;
const sch = computeCal(proj);
const byCode = new Map(sch.items.map((it) => [it.code, it]));
const cals = calendarIndex(proj);
const baseMs = Date.parse(sch.baseISO + 'T00:00:00Z');
const off = (iso) => Math.round((Date.parse(iso + 'T00:00:00Z') - baseMs) / DAY);

const lines = text.split('\n'); const tabs = new Map(); let cur = null;
for (const ln of lines) { const c = ln.split('\t'); if (c[0] === '%T') { cur = c[1]; tabs.set(cur, { head: [], rows: [] }); continue; } if (!cur) continue; const t = tabs.get(cur); if (c[0] === '%F') { t.head = c.slice(1).map((s) => s.trim()); continue; } if (c[0] === '%R') t.rows.push(c.slice(1)); }
const T = tabs.get('TASK'); const idx = (n) => T.head.indexOf(n);
const iCode = idx('task_code'), iS = idx('target_start_date'), iE = idx('target_end_date'), iC = idx('clndr_id'), iType = idx('task_type'), iDur = idx('target_drtn_hr_cnt');

const per = new Map();
let n = 0, mS = 0, mE = 0;
for (const r of T.rows) {
  const code = (r[iCode] || '').trim(); if (!code) continue;
  if (/WBS/i.test(r[iType] || '')) continue;
  const app = byCode.get(code); if (!app) continue;
  const p6s = (r[iS] || '').slice(0, 10), p6e = (r[iE] || '').slice(0, 10);
  if (!p6s || !p6e) continue;
  n += 1;
  const cal = calOf(app, cals);
  const zero = Number(r[iDur] || 0) === 0 || app.dur === 0;
  const key = `${(r[iC] || '?').trim()}|${zero ? 'معلم' : 'نشاط'}`;
  const b = per.get(key) || { n: 0, s: 0, e: 0, deltas: new Map() };
  b.n += 1;
  if (app.startISO === p6s) b.s += 1; else mS += 1;
  if (app.endISO === p6e) b.e += 1;
  const wd = workDaysBetween(baseMs, cal, off(app.endISO) + 1, off(p6e) + 1);
  b.deltas.set(wd, (b.deltas.get(wd) || 0) + 1);
  per.set(key, b);
}
console.log(`${f.split('/').pop()}: ${n} مهمة | بدايات مطابقة=${n - mS} | فروق بداية=${mS}`);
for (const [k, b] of per) {
  console.log(`  ${k}: ${b.n} | بداية مطابقة ${b.s} | نهاية مطابقة ${b.e} | فرق النهاية (أيام شغل): ${[...b.deltas.entries()].sort((a, c) => c[1] - a[1]).slice(0, 4).map(([d, c]) => `${d >= 0 ? '+' : ''}${d}→${c}`).join(' ')}`);
}
