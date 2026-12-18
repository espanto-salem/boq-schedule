// بوابة سجل نسخ المشروع: التخزين، الحد الأقصى، منع التكرار، الاسترجاع.
import { loadVersions, pushVersion, restoreVersion } from '../src/versions.ts';

let bad = 0;
const chk = (name, got, want) => { if (JSON.stringify(got) !== JSON.stringify(want)) { console.log(`خلل: ${name} — الناتج ${JSON.stringify(got)} والمتوقع ${JSON.stringify(want)}`); bad += 1; } };

const makeStore = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v), _m: m }; };
const store = makeStore();
const t0 = Date.parse('2026-12-03T10:00:00Z');

// 1) مفيش نسخ في الأول
chk('فاضي', loadVersions('p1', store).length, 0);

// 2) أول لقطة
let list = pushVersion('p1', { items: 1 }, { store, now: t0 });
chk('أول لقطة', [list.length, loadVersions('p1', store).length], [1, 1]);

// 3) نفس المحتوى ما بيكررش
list = pushVersion('p1', { items: 1 }, { store, now: t0 + 5 * 60000 });
chk('محتوى مكرر', list.length, 1);

// 4) تغيير بعد دقيقة+ بيضيف لقطة جديدة
list = pushVersion('p1', { items: 2 }, { store, now: t0 + 2 * 60000 });
chk('لقطة جديدة', [list.length, list[1].project.items], [2, 2]);

// 5) تغيير خلال أقل من دقيقة بياخد لقطته لوحده (bcdc02f: الاستبدال كان بيضيّع الحالة اللي قبلها)
list = pushVersion('p1', { items: 3 }, { store, now: t0 + 2 * 60000 + 10000 });
chk('المتقارب مبيتكدّسش', [list.length, list[1].project.items, list[2].project.items], [3, 2, 3]);
chk('الحالة المتقاربة قابلة للاسترجاع', restoreVersion('p1', list[1].at, store).project.items, 2);

// 6) force لسه شغال (بقى زائد عن الحاجة بعد إلغاء فاصل الدقيقة، بس مبيكسرش)
list = pushVersion('p1', { items: 4 }, { store, now: t0 + 2 * 60000 + 20000, force: true });
chk('force', [list.length, list[3].project.items], [4, 4]);

// 7) الحد الأقصى بيقصّ الأقدم
for (let i = 0; i < 30; i += 1) pushVersion('p1', { items: 100 + i }, { store, now: t0 + (i + 10) * 120000 });
list = loadVersions('p1', store);
chk('الحد الأقصى 20', list.length, 20);
chk('الأحدث في الآخر', list[list.length - 1].project.items, 129);

// 8) الاسترجاع بالتاريخ
const target = list[3].at;
chk('استرجاع', restoreVersion('p1', target, store).project.items, list[3].project.items);
chk('استرجاع تاريخ مش موجود', restoreVersion('p1', '1999-01-01T00:00:00.000Z', store), null);

// 9) مشروع تاني منفصل
chk('عزل المشاريع', loadVersions('p2', store).length, 0);

// 10) من غير تخزين ما بيكسرش
chk('بدون تخزين', pushVersion('p3', { a: 1 }, { store: null }), []);

console.log(`VERSIONS-GATE defects: ${bad}`);
