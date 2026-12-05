// BIGFILE: ملف XER حقيقي كبير (823 مهمة) لازم يتستورد ويتحسب ويتعرض من غير انهيار.
// العيب اللي البوابة دي بتمنعه: RangeError: Invalid array length لما المدة الكلية تبقى كسرية (تحليل/جانت بيعملوا مصفوفة بطولها).
import fs from 'node:fs';
import { importProjectFile } from '../src/interop.ts';
import { compute } from '../src/boq.ts';
import { analyse } from '../src/analysis.ts';

let bad = 0;
const chk = (name, ok, detail) => { if (!ok) { console.log(`خلل: ${name} — ${detail}`); bad += 1; } };

const files = ['gate/samples/Expressway-Project.xer', 'gate/samples/Project_Schedule.xer', 'gate/samples/MDL4D.xer'];
const minItems = { 'MDL4D.xer': 60 };
for (const f of files) {
    if (!fs.existsSync(f)) { console.log(`تخطي: ${f} مش موجود`); continue; }
    const text = fs.readFileSync(f, 'utf8');
    let imp;
    try { imp = importProjectFile(f.split('/').pop(), text); } catch (e) { chk(`${f} استيراد`, false, String(e).slice(0, 160)); continue; }
    const proj = imp.project;
    let sch;
    try { sch = compute(proj); } catch (e) { chk(`${f} حساب`, false, String(e).slice(0, 160)); continue; }
    chk(`${f} عدد البنود`, proj.items.length > (minItems[f.split('/').pop()] || 200), `${proj.items.length} بند`);
    chk(`${f} المدة عدد صحيح`, Number.isInteger(sch.total), `total=${sch.total}`);
    chk(`${f} مفيش حلقة`, sch.cycle === false, 'cycle=true');
    let an;
    try { an = analyse(sch, proj); } catch (e) { chk(`${f} تحليل (نفس مسار الشاشة)`, false, String(e).slice(0, 160)); continue; }
    chk(`${f} التحليل طلع`, !!an && typeof an.totalCost === 'number', 'analysis=null');
    // D-55: نهاية المعلم لازم تظهر = بدايته (النهاية على الشاشة = اليوم اللي قبل البداية للأنشطة بس)
    const miles = sch.items.filter((it) => it.dur === 0);
    const badMile = miles.filter((it) => it.ef < it.es || Math.max(it.es, it.ef - 1) !== it.es);
    chk(`${f} نهاية المعلم = بدايته`, badMile.length === 0, `${badMile.length} من ${miles.length} معلم نهايته غلط: ${badMile.slice(0, 3).map((x) => x.code || x.id).join(',')}`);
    const zero = proj.items.filter((i) => i.dur === 0 || i.manual === 0).length;
    console.log(`${f.split('/').pop()}: بنود=${proj.items.length} مدة=${sch.total} معالم/صفر=${zero} تقويمات=${(proj.calendars || []).length}`);
}
console.log(`BIGFILE-GATE defects: ${bad}`);
