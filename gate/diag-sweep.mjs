// فحص شامل بعد إصلاح الردم: مقايسة مصطفى الحقيقية — مراحل البنود، كل علاقة ردم، وأي علاقة معكوسة في المشروع كله
import fs from 'node:fs';
import { readXlsxSheets, autoImport } from '../src/xlsx.ts';
import { parseBOQ, autoSequence, emptyProject, compute } from '../src/boq.ts';
import { enforceLogic, strictStage } from '../src/logic.ts';
import { auditSequencing } from '../src/sanity.ts';

const buf = fs.readFileSync('/downloads/file-0e2ac117.xlsx');
const sheets = await readXlsxSheets(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const items = parseBOQ(autoImport(sheets).lines.join('\n')).items;
const p = enforceLogic(autoSequence({ ...emptyProject('x'), whatIf: null, items })).project;
const sched = compute(p);

const isRdm = (n) => /ردم|دفان/.test(n) && !/إحلال|احلال/.test(n);
const isFoundConc = (n) => /(?:خرسانة|صب|مسلحة|حديد|تسليح)[\s\S]{0,50}(?:قواعد|لبشة|لبشه|ميد|أساس|اساس)|(?:قواعد|لبشة|لبشه)[\s\S]{0,50}(?:خرسانة|صب|مسلحة|حديد|تسليح)/.test(n);

let defects = 0;
console.log('== مراحل بنود الأعمال الترابية والأساسات ==');
p.items.forEach((it, i) => {
    if (/ردم|دفان|حفر|إحلال|احلال|عازل|عزل|أساس|قواعد|دكة/.test(it.name)) {
        const c = sched.items.find((x) => x.id === it.id);
        console.log(`#${i + 1} stage=${strictStage(it.name)} ES=${c?.es} EF=${c?.ef} preds=${it.preds.length} «${it.name.slice(0, 70)}»`);
    }
});

console.log('\n== فحص 1: ممنوع ردم يكون سابق لخرسانة/حديد أساسات ==');
p.items.forEach((it) => {
    if (!isFoundConc(it.name)) return;
    it.preds.forEach((q) => {
        const s = p.items.find((x) => x.id === q.id);
        if (s && isRdm(s.name)) { defects += 1; console.log(`عيب: «${s.name.slice(0, 50)}» سابق لـ«${it.name.slice(0, 50)}»`); }
    });
});
console.log(defects === 0 ? 'سليم: مفيش ردم سابق لخرسانة أساسات' : `${defects} عيب`);

console.log('\n== فحص 2: كل بند ردم صريح له سابق من العزل أو خرسانة الأساسات ==');
p.items.forEach((it, i) => {
    if (!isRdm(it.name) || /مواسير|أنابيب|خنادق|كابلات/.test(it.name)) return;
    const ok = it.preds.some((q) => { const s = p.items.find((x) => x.id === q.id); return s && (/عازل|عزل|ميمبرين|بيتومين/.test(s.name) || isFoundConc(s.name)); });
    if (!ok) { defects += 1; console.log(`عيب: #${i + 1} «${it.name.slice(0, 60)}» من غير سابق عزل/قواعد (preds=${it.preds.length})`); }
});

console.log('\n== فحص 3: تدقيق التسلسل على المشروع كله (link/order) ==');
const aud = auditSequencing(p.items);
const links = aud.filter((v) => v.kind === 'link');
const orders = aud.filter((v) => v.kind === 'order');
console.log(`روابط معكوسة: ${links.length} — ترتيب مش مربوط: ${orders.length}`);
links.forEach((v) => console.log(`  رابط معكوس: «${v.aName.slice(0, 45)}» سابق لـ«${v.bName.slice(0, 45)}» — ${v.rule}`));
orders.slice(0, 20).forEach((v) => console.log(`  ترتيب: «${v.aName.slice(0, 45)}» المفروض بعد «${v.bName.slice(0, 45)}» — ${v.rule}`));

const c4 = sched.items.find((x) => x.id === p.items[3].id);
console.log(`\nالخلاصة: بند الردم #4 ES=${c4?.es} (لازم > 0 بعد الأساسات) — إجمالي عيوب الردم: ${defects}`);
