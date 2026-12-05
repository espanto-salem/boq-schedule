// D-16: تصدير XER بعد الاستيراد لازم يطلع نفس تواريخ بريمافيرا المخزنة (بدايات/نهايات) لكل مهمة.
import fs from 'node:fs';
import { importProjectFile, exportXer } from './src/interop.ts';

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
for (const f of process.argv.slice(2)) {
    const src = fs.readFileSync(f, 'utf8');
    const a = parse(src).get('TASK');
    const ia = (n) => a.head.indexOf(n);
    const orig = new Map();
    for (const r of a.rows) {
        const code = (r[ia('task_code')] || '').trim();
        if (!code || /WBS/i.test(r[ia('task_type')] || '')) continue;
        orig.set(code, { s: (r[ia('target_start_date')] || '').slice(0, 10), e: (r[ia('target_end_date')] || '').slice(0, 10) });
    }
    const imp = importProjectFile(f.split('/').pop(), src);
    const out = exportXer(imp.project, 'rt');
    const b = parse(out).get('TASK');
    const ib = (n) => b.head.indexOf(n);
    let n = 0, sOk = 0, eOk = 0;
    const bad = [];
    for (const r of b.rows) {
        const code = (r[ib('task_code')] || '').trim();
        const o = orig.get(code);
        if (!o) continue;
        n += 1;
        const s = (r[ib('target_start_date')] || '').slice(0, 10);
        const e = (r[ib('target_end_date')] || '').slice(0, 10);
        if (s === o.s) sOk += 1; else if (bad.length < 5) bad.push(`${code} بداية ${s} بدل ${o.s}`);
        if (e === o.e) eOk += 1; else if (bad.length < 8) bad.push(`${code} نهاية ${e} بدل ${o.e}`);
    }
    console.log(`${f.split('/').pop()}: مهام=${n} بدايات مطابقة=${sOk} نهايات مطابقة=${eOk}`);
    bad.slice(0, 5).forEach((x) => console.log('   ' + x));
}
