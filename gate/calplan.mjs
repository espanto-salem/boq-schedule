// بوابة D-16: تقويم لكل بند — لازم نفس تواريخ بريمافيرا المخزنة في الملف.
import fs from 'node:fs';
import { importProjectFile } from '../src/interop.ts';
import { computeCal } from '../src/calplan.ts';

let bad = 0;
const chk = (name, ok, detail) => { if (!ok) { console.log(`خلل: ${name} — ${detail}`); bad += 1; } };
const DAY = 86400000;

// endMatch: نهاية المشروع لازم تساوي نهاية بريمافيرا المخزنة (معيار القبول: نفس الملف يطلع نفس النهاية)
const cases = [
    { file: 'gate/samples/Project_Schedule.xer', minStart: 275, minEnd: 235, endMatch: true },
    { file: 'gate/samples/Expressway-Project.xer', minStart: 280, minEnd: 280, endMatch: true },
    { file: 'gate/samples/MDL4D.xer', minStart: 55, minEnd: 50, endMatch: true },
];

for (const c of cases) {
    if (!fs.existsSync(c.file)) { console.log(`تخطي: ${c.file} مش موجود`); continue; }
    const text = fs.readFileSync(c.file, 'utf8');
    const imp = importProjectFile(c.file.split('/').pop(), text);
    const proj = imp.project;
    const sch = computeCal(proj);
    const byCode = new Map(sch.items.map((it) => [it.code, it]));

    const tabs = new Map(); let cur = null;
    text.split('\n').forEach((ln) => {
        const cells = ln.split('\t');
        if (cells[0] === '%T') { cur = cells[1]; tabs.set(cur, { head: [], rows: [] }); return; }
        if (!cur) return;
        const t = tabs.get(cur);
        if (cells[0] === '%F') t.head = cells.slice(1).map((x) => x.trim());
        else if (cells[0] === '%R') t.rows.push(cells.slice(1));
    });
    const T = tabs.get('TASK');
    const idx = (n) => T.head.indexOf(n);
    const iCode = idx('task_code'), iS = idx('target_start_date'), iE = idx('target_end_date');
    const iType = idx('task_type'), iDur = idx('target_drtn_hr_cnt');
    let n = 0, startOk = 0, endOk = 0, mileBad = 0;
    for (const r of T.rows) {
        const code = (r[iCode] || '').trim(); if (!code || /WBS/i.test(r[iType] || '')) continue;
        const app = byCode.get(code); if (!app) continue;
        const p6s = (r[iS] || '').slice(0, 10), p6e = (r[iE] || '').slice(0, 10);
        if (!p6s || !p6e) continue;
        n += 1;
        const zero = Number(r[iDur] || 0) === 0 || app.dur === 0;
        if (app.startISO === p6s) startOk += 1;
        if (zero) {
            // D18: نهاية المعلم = نهاية بريمافيرا (آخر يوم شغل قبل بدايته) لما البداية مطابقة
            if (app.startISO === p6s && app.endISO !== p6e) mileBad += 1;
            const before = new Date(Date.parse(app.startISO + 'T00:00:00Z') - DAY).toISOString().slice(0, 10);
            if (p6e === before) endOk += 1;
        } else if (app.endISO === p6e) endOk += 1;
    }
    chk(`${c.file} نهاية المعلم = نهاية بريمافيرا`, mileBad === 0, `${mileBad} معلم`);
    if (c.endMatch) {
        const P = tabs.get('PROJECT'); const ip = (n) => P.head.indexOf(n);
        const pr = P.rows[0];
        const p6End = ((pr[ip('plan_end_date')] || '') || (pr[ip('scd_end_date')] || '')).slice(0, 10);
        const ours = new Date(Date.parse(sch.baseISO + 'T00:00:00Z') + (sch.total - 1) * DAY).toISOString().slice(0, 10);
        chk(`${c.file} نهاية المشروع زي بريمافيرا`, !p6End || ours === p6End, `عندنا ${ours} وبريمافيرا ${p6End}`);
    }
    chk(`${c.file} بدايات مطابقة`, startOk >= c.minStart, `${startOk}/${n}`);
    chk(`${c.file} نهايات مطابقة`, endOk >= c.minEnd, `${endOk}/${n}`);
    const multi = new Set(proj.items.map((i) => i.cal || '')).size;
    console.log(`${c.file.split('/').pop()}: مهام=${n} بدايات=${startOk} نهايات=${endOk} تقاويم=${multi} مدة=${sch.total}`);
}
console.log(`CALPLAN-GATE defects: ${bad}`);
