// سجل نسخ المشروع: لقطات محفوظة محليًا مع كل حفظ مهم، عشان المستخدم يقدر يرجع لأي نسخة قبل كده.
// التخزين بيتحقن (افتراضيًا localStorage) عشان يبقى قابل للاختبار من غير متصفح.
// اللقطات بتتخزن بنفس الضغط اللي المكتبة بتتخزن بيه (packProject) — كانت بتتخزن خام،
// فكانت اللقطة أكبر من المشروع نفسه بـ33% (2,076,595 مقابل 1,560,902) وتاكل مساحة على الفاضي.
import { packProject, unpackProject } from './pack';
import type { Project } from './boq';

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

type PushOptions = { store?: Store | null; now?: number; force?: boolean; max?: number; onError?: () => void };

const packed = (project: unknown): unknown => {
    try { return packProject(project as Project); } catch (e) { void e; return project; }
};

/** اللقطات اللي هتتكتب فعلًا لو حصل حفظ دلوقتي (بدون ما نكتب) — بتستخدمها حارس المساحة */
const planFrom = (list: Snapshot[], project: unknown, now: number, force: boolean, max: number): Snapshot[] => {
    const last = list[list.length - 1];
    const body = packed(project);
    const same = last ? JSON.stringify(last.project) === JSON.stringify(body) : false;
    if (same) return list;
    if (last && !force && now - Date.parse(last.at) < MIN_GAP_MS) {
        // أقل من دقيقة: بنستبدل اللقطة الأخيرة بدل ما نكدّس نسخ متقاربة
        return list.slice(0, -1).concat([{ at: new Date(now).toISOString(), project: body }]);
    }
    return list.concat([{ at: new Date(now).toISOString(), project: body }]).slice(-max);
};

export function versionPlan(projectId: string, project: unknown, options: PushOptions = {}): Snapshot[] {
    const store = options.store === undefined ? defaultStore() : options.store;
    if (!store || !projectId || project == null) return [];
    return planFrom(loadVersions(projectId, store), project, options.now ?? Date.now(), !!options.force, options.max ?? MAX);
}

/** حجم اللي هيتكتب في مفتاح سجل النسخ (نفس JSON.stringify اللي pushVersion بيكتبه) */
export function versionBytes(list: Snapshot[]): number {
    try { return JSON.stringify(list).length; } catch (e) { void e; return 0; }
}

export function versionsKey(projectId: string): string { return KEY(projectId); }

/** كتابة سجل نسخ جاهز (مسار «تراجع» بيرجّع لقطات محمّلة) — بنفس شكل التخزين المضغوط */
export function writeVersions(projectId: string, list: Snapshot[], store: Store | null = defaultStore()): boolean {
    if (!store || !projectId) return false;
    try { store.setItem(KEY(projectId), JSON.stringify(list.map((s) => ({ at: s.at, project: packed(s.project) })))); return true; } catch (e) { void e; return false; }
}

export function pushVersion(projectId: string, project: unknown, options: PushOptions = {}): Snapshot[] {
    const store = options.store === undefined ? defaultStore() : options.store;
    if (!store || !projectId || project == null) return loadVersions(projectId, store);
    const list = loadVersions(projectId, store);
    const next = planFrom(list, project, options.now ?? Date.now(), !!options.force, options.max ?? MAX);
    if (next === list) return list;
    try { store.setItem(KEY(projectId), JSON.stringify(next)); } catch (e) { void e; if (options.onError) options.onError(); }
    return next;
}

export function restoreVersion(projectId: string, at: string, store: Store | null = defaultStore()): Snapshot | null {
    const row = loadVersions(projectId, store).find((r) => r.at === at);
    if (!row) return null;
    // المخزّن مضغوط — الكود بيتعامل مع الشكل الكامل
    try { return { at: row.at, project: unpackProject(row.project as Project) }; } catch (e) { void e; return row; }
}
