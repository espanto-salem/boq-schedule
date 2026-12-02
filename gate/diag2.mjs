import fs from 'node:fs';
import { readXlsxSheets, autoImport } from '../src/xlsx.ts';
import { parseBOQ } from '../src/boq.ts';
import { strictStage } from '../src/logic.ts';

const buf = fs.readFileSync('/downloads/file-0e2ac117.xlsx');
const sheets = await readXlsxSheets(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const items = parseBOQ(autoImport(sheets).lines.join('\n')).items;
items.forEach((it, i) => {
    if (/ردم|دفان|حفر|إحلال|احلال/.test(it.name)) {
        console.log(`#${i + 1} stage=${strictStage(it.name)} «${it.name.slice(0, 110)}»`);
    }
});
