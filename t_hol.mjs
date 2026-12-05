import { SAMPLE, compute, setHolidays, dateFor } from './src/boq.ts';
import { effectiveHolidays } from './src/egHolidays.ts';

const iso = (d) => d.toISOString().slice(0, 10);
const withPack = effectiveHolidays(SAMPLE);
setHolidays(withPack);
const a = compute(SAMPLE);
const endA = iso(dateFor(SAMPLE.start, Math.max(0, a.total - 1), SAMPLE.weekend));
setHolidays([]);
const b = compute(SAMPLE);
const endB = iso(dateFor(SAMPLE.start, Math.max(0, b.total - 1), SAMPLE.weekend));
console.log(`المشروع التجريبي: ${SAMPLE.items.length} بند`);
console.log(`  من غير إجازات رسمية: ${b.total} يوم عمل، نهاية ${endB}`);
console.log(`  بالتقويم المصري (${withPack.length} إجازة): ${a.total} يوم عمل، نهاية ${endA}`);
const hit = SAMPLE.items.filter((it) => (it.preds || []).length === 0).map((it) => it.code);
console.log('  بنود من غير سوابق:', hit.join(', ') || 'مفيش');
