import fs from 'node:fs';
import { readXlsxSheets, autoImport } from '../src/xlsx.ts';
import { parseBOQ } from '../src/boq.ts';
const buf = fs.readFileSync('/downloads/file-0e2ac117.xlsx');
const sheets = await readXlsxSheets(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const items = parseBOQ(autoImport(sheets).lines.join('\n')).items;
[2, 3, 4, 16].forEach((idx) => console.log('---', idx + 1, '\n', items[idx]?.name, '\n'));
