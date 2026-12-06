import fs from 'node:fs';
import path from 'node:path';
import { importXer } from './src/interop.ts';
import { compute } from './src/boq.ts';
import { applyCalDates } from './src/calplan.ts';
const DAY = 86400000;
const XL = Date.parse('1899-12-30T00:00:00Z') / DAY;
const dnum = (s) => (s ? Date.parse(s.slice(0, 10) + 'T00:00:00Z') / DAY : NaN);
const iso = (n) => new Date(n * DAY).toISOString().slice(0, 10);
function walk(d, acc = []) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p, acc); else if (p.endsWith('.xer')) acc.push(p); } return acc; }
function table(text, keys) {
    const lines = text.split(/\r?\n/);
    const i = lines.findIndex((l) => l.startsWith('%F\t') && keys.every((k) => l.split('\t').includes(k)));
    if (i < 0) return { h: [], rows: [] };
    const h = lines[i].split('\t'); const rows = [];
    for (let j = i + 1; j < lines.length; j += 1) { const l = lines[j]; if (!l.startsWith('%R\t')) break; const c = l.split('\t'); const o = {}; h.forEach((k, n) => o[k] = c[n] || ''); rows.push(o); }
    return { h, rows };
}
function parseCal(data) {
    const dow = new Set(); const hol = new Set(); const work = new Set();
    for (const m of data.matchAll(/\(0\|\|(\d)\(\)\([\s\S]{0,40}?\(0\|\|0\(s\|/g)) dow.add(Number(m[1]));
    for (const m of data.matchAll(/\(d\|(\d+)\)\(\(/g)) work.add(iso(XL + Number(m[1])));
    for (const m of data.matchAll(/\(d\|(\d+)\)\(\)\)/g)) hol.add(iso(XL + Number(m[1])));
    return { dow, hol, work };
}
const DONE = '/tmp/consist2.jsonl';
const done = new Set(fs.existsSync(DONE) ? fs.readFileSync(DONE, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l).file) : []);
const files = walk('/downloads/ref-xer').filter((f) => !done.has(path.basename(f)));
for (const f of files) {
    const text = fs.readFileSync(f, 'utf8');
    const T = table(text, ['task_id', 'task_code']), P = table(text, ['task_id', 'pred_task_id']), C = table(text, ['clndr_id', 'clndr_data']), PR = table(text, ['proj_id', 'last_recalc_date']);
    if (!T.rows.length) continue;
    const cals = new Map(); C.rows.forEach((c) => cals.set(c.clndr_id, parseCal(c.clndr_data || '')));
    const projCal = PR.rows[0] ? PR.rows[0].clndr_id : '';
    const lastRecalc = PR.rows[0] ? (PR.rows[0].last_recalc_date || '').slice(0, 10) : '';
    const linkCount = new Map(); const single = new Map(); let maxAref = '';
    for (const l of P.rows) { linkCount.set(l.task_id, (linkCount.get(l.task_id) || 0) + 1); if ((l.aref || '').slice(0, 10) > maxAref) maxAref = (l.aref || '').slice(0, 10); single.set(l.task_id, l); }
    const isWork = (cal, n) => { const d = new Date(n * DAY); if (cal.hol.has(iso(n))) return false; if (cal.work.has(iso(n))) return true; return cal.dow.has(d.getUTCDay() + 1); };
    const cons = new Set(); let checked = 0, ok = 0, cstrChecked = 0, cstrOk = 0, wbs = 0;
    for (const r of T.rows) {
        if ((r.task_type || '').includes('WBS')) { wbs++; continue; }
        const ct = (r.cstr_type || '').trim().toUpperCase(); const cd = (r.cstr_date || '').slice(0, 10);
        const es = (r.early_start_date || '').slice(0, 10), ef = (r.early_end_date || '').slice(0, 10);
        if (ct === 'CS_ALAP') { cstrChecked++; if (es === (r.late_start_date || '').slice(0, 10)) { cstrOk++; cons.add(r.task_id); } continue; }
        if (ct && cd) {
            cstrChecked++; let good = false;
            if (ct === 'CS_MSO' || ct === 'CS_MANDSTART') good = es === cd;
            else if (ct === 'CS_MSOA') good = es >= cd;
            else if (ct === 'CS_MEO' || ct === 'CS_MEOB' || ct === 'CS_MFO') good = ef <= cd;
            else if (ct === 'CS_MEOA') good = ef >= cd;
            if (good) { cstrOk++; cons.add(r.task_id); }
            continue;
        }
        if (ct) continue;
        if ((linkCount.get(r.task_id) || 0) !== 1) continue;
        const l = single.get(r.task_id);
        if ((l.pred_type || '') !== 'PR_FS' || (Number(l.lag_hr_cnt) || 0) !== 0 || !l.aref || !es) continue;
        const cal = cals.get(r.clndr_id) || cals.get(projCal) || { dow: new Set([1, 2, 3, 4, 5, 6, 7]), hol: new Set(), work: new Set() };
        let n = dnum(l.aref) + 1, g = 0;
        while (!isWork(cal, n) && g < 400) { n++; g++; }
        checked++;
        if (iso(n) === es) { ok++; cons.add(r.task_id); }
    }
    // المحرك: الفروق على البنود المتسقة بس
    let engChecked = 0, engExact = 0, engAllExact = 0, engAll = 0, engSkipped = false;
    if (T.rows.length - wbs > 8000) { engSkipped = true; } else try {
        const proj = importXer(text).project;
        const sched = applyCalDates(proj, compute(proj));
        const byId = new Map(sched.items.map((i) => [i.id, i]));
        const src = new Map(T.rows.map((r) => [r.task_id, r]));
        const codeToTid = new Map();
        const byCode = new Map();
        T.rows.forEach((r) => { const k = String(r.task_code || '').trim(); if (k && !byCode.has(k)) byCode.set(k, r.task_id); });
        proj.items.forEach((it) => { const tid = byCode.get(String(it.code || '').trim()); if (tid) codeToTid.set(it.id, tid); });
        for (const [iid, tid] of codeToTid) {
            const it = byId.get(iid), r = src.get(tid);
            if (!it || !it.startISO || !r) continue;
            const want = (r.early_start_date || '').slice(0, 10);
            if (!want) continue;
            engAll++; if (it.startISO === want) engAllExact++;
            if (cons.has(tid)) { engChecked++; if (it.startISO === want) engExact++; }
        }
    } catch (e) { /* ignore */ }
    fs.appendFileSync(DONE, JSON.stringify({ file: path.basename(f), acts: T.rows.length - wbs, wbs, checked, ok, stale: checked - ok, cstrChecked, cstrOk, engChecked, engExact, engAll, engAllExact, engSkipped, lastRecalc, maxAref }) + '\n');
}
const all = fs.readFileSync(DONE, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l));
all.sort((a, b) => (a.checked ? a.ok / a.checked : 9) - (b.checked ? b.ok / b.checked : 9));
for (const o of all) console.log([o.file.slice(0, 26).padEnd(27), String(o.acts).padStart(6), String(o.checked).padStart(6), String(o.ok).padStart(6), String(o.stale).padStart(5), ((o.checked ? Math.round(o.ok / o.checked * 1000) / 10 : '-') + '%').padStart(6), ('eng ' + o.engExact + '/' + o.engChecked).padStart(13), ('all ' + o.engAllExact + '/' + o.engAll).padStart(13), 'recalc=' + (o.lastRecalc || '?')].join(' '));
console.log('FILES=' + all.length + ' done=' + all.length);
