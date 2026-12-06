// قاعدة أنشطة بريمافيرا: أنماط على مستوى اسم النشاط (مطبّعة) مع النوع والفارق وعدد المشاريع.
// البندل بيتحمّل lazy عند أول اقتراح (مش مع فتح التطبيق) وبيتخزن في IndexedDB عشان ما يتحملش تاني.
import type { LinkType, Project } from './boq';
import { wouldCycle } from './boq';
import { normAr } from './kbcats';

type Bundle = {
    v: number;
    min_projects: number;
    types: string[];
    activities: string[];
    pairs: [number, number, number, number, number, number][]; // from, to, typeIdx, lagDays, projects, occurrences
};

let CACHE: Bundle | null = null;
let LOADING: Promise<Bundle> | null = null;
const DB_NAME = 'gadwal.kb';
const STORE = 'bundles';
const KEY = 'activity-kb/v1';

function openDb(): Promise<IDBDatabase | null> {
    return new Promise((resolve) => {
        try {
            if (typeof indexedDB === 'undefined') return resolve(null);
            const req = indexedDB.open(DB_NAME, 1);
            req.onupgradeneeded = () => { const db = req.result; if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE); };
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => resolve(null);
        } catch { resolve(null); }
    });
}
async function idbGet(key: string): Promise<string | null> {
    const db = await openDb();
    if (!db) return null;
    return new Promise((resolve) => {
        try {
            const tx = db.transaction(STORE, 'readonly');
            const rq = tx.objectStore(STORE).get(key);
            rq.onsuccess = () => resolve(typeof rq.result === 'string' ? rq.result : null);
            rq.onerror = () => resolve(null);
        } catch { resolve(null); }
    });
}
async function idbSet(key: string, value: string): Promise<void> {
    const db = await openDb();
    if (!db) return;
    try { const tx = db.transaction(STORE, 'readwrite'); tx.objectStore(STORE).put(value, key); } catch { /* التخزين مش متاح */ }
}

/** تحميل القاعدة مرة واحدة: IndexedDB الأول، وبعدها الملف المنفصل (chunk) لو مش متخزنة */
export async function loadActivityKb(): Promise<Bundle> {
    if (CACHE) return CACHE;
    if (LOADING) return LOADING;
    LOADING = (async () => {
        const cached = await idbGet(KEY);
        if (cached) { CACHE = JSON.parse(cached) as Bundle; return CACHE; }
        const mod = await import('./data/activity-kb.json');
        const text = JSON.stringify((mod as unknown as { default: Bundle }).default ?? mod);
        CACHE = JSON.parse(text) as Bundle;
        void idbSet(KEY, text);
        return CACHE;
    })();
    try { return await LOADING; } finally { LOADING = null; }
}

/** نفس تطبيع أسماء القاعدة: أرقام → #، علامات للفراغ */
export function normName(s: string): string {
    return normAr(s || '')
        .replace(/[0-9]+([.,][0-9]+)?/g, '#')
        .replace(/[^a-z\u0600-\u06FF# ]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

type Pred = { id: string; type: LinkType; lag: number; src: 'kb'; status: 'suggested'; conf: 'high' | 'med' | 'low'; ruleRef: string; reason: string };

/**
 * اقتراح علاقات من قاعدة الأنشطة: البند اللي اسمه موجود في القاعدة بياخد أقوى سابق ليه
 * (الأكتر مشاريع، وبعدها الأكتر تكرار) بشرط إن السابق ده موجود في نفس المشروع.
 * الاقتراح بيدخل كمقترح (suggested) ومش بيأثر في الجدول قبل الاعتماد، ومش بيعمل حلقة.
 */
export async function activitySuggest(project: Project): Promise<{ items: Project['items']; added: number; pairs: number; names: number }> {
    const kb = await loadActivityKb();
    const index = new Map<string, number>();
    kb.activities.forEach((n, i) => index.set(n, i));
    const byTo = new Map<number, [number, number, number, number, number, number][]>();
    for (const pr of kb.pairs) {
        const list = byTo.get(pr[1]) || [];
        list.push(pr);
        byTo.set(pr[1], list);
    }
    const idOfName = new Map<number, string>();
    project.items.forEach((it) => {
        const k = index.get(normName(it.name));
        if (k !== undefined && !idOfName.has(k)) idOfName.set(k, it.id);
    });
    const adds = new Map<string, Pred>();
    for (const it of project.items) {
        const k = index.get(normName(it.name));
        if (k === undefined) continue;
        const cands = (byTo.get(k) || []).slice().sort((a, b) => (b[4] - a[4]) || (b[5] - a[5]));
        for (const c of cands) {
            const predId = idOfName.get(c[0]);
            if (!predId || predId === it.id) continue;
            if ((it.preds || []).some((p) => p.id === predId)) continue;
            if (wouldCycle(project.items, predId, it.id)) continue;
            const type = (kb.types[c[2]] || 'FS') as LinkType;
            const lag = Math.max(0, Math.min(30, Math.round(c[3])));
            adds.set(it.id, {
                id: predId, type, lag, src: 'kb', status: 'suggested',
                conf: c[4] >= 5 ? 'med' : 'low', ruleRef: 'SEQ2',
                reason: `قاعدة الأنشطة: النمط ده اتكرر في ${c[4]} مشروع منفذ (${c[5]} مرة)`,
            });
            break;
        }
    }
    if (!adds.size) return { items: project.items, added: 0, pairs: kb.pairs.length, names: kb.activities.length };
    const items = project.items.map((it) => (adds.has(it.id) ? { ...it, preds: [...(it.preds || []), adds.get(it.id)!] } : it));
    return { items, added: adds.size, pairs: kb.pairs.length, names: kb.activities.length };
}
