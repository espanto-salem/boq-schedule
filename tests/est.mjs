import fs from 'node:fs';
import { readXlsxSheets, autoImport } from '../src/xlsx.ts';
import { parseBOQ } from '../src/boq.ts';
const buf = fs.readFileSync('/downloads/file-0e2ac117.xlsx');
const sheets = await readXlsxSheets(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const parsed = parseBOQ(autoImport(sheets).lines.join('\n'));
let n=0;parsed.items.forEach((it,i)=>{ if(it.prodSrc==='est'){n++;console.log(i+1,it.unit,it.qty,it.prod,it.name.replace(/\s+/g,' ').slice(0,75));}});
console.log('est',n,'of',parsed.items.length);
