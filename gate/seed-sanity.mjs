// بوابة بيانات الديمو: مفيش سابق متأخر عن لاحقه في أي مشروع جاهز بيتشحن للمستخدم
import { SAMPLE, compute } from '../src/boq.ts';

let bad = 0;
const sch = compute(SAMPLE);
const byId = new Map(sch.items.map((it) => [it.id, it]));
for (const it of SAMPLE.items) {
    const s = byId.get(it.id);
    if (!s) { console.log(`خلل: ${it.code} مش في الجدول`); bad += 1; continue; }
    for (const p of it.preds || []) {
        if (p.type !== 'FS') continue;
        const ps = byId.get(p.id);
        if (!ps) { console.log(`خلل: ${it.code} سابقه ${p.id} مش موجود`); bad += 1; continue; }
        if (ps.endISO > s.startISO) { console.log(`خلل: ${it.code} بيبدأ ${s.startISO} وسابقه ${ps.code} بيخلص ${ps.endISO}`); bad += 1; }
    }
}
console.log('ديمو:', SAMPLE.items.length, 'بند ·', sch.total, 'يوم · حرجة', sch.criticalIds.length, '· defects:', bad);
