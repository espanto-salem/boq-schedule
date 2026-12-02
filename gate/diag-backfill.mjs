// تشخيص شكوى «الردم قبل الأساسات»: إعادة إنتاج خط الاستيراد والجدولة على مقايسة مصطفى الحقيقية
import fs from 'node:fs';
import { readXlsxSheets, autoImport } from '../src/xlsx.ts';
import { parseBOQ, autoSequence, emptyProject, compute, dateFor, durationOf } from '../src/boq.ts';
import { enforceLogic } from '../src/logic.ts';

const buf = fs.readFileSync('/downloads/file-0e2ac117.xlsx');
const sheets = await readXlsxSheets(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const p = enforceLogic(autoSequence({ ...emptyProject('x'), whatIf: null, items: parseBOQ(autoImport(sheets).lines.join('\n')).items })).project;
const sched = compute(p);
const rowOf = (id) => sched.items.find((r) => r.id === id);
const idx = new Map(p.items.map((it, i) => [it.id, i + 1]));

console.log('== بنود الأتربة والأساسات والعزل بالترتيب الزمني ==');
const interesting = p.items.filter((it) => /حفر|ردم|إحلال|احلال|أساس|اساس|قواعد|عزل|تربة|تربه|ميدة/.test(it.name));
const sorted = interesting.slice().sort((a, b) => (rowOf(a.id)?.es ?? 0) - (rowOf(b.id)?.ES ?? 0));
for (const it of sorted) {
    const r = rowOf(it.id);
    const es = r ? `${r.es}→${r.ef}` : '?';
    const preds = it.preds.map((q) => { const pi = p.items.find((x) => x.id === q.id); return `#${idx.get(q.id)} ${q.type}+${q.lag} «${(pi?.name || '?').slice(0, 30)}» (${q.ruleRef || q.src || '?'})`; });
    console.log(`#${idx.get(it.id)} [ES/EF ${es}] stage=${it.stage} dur=${durationOf(it)} «${it.name.slice(0, 70)}»`);
    preds.forEach((x) => console.log('    سابق: ' + x));
}
console.log('\n== فحص خاص: كل علاقة طرفها بند فيه «ردم» ==');
for (const it of p.items) {
    const isFill = (x) => /ردم/.test(x.name) && !/حفر/.test(x.name.slice(0, 30));
    if (isFill(it)) {
        const r = rowOf(it.id);
        console.log(`بند ردم خالص #${idx.get(it.id)} ES=${r?.es} «${it.name.slice(0, 60)}» سوابق: ${it.preds.map((q) => '#' + idx.get(q.id)).join(',') || 'مفيش'}`);
    }
    it.preds.forEach((q) => {
        const pi = p.items.find((x) => x.id === q.id);
        if (pi && isFill(pi)) {
            const r1 = rowOf(pi.id); const r2 = rowOf(it.id);
            if (r1 && r2 && r1.es < r2.es && /أساس|اساس|قواعد/.test(it.name)) console.log(`⚠ ردم #${idx.get(pi.id)} (ES ${r1.es}) سابق لأساسات #${idx.get(it.id)} (ES ${r2.es})`);
        }
    });
}
