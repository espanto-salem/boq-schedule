// كاش نتيجة حساب الجدول للمشاريع الكبيرة: المفاتيح المحسوبة بس (المدة، عدد البنود، الحرجة) مع بصمة المشروع.
// الحساب على 1,190 بند بياخد ~300 مللي، والمشروع الكبير بيبدأ من غير حساب، فبدون الكاش كل ريلود
// بيرجّع «لسه ماتحسبش» والأرقام صفر. الكاش بيتبط ببصمة محتوى المشروع، فأي تعديل بيلغيه تلقائيًا.
export type SchedCacheEntry = { fp: string; at: string; total: number; itemCount: number; crit: number };

const KEY = 'boq.schedcache.v1';

const readAll = (): Record<string, SchedCacheEntry> => {
    try {
        const raw = localStorage.getItem(KEY);
        const o = raw ? JSON.parse(raw) : null;
        return o && typeof o === 'object' ? (o as Record<string, SchedCacheEntry>) : {};
    } catch (e) { void e; return {}; }
};

/** بصمة قصيرة (FNV-1a) — بنخزّن هاش البصمة مش نص المشروع كله (كان بيكتب 229 ألف حرف لكل مشروع) */
export function hashFp(fp: string): string {
    let h = 0x811c9dc5;
    for (let i = 0; i < fp.length; i += 1) { h ^= fp.charCodeAt(i); h = (h * 0x01000193) >>> 0; }
    return `${fp.length}:${h.toString(36)}`;
}

export function readSchedCache(id: string): SchedCacheEntry | null {
    if (!id) return null;
    const e = readAll()[id];
    return e && typeof e.total === 'number' && typeof e.fp === 'string' ? e : null;
}

export function writeSchedCache(id: string, entry: SchedCacheEntry): void {
    if (!id) return;
    try {
        const all = readAll();
        all[id] = entry;
        // حد أقصى 12 مشروع في الكاش — أرقام صغيرة، مش صور كاملة للمشاريع
        const ids = Object.keys(all);
        if (ids.length > 12) ids.slice(0, ids.length - 12).forEach((k) => { delete all[k]; });
        localStorage.setItem(KEY, JSON.stringify(all));
    } catch (e) { void e; }
}

export function clearSchedCache(id: string): void {
    try {
        const all = readAll();
        delete all[id];
        localStorage.setItem(KEY, JSON.stringify(all));
    } catch (e) { void e; }
}
