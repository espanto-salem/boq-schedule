// REL-ACC: بوابة دقة العلاقات على نماذج مقايسات جديدة مش متدرب عليها الكود (synthetic بصياغات مختلفة).
// لكل نموذج علاقات لازمة (MUST، مباشرة أو عبر سلسلة) وعلاقات ممنوعة (FORBID). الهدف الرقمي: MUST ≥ 90% و FORBID = 0 ومعكوس = 0.
// أي تحسين في محرك العلاقات (م4 وما بعدها) لازم يثبت تحسنه على البوابة دي قبل النشر.
import fs from 'node:fs';
import { parseBOQ, autoSequence, emptyProject, compute } from '../src/boq.ts';
import { enforceLogic, auditLinks } from '../src/logic.ts';
import { REF_DURATIONS } from '../src/kb/refs.ts';

const SAMPLES = [
    {
        file: 'bldg.txt',
        must: [[1,2,'هدم قبل حفر'],[2,3,'حفر قبل إحلال'],[3,4,'إحلال قبل عادية'],[4,6,'عادية قبل مسلحة'],[5,6,'حديد قبل صب'],[6,7,'قواعد قبل عزل أساسات'],[7,8,'عزل قبل ردم'],[6,10,'قواعد قبل أعمدة'],[10,12,'أعمدة قبل سقف'],[12,13,'سقف قبل مباني'],[13,14,'مباني قبل تأسيس صرف'],[13,15,'مباني قبل تأسيس كهرباء'],[14,16,'تأسيس قبل محارة'],[15,16,'تأسيس قبل محارة'],[16,17,'محارة قبل أرضيات'],[16,18,'محارة قبل دهان'],[18,19,'دهان قبل أطقم'],[19,20,'أطقم قبل تسليم']],
        forbid: [[8,6],[16,14],[6,4],[18,16],[2,1],[13,12],[20,19]],
    },
    {
        file: 'cng.txt',
        must: [[1,2,'تكسير قبل حفر'],[3,4,'عادية قبل مسلحة'],[2,4,'حفر قبل خرسانة'],[4,13,'خرسانة القاعدة قبل الكمبروسور'],[4,14,'خرسانة القاعدة قبل الديسبنسر'],[6,7,'مواسير قبل اختبار الضغط'],[7,8,'اختبار الضغط قبل الردم'],[6,8,'مواسير قبل الردم'],[9,10,'طبقة أساس قبل أسفلت'],[11,12,'هيكل قبل تغطية'],[12,15,'تغطية قبل كشافات'],[13,16,'معدات قبل تشغيل تجريبي'],[14,16,'معدات قبل تشغيل تجريبي']],
        forbid: [[8,6],[10,9],[12,11],[16,13],[4,3],[13,4],[15,12]],
    },
    {
        file: 'cng-full.txt',
        must: [[1,2,'تسوية وإزالة قبل حفر'],[2,3,'حفر قبل عادية'],[3,4,'عادية قبل مسلحة خزانات'],[3,5,'عادية قبل مسلحة معدات'],[4,8,'قواعد خزانات قبل خزانات'],[5,9,'قواعد قبل كمبروسور'],[5,10,'قواعد قبل ديسبنسر'],[6,16,'قواعد مظلة قبل هيكل'],[16,17,'هيكل قبل تغطية'],[17,18,'تغطية قبل كشافات'],[11,14,'مواسير قبل اختبار'],[14,15,'اختبار قبل ردم'],[11,15,'مواسير قبل ردم'],[12,15,'مواسير حريق قبل ردم'],[19,20,'طبقة أساس قبل أسفلت'],[19,21,'طبقة أساس قبل إنترلوك'],[20,27,'أسفلت قبل تخطيط أرضي'],[8,29,'معدات قبل تشغيل'],[9,29,'معدات قبل تشغيل'],[10,29,'معدات قبل تشغيل'],[25,29,'إطفاء حريق قبل تسليم']],
        forbid: [[2,1],[15,14],[15,11],[8,4],[16,6],[17,16],[18,17],[20,19],[27,20],[29,8],[29,9],[29,25],[5,3],[4,3]],
    },
    {
        // حالات سلبية من شكوى مصطفى (2 ديسمبر): وصف طويل فيه «التربة»/«بالمياه»/«جميع الأسطح» ميقدرش يعكس ترتيب الردم والعزل
        file: 'backfill.txt',
        must: [[1,3,'حفر قبل إحلال'],[3,4,'إحلال قبل عادية'],[4,6,'عادية قبل مسلحة'],[5,6,'حديد قبل صب'],[6,7,'مسلحة قبل عزل أساسات'],[7,2,'عزل قبل ردم داخل المبنى وحول الأساسات'],[6,2,'قواعد قبل ردم'],[7,8,'عزل قبل ردم حول أساسات السور'],[6,9,'قواعد قبل دكة الأرضيات']],
        forbid: [[2,1],[2,3],[2,4],[2,6],[2,7],[8,4],[8,6],[8,7],[9,2],[9,8],[7,6]],
    },
    {
        file: 'villa.txt',
        must: [[2,3,'حفر خنادق قبل مواسير'],[3,4,'مواسير قبل اختبار ضغط'],[4,5,'اختبار قبل ردم'],[3,5,'مواسير قبل ردم'],[6,7,'حفر قبل نظافة'],[7,8,'نظافة قبل حديد'],[8,9,'حديد قبل صب'],[9,10,'قواعد قبل أعمدة'],[10,11,'أعمدة قبل بلاطة'],[11,12,'سقف قبل مباني'],[12,13,'مباني قبل محارة'],[13,14,'محارة قبل دهان']],
        forbid: [[5,3],[9,7],[14,13],[11,10],[3,2],[13,12]],
    },
];

