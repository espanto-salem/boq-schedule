// سجل نسخ المشروع: لقطات محفوظة محليًا مع كل حفظ مهم، عشان المستخدم يقدر يرجع لأي نسخة قبل كده.
// التخزين بيتحقن (افتراضيًا localStorage) عشان يبقى قابل للاختبار من غير متصفح.

export interface Snapshot { at: string; project: unknown }

type Store = { getItem(key: string): string | null; setItem(key: string, value: string): void; removeItem?(key: string): void };

const KEY = (projectId: string) => `boq.versions.v1:${projectId}`;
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
