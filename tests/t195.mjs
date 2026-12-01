import fs from 'node:fs';
import { readXlsxSheets, autoImport } from '../src/xlsx.ts';
import { parseBOQ, autoSequence, compute, emptyProject } from '../src/boq.ts';

const buf = fs.readFileSync('/downloads/file-99ce2ee3.xlsx');
const sheets = await readXlsxSheets(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const imp = autoImport(sheets);
const parsed = parseBOQ(imp.lines.join('\n'));
const base = emptyProject('اختبار');
const proj = autoSequence({ ...base, items: parsed.items });
const sch = compute(proj);
const byId = new Map(sch.items.map((i) => [i.id, i]));
console.log('TOTAL DAYS', sch.total, 'items', sch.items.length);
for (const it of sch.items) {
    const preds = it.preds.map((p) => `${byId.get(p.id)?.code || '?'}${p.type}${p.lag ? '+' + p.lag : ''}`).join(',');
    console.log(`${String(it.es).padStart(3)}-${String(it.ef).padStart(3)} [${(it.sec || '').slice(0, 12)}|${it.trade.slice(0, 4)}|st${it.stage}] ${it.code} ${it.name.slice(0, 55).replace(/\n/g, ' ')} << ${preds}`);
}
