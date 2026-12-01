import fs from 'node:fs';
import { readXlsxSheets, autoImport } from '../src/xlsx.ts';
import { parseBOQ, linkTargets } from '../src/boq.ts';
import { PRECEDENCE_RULES } from '../src/sanity.ts';
const buf = fs.readFileSync('/downloads/file-99ce2ee3.xlsx');
const sheets = await readXlsxSheets(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const parsed = parseBOQ(autoImport(sheets).lines.join('\n'));
const items = parsed.items;
const ctx = items.map((i) => i.name).join(' ');
for (const code of ['9', '11']) {
    const it = items.find((i) => i.code === code && i.sec && i.sec.includes('إعتياد'));
    console.log(`=== [${code}] ${it.name.slice(0, 50)} stage=${it.stage}`);
    for (const st of [9, 8, 7, 6, 5, 4, 2, 1]) {
        const pool = items.filter((o) => o.stage === st && o.id !== it.id);
        const blocked = [];
        const ok = [];
        for (const o of pool) {
            const rulesHit = [];
            for (const rule of PRECEDENCE_RULES) {
                if (rule.onlyIf && !(ctx && rule.onlyIf.test(ctx))) continue;
                const predIsAfter = rule.after.test(o.name) && !(rule.afterNot && rule.afterNot.test(o.name)) && !rule.before.test(o.name);
                const succIsBefore = rule.before.test(it.name) && !(rule.beforeNot && rule.beforeNot.test(it.name));
                if (predIsAfter && succIsBefore) rulesHit.push(rule.reason);
            }
            if (rulesHit.length) blocked.push(`${o.code}:${rulesHit[0]}`); else ok.push(o.code);
        }
        console.log(`  st${st}: ok=[${ok.join(',')}] blocked=[${blocked.join(',')}] targets=${linkTargets(items, it, st).length}`);
    }
}
