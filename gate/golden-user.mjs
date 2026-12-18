// golden لملف مصطفى (file-0e2ac117.xlsx، 101 بند): أسبقيات لازم تتحقق (مباشرة أو عبر سلسلة) وأخرى ممنوعة. أرقام البنود بترتيب الملف.
import fs from 'node:fs';
import { readXlsxSheets, autoImport } from '../src/xlsx.ts';
import { parseBOQ, autoSequence, emptyProject } from '../src/boq.ts';
import { enforceLogic, auditLinks } from '../src/logic.ts';
// الفيكستشر ملف خاص مش في الريبو (gate/FIXTURES.md): غيابه = SKIP صريح (exit 77) مش FAIL ولا PASS.
// لو USER_BOQ متظبط والملف مش موجود ده خطأ مقصود التشغيل وبيفشل زي ما هو.
if (!process.env.USER_BOQ && !fs.existsSync('/downloads/file-0e2ac117.xlsx')) {
    console.log('SKIP golden-user: ملف المقايسة الأصلي مش موجود محليًا — حط USER_BOQ على نفس الملف (gate/FIXTURES.md)');
    process.exit(77);
}
const buf = fs.readFileSync(process.env.USER_BOQ || '/downloads/file-0e2ac117.xlsx');
const sheets = await readXlsxSheets(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const run = () => enforceLogic(autoSequence({ ...emptyProject('x'), whatIf: null, items: parseBOQ(autoImport(sheets).lines.join('\n')).items })).project;
const p = run();
const at = new Map(p.items.map((it, i) => [it.id, i + 1]));
const preds = new Map(p.items.map((it) => [at.get(it.id), it.preds.map((q) => at.get(q.id))]));
const reach = (a, b) => { const seen = new Set(); const st = [b]; while (st.length) { const x = st.pop(); if (x === a) return true; if (seen.has(x)) continue; seen.add(x); (preds.get(x) || []).forEach((q) => st.push(q)); } return false; };
const MUST = [[1,3,'هدم قبل حفر'],[3,5,'حفر قبل إحلال'],[5,7,'إحلال قبل خرسانة عادية'],[7,10,'عادية قبل مسلحة أساسات'],[10,11,'أساسات قبل أعمدة'],[11,15,'هيكل قبل مباني'],[15,25,'مباني قبل محارة'],[15,66,'مباني قبل تأسيس إنارة'],[66,25,'تأسيس قبل محارة'],[25,27,'محارة قبل دهان'],[26,19,'محارة قبل سيراميك'],[19,41,'أرضيات قبل مرحاض'],[27,41,'دهان قبل تركيب أطقم'],[6,13,'طبقة أساس قبل ترابيع'],[37,39,'هيكل المظلة قبل تغطيتها'],[39,70,'تغطية المظلة قبل كشافاتها'],[66,71,'تأسيس قبل كشافات'],[27,73,'دهان قبل شفاط'],[3,46,'حفر قبل مواسير تحت الأرض'],[46,43,'مواسير قبل سيفون'],[10,50,'أساسات/خرسانة قبل غرف تفتيش'],[11,29,'هيكل قبل أسوار'],[6,22,'طبقة أساس قبل خرسانة ممسوسة'],[17,4,'عزل الأساسات قبل الردم (شكوى مصطفى 2 ديسمبر)']];
const FORBID = [[15,10],[27,26],[41,19],[39,37],[13,6],[70,39],[25,15],[71,66],[10,7],[15,11],[41,27],[43,46],[4,3,'ردم قبل حفر'],[4,7,'ردم قبل خرسانة عادية'],[4,10,'ردم قبل مسلحة الأساسات'],[4,17,'ردم قبل عزل الأساسات'],[9,4,'دكة الأرضيات قبل الردم الداخلي']];
let bad = 0;
MUST.forEach(([a, b, why]) => { if (!reach(a, b)) { bad++; console.log(`ناقص: ${a}→${b} (${why})`); } });
FORBID.forEach(([a, b]) => { if (reach(a, b)) { bad++; console.log(`ممنوع (معكوس): ${a}→${b}`); } });
const aud = auditLinks(p).filter((x) => x.kind === 'reversed' || x.kind === 'cycle');
aud.forEach((x) => { bad++; console.log('audit', x.kind); });
const again = run();
const sig = (q) => q.items.map((it) => it.preds.map((r) => r.id).length + ':' + it.stage).join(',');
if (sig(again) !== sig(p)) { bad++; console.log('عدم ثبات عند إعادة الاستيراد'); }
console.log(`GOLDEN-USER defects: ${bad} (must=${MUST.length}, forbid=${FORBID.length})`);
