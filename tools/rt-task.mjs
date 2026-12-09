// اختبار قبول: تصدير → استيراد → تصدير تاني، ومقارنة كل حقول TASK صف صف.
// الاستخدام: node tools/rt-task.mjs
import { exportXer, importProjectFile } from '../src/interop.ts';
import { compute, SAMPLE } from '../src/boq.ts';

const parseTable = (text, name) => {
    const lines = text.split('\n');
    let hdr = null, on = false;
    const rows = [];
    for (const line of lines) {
        if (line.startsWith('%T\t')) { on = line.split('\t')[1] === name; continue; }
        if (!on) continue;
        if (line.startsWith('%F\t')) { hdr = line.split('\t').slice(1); continue; }
        if (line.startsWith('%R\t') && hdr) rows.push(line.split('\t').slice(1));
    }
    return { hdr, rows };
};

const withProgress = () => {
    const proj = JSON.parse(JSON.stringify(SAMPLE));
    const items = proj.items;
    const set = (i, patch) => { Object.assign(items[i], patch); };
    set(0, { progress: 100 });
    set(10, { progress: 50, actStart: '2026-05-04' });   // فعلي بدأ ومش خلص
    set(11, { progress: 40 });
    set(19, { progress: 0 });
    return proj;
};

const proj = withProgress();
compute(proj);
const xer1 = exportXer(proj, proj.name || 'rt');
const back = importProjectFile('rt.xer', xer1);
const proj2 = back.project;
compute(proj2);
const xer2 = exportXer(proj2, proj2.name || 'rt');

const a = parseTable(xer1, 'TASK');
const b = parseTable(xer2, 'TASK');
if (!a.hdr || !b.hdr) { console.log('FAIL: TASK مش مقروء'); process.exit(1); }
if (a.hdr.join('|') !== b.hdr.join('|')) { console.log('FAIL: ترتيب الأعمدة اتغير'); process.exit(1); }
const keyIdx = a.hdr.indexOf('task_code');
const mapB = new Map(b.rows.map((r) => [r[keyIdx], r]));
let diffs = 0, compared = 0;
a.rows.forEach((row) => {
    const other = mapB.get(row[keyIdx]);
    if (!other) { console.log(`FAIL ${row[keyIdx]}: مش موجود بعد الاستيراد`); diffs += 1; return; }
    a.hdr.forEach((f, i) => {
        compared += 1;
        if ((row[i] ?? '') !== (other[i] ?? '')) {
            diffs += 1;
            console.log(`DIFF ${row[keyIdx]} · ${f}: ${row[i]} → ${other[i]}`);
        }
    });
});
// الإنجاز اللي اتسجل لازم يرجع في المشروع المستورد نفسه
const pr = proj2.items.map((it) => it.progress ?? 0).filter((v) => v > 0).length;
console.log(`صفوف ${a.rows.length}/${b.rows.length} · حقول ${compared} · فروق ${diffs} · بنود فيها إنجاز بعد الاستيراد ${pr}`);
console.log(diffs === 0 && a.rows.length === b.rows.length ? 'RT OK' : 'RT FAILED');
