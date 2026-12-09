// سجل نسخ المشروع: لقطات محفوظة محليًا مع كل حفظ مهم، عشان المستخدم يقدر يرجع لأي نسخة قبل كده.
// التخزين بيتحقن (افتراضيًا localStorage) عشان يبقى قابل للاختبار من غير متصفح.

export interface Snapshot { at: string; project: unknown }

type Store = { getItem(key: string): string | null; setItem(key: string, value: string): void; removeItem?(key: string): void };

export const VERSIONS_PREFIX = 'boq.versions.v1:';
const KEY = (projectId: string) => `${VERSIONS_PREFIX}${projectId}`;
const MAX = 20;
const MIN_GAP_MS = 60 * 1000;

const defaultStore = (): Store | null => {
    try {
        if (typeof localStorage === 'undefined') return null;
        return localStorage;
    } catch (e) { void e; return null; }
};

export function loadVersions(projectId: string, store: Store | null = defaultStore()): Snapshot[] {
    if (!store || !projectId) return [];
    try {
        const raw = store.getItem(KEY(projectId));
        const list = raw ? JSON.parse(raw) : [];
        return Array.isArray(list) ? list.filter((row) => row && typeof row.at === 'string') : [];
    } catch (e) { void e; return []; }
}

// كنس لمرة واحدة: أي سجل نسخ لمشروع مش موجود في المكتبة بيتشال (نسخ قديمة قبل ما الحذف ينضّف)
export function sweepVersions(keepIds: string[], store: Store | null = defaultStore()): number {
    if (!store) return 0;
    const keep = new Set(keepIds);
    const anyStore = store as unknown as { length?: number; key?: (index: number) => string | null };
    if (typeof anyStore.length !== 'number' || typeof anyStore.key !== 'function') return 0;
    const doomed: string[] = [];
    try {
        for (let i = 0; i < anyStore.length; i += 1) {
            const key = anyStore.key(i);
            if (key && key.startsWith(VERSIONS_PREFIX) && !keep.has(key.slice(VERSIONS_PREFIX.length))) doomed.push(key);
        }
        doomed.forEach((key) => store.removeItem?.(key));
    } catch (e) { void e; }
    return doomed.length;
}


/** معرّفات عندها سجل نسخ ومش موجودة في المكتبة — دي مشاريع ممكن تتسترجع من آخر لقطة */
export function orphanVersionIds(keepIds: string[], store: Store | null = defaultStore()): string[] {
    if (!store) return [];
    const keep = new Set(keepIds);
    const anyStore = store as unknown as { length?: number; key?: (index: number) => string | null };
    if (typeof anyStore.length !== 'number' || typeof anyStore.key !== 'function') return [];
    const out: string[] = [];
    try {
        for (let i = 0; i < anyStore.length; i += 1) {
            const key = anyStore.key(i);
            if (key && key.startsWith(VERSIONS_PREFIX) && !keep.has(key.slice(VERSIONS_PREFIX.length))) out.push(key.slice(VERSIONS_PREFIX.length));
        }
    } catch (e) { void e; }
    return out;
}

export function clearVersions(projectId: string, store: Store | null = defaultStore()): void {
    if (!store || !projectId) return;
    try { store.removeItem?.(KEY(projectId)); } catch (e) { void e; }
}

export function pushVersion(projectId: string, project: unknown, options: { store?: Store | null; now?: number; force?: boolean; max?: number } = {}): Snapshot[] {
    const store = options.store === undefined ? defaultStore() : options.store;
    if (!store || !projectId || project == null) return loadVersions(projectId, store);
    const now = options.now ?? Date.now();
    const max = options.max ?? MAX;
    const list = loadVersions(projectId, store);
    const last = list[list.length - 1];
    const same = last ? JSON.stringify(last.project) === JSON.stringify(project) : false;
    if (same) return list;
    if (last && !options.force && now - Date.parse(last.at) < MIN_GAP_MS) {
        // أقل من دقيقة: بنستبدل اللقطة الأخيرة بدل ما نكدّس نسخ متقاربة
        const replaced = list.slice(0, -1).concat([{ at: new Date(now).toISOString(), project }]);
        try { store.setItem(KEY(projectId), JSON.stringify(replaced)); } catch (e) { void e; }
        return replaced;
    }
    const next = list.concat([{ at: new Date(now).toISOString(), project }]).slice(-max);
    try { store.setItem(KEY(projectId), JSON.stringify(next)); } catch (e) { void e; }
    return next;
}

export function restoreVersion(projectId: string, at: string, store: Store | null = defaultStore()): Snapshot | null {
    return loadVersions(projectId, store).find((row) => row.at === at) || null;
}
