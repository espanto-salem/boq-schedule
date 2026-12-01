// بوابة سلامة قاعدة المعرفة: معرفات فريدة، مصدر وحالة تحقق ونسخة لكل قاعدة، سجل تغييرات مطابق للنسخة.
import { kbAudit, kbStats, allRules } from '../src/kb/index.ts';

const bad = kbAudit();
bad.forEach((b) => console.log('خلل:', b));
const stats = kbStats();
console.log(`KB ${stats.version}: ${stats.total} قاعدة (${stats.active} نشطة) — بالحالة: ${JSON.stringify(stats.byStatus)}`);
// كل قاعدة نشطة لازم يكون ليها سبب ظاهر للمهندس
const noReason = allRules().filter((r) => r.status === 'active' && !r.reason);
if (noReason.length) console.log('قواعد نشطة بدون سبب:', noReason.map((r) => r.id));
console.log(`KB-GATE defects: ${bad.length + noReason.length}`);
