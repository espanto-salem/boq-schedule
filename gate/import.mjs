// بوابة تقرير التحقق قبل الاستيراد: الحالات المانعة والتحذيرات والرسائل.
import { validateImport } from '../src/xlsx.ts';

let bad = 0;
const chk = (name, got, want) => { if (JSON.stringify(got) !== JSON.stringify(want)) { console.log(`خلل: ${name} — الناتج ${JSON.stringify(got)} والمتوقع ${JSON.stringify(want)}`); bad += 1; } };
const kinds = (v) => v.issues.map((i) => i.kind).sort();

// 1) ملف سليم
let v = validateImport([
    { code: '1.1', name: 'حفر', unit: 'م3', qty: 100, rate: 50, crew: 2, prod: 10 },
    { code: '1.2', name: 'خرسانة', unit: 'م3', qty: 50, rate: 900, crew: 1, prod: 8 },
]);
chk('ملف سليم — مفيش ملاحظات', [v.issues.length, v.blocking, v.warnings], [0, 0, 0]);
chk('ملف سليم — نص الملخص', v.summary.includes('سليم'), true);

// 2) كمية ناقصة = مانع
v = validateImport([{ code: '2.1', name: 'بند بدون كمية', unit: 'م3', qty: 0 }]);
chk('كمية ناقصة — مانع', [v.blocking, v.warnings], [1, 0]);
chk('كمية ناقصة — الرسالة فيها اسم البند', v.issues[0].text.includes('بند بدون كمية'), true);

// 3) اسم ناقص = مانع
v = validateImport([{ code: '3.1', name: '', unit: 'م3', qty: 10 }]);
chk('اسم ناقص — مانع', [v.blocking, v.issues[0].kind], [1, 'missing-name']);

// 4) وحدة غير معروفة = تحذير مش مانع
v = validateImport([{ code: '4.1', name: 'بند', unit: 'متر مربع', qty: 10 }]);
chk('وحدة غريبة — تحذير', [v.blocking, v.warnings, v.issues[0].kind], [0, 1, 'missing-unit']);

// 5) كود مكرر = تحذير، ومحدد أرقام البنود
v = validateImport([
    { code: '5.1', name: 'أول', unit: 'م3', qty: 10 },
    { code: '5.1', name: 'تاني', unit: 'م3', qty: 20 },
]);
chk('كود مكرر — تحذير واحد', [v.warnings, v.blocking], [1, 0]);
chk('كود مكرر — بيذكر البندين', [v.issues[0].text.includes('رقم 1'), v.issues[0].text.includes('رقم 2')], [true, true]);

// 6) قيم غريبة = تحذير
v = validateImport([{ code: '6.1', name: 'بند ضخم', unit: 'م3', qty: 500000, rate: 2000000, crew: 0, prod: 0 }]);
chk('قيم غريبة — تحذير', [v.blocking, v.warnings, v.issues[0].kind], [0, 1, 'odd-value']);
chk('قيم غريبة — الرسالة فيها أكتر من سبب', v.issues[0].text.split('،').length >= 3, true);

// 7) كل الأنواع مع بعض
v = validateImport([
    { code: '', name: '', unit: '', qty: 0 },
    { code: '7.2', name: 'سليم', unit: 'طن', qty: 5 },
    { code: '7.2', name: 'مكرر', unit: 'طن', qty: 6 },
]);
chk('مختلط — مانعين وتلات تحذيرات', [v.blocking, v.warnings, v.issues.length], [2, 2, 4]);

// 8) قائمة فاضية
v = validateImport([]);
chk('فاضي — مفيش كراش', [v.issues.length, typeof v.summary], [0, 'string']);

console.log(`IMPORT-GATE defects: ${bad}`);
