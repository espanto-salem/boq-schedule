// D-16: تصدير XER بعد الاستيراد لازم يطلع نفس تواريخ بريمافيرا المخزنة (بدايات/نهايات) لكل مهمة.
import fs from 'node:fs';
import { importProjectFile, exportXer } from '../src/interop.ts';

const DAY = 86400000;
const parse = (text) => {
    const tabs = new Map(); let cur = null;
    text.split('\n').forEach((ln) => {
        const cells = ln.split('\t');
        if (cells[0] === '%T') { cur = cells[1]; tabs.set(cur, { head: [], rows: [] }); return; }
        if (!cur) return;
        const t = tabs.get(cur);
        if (cells[0] === '%F') t.head = cells.slice(1).map((x) => x.trim());
        else if (cells[0] === '%R') t.rows.push(cells.slice(1));
    });
    return tabs;
};
const FLOOR = { 'Project_Schedule.xer': [275, 275], 'Expressway-Project.xer': [180, 180], 'MDL4D.xer': [55, 50] };
let bad = 0;
for (const f of ['gate/samples/Project_Schedule.xer', 'gate/samples/Expressway-Project.xer', 'gate/samples/MDL4D.xer']) {
    const src = fs.readFileSync(f, 'utf8');
    const a = parse(src).get('TASK');
    const ia = (n) => a.head.indexOf(n);
    const orig = new Map();
    for (const r of a.rows) {
        const code = (r[ia('task_code')] || '').trim();
        if (!code || /WBS/i.test(r[ia('task_type')] || '')) continue;
        const z0 = Number(r[ia('target_drtn_hr_cnt')] || 0) === 0; orig.set(code, { s: (r[ia('early_start_date')] || r[ia('target_start_date')] || '').slice(0, 10), e: (z0 ? r[ia('target_end_date')] : (r[ia('early_end_date')] || r[ia('target_end_date')]) || '').slice(0, 10) });
    }
    const imp = importProjectFile(f.split('/').pop(), src);
    const out = exportXer(imp.project, 'rt');
    const b = parse(out).get('TASK');
    const ib = (n) => b.head.indexOf(n);
    let n = 0, sOk = 0, eOk = 0;
    const badRows = [];
    for (const r of b.rows) {
        const code = (r[ib('task_code')] || '').trim();
        const o = orig.get(code);
        if (!o) continue;
        n += 1;
        const s = (r[ib('target_start_date')] || '').slice(0, 10);
        const e = (r[ib('target_end_date')] || '').slice(0, 10);
        if (s === o.s) sOk += 1; else if (badRows.length < 5) badRows.push(`${code} بداية ${s} بدل ${o.s}`);
        if (e === o.e) eOk += 1; else if (badRows.length < 8) badRows.push(`${code} نهاية ${e} بدل ${o.e}`);
    }
    console.log(`${f.split('/').pop()}: مهام=${n} بدايات مطابقة=${sOk} نهايات مطابقة=${eOk}`);
    badRows.slice(0, 3).forEach((x) => console.log('   ' + x));
    const need = FLOOR[f.split('/').pop()];
    if (need && (sOk < need[0] || eOk < need[1])) { console.log(`خلل: ${f} تصدير ناقص (${sOk}/${eOk})`); bad += 1; }
}
console.log(`CALRT-GATE defects: ${bad}`);
