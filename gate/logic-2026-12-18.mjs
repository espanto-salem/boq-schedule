// بوابة محور المنطق والاستيراد/التصدير/الطباعة (2026-12-18):
// صفوف تالفة ما تتحولش لأنشطة وهمية، المعالم المحسوبة ما تلوّثش التحليل/التقرير،
// فصل المؤكد/التقديري جوّه ملفات XML/XER، ومتأخر-يوم-واحد مش إيجابية كاذبة.
import { DOMParser } from '@xmldom/xmldom';
globalThis.DOMParser = DOMParser;
import { parseBOQ, compute, SAMPLE, emptyProject, csvFor, jsonFor } from '../src/boq.ts';
import { autoImport, validateImport } from '../src/xlsx.ts';
import { exportMspdi, exportXer, validateExport } from '../src/interop.ts';
import { analyse, evmOf } from '../src/analysis.ts';
import { scheduleQuality } from '../src/quality.ts';
import { freezeBaseline, compareBaseline } from '../src/baseline.ts';
import { fastestPlan } from '../src/fastest.ts';
import { optimise, planFromProject, peakCrews, defaultRates, defaultCrewSizes } from '../src/optimiser/index.ts';
import { TRADE_LABEL } from '../src/boq.ts';

let bad = 0;
const chk = (name, got, want) => { if (JSON.stringify(got) !== JSON.stringify(want)) { console.log(`خلل: ${name} — الناتج ${JSON.stringify(got)} والمتوقع ${JSON.stringify(want)}`); bad += 1; } };
const has = (name, cond) => chk(name, !!cond, true);

// 1) لصق: زبالة بس = صفر بنود وكلها في غير المحلول
let r = parseBOQ('كلام فاضي\nسطر تاني مالوش معنى\nعنوان رئيسي');
chk('زبالة بس — صفر بنود', r.items.length, 0);
chk('زبالة بس — كلها غير محلولة', r.unresolved.length, 3);
// لصق مختلط: السليم يدخل، التالف يظهر، المكرر والوحدة الناقصة يتحذّر منهم قبل الاستيراد
r = parseBOQ(['حفر الأساسات\t100\tم3\t50', 'سطر زبالة من غير أرقام', 'بند من غير وحدة\t10', 'حفر الأساسات\t100\tم3\t50', 'بند\tكام\tعدد'].join('\n'));
chk('لصق مختلط — عدد البنود', r.items.length, 3);
has('لصق مختلط — الزبالة في غير المحلول', r.unresolved.some((x) => x.includes('زبالة')));
const v = validateImport(r.items);
has('تحقق — وحدة ناقصة/مقدّرة تحذير', v.issues.some((i) => i.kind === 'missing-unit'));
has('تحقق — صف مكرر بالحرف تحذير', v.issues.some((i) => i.kind === 'duplicate'));
// CSV مقتبس
r = parseBOQ('"حفر, ردم وتسوية",100,م3');
chk('CSV مقتبس — الاسم سليم', r.items.map((i) => i.name), ['حفر, ردم وتسوية']);
// شيت: صفوف تالفة كتير — العدد الحقيقي مش مقصوص، والعنوان بيظهر، واسم البند مش بيتلوث بصفر
{
    const rows = [['البند', 'الوحدة', 'الكمية', 'السعر', 'الكود'],
        ['حفر الأساسات', 'م3', '100', '50', '1.1'],
        ['سطر كلام بلا كمية ولا سعر', '', '', '', ''],
        ['بند بوحدة غريبة', 'فدان', '10', '100', '2.3'],
        ...Array.from({ length: 30 }, (_, i) => [`صف تالف ${i + 1}`, 'م3', 'مش رقم', '', `9.${i}`])];
    const auto = autoImport([{ name: 'مقايسة', rows }]);
    chk('شيت — skippedTotal الحقيقي', auto.skippedTotal, 30);
    has('شيت — العنوان ظاهر', auto.headings.includes('سطر كلام بلا كمية ولا سعر'));
    const parsed = parseBOQ(auto.lines.join('\n'));
    has('شيت — اسم التالف من غير صفر ملزوق', parsed.items.every((i) => !/ 0$/.test(i.name)));
    const weird = parsed.items.find((i) => i.name.includes('وحدة غريبة'));
    chk('شيت — الوحدة الغريبة محفوظة كخام', weird && weird.unitRaw, 'فدان');
    has('شيت — تحقق الوحدة الغريبة', validateImport(parsed.items).issues.some((i) => i.kind === 'missing-unit' && i.text.includes('فدان')));
}

