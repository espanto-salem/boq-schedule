// بوابة سلامة قاعدة المعرفة: معرفات فريدة، مصدر وحالة تحقق ونسخة لكل قاعدة، سجل تغييرات مطابق للنسخة.
import { kbAudit, kbStats, allRules } from '../src/kb/index.ts';

const bad = kbAudit();
bad.forEach((b) => console.log('خلل:', b));
const stats = kbStats();
console.log(`KB ${stats.version}: ${stats.total} قاعدة (${stats.active} نشطة) — بالحالة: ${JSON.stringify(stats.byStatus)}`);
// كل قاعدة نشطة لازم يكون ليها سبب ظاهر للمهندس
const noReason = allRules().filter((r) => r.status === 'active' && !r.reason);
if (noReason.length) console.log('قواعد نشطة بدون سبب:', noReason.map((r) => r.id));

// م2: كل علاقة مولّدة تلقائياً (قواعد/ذكاء) لازم يكون معاها سبب ودرجة ثقة وحالة مراجعة
import fs2 from 'node:fs';
import { readXlsxSheets as readSheets, autoImport as autoImp } from '../src/xlsx.ts';
import { parseBOQ as parse2, autoSequence as seq2, emptyProject as empty2 } from '../src/boq.ts';
import { enforceLogic as enforce2 } from '../src/logic.ts';
if (!process.env.USER_BOQ && !fs2.existsSync('/downloads/file-0e2ac117.xlsx')) {
    // جزء سلامة القاعدة اشتغل فوق؛ جزء بيانات العلاقات محتاج ملف المقايسة الأصلي (gate/FIXTURES.md)
    console.log(`KB-GATE defects: ${bad.length + noReason.length}`);
    console.log('SKIP kb (link-metadata): ملف المقايسة الأصلي مش موجود محليًا — حط USER_BOQ على نفس الملف');
    process.exit(bad.length + noReason.length ? 0 : 77);
}
const buf2 = fs2.readFileSync(process.env.USER_BOQ || '/downloads/file-0e2ac117.xlsx');
const sh2 = await readSheets(buf2.buffer.slice(buf2.byteOffset, buf2.byteOffset + buf2.byteLength));
const p2 = enforce2(seq2({ ...empty2('x'), whatIf: null, items: parse2(autoImp(sh2).lines.join('\n')).items })).project;
let missing = 0, total = 0;
p2.items.forEach((it) => (it.preds || []).forEach((q) => {
    if (q.src === 'user') return;
    total += 1;
    if (!q.reason || !q.conf || q.status !== 'proposed') { missing += 1; if (missing <= 5) console.log(`علاقة ناقصة بياناتها: ${it.name} ← ${q.id} src=${q.src}`); }
}));
console.log(`REL-META: ${total} علاقة تلقائية، ${missing} ناقصة سبب/ثقة/حالة`);
console.log(`KB-GATE defects: ${bad.length + noReason.length + missing}`);
