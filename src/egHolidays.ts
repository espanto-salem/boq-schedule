// تقويم الإجازات المصري الافتراضي. الثابتة بتاريخ ميلادي معروف؛ المتحركة (الأعياد الإسلامية وشم النسيم)
// محسوبة من التقويم الهجري وحساب فصح الأرثوذكس، وممكن تتحرك يوم حسب رؤية الهلال وقرار الحكومة.
export interface EgHoliday { id: string; name: string; dates: string[]; approx: boolean; optional?: boolean; note?: string }
export interface HolidayPack { on: boolean; off: string[]; opt: string[] }

// المشاريع بتعدّي 2033 و2034، والتقويم بيغطي لحد 2060 (الثابت رسمي والمتحرك محسوب فلكيًا)
const FIRST_YEAR = 2026;
const LAST_YEAR = 2060;
const YEARS = Array.from({ length: LAST_YEAR - FIRST_YEAR + 1 }, (_, i) => FIRST_YEAR + i);
const addDays = (iso: string, n: number) => { const d = new Date(`${iso}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const range = (iso: string, n: number) => Array.from({ length: n }, (_, i) => addDays(iso, i));
// من يوم ليوم شامل الطرفين
const spanTo = (from: string, to: string) => { const out: string[] = []; for (let d = from; d <= to; d = addDays(d, 1)) out.push(d); return out; };
const iso = (y: number, m: number, d: number) => `${y}-${`${m}`.padStart(2, '0')}-${`${d}`.padStart(2, '0')}`;

// ---------- تحويل هجري ← ميلادي (الخوارزمية الحسابية المعروفة، دقة ±يوم) ----------
const hijriToJD = (hy: number, hm: number, hd: number) => Math.floor((11 * hy + 3) / 30) + 354 * hy + 30 * hm - Math.floor((hm - 1) / 2) + hd + 1948440 - 385;
function jdToGreg(jd: number): { year: number; month: number; day: number } {
    let l = jd + 68569;
    const n = Math.floor((4 * l) / 146097);
    l -= Math.floor((146097 * n + 3) / 4);
    const i = Math.floor((4000 * (l + 1)) / 1461001);
    l = l - Math.floor((1461 * i) / 4) + 31;
    const j = Math.floor((80 * l) / 2447);
    const day = l - Math.floor((2447 * j) / 80);
    l = Math.floor(j / 11);
    const month = j + 2 - 12 * l;
    const year = 100 * (n - 49) + i + l;
    return { year, month, day };
}
// تصحيح بسيط: التقويم الحسابي بيسبق الهجري الحقيقي بمتوسط يوم، بنطرحه عشان نقرب من الرؤية
const HIJRI_SHIFT = 0;
const hijriDate = (hy: number, hm: number, hd: number): string => {
    const g = jdToGreg(hijriToJD(hy, hm, hd) - HIJRI_SHIFT);
    return iso(g.year, g.month, g.day);
};

// ---------- فصح الأرثوذكس (خوارزمية ميلر/مياوس) وشم النسيم = الاثنين اللي بعده ----------
function orthodoxEaster(year: number): string {
    const a = year % 4; const b = year % 7; const c = year % 19;
    const d = (19 * c + 15) % 30;
    const e = (2 * a + 4 * b - d + 34) % 7;
    const month = Math.floor((d + e + 114) / 31);
    const day = ((d + e + 114) % 31) + 1;
    // التاريخ طالع يولياني؛ الفرق بينه وبين الميلادي 13 يوم في القرن الحالي
    return addDays(iso(year, month, day), 13);
}

// خريطة: سنة ميلادية → تواريخ الأعياد المتحركة اللي وقعت فيها
interface Moving { ramadan: string[]; fitr: string[]; adha: string[]; hijri: string[]; mawlid: string[] }
const MOVING: Record<number, Moving> = {};
const bucket = (y: number): Moving => {
    if (!MOVING[y]) MOVING[y] = { ramadan: [], fitr: [], adha: [], hijri: [], mawlid: [] };
    return MOVING[y];
};
for (let hy = 1445; hy <= 1488; hy += 1) {
    const push = (date: string, key: keyof Moving) => {
        const y = Number(date.slice(0, 4));
        if (y >= FIRST_YEAR && y <= LAST_YEAR) bucket(y)[key].push(date);
    };
    push(hijriDate(hy, 9, 1), 'ramadan');   // 1 رمضان
    push(hijriDate(hy, 10, 1), 'fitr');     // 1 شوال
    push(hijriDate(hy, 12, 9), 'adha');     // 9 ذو الحجة (وقفة عرفات)
    push(hijriDate(hy, 1, 1), 'hijri');     // 1 محرم
    push(hijriDate(hy, 3, 12), 'mawlid');   // 12 ربيع أول
}

// تواريخ الأعياد المتحركة المعلنة 2026-2029 — بنحافظ عليها زي ما هي
const KNOWN: Record<number, { ramadan: string; fitr: string; adha: string; hijri: string; mawlid: string; sham: string }> = {
    2026: { ramadan: '2026-02-18', fitr: '2026-03-20', adha: '2026-05-26', hijri: '2026-06-16', mawlid: '2026-08-25', sham: '2026-04-13' },
    2027: { ramadan: '2027-02-08', fitr: '2027-03-09', adha: '2027-05-15', hijri: '2027-06-06', mawlid: '2027-08-14', sham: '2027-05-03' },
    2028: { ramadan: '2028-01-28', fitr: '2028-02-26', adha: '2028-05-04', hijri: '2028-05-25', mawlid: '2028-08-03', sham: '2028-04-17' },
    2029: { ramadan: '2029-01-16', fitr: '2029-02-14', adha: '2029-04-23', hijri: '2029-05-14', mawlid: '2029-07-24', sham: '2029-04-09' },
};

const APPROX_NOTE = 'تاريخ تقديري (حساب فلكي) — بيتأكد برؤية الهلال وقرار الحكومة';

export const EG_HOLIDAYS: EgHoliday[] = YEARS.flatMap((y): EgHoliday[] => {
    const mv = MOVING[y] || { ramadan: [], fitr: [], adha: [], hijri: [], mawlid: [] };
    const kn = KNOWN[y];
    const sham = kn ? kn.sham : addDays(orthodoxEaster(y), 1);
    const list: EgHoliday[] = [
        { id: `coptmas-${y}`, name: `عيد الميلاد المجيد ${y}`, dates: [iso(y, 1, 7)], approx: false },
        { id: `jan25-${y}`, name: `عيد ثورة 25 يناير وعيد الشرطة ${y}`, dates: [iso(y, 1, 25)], approx: false },
        { id: `sinai-${y}`, name: `عيد تحرير سيناء ${y}`, dates: [iso(y, 4, 25)], approx: false },
        { id: `labour-${y}`, name: `عيد العمال ${y}`, dates: [iso(y, 5, 1)], approx: false },
        { id: `jun30-${y}`, name: `ثورة 30 يونيو ${y}`, dates: [iso(y, 6, 30)], approx: false },
        { id: `jul23-${y}`, name: `ثورة 23 يوليو ${y}`, dates: [iso(y, 7, 23)], approx: false },
        { id: `oct6-${y}`, name: `عيد القوات المسلحة ${y}`, dates: [iso(y, 10, 6)], approx: false },
        { id: `sham-${y}`, name: `شم النسيم ${y}`, dates: [sham], approx: true, note: APPROX_NOTE },
    ];
    const ramadanList = kn ? [kn.ramadan] : mv.ramadan;
    const fitrList = kn ? [kn.fitr] : mv.fitr;
    const adhaList = kn ? [kn.adha] : mv.adha;
    const hijriList = kn ? [kn.hijri] : mv.hijri;
    const mawlidList = kn ? [kn.mawlid] : mv.mawlid;
    // رمضان بينتهي قبل العيد بيوم على الأقل: 29 يوم، أو لآخر يوم قبل عيد الفطر لو التاريخ معلن
    const ramadanDays = (start: string) => (kn && kn.fitr > start ? spanTo(start, addDays(kn.fitr, -1)) : range(start, 29));
    ramadanList.forEach((d, i) => list.push({ id: `ramadan-${y}${i ? `-${i}` : ''}`, name: `شهر رمضان ${y} (ساعات عمل أقل، مش إجازة رسمية)`, dates: ramadanDays(d), approx: true, optional: true, note: APPROX_NOTE }));
    fitrList.forEach((d, i) => list.push({ id: `fitr-${y}${i ? `-${i}` : ''}`, name: `عيد الفطر ${y} (3 أيام)`, dates: range(d, 3), approx: true, note: APPROX_NOTE }));
    adhaList.forEach((d, i) => list.push({ id: `adha-${y}${i ? `-${i}` : ''}`, name: `عيد الأضحى ${y} (وقفة عرفات و3 أيام)`, dates: range(d, 4), approx: true, note: APPROX_NOTE }));
    hijriList.forEach((d, i) => list.push({ id: `hijri-${y}${i ? `-${i}` : ''}`, name: `رأس السنة الهجرية ${y}`, dates: [d], approx: true, note: APPROX_NOTE }));
    mawlidList.forEach((d, i) => list.push({ id: `mawlid-${y}${i ? `-${i}` : ''}`, name: `المولد النبوي ${y}`, dates: [d], approx: true, note: APPROX_NOTE }));
    return list;
}).sort((a, b) => a.dates[0].localeCompare(b.dates[0]));

export const HOLIDAY_COVERAGE = { from: FIRST_YEAR, to: LAST_YEAR };

export const defaultPack = (): HolidayPack => ({ on: true, off: [], opt: [] });

/** التقويم المصري شغال على المشروع؟ (مفيش إعداد = شغال) */
export const packIsOn = (project: { holidayPack?: HolidayPack }): boolean => (project.holidayPack ? project.holidayPack.on : true);

export function activeHolidayEntries(pack: HolidayPack | undefined): EgHoliday[] {
    if (!pack || !pack.on) return [];
    return EG_HOLIDAYS.filter((h) => (h.optional ? pack.opt.includes(h.id) : !pack.off.includes(h.id)));
}

/** كل أيام الإجازة الفعلية للمشروع: اللي ضافها بإيده + التقويم المصري المفعّل. */
export function effectiveHolidays(project: { holidays?: string[]; holidayPack?: HolidayPack }): string[] {
    const set = new Set<string>(project.holidays || []);
    // مفيش إعداد على المشروع = التقويم المصري مفعّل (زي ما الفوتر بيدّعي).
    activeHolidayEntries(project.holidayPack ?? defaultPack()).forEach((h) => h.dates.forEach((d) => set.add(d)));
    return Array.from(set).sort();
}