// 2) تصدير: XML فيه ملاحظة تقديري + فصل، XER مذكرة فصل، والاتنين بيعدّوا فحص إعادة الاستيراد
const mk = (id, name, extra = {}) => ({ id, code: id, trade: 'civil', name, unit: 'م3', qty: 100, crew: 1, prod: 10, stage: 1, manual: 0, pin: 0, preds: [], ...extra });
const fix = { ...emptyProject(), start: '2027-01-03', items: [
    mk('A', 'حفر', { rate: 10, rateSrc: 'file', extraCost: 500 }),
    mk('B', 'خرسانة', { rate: 20, rateSrc: 'ai', preds: [{ id: 'A', type: 'FS', lag: 0 }] }),
    mk('C', 'دهانات', { preds: [{ id: 'B', type: 'SS', lag: 2 }] }),
] };
const xml = exportMspdi(fix, 'fixture');
has('XML — ملاحظة فصل في الملخص', xml.includes('<Notes>') && xml.includes('التكلفة التقديرية'));
has('XML — ملاحظة على البند التقديري', (xml.match(/سعر تقديري/g) || []).length >= 1);
has('XML — موارد وتخصيصات وBaseline', xml.includes('<Resource>') && xml.includes('<Assignment>') && xml.includes('<Baseline>'));
chk('XML — فحص إعادة الاستيراد', validateExport('xml', xml, fix).ok, true);
const xer = exportXer(fix, 'fixture');
has('XER — مذكرة فصل مؤكد/تقديري', xer.includes('التكلفة المؤكدة') && xer.includes('التكلفة التقديرية'));
chk('XER — فحص إعادة الاستيراد', validateExport('xer', xer, fix).ok, true);
// خط أساس مجمّد يتصدّر في XML بدل الخطة الحالية
{
    const frozen = { ...fix, baselinePlan: freezeBaseline(compute(fix), '2026-12-01T00:00:00.000Z') };
    const moved = { ...frozen, items: frozen.items.map((it) => (it.id === 'A' ? { ...it, qty: 300 } : it)) };
    const x2 = exportMspdi(moved, 'fixture');
    has('XML — Baseline المجمّد مش الحالي', x2.includes('<Baseline>'));
    chk('Baseline — اللقطة من غير معالم محسوبة', Object.keys(frozen.baselinePlan.items).sort(), ['A', 'B', 'C']);
    chk('Baseline — مقارنة نظيفة', compareBaseline(frozen.baselinePlan, compute(fix)).onPlan, true);
}
// CSV/JSON من غير معالم محسوبة
{
    const sch = compute(fix);
    chk('CSV — صفوف البنود بس', csvFor(sch, fix).trim().split('\n').length, 4);
    chk('JSON — عدد الأنشطة', JSON.parse(jsonFor(fix, sch)).totals.activities, 3);
}

// 3+6) تحليل: المعالم المحسوبة برّه، ومفيش متأخر في يوم واحد من غير إنجاز مسجّل
{
    const p = { ...emptyProject(), start: '2027-01-03', statusDate: '2027-01-03', items: [mk('A', 'حفر', { progress: 0 }), mk('B', 'خرسانة', { progress: 1, preds: [{ id: 'A', type: 'FS', lag: 0 }] })] };
    const an = analyse(compute(p), p);
    chk('يوم واحد — مفيش متأخر وهمي', an.late, 0);
    const anFix = analyse(compute(fix), fix);
    const direct = fix.items.reduce((s, it) => s + Math.max(0, it.qty * (it.rate || 0) + (it.extraCost || 0)), 0);
    chk('تحليل — الإجمالي من غير تكرار معالم', anFix.totalCost, direct);
    const ev = evmOf(fix, anFix);
    chk('EVM — BAC = إجمالي التحليل', ev.bac, anFix.totalCost);
}
// جودة: معزول وبدايتين غير موثقتين يتكشفوا رغم المعالم المحسوبة
{
    const run = (items) => { const p = { ...emptyProject(), start: '2027-01-03', items }; return scheduleQuality(compute(p), p); };
    const iso = run([mk('A', 'A', { qty: 50 }), mk('B', 'B', { qty: 30 }), mk('C', 'C', { qty: 40, preds: [{ id: 'A', type: 'FS', lag: 0 }] })]);
    has('جودة — معزول منطق ناقص', iso.issues.some((i) => i.kind === 'no-logic'));
    const two = run([mk('A', 'A', { qty: 50 }), mk('B', 'B', { qty: 40, trade: 'electrical' }),
        mk('C', 'C', { qty: 30, preds: [{ id: 'A', type: 'FS', lag: 0 }] }),
        mk('D', 'D', { qty: 20, trade: 'electrical', preds: [{ id: 'B', type: 'FS', lag: 0 }] })]);
    chk('جودة — بدايتين غير موثقتين', (two.issues.find((i) => i.kind === 'unplaced') || {}).count, 2);
    has('جودة — درجة مسقوفة', two.score <= 89);
}

// 4) محركان بقيود مختلفة: الأرقام مختلفة والحكم بيشرح الفرق بدل ما يتناقض
{
    const fast = fastestPlan(JSON.parse(JSON.stringify(SAMPLE)));
    const opt = optimise(planFromProject(SAMPLE), { crews: peakCrews(SAMPLE), costPerCrewDay: defaultRates(), workersPerCrew: defaultCrewSizes(), labels: TRADE_LABEL, maxWorkers: 0 }, { searchSteps: 600, frontierSteps: 60, poolFromPlan: true });
    const optFast = opt.frontier[opt.frontier.length - 1].finish;
    has('محركان — الأسرع الأوسع أسرع من المقيد', fast.total < optFast);
    has('محركان — الحكم بيشرح القيد', opt.verdict.lines.join(' ').includes('من غير تغيير أي علاقة'));
    has('محركان — الحكم مش بيقول أسرع مدة هي الحالية', !opt.verdict.lines.join(' ').includes('أسرع مدة ممكنة هي نفس اللي عندك'));
}

// 5) ديمو ذهبي: حتمي عبر إعادة الحساب والنسخ
{
    const totals = [1, 2, 3].map(() => compute(JSON.parse(JSON.stringify(SAMPLE))).total);
    chk('ديمو — مدة ثابتة', totals, [166, 166, 166]);
    chk('ديمو — عدد البنود', SAMPLE.items.length, 23);
    chk('ديمو — بداية ثابتة', SAMPLE.start, '2027-01-03');
}

console.log(`LOGIC-GATE defects: ${bad}`);
