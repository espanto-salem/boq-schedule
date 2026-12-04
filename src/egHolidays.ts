// تقويم الإجازات المصري الافتراضي. الثابتة بتاريخ ميلادي معروف؛ المتحركة (الأعياد الإسلامية وشم النسيم) تقديرية
// ومحسوبة من التقويم الهجري وحساب الفصح الأرثوذكسي، وممكن تتحرك يوم حسب رؤية الهلال وقرار مجلس الوزراء — عدّلها من إعدادات المشروع.
export interface EgHoliday { id: string; name: string; dates: string[]; approx: boolean; optional?: boolean; note?: string }
export interface HolidayPack { on: boolean; off: string[]; opt: string[] }

const YEARS = [2026, 2027, 2028, 2029];
const addDays = (iso: string, n: number) => { const d = new Date(`${iso}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const range = (iso: string, n: number) => Array.from({ length: n }, (_, i) => addDays(iso, i));

const FITR: Record<number, string> = { 2026: '2026-03-20', 2027: '2027-03-09', 2028: '2028-02-26', 2029: '2029-02-14' };
const ARAFAT: Record<number, string> = { 2026: '2026-05-26', 2027: '2027-05-15', 2028: '2028-05-04', 2029: '2029-04-23' };
const HIJRI: Record<number, string> = { 2026: '2026-06-16', 2027: '2027-06-06', 2028: '2028-05-25', 2029: '2029-05-14' };
const MAWLID: Record<number, string> = { 2026: '2026-08-25', 2027: '2027-08-14', 2028: '2028-08-03', 2029: '2029-07-24' };
const RAMADAN: Record<number, string> = { 2026: '2026-02-18', 2027: '2027-02-08', 2028: '2028-01-28', 2029: '2029-01-16' };
const SHAM: Record<number, string> = { 2026: '2026-04-13', 2027: '2027-05-03', 2028: '2028-04-17', 2029: '2029-04-09' };

export const EG_HOLIDAYS: EgHoliday[] = YEARS.flatMap((y): EgHoliday[] => [
    { id: `coptmas-${y}`, name: `عيد الميلاد المجيد ${y}`, dates: [`${y}-01-07`], approx: false },
    { id: `jan25-${y}`, name: `عيد ثورة 25 يناير وعيد الشرطة ${y}`, dates: [`${y}-01-25`], approx: false },
    { id: `ramadan-${y}`, name: `شهر رمضان ${y} (ساعات عمل أقل، مش إجازة رسمية)`, dates: range(RAMADAN[y], 30), approx: true, optional: true },
    { id: `fitr-${y}`, name: `عيد الفطر ${y} (3 أيام)`, dates: range(FITR[y], 3), approx: true },
    { id: `sinai-${y}`, name: `عيد تحرير سيناء ${y}`, dates: [`${y}-04-25`], approx: false },
    { id: `sham-${y}`, name: `شم النسيم ${y}`, dates: [SHAM[y]], approx: true },
    { id: `labour-${y}`, name: `عيد العمال ${y}`, dates: [`${y}-05-01`], approx: false },
    { id: `adha-${y}`, name: `عيد الأضحى ${y} (وقفة عرفات و3 أيام)`, dates: range(ARAFAT[y], 4), approx: true },
    { id: `hijri-${y}`, name: `رأس السنة الهجرية ${y}`, dates: [HIJRI[y]], approx: true },
    { id: `jun30-${y}`, name: `ثورة 30 يونيو ${y}`, dates: [`${y}-06-30`], approx: false },
    { id: `jul23-${y}`, name: `ثورة 23 يوليو ${y}`, dates: [`${y}-07-23`], approx: false },
    { id: `mawlid-${y}`, name: `المولد النبوي ${y}`, dates: [MAWLID[y]], approx: true },
    { id: `oct6-${y}`, name: `عيد القوات المسلحة ${y}`, dates: [`${y}-10-06`], approx: false },
]).sort((a, b) => a.dates[0].localeCompare(b.dates[0]));

export const defaultPack = (): HolidayPack => ({ on: true, off: [], opt: [] });

export function activeHolidayEntries(pack: HolidayPack | undefined): EgHoliday[] {
    if (!pack || !pack.on) return [];
    return EG_HOLIDAYS.filter((h) => (h.optional ? pack.opt.includes(h.id) : !pack.off.includes(h.id)));
}

/** كل أيام الإجازة الفعلية للمشروع: اللي ضافها بإيده + التقويم المصري المفعّل. */
export function effectiveHolidays(project: { holidays?: string[]; holidayPack?: HolidayPack }): string[] {
    const set = new Set<string>(project.holidays || []);
    activeHolidayEntries(project.holidayPack).forEach((h) => h.dates.forEach((d) => set.add(d)));
    return Array.from(set).sort();
}
