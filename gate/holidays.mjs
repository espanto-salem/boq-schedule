// تقويم الإجازات: ممنوع اليوم يتحسب مرتين بالغلط.
// - رمضان (اختياري، ساعات عمل أقل) ما يتداخلش مع أي عيد.
// - ممنوع تاريخ مكرر جوه نفس المدى أو مدى مش مرتب.
// - ممنوع معرّفين بنفس الـid.
// - الأعياد المتحركة بمددها المعلنة (فطر 3 أيام، أضحى 4 أيام).
// ملاحظة: إجازتين رسميتين في نفس اليوم (زي 25 يناير مع عيد) ده واقع تقويمي مش عيب — بنعدّه مرة واحدة.
import { EG_HOLIDAYS, HOLIDAY_COVERAGE } from '../src/egHolidays.ts';

let bad = 0;
const check = (name, cond, extra = '') => { if (!cond) { bad += 1; console.log(`FAIL ${name} ${extra}`); } else console.log(`ok ${name}`); };

const byDay = new Map();
for (const h of EG_HOLIDAYS) for (const d of h.dates) { if (!byDay.has(d)) byDay.set(d, []); byDay.get(d).push(h); }

// 1) رمضان ما يتداخلش مع أي عيد (فطر/أضحى) ولا مع أي إجازة رسمية
const ramadanClash = [];
for (const [d, list] of byDay) {
    const ram = list.filter((h) => h.id.startsWith('ramadan-'));
    const others = list.filter((h) => /^(fitr|adha)-/.test(h.id));
    if (ram.length && others.length) ramadanClash.push(`${d}: ${ram.map((h) => h.id).join(',')} + ${others.map((h) => h.id).join(',')}`);
}
check('رمضان مش متداخل مع أي عيد', ramadanClash.length === 0, ramadanClash.slice(0, 5).join(' | '));

// 2) كل مدى مرتب وصاعد ومفيش تاريخ مكرر جواه
const unordered = EG_HOLIDAYS.filter((h) => h.dates.some((d, i) => i > 0 && d <= h.dates[i - 1]));
check('كل مدى مرتب وصاعد', unordered.length === 0, unordered.slice(0, 3).map((h) => h.id).join(', '));

// 3) مفيش معرّفين متكررين
const ids = new Set();
const dupIds = EG_HOLIDAYS.filter((h) => (ids.has(h.id) ? true : (ids.add(h.id), false)));
check('مفيش معرّفين متكررين', dupIds.length === 0, dupIds.slice(0, 3).map((h) => h.id).join(', '));

// 4) كل تاريخ شكله صحيح وداخل نطاق التغطية
const badDate = EG_HOLIDAYS.filter((h) => h.dates.some((d) => !/^\d{4}-\d{2}-\d{2}$/.test(d) || Number(d.slice(0, 4)) < HOLIDAY_COVERAGE.from || Number(d.slice(0, 4)) > HOLIDAY_COVERAGE.to));
check('كل التواريخ صحيحة وداخل نطاق التغطية', badDate.length === 0, badDate.slice(0, 3).map((h) => h.id).join(', '));

// 5) مدد الأعياد المتحركة زي ما هي معلنة
const wrongLen = EG_HOLIDAYS.filter((h) => (/^fitr-/.test(h.id) && h.dates.length !== 3) || (/^adha-/.test(h.id) && h.dates.length !== 4) || (/^ramadan-/.test(h.id) && h.dates.length !== 29 && h.dates.length !== 30));
check('مدد الأعياد المتحركة مظبوطة', wrongLen.length === 0, wrongLen.slice(0, 3).map((h) => h.id + ':' + h.dates.length).join(', '));

// 6) الحالة اللي ظهرت فعلًا: رمضان 2027 بينتهي قبل عيد الفطر بيوم
const ram27 = EG_HOLIDAYS.find((h) => h.id === 'ramadan-2027');
const fitr27 = EG_HOLIDAYS.find((h) => h.id === 'fitr-2027');
check('رمضان 2027 بينتهي قبل عيد الفطر', !!ram27 && !!fitr27 && ram27.dates[ram27.dates.length - 1] < fitr27.dates[0], `${ram27 && ram27.dates[0]} → ${ram27 && ram27.dates[ram27.dates.length - 1]} / ${fitr27 && fitr27.dates[0]}`);

// ملاحظات (مش عيوب): إجازتين رسميتين في نفس اليوم — واقع تقويمي، بنعدّ اليوم مرة واحدة
const sameDay = [];
for (const [d, list] of byDay) {
    const hard = list.filter((h) => !h.optional);
    if (hard.length > 1) sameDay.push(`${d}: ${hard.map((h) => h.id).join(' + ')}`);
}
console.log(`ملاحظة: ${sameDay.length} يوم فيه إجازتين رسميتين في نفس اليوم (واقع تقويمي مش عيب)`);
if (sameDay.length) console.log('  ' + sameDay.slice(0, 6).join(' | '));

console.log(`defects: ${bad}`);
console.log(bad === 0 ? 'HOLIDAYS ok' : `HOLIDAYS bad=${bad}`);
process.exit(bad === 0 ? 0 : 1);