let mustHit = 0, mustTotal = 0, forbidHit = 0, reversed = 0;
for (const s of SAMPLES) {
    const text = fs.readFileSync(process.env.SAMPLES_DIR ? `${process.env.SAMPLES_DIR}/${s.file}` : `gate/samples/${s.file}`, 'utf8');
    const parsed = parseBOQ(text);
    const p = enforceLogic(autoSequence({ ...emptyProject('x'), whatIf: null, items: parsed.items })).project;
    const at = new Map(p.items.map((it, i) => [it.id, i + 1]));
    const preds = new Map(p.items.map((it) => [at.get(it.id), it.preds.map((q) => at.get(q.id))]));
    const reach = (a, b) => { const seen = new Set(); const st = [b]; while (st.length) { const x = st.pop(); if (x === a) return true; if (seen.has(x)) continue; seen.add(x); (preds.get(x) || []).forEach((q) => st.push(q)); } return false; };
    let sm = 0;
    s.must.forEach(([a, b, why]) => { mustTotal += 1; if (reach(a, b)) { mustHit += 1; sm += 1; } else console.log(`[${s.file}] ناقص: ${a}→${b} (${why})`); });
    let sf = 0;
    s.forbid.forEach(([a, b]) => { if (reach(a, b)) { forbidHit += 1; sf += 1; console.log(`[${s.file}] ممنوع موجود: ${a}→${b}`); } });
    const aud = auditLinks(p).filter((x) => x.kind === 'reversed' || x.kind === 'cycle');
    reversed += aud.length;
    aud.forEach((x) => console.log(`[${s.file}] audit-${x.kind}`));
    console.log(`[${s.file}] بنود=${p.items.length} must=${sm}/${s.must.length} forbid-violations=${sf}/${s.forbid.length} reversed=${aud.length}`);
}
// معايرة م5: المدة الكلية لنموذج محطة CNG الكامل لازم تقع جوه المدى المنشور REF-03 (2-6 شهور إنشاء)
let durDefects = 0;
{
    const text = fs.readFileSync(process.env.SAMPLES_DIR ? `${process.env.SAMPLES_DIR}/cng-full.txt` : 'gate/samples/cng-full.txt', 'utf8');
    const proj = enforceLogic(autoSequence({ ...emptyProject('x'), whatIf: null, items: parseBOQ(text).items })).project;
    const sched = compute(proj);
    const band = REF_DURATIONS.find((r) => r.id === 'REF-03');
    const ok = sched.total >= (band.minWorkDays || 0) && sched.total <= (band.maxWorkDays || 1e9);
    if (!ok) durDefects += 1;
    console.log(`[cng-full.txt] معايرة المدة: ${sched.total} يوم عمل — المدى المنشور REF-03: ${band.minWorkDays}-${band.maxWorkDays} (${band.band}) — ${ok ? 'داخل المدى' : 'خارج المدى!'}`);
}
const pct = mustTotal ? Math.round((mustHit / mustTotal) * 100) : 0;
console.log(`REL-ACC: must=${mustHit}/${mustTotal} (${pct}%) — forbid-violations=${forbidHit} — reversed/cycle=${reversed} — duration-band-defects=${durDefects} — GOAL: must>=90% & forbid=0 & reversed=0 & duration in band`);
console.log(`REL-ACC defects: ${(mustTotal - mustHit) + forbidHit + reversed + durDefects}`);
