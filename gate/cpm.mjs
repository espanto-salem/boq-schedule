// بوابة CPM المرجعية: جداول مرجعية محسوبة يدويًا (مدة بالنهج اليومي) — FS/SS/FF/SF، تأخير موجب وسالب، عوم، المسار الحرج، والدورات.
import { emptyProject, compute, criticalPath } from '../src/boq.ts';

let bad = 0;
const chk = (name, got, want) => { if (JSON.stringify(got) !== JSON.stringify(want)) { console.log(`خلل: ${name} — الناتج ${JSON.stringify(got)} والمتوقع ${JSON.stringify(want)}`); bad += 1; } };

const mk = (id, dur, preds = []) => ({
    id, code: id, trade: 'general', name: id, unit: 'م3', qty: dur * 10, crew: 1, prod: 10,
    stage: 1, manual: 0, pin: 0, preds,
});
const proj = (items) => ({ ...emptyProject(), start: '2027-01-03', items });
const S = (items) => {
    const sch = compute(proj(items));
    const m = new Map(sch.items.map((it) => [it.id, it]));
    return { total: sch.total, cycle: sch.cycle, criticalIds: sch.criticalIds, m };
};

// 1) سلسلة FS: A5 → B3 → C4
let r = S([mk('A', 5), mk('B', 3, [{ id: 'A', type: 'FS', lag: 0 }]), mk('C', 4, [{ id: 'B', type: 'FS', lag: 0 }])]);
chk('سلسلة FS — المدة', r.total, 12);
chk('سلسلة FS — البدايات', [r.m.get('A').es, r.m.get('B').es, r.m.get('C').es], [0, 5, 8]);
chk('سلسلة FS — كلها حرجة', [r.m.get('A').tf, r.m.get('B').tf, r.m.get('C').tf], [0, 0, 0]);

// 2) توازي: A10 و B4 → C2
r = S([mk('A', 10), mk('B', 4), mk('C', 2, [{ id: 'A', type: 'FS', lag: 0 }, { id: 'B', type: 'FS', lag: 0 }])]);
chk('توازي — المدة', r.total, 12);
chk('توازي — عوم B', r.m.get('B').tf, 6);
chk('توازي — B مش حرج', r.m.get('B').critical, false);
chk('توازي — C حرج', r.m.get('C').critical, true);

// 3) SS مع تأخير: A10 -SS+2-> B4
r = S([mk('A', 10), mk('B', 4, [{ id: 'A', type: 'SS', lag: 2 }])]);
chk('SS — بداية B', r.m.get('B').es, 2);
chk('SS — عوم B', r.m.get('B').tf, 4);
chk('SS — المدة', r.total, 10);

// 4) FF مع تأخير: A10 -FF+2-> B4
r = S([mk('A', 10), mk('B', 4, [{ id: 'A', type: 'FF', lag: 2 }])]);
chk('FF — بداية B', r.m.get('B').es, 8);
chk('FF — نهاية B', r.m.get('B').ef, 12);
chk('FF — المدة', r.total, 12);
chk('FF — الاثنين حرجين', [r.m.get('A').tf, r.m.get('B').tf], [0, 0]);

// 5) SF: A10 -SF+1-> B4 (بداية B = بداية A + 1 - 4 = -3 → صفر)
r = S([mk('A', 10), mk('B', 4, [{ id: 'A', type: 'SF', lag: 1 }])]);
chk('SF — بداية B', r.m.get('B').es, 0);
chk('SF — نهاية B', r.m.get('B').ef, 4);

// 6) تأخير سالب: A5 -FS-2-> B3
r = S([mk('A', 5), mk('B', 3, [{ id: 'A', type: 'FS', lag: -2 }])]);
chk('FS سالب — بداية B', r.m.get('B').es, 3);
chk('FS سالب — المدة', r.total, 6);

// 7) عوم حر ومسار حرج على شكل شبكة: A2 → B2، و A2 → C10 → D2
r = S([mk('A', 2), mk('B', 2, [{ id: 'A', type: 'FS', lag: 0 }]), mk('C', 10, [{ id: 'A', type: 'FS', lag: 0 }]), mk('D', 2, [{ id: 'C', type: 'FS', lag: 0 }])]);
chk('شبكة — المدة', r.total, 14);
chk('شبكة — عوم B', r.m.get('B').tf, 10);
chk('شبكة — المسار الحرج', r.criticalIds.slice().sort(), ['A', 'C', 'D']);

// 8) دورة: A→B→A
r = S([mk('A', 2, [{ id: 'B', type: 'FS', lag: 0 }]), mk('B', 2, [{ id: 'A', type: 'FS', lag: 0 }])]);
chk('دورة — مكتشفة', r.cycle, true);

// 9) ثبات النتيجة: نفس المدخل مرتين يعطي نفس الناتج (حتمية)
const once = S([mk('A', 3), mk('B', 4, [{ id: 'A', type: 'SS', lag: 1 }])]);
const twice = S([mk('A', 3), mk('B', 4, [{ id: 'A', type: 'SS', lag: 1 }])]);
chk('حتمية', [once.total, twice.total, once.m.get('B').es, twice.m.get('B').es], [once.total, once.total, once.m.get('B').es, once.m.get('B').es]);

// 10) التقويم ما بيأثرش على منطق CPM (المدد بأيام عمل): نفس المشروع بأسبوع عمل مختلف = نفس المدة بالأيام
const p1 = { ...proj([mk('A', 5), mk('B', 3, [{ id: 'A', type: 'FS', lag: 0 }])]), weekend: [5, 6] };
const p2 = { ...p1, weekend: [0, 6] };
chk('التقويم ما بيغيّرش مدة CPM', [compute(p1).total, compute(p2).total], [8, 8]);


// 11) المسار الحرج الحقيقي = مدة المشروع (مش مجموع كل البنود الحرجة لما المسار يتفرّع)
let sch = compute(proj([mk('A', 5), mk('B', 3, [{ id: 'A', type: 'FS', lag: 0 }]), mk('C', 4, [{ id: 'B', type: 'FS', lag: 0 }])]));
let path = criticalPath(sch);
chk('مسار حرج — سلسلة', [path.ids, path.days], [['A', 'B', 'C'], 12]); // المعلمان المحسوبان برّه المسار الحرج (قرار التكامل 2026-12-18)
sch = compute(proj([mk('A', 2), mk('C', 10, [{ id: 'A', type: 'FS', lag: 0 }]), mk('D', 2, [{ id: 'C', type: 'FS', lag: 0 }]), mk('B', 2, [{ id: 'A', type: 'FS', lag: 0 }])]));
path = criticalPath(sch);
chk('مسار حرج — ما بيجمعش الفروع الحرجة', path.days, sch.total);
sch = compute(proj([mk('A', 5), mk('B', 3, [{ id: 'A', type: 'FS', lag: 2 }])]));
path = criticalPath(sch);
chk('مسار حرج — بيحسب التأخير', path.days, sch.total);

console.log(`CPM-GATE defects: ${bad}`);
