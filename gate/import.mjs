// بوابة تقرير التحقق قبل الاستيراد: الحالات المانعة والتحذيرات والرسائل.
import { validateImport, extractItems, detectPlan, parseNum } from '../src/xlsx.ts';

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


// 9) قراية صفوف حقيقية من شيت: صف عناوين + 4 بنود لازم يطلعوا 4 (حماية من كسر تحويل الأرقام)
{
    const rows = [
        ['مقايسة أعمال'],
        ['البند', 'الوحدة', 'الكمية', 'السعر'],
        ['حفر عام للأساسات', 'م3', '1200', '60'],
        ['خرسانة عادية للقواعد', 'م3', '150', '900'],
        ['خرسانة مسلحة للقواعد', 'م3', '420', '2800'],
        ['بياض أسمنتي', 'م2', '5200', '95'],
    ];
    const plan = detectPlan(rows);
    chk('قراية الشيت — اتحددت الخطة', !!plan && plan.cols.qty >= 0 && plan.cols.name >= 0, true);
    const res = plan ? extractItems({ name: 'مقايسة', rows }, plan) : { count: 0 };
    chk('قراية الشيت — عدد البنود', res.count, 4);
}
// 10) أرقام عربية (هندية) لازم تتقرا كأرقام، والأرقام الإنجليزية ما تتلمسش
{
    chk('رقم إنجليزي زي ما هو', parseNum('1200'), 1200);
    chk('رقم عربي (هندي)', parseNum('١٢٠٠'), 1200);
    chk('رقم بفاصلة عربية', parseNum('١٫٥'), 1.5);
    chk('نص مش رقم', Number.isNaN(parseNum('م3')), true);
}
// 11) ملف كبير: 300 بند لازم يطلعوا 300
{
    const rows = [['البند', 'الوحدة', 'الكمية', 'السعر']];
    for (let i = 1; i <= 300; i += 1) rows.push([`بند رقم ${i}`, 'م3', String(i * 10), '100']);
    const plan = detectPlan(rows);
    const res = plan ? extractItems({ name: 'كبير', rows }, plan) : { count: 0 };
    chk('ملف 300 بند — العدد', res.count, 300);
}


// 12) ملف 17 صف وفيهم صف كميته نص «كام»: لازم يتعدّ 17، ويتذكر في المتخطى باسمه
{
    const rows = [['البند', 'الوحدة', 'الكمية', 'السعر']];
    for (let i = 1; i <= 16; i += 1) rows.push([`بند رقم ${i}`, 'م3', '10', '100']);
    rows.push(['تركيب أطقم صحية', 'عدد', 'كام', '']);
    const plan = detectPlan(rows);
    const res = plan ? extractItems({ name: 'مقايسة', rows }, plan) : { count: 0, skipped: [] };
    chk('صف بكمية نص — العدد 17', res.count, 17);
    chk('صف بكمية نص — اتذكر في المتخطى', res.skipped.some((x) => x.text.includes('تركيب أطقم صحية')), true);
}

console.log(`IMPORT-GATE defects: ${bad}`);
