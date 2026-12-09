// جدول الجدولة كما بيحسبها المحرك + تصدير وإعادة استيراد في نفس الأمر.
// الاستخدام: node tools/sched-dump.mjs <ملف.xer|xml> [--json]
// الغرض: أي فرق في تقرير يتحوّل لصف واحد بعينه بدل لقطة شاشة.
import fs from 'node:fs';
import { importProjectFile, exportXer, validateExport } from '../src/interop.ts';
import { compute, dateFor, fmtISO } from '../src/boq.ts';
import { applyCalDates } from '../src/calplan.ts';

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith('--'));
const asJson = args.includes('--json');
if (!file) {
    console.error('usage: node tools/sched-dump.mjs <file.xer|file.xml> [--json]');
    process.exit(2);
}

const text = fs.readFileSync(file, 'utf8');
const imp = importProjectFile(file.split('/').pop(), text);
const project = imp.project;
// نفس المسار اللي الشاشة والتصدير بيمشوا فيه: محرك الأيام + طبقة التقويم لكل بند.
const sch = applyCalDates(project, compute(project));

const code = new Map(project.items.map((it) => [it.id, it.code || it.id]));
const succ = new Map();
project.items.forEach((it) => (it.preds || []).forEach((p) => {
    const list = succ.get(p.id) || [];
    list.push(`${code.get(it.id)}:${p.type}${p.lag ? (p.lag > 0 ? '+' : '') + p.lag : ''}`);
    succ.set(p.id, list);
}));

const rows = sch.items.map((it) => ({
    code: it.code,
    name: it.name,
    dur: it.dur,
    es: it.es,
    ef: it.ef,
    ls: it.ls,
    lf: it.lf,
    tf: it.tf,
    critical: !!it.critical,
    successors: (succ.get(it.id) || []).join(','),
    // بالساعات زي الملف: المدة والعوم من محرك الساعات قبل تقريبهم لأيام
    durH: typeof it.durMin === 'number' ? +(it.durMin / 60).toFixed(4) : '',
    tfH: typeof it.tfMin === 'number' ? +(it.tfMin / 60).toFixed(4) : '',
    tfNetH: typeof it.tfNetMin === 'number' ? +(it.tfNetMin / 60).toFixed(4) : '',
    lsPinISO: it.lateStartISO || '', lfPinISO: it.lateEndISO || '',
    lsNetISO: it.lsNetISO || '', lfNetISO: it.lfNetISO || '',
    cstr: it.cstrType ? `${it.cstrType} ${it.cstr || ''}`.trim() : '-',
    esISO: it.esISO || '', efISO: it.efISO || '',
    // التاريخ اللي الشاشة بتعرضه: طبقة التقويم بتحطه على البند، والحساب بالعطلة الأسبوعية لو مش موجود
    startISO: it.startISO || fmtISO(dateFor(project.start, Math.max(0, it.es), project.weekend)),
    endISO: it.endISO || fmtISO(dateFor(project.start, Math.max(it.es, it.ef - 1), project.weekend)),
}));

// تصدير ثم إعادة استيراد: الفرق بيتقاس على نفس الصفوف
const xer = exportXer(project, project.name || 'dump');
const v = validateExport('xer', xer, project);
const re = importProjectFile('roundtrip.xer', xer);
const sch2 = compute(re.project);
const back = new Map(sch2.items.map((it) => [it.code, it]));

const diffs = [];
rows.forEach((r) => {
    const b = back.get(r.code);
    if (!b) { diffs.push(`${r.code}: مش موجود بعد إعادة الاستيراد`); return; }
    if (b.dur !== r.dur) diffs.push(`${r.code}: المدة ${r.dur} → ${b.dur}`);
    if (b.es !== r.es || b.ef !== r.ef) diffs.push(`${r.code}: التواريخ ${r.es}-${r.ef} → ${b.es}-${b.ef}`);
    if (b.tf !== r.tf) diffs.push(`${r.code}: العوم ${r.tf} → ${b.tf}`);
    if (!!b.critical !== r.critical) diffs.push(`${r.code}: حرج ${r.critical} → ${!!b.critical}`);
});

const summary = {
    file,
    imported: { name: imp.name || project.name || '', items: project.items.length, relations: project.items.reduce((a, x) => a + (x.preds || []).length, 0) },
    computed: { total: sch.total, calTotal: sch.calTotal, cycle: sch.cycle || null, critical: sch.criticalIds.length, start: project.start },
    exported: { items: v.items, links: v.links, ok: v.ok, problems: v.problems },
    roundtrip: { items: re.project.items.length, relations: re.project.items.reduce((a, x) => a + (x.preds || []).length, 0), diffs },
    notes: imp.notes,
};

if (asJson) {
    console.log(JSON.stringify({ summary, rows }, null, 2));
} else {
    console.log(`# ${file}`);
    console.log(`بنود ${summary.imported.items} · علاقات ${summary.imported.relations} · مدة ${sch.total} يوم عمل · نهاية تقويمية ${sch.calTotal} · حرجة ${sch.criticalIds.length} · حلقة ${sch.cycle ? 'آه' : 'لأ'}`);
    console.log('الرمز\tالبند\tالمدة\tبداية مبكرة\tنهاية مبكرة\tبداية متأخرة\tنهاية متأخرة\tالعوم\tحرج\tاللاحقون');
    console.log(`بداية المشروع\t${project.start}\tعطلة\t${(project.weekend || []).join(',')}\tتقاويم\t${(project.calendars || []).map((c) => `${c.id}:${c.name}:${(c.weekend || []).join('+')}:${c.hoursPerDay}`).join(' | ')}`);
    rows.forEach((r) => console.log([r.code, r.name, r.dur, r.es, r.ef, r.ls, r.lf, r.tf, r.critical ? 'C' : '-', r.successors, r.startISO, r.endISO, r.durH, r.tfH, r.tfNetH, r.lsPinISO, r.lfPinISO, r.lsNetISO, r.lfNetISO, r.cstr, r.esISO, r.efISO].join('\t')));
    console.log(`تصدير: ${v.items} بند · ${v.links} رابط · ${v.ok ? 'سليم' : 'فيه مشاكل: ' + v.problems.join('; ')}`);
    console.log(`إعادة استيراد: ${summary.roundtrip.items} بند · ${summary.roundtrip.relations} رابط · فروق ${diffs.length}`);
    diffs.slice(0, 40).forEach((d) => console.log('  DIFF ' + d));
}
