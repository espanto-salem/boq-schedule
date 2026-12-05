// بوابة D-16: تقويم لكل بند — لازم نفس تواريخ بريمافيرا المخزنة في الملف.
import fs from 'node:fs';
import { importProjectFile } from '../src/interop.ts';
import { computeCal } from '../src/calplan.ts';

let bad = 0;
const chk = (name, ok, detail) => { if (!ok) { console.log(`خلل: ${name} — ${detail}`); bad += 1; } };
const DAY = 86400000;

const cases = [
    { file: 'gate/samples/Project_Schedule.xer', minStart: 275, minEnd: 235 },
    { file: 'gate/samples/Expressway-Project.xer', minStart: 190, minEnd: 190 },
    { file: 'gate/samples/MDL4D.xer', minStart: 15, minEnd: 12 }, // تقويم 6599 (22 ساعة + 102 استثناء) لسه فيه فروق — شغل D-16 مفتوح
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
            if (app.endISO !== app.startISO) mileBad += 1;
            const before = new Date(Date.parse(app.startISO + 'T00:00:00Z') - DAY).toISOString().slice(0, 10);
            if (p6e === before) endOk += 1;
        } else if (app.endISO === p6e) endOk += 1;
    }
    chk(`${c.file} نهاية المعلم = بدايته`, mileBad === 0, `${mileBad} معلم`);
    chk(`${c.file} بدايات مطابقة`, startOk >= c.minStart, `${startOk}/${n}`);
    chk(`${c.file} نهايات مطابقة`, endOk >= c.minEnd, `${endOk}/${n}`);
    const multi = new Set(proj.items.map((i) => i.cal || '')).size;
    console.log(`${c.file.split('/').pop()}: مهام=${n} بدايات=${startOk} نهايات=${endOk} تقاويم=${multi} مدة=${sch.total}`);
}
console.log(`CALPLAN-GATE defects: ${bad}`);
