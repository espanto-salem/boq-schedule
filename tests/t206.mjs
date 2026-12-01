import fs from 'node:fs';
import { readXlsxSheets, autoImport } from '../src/xlsx.ts';
import { parseBOQ, autoSequenceBase, emptyProject } from '../src/boq.ts';
import { linkGasPlant, breakCycles, applyCuring } from '../src/logic.ts';
const buf = fs.readFileSync('/downloads/file-99ce2ee3.xlsx');
const sheets = await readXlsxSheets(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const parsed = parseBOQ(autoImport(sheets).lines.join('\n'));
const b = autoSequenceBase({ ...emptyProject('اختبار'), items: parsed.items });
const show = (tag, prj) => {
    for (const code of ['9', '11', '14']) {
        const it = prj.items.find((i) => i.code === code && (i.sec || '').includes('إعتياد'));
        console.log(tag, code, 'preds=', it.preds.length);
    }
};
const a = applyCuring({ ...b, items: b.items }, false); show('curing', a);
const g = linkGasPlant(a); show('gas', g);
const c = breakCycles(g); show('cycles', c);
