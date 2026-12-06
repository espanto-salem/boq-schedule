// تعلّم المستخدم: تصنيف يدوي للبنود اللي القاموس ما عرفهاش، محفوظ على الجهاز في IndexedDB.
// التصنيف اليدوي بيغلب القاموس والتقريب، وبيتطبّق على مقترحات العلاقات الجديدة.
const DB_NAME = 'boq.learn.v1';
const STORE = 'labels';

export type Learned = { key: string; name: string; cat: string; at: string };

/** مفتاح التصنيف: نفس تطبيع البحث (همزات/ى/ة/تشكيل/مسافات) عشان «مواسير» و«المواسير» يتطابقوا */
export const labelKey = (name: string) => (name || '')
    .replace(/[\u064B-\u0652\u0670\u0640\u200b-\u200f]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/[ىي]/g, 'ي').replace(/[ةه]/g, 'ه')
    .replace(/\s+/g, ' ').trim().toLowerCase();

let cache: Map<string, string> = new Map();
let loaded = false;
let persistable = true;
const listeners = new Set<() => void>();

const notify = () => { for (const fn of listeners) { try { fn(); } catch (e) { void e; } } };
export const onLearnedChange = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };

const openDb = (): Promise<IDBDatabase | null> => new Promise((resolve) => {
    try {
        if (typeof indexedDB === 'undefined') { persistable = false; resolve(null); return; }
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = () => { const db = req.result; if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'key' }); };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => { persistable = false; resolve(null); };
        req.onblocked = () => { persistable = false; resolve(null); };
    } catch (e) { void e; persistable = false; resolve(null); }
});

/** تحميل التصنيفات المحفوظة مرة واحدة عند بداية التطبيق */
export async function loadLearned(): Promise<Map<string, string>> {
    if (loaded) return cache;
    loaded = true;
    const db = await openDb();
    if (!db) return cache;
    await new Promise<void>((resolve) => {
        try {
            const tx = db.transaction(STORE, 'readonly');
            const req = tx.objectStore(STORE).getAll();
            req.onsuccess = () => {
                const rows = (req.result || []) as Learned[];
                cache = new Map(rows.map((r) => [r.key, r.cat]));
                resolve();
            };
            req.onerror = () => resolve();
        } catch (e) { void e; resolve(); }
    });
    db.close();
    notify();
    return cache;
}

/** التصنيفات المتاحة فورًا (بعد loadLearned أو بعد أي تعليم) */
export const learnedSync = (): Map<string, string> => cache;
export const learnedPersists = () => persistable;

export async function learnLabel(name: string, cat: string): Promise<void> {
    const key = labelKey(name);
    if (!key || !cat) return;
    cache.set(key, cat);
    notify();
    const db = await openDb();
    if (!db) return;
    await new Promise<void>((resolve) => {
        try {
            const tx = db.transaction(STORE, 'readwrite');
            tx.objectStore(STORE).put({ key, name, cat, at: new Date().toISOString() } as Learned);
            tx.oncomplete = () => resolve();
            tx.onerror = () => resolve();
        } catch (e) { void e; resolve(); }
    });
    db.close();
}

export async function forgetLabel(name: string): Promise<void> {
    const key = labelKey(name);
    cache.delete(key);
    notify();
    const db = await openDb();
    if (!db) return;
    await new Promise<void>((resolve) => {
        try {
            const tx = db.transaction(STORE, 'readwrite');
            tx.objectStore(STORE).delete(key);
            tx.oncomplete = () => resolve();
            tx.onerror = () => resolve();
        } catch (e) { void e; resolve(); }
    });
    db.close();
}

export async function learnedAll(): Promise<Learned[]> {
    const db = await openDb();
    if (!db) return [];
    const rows = await new Promise<Learned[]>((resolve) => {
        try {
            const tx = db.transaction(STORE, 'readonly');
            const req = tx.objectStore(STORE).getAll();
            req.onsuccess = () => resolve((req.result || []) as Learned[]);
            req.onerror = () => resolve([]);
        } catch (e) { void e; resolve([]); }
    });
    db.close();
    return rows;
}
