import fs from 'node:fs';
import { readXlsxSheets, autoImport } from '../src/xlsx.ts';
import { parseBOQ, autoSequence, compute, emptyProject } from '../src/boq.ts';
import { enforceLogic } from '../src/logic.ts';

const buf = fs.readFileSync('/downloads/file-99ce2ee3.xlsx');
const sheets = await readXlsxSheets(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const imp = autoImport(sheets);
const parsed = parseBOQ(imp.lines.join('\n'));
const proj = enforceLogic(autoSequence({ ...emptyProject('ف'), whatIf: null, items: parsed.items })).project;
const sch = compute(proj);
const byId = new Map(sch.items.map((i) => [i.id, i]));
console.log('TOTAL', sch.total);
const tail = sch.items.filter((i) => i.ef >= sch.total - 8).sort((a, b) => a.es - b.es);
for (const it of tail) {
    const preds = it.preds.map((p) => `${byId.get(p.id)?.code || '?'}${p.type}${p.lag ? '+' + p.lag : ''}`).join(',');
    console.log(`${String(it.es).padStart(3)}-${String(it.ef).padStart(3)} dur=${it.dur} st${it.stage} ${it.code} ${it.name.slice(0, 60).replace(/\n/g, ' ')} << ${preds || 'NONE'}`);
}
// بنود اليوم الواحد عموما
const ones = sch.items.filter((i) => i.dur === 1);
console.log('1-DAY ITEMS:', ones.length, 'of', sch.items.length, '| at last day:', sch.items.filter((i) => i.dur === 1 && i.es >= sch.total - 3).length);
