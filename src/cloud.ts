import { initializeApp } from 'firebase/app';
import { PLAN_LABEL, premiumDoc, premiumActive, premiumDaysLeft, type PremiumDoc } from './pricing';
import { createUserWithEmailAndPassword, getAuth, onAuthStateChanged, sendEmailVerification, sendPasswordResetEmail, signInWithEmailAndPassword, setPersistence, browserLocalPersistence, browserSessionPersistence, signOut, type User } from 'firebase/auth';
import { equalTo, get, getDatabase, off, onValue, orderByChild, query, ref, remove, runTransaction, set, update, type Database } from 'firebase/database';

const config = {
    apiKey: 'AIzaSyARzKj7vYB519cAekAlyctknWf8RU9-wIc',
    authDomain: 'mira-39d2d.firebaseapp.com',
    projectId: 'mira-39d2d',
    appId: '1:718048011104:web:464092b35d0345889fb405',
    databaseURL: 'https://mira-39d2d-default-rtdb.firebaseio.com',
};
const app = initializeApp(config, 'boq');
export const auth = getAuth(app);
// حساب مالك الموقع: لوحة الإدارة وقراءة بيانات المتابعة مقصورة عليه
export { ADMIN_UID } from './cloudids';
// الجلسة بتفضل على الجهاز بعد قفل التاب أو المتصفح (browserLocalPersistence) —
// sessionPersistence كانت بتطلّع المستخدم ضيف كل ما يقفل التاب، وده اللي كان بيحصل في التجربة
setPersistence(auth, browserLocalPersistence).catch(() => undefined);
const db: Database = getDatabase(app);
export const clientId = Math.random().toString(36).slice(2, 10);
export type Role = 'owner' | 'editor' | 'viewer';
export type { User };

export const ekey = (email: string) => email.trim().toLowerCase().replace(/\./g, ',');
// سقف قاعدة البيانات على متن المشروع (devops/rtdb-rules.json: boq/projects/$pid/data/.validate → newData.val().length <= 5000000).
// ده عدد وحدات UTF-16 في النص، مش بايت. العربي بياخد بايتين في UTF-8، فالسقف بالبايت أعلى من الرقم ده.
export const DATA_CHAR_CAP = 5000000;
// الحجم الحقيقي بالملي: TextEncoder بيعدّ بايتات UTF-8 فعلية (مش تقدير من عدد الحروف)
export const utf8Bytes = (s: string): number => { try { return new TextEncoder().encode(s).length; } catch (e) { void e; return s.length * 2; } };
// آخر N قرار مراجعة بيتحفظوا في السحابة: سجل المراجعة كان 1,596,806 حرف في مشروع 1,192 بند (39% من السقف)،
// وبيكبر مع كل قرار. القرارات القديمة مش محتاجة تتزامن كل مرة — النسخة الكاملة بتفضل على الجهاز اللي كتبها.
export const FEEDBACK_TAIL = 200;
export interface FeedbackMeta { total: number; saved: number; lastTs: string; trimmed: boolean }
const fbKey = (f: unknown): string => { const o = f as { ts?: unknown; itemId?: unknown; predId?: unknown; action?: unknown }; return `${String(o.ts)}|${String(o.itemId)}|${String(o.predId)}|${String(o.action)}`; };
// دمج سجل المراجعة بالمعرّف: السحابة مابتخسرش قرارات عمرها ما كانت فيها، واللي على الجهاز ما بيقلّش.
export const mergeFeedback = (cloud: unknown[] | undefined, local: unknown[] | undefined): unknown[] => {
    const by = new Map<string, unknown>();
    for (const f of Array.isArray(cloud) ? cloud : []) by.set(fbKey(f), f);
    for (const f of Array.isArray(local) ? local : []) by.set(fbKey(f), f);
    return [...by.values()].sort((a, b) => String((a as { ts?: unknown }).ts || '').localeCompare(String((b as { ts?: unknown }).ts || '')));
};
export const feedbackMetaOf = (project: unknown): FeedbackMeta | undefined => {
    const pr = project as { feedback?: unknown[]; feedbackMeta?: FeedbackMeta } | null;
    if (!pr) return undefined;
    if (pr.feedbackMeta && typeof pr.feedbackMeta.total === 'number') return pr.feedbackMeta;
    if (Array.isArray(pr.feedback)) return { total: pr.feedback.length, saved: pr.feedback.length, lastTs: String((pr.feedback[pr.feedback.length - 1] as { ts?: unknown })?.ts || ''), trimmed: false };
    return undefined;
};
// بصمة محلية للكشف عن التغيير (من غير أي دمج): نفس الناتج دايمًا لنفس الحالة المحلية
export const payloadOf = (project: unknown): string => {
    const pr = project as { feedback?: unknown[] } | null;
    if (!pr || !Array.isArray(pr.feedback) || pr.feedback.length <= FEEDBACK_TAIL) return JSON.stringify(project);
    return JSON.stringify({ ...(pr as object), feedback: pr.feedback.slice(-FEEDBACK_TAIL) });
};
// اللي بيترفع للسحابة: اتحاد سجل السحابة مع المحلي، وبعده آخر N قرار + علامة صريحة بالعدد الكلي والمحفوظ
export const payloadForCloud = (project: unknown, cloudFeedback?: unknown[], cloudMeta?: FeedbackMeta): string => {
    const pr = project as { feedback?: unknown[] } | null;
    const local = pr && Array.isArray(pr.feedback) ? pr.feedback : [];
    const all = mergeFeedback(cloudFeedback, local);
    if (!pr) return JSON.stringify(project);
    const kept = all.length > FEEDBACK_TAIL ? all.slice(-FEEDBACK_TAIL) : all;
    // العدد الكلي عمره ما بيقل: لو نسخة السحابة كانت عارفة إن فيه 11,937 قرار، الرقم ده بيفضل معلن
    const known = Math.max(all.length, cloudMeta && typeof cloudMeta.total === 'number' ? cloudMeta.total : 0);
    const meta: FeedbackMeta = { total: known, saved: kept.length, lastTs: String((kept[kept.length - 1] as { ts?: unknown })?.ts || ''), trimmed: known > kept.length };
    return JSON.stringify({ ...(pr as object), feedback: kept, feedbackMeta: meta });
};
export const fmtSize = (bytes: number): string => bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} م.ب` : `${Math.max(1, Math.round(bytes / 1024))} ك.ب`;
/** فيه سجل دخول متخزن على الجهاز؟ — بيفرّق بين «مفيش حساب» و«الحساب موجود والاسترجاع لسه بيفشل» */
export function hasStoredAuth(): boolean {
    try {
        for (let i = 0; i < localStorage.length; i += 1) {
            const k = localStorage.key(i) || '';
            if (k.indexOf('firebase:authUser:') === 0) return true;
        }
    } catch (e) { void e; }
    return false;
}

export function onUser(cb: (u: User | null, why?: 'no-store' | 'restore-failed') => void) {
    return onAuthStateChanged(auth, async (u) => {
        if (u) {
            try {
                if (!u.emailVerified) await u.reload();
                const claim = (await u.getIdTokenResult()).claims.email_verified;
                if (u.emailVerified && claim !== true) await u.getIdToken(true);
            } catch (e) { void e; }
            void touchMeta(u);
            cb(u);
            return;
        }
        // null وممكن تكون لسه بيرجّع الجلسة من التخزين. لو فيه سجل دخول متخزن، بنستنى شوية
        // ونعيد الفحص قبل ما نعلن «ضيف» — بدل ما الصفحة تنطّ لشاشة الضيف وهي مسجّلة.
        const stored = hasStoredAuth();
        if (stored) {
            for (let i = 0; i < 6; i += 1) {
                await new Promise((r) => setTimeout(r, 500));
                const now = auth.currentUser;
                if (now) { cb(now); return; }
            }
        }
        cb(null, stored ? 'restore-failed' : 'no-store');
    });
}

// سجل متابعة للوحة الإدارة: البريد الإلكتروني وآخر نشاط وعدد المشاريع السحابية — من غير أي محتوى مقايسات
const metaLast: Record<string, number> = {};
export async function syncMeta(u: User) {
    const v = ((await dbGet(u, `boq/users/${u.uid}/index`)) || {}) as Record<string, { name: string }>;
    const all = Object.values(v).map((x) => x.name);
    const names = all.slice(0, 10).join('، ').slice(0, 450);
    await dbPut(u, `boq/meta/users/${u.uid}`, { email: u.email || '', verified: !!u.emailVerified, lastSeen: Date.now(), projects: all.length, names });
}
export function touchMeta(u: User) {
    const now = Date.now();
    if (metaLast[u.uid] && now - metaLast[u.uid] < 6 * 60 * 60 * 1000) return Promise.resolve();
    metaLast[u.uid] = now;
    return syncMeta(u).catch((e) => console.warn('meta', (e as Error).message));
}
export async function listMetaUsers(u: User): Promise<Record<string, { email?: string; verified?: boolean; lastSeen?: number; projects?: number; names?: string }>> {
    return ((await adminGet(u, 'boq/meta/users')) || {}) as Record<string, { email?: string; verified?: boolean; lastSeen?: number; projects?: number; names?: string }>;
}
const verifyMail = (u: User) => { auth.languageCode = 'ar'; return sendEmailVerification(u, { url: 'https://gadwal.web.app' }); };
export async function signUp(email: string, pw: string) { const c = await createUserWithEmailAndPassword(auth, email, pw); try { await verifyMail(c.user); } catch (e) { void e; } return c.user; }
export async function signIn(email: string, pw: string) { return (await signInWithEmailAndPassword(auth, email, pw)).user; }
export const logout = () => signOut(auth);
export const resetPw = (email: string) => sendPasswordResetEmail(auth, email);
export const resendVerify = async () => { if (auth.currentUser) await verifyMail(auth.currentUser); };
export const refreshVerified = async () => { if (!auth.currentUser) return false; await auth.currentUser.reload(); return auth.currentUser.emailVerified; };

export interface Remote { owner: string; ownerEmail: string; name: string; data: string; updatedAt: number; by: string; linkAccess?: string; editors?: Record<string, boolean>; viewers?: Record<string, boolean> }

export function roleOf(r: Remote, u: User): Role | null {
    if (r.owner === u.uid) return 'owner';
    const k = u.email ? ekey(u.email) : '';
    if (k && r.editors && r.editors[k]) return 'editor';
    if (k && r.viewers && r.viewers[k]) return 'viewer';
    if (r.linkAccess === 'edit') return 'editor';
    if (r.linkAccess === 'view') return 'viewer';
    return null;
}

export async function createRemote(id: string, u: User, name: string, project: unknown) {
    const now = Date.now();
    const data = payloadForCloud(project);
    // سقف قاعدة البيانات بيتفحص قبل أي كتابة: الرسالة بتقول الحجم المقيس بدل ما الكتابة تترفض وترجع كود غامض
    if (data.length > DATA_CHAR_CAP) throw new Error(`TOO_LARGE ${data.length} ${utf8Bytes(data)}`);
    // المتن الأول وبعده صف الفهرس. قبل كده الاتنين كانوا بيتكتبوا بالتوازي، فلو المتن اترفض (حجم/صلاحية) صف الفهرس
    // كان بيفضل لوحده في المكتبة: المشروع بيبان ومش بيتفتح. دلوقتي لو المتن مااتكتبش، مفيش صف أصلاً.
    try {
        await dbPut(u, `boq/projects/${id}`, { owner: u.uid, ownerEmail: u.email || '', name, data, updatedAt: now, by: clientId, linkAccess: 'none' });
    } catch (e) {
        // المتن مااتكتبش: نشيل أي صف فهرس قديم من محاولة سابقة عشان المكتبة ماتفضلش فيها صف لمشروع مش موجود
        try { await restCall(u, `boq/users/${u.uid}/index/${id}`, 'DELETE'); } catch (e2) { void e2; }
        throw e;
    }
    try { await dbPut(u, `boq/users/${u.uid}/index/${id}`, { name, role: 'owner', upd: now }); } catch (e) {
        // المتن اتحفظ فعلاً: نرجّع خطأ واضح بدل ما نسيب صف ناقص
        throw new Error(`INDEX_FAILED ${String((e as Error).message || e)}`);
    }
    void syncMeta(u).catch((e) => console.warn('meta', (e as Error).message));
    return now;
}
// بنقرا نسخة السحابة الأول عشان الدمج: ممنوع نرفع سجل مراجعة أقصر من اللي موجود هناك
export async function pushRemote(id: string, name: string, project: unknown): Promise<{ ts: number; data: string; fbMeta: FeedbackMeta }> {
    const now = Date.now();
    const cur = await fetchRemoteEx(id).catch(() => null);
    // السجل جوه نص data مش على كائن المستند — لازم يتفك قبل الدمج
    let cloudFb: unknown[] | undefined; let cloudMeta: FeedbackMeta | undefined;
    if (cur && cur.ok) { try { const prev = JSON.parse(cur.remote.data) as { feedback?: unknown[]; feedbackMeta?: FeedbackMeta }; cloudFb = prev.feedback; cloudMeta = prev.feedbackMeta; } catch (e) { void e; } }
    const data = payloadForCloud(project, cloudFb, cloudMeta);
    if (data.length > DATA_CHAR_CAP) throw new Error(`TOO_LARGE ${data.length} ${utf8Bytes(data)}`);
    await dbPatch(null, `boq/projects/${id}`, { name, data, updatedAt: now, by: clientId });
    return { ts: now, data, fbMeta: feedbackMetaOf(JSON.parse(data)) as FeedbackMeta };
}
// رفع مشروط: بنقرا updatedAt الأول. لو حد تاني كتب بعد النسخة اللي شفناها ما بنرفعش — بنرجّع نسخته عشان ندمج
export async function pushRemoteIfCurrent(id: string, name: string, project: unknown, seenRev: number): Promise<{ ok: true; ts: number; data: string } | { ok: false; remote: Remote }> {
    let cur: Remote | null = null;
    try { cur = await fetchRemote(id); } catch (e) { void e; }
    if (cur && cur.updatedAt > seenRev) return { ok: false, remote: cur };
    const res = await pushRemote(id, name, project);
    return { ok: true, ts: res.ts, data: res.data };
}
// تأكيد إن الكتابة وصلت السيرفر فعلًا: بنقرا المستند من REST ونقارن النص اللي بعتناه
export async function confirmRemote(id: string, data: string): Promise<boolean> {
    const u = auth.currentUser;
    if (!u) return false;
    try {
        const v = await restCall(u, `boq/projects/${id}`, 'GET');
        if (!v) return false;
        return String((v as Remote).data || '') === data;
    } catch (e) { void e; return false; }
}
export type FetchReason = 'no-auth' | 'permission' | 'not-found' | 'timeout' | 'network' | 'http' | 'corrupt' | 'cancelled';
export type FetchResult = { ok: true; remote: Remote } | { ok: false; reason: FetchReason; detail: string };
const reasonOf = (msg: string): FetchReason => {
    if (msg === 'cancelled') return 'cancelled';
    if (msg === 'PERMISSION_DENIED') return 'permission';
    if (msg === 'HTTP_404') return 'not-found';
    if (/timeout|deadline/i.test(msg)) return 'timeout';
    if (/^HTTP_/.test(msg)) return 'http';
    return 'network';
};
// قراءة المشروع بحالة مفهومة. كل سبب فشل ليه اسم، بدل null صامت بيغطي ست حالات مختلفة في الواجهة
// ميزانية قراءة متدرجة: المشروع الكبير على شبكة بطيئة كان بيقطع عند 10 ثواني بالظبط (AbortController) والنتيجة null.
// محاولة أولى 15 ث، ومحاولة تانية 45 ث، والتقدم بيظهر للمستخدم بدل انتظار أعمى.
// محاولة قراءة واحدة بميزانية 60 ثانية. إعادة المحاولة التلقائية بقت لفشل الاتصال الفوري بس (مش للمهلة):
// المحاولة التانية كانت بتبدأ الطلب من الأول، فمشروع محتاج 20 ث كان بياخد 35، واللي محتاج 50 ث كان بياخد 60 وينتهي بفشل.
export const READ_BUDGET_MS = 60000;
export async function fetchRemoteEx(id: string, opts?: { onProgress?: (p: { attempt: number; total: number; ms: number }) => void; signal?: AbortSignal }): Promise<FetchResult> {
    const path = `boq/projects/${id}`;
    const u = auth.currentUser;
    let restWhy: FetchResult | null = null;
    const onProgress = opts?.onProgress; const signal = opts?.signal;
    if (u) {
        for (let a = 0; a < 2; a += 1) {
            const ms = READ_BUDGET_MS;
            try { onProgress?.({ attempt: a + 1, total: 1, ms }); } catch (e) { void e; }
            try {
                const v = await restCall(u, path, 'GET', undefined, undefined, ms, signal);
                if (!v) return { ok: false, reason: 'not-found', detail: 'empty' };
                const r = v as Remote;
                if (typeof r.data !== 'string') return { ok: false, reason: 'corrupt', detail: 'no-data' };
                return { ok: true, remote: r };
            } catch (e) {
                const msg = String((e as Error).message || e);
                restWhy = { ok: false, reason: reasonOf(msg), detail: `${msg}@${ms}ms` };
                // صلاحية، مش موجود، مهلة، إلغاء المستخدم: وقف فوري — مفيش محاولة تانية
                if (reasonOf(msg) !== 'network') return restWhy;
                // فشل اتصال فوري: محاولة واحدة كمان بس
                if (a === 1) return restWhy;
            }
        }
    } else {
        restWhy = { ok: false, reason: 'no-auth', detail: 'no-user' };
    }
    try {
        const s2 = await withTimeout(get(ref(db, path)), 8000);
        if (!s2.exists()) return { ok: false, reason: 'not-found', detail: 'sdk-empty' };
        const r = s2.val() as Remote;
        if (!r || typeof r.data !== 'string') return { ok: false, reason: 'corrupt', detail: 'sdk-no-data' };
        return { ok: true, remote: r };
    } catch (e) {
        const msg = String((e as Error).message || e);
        // سبب REST أوضح لو الـSDK فشل كمان
        return restWhy && restWhy.reason !== 'no-auth' ? { ok: false, reason: restWhy.reason, detail: `${restWhy.detail} / sdk: ${msg}` } : { ok: false, reason: reasonOf(msg), detail: msg };
    }
}
export async function fetchRemote(id: string): Promise<Remote | null> {
    const r = await fetchRemoteEx(id);
    return r.ok ? r.remote : null;
}
// إيقاف watcher بأمان: بعد تسجيل الخروج الـref بيفضى وoff() بيرمي خطأ داخلي في SDK بيكسر شاشة العرض
function safeOff(r: unknown) { try { if (r) off(r as never); } catch (e) { void e; } }

export function watchRemote(id: string, cb: (r: Remote | null) => void, err: (e: Error) => void) {
    const r = ref(db, `boq/projects/${id}`);
    onValue(r, (s) => cb(s.exists() ? (s.val() as Remote) : null), err);
    return () => safeOff(r);
}
export interface DelResult { project: 'ok' | 'denied' | 'error'; index: 'ok' | 'denied' | 'error' | 'kept'; gone?: boolean; detail?: string }
// الحذف في RTDB هو كتابة null. مهم: القواعد بترفض (401) حذف مستند مش موجود أصلًا، فمن غير فحص مسبق كان «مش موجود» بيتقري «ممنوع».
// الترتيب: نقرا المستند والفهرس لسه موجود (القاعدة بتسمح بقراءة مستند ناقص لصاحب الفهرس)، نمسح لو موجود، نتأكد بقراءة تانية،
// وبعدين بس نشيل الفهرس. لو المستند فضل موجود الفهرس بيفضل والصف بيفضل ظاهر عشان المستخدم ميفتكرش إنه اتمسح.
export async function deleteRemote(id: string, u: User): Promise<DelResult> {
    const probe = async (): Promise<'yes' | 'no' | 'unknown'> => {
        try { const v = await restCall(u, `boq/projects/${id}`, 'GET', undefined, 'shallow=true'); return v ? 'yes' : 'no'; }
        catch (e) { void e; return 'unknown'; }
    };
    const one = async (path: string): Promise<'ok' | 'denied' | 'error'> => {
        try { await restCall(u, path, 'DELETE'); return 'ok'; }
        catch (e) {
            const msg = String((e as Error).message || e);
            if (msg === 'PERMISSION_DENIED') return 'denied';
            if (msg === 'HTTP_404') return 'ok';
            return 'error';
        }
    };
    const before = await probe();
    let project: 'ok' | 'denied' | 'error' = 'ok';
    if (before !== 'no') {
        project = await one(`boq/projects/${id}`);
        if (project === 'error') {
            // مشكلة شبكة/CSP: نرجع لمسار الـSDK
            try { await dbDel(u, `boq/projects/${id}`); project = 'ok'; } catch (e) { void e; }
        }
        // تأكيد بإعادة قراءة من السحابة: لو المستند لسه موجود يبقى المسح فشل مهما كان رد الحذف
        const after = await probe();
        if (after === 'no') project = 'ok';
        else if (after === 'yes') project = project === 'ok' ? 'error' : project;
    }
    let index: DelResult['index'] = 'kept';
    if (project === 'ok') {
        index = await one(`boq/users/${u.uid}/index/${id}`);
        if (index === 'error') { try { await dbDel(u, `boq/users/${u.uid}/index/${id}`); index = 'ok'; } catch (e) { void e; } }
    }
    void syncMeta(u).catch((e) => console.warn('meta', (e as Error).message));
    return { project, index, gone: before === 'no' };
}
export async function setLinkAccess(id: string, mode: 'none' | 'view' | 'edit') { await update(ref(db, `boq/projects/${id}`), { linkAccess: mode }); }
export async function shareEmail(id: string, name: string, owner: User, email: string, role: 'editor' | 'viewer') {
    const k = ekey(email);
    const other = role === 'editor' ? 'viewers' : 'editors';
    await remove(ref(db, `boq/projects/${id}/${other}/${k}`));
    await set(ref(db, `boq/projects/${id}/${role === 'editor' ? 'editors' : 'viewers'}/${k}`), true);
    await set(ref(db, `boq/shared/${k}/${id}`), { name, role, ownerEmail: owner.email || '' });
}
export async function unshareEmail(id: string, key: string) {
    await remove(ref(db, `boq/projects/${id}/editors/${key}`));
    await remove(ref(db, `boq/projects/${id}/viewers/${key}`));
    await remove(ref(db, `boq/shared/${key}/${id}`));
}
export function watchLists(u: User, cb: (rows: { id: string; name: string; role: Role; ownerEmail?: string; upd?: number }[]) => void) {
    // الليستة بتتبني من الـ SDK، لكن على شبكات بتحجب الويب سوكت الـ watcher بيفضل ساكت للأبد فالمستخدم يشوف مكتبته فاضية
    // مع إن مشاريعه موجودة فعلًا في السحابة — فبنعمل fallback REST بعد ثانيتين ونص ونكرره دوريًا لو الـ SDK ما وصّلش أي حاجة
    let mine: { id: string; name: string; role: Role; upd?: number }[] | null = null;
    let shared: { id: string; name: string; role: Role; ownerEmail?: string; upd?: number }[] = [];
    const push = () => { if (mine === null) return; cb(mine.concat(shared.filter((s) => !mine!.some((m) => m.id === s.id)))); };
    const restMine = async () => {
        try {
            const v = ((await dbGet(u, `boq/users/${u.uid}/index`)) || {}) as Record<string, { name: string; role: Role; upd?: number }>;
            const next = Object.keys(v).map((id) => ({ id, name: v[id].name, role: v[id].role, upd: typeof v[id].upd === 'number' ? v[id].upd : 0 }));
            // مش بنستبدل قايمة الـ SDK بقايمة أقصر: قراءة REST ناقصة متخليش صف يختفي من المكتبة
            if (!mine || next.length >= mine.length) mine = next;
            push();
        } catch (e) { void e; }
    };
    const restShared = async () => {
        if (!u.email || !u.emailVerified) return;
        try {
            const v = ((await dbGet(u, `boq/shared/${ekey(u.email)}`)) || {}) as Record<string, { name: string; role: Role; ownerEmail: string }>;
            shared = Object.keys(v).map((id) => ({ id, name: v[id].name, role: v[id].role, ownerEmail: v[id].ownerEmail }));
            push();
        } catch (e) { void e; }
    };
    const r1 = ref(db, `boq/users/${u.uid}/index`);
    const off1 = onValue(r1, (s) => { const v = (s.val() || {}) as Record<string, { name: string; role: Role; upd?: number }>; mine = Object.keys(v).map((id) => ({ id, name: v[id].name, role: v[id].role, upd: typeof v[id].upd === 'number' ? v[id].upd : 0 })); push(); }, (e) => { console.warn('boq-idx', e.message); void restMine(); void restShared(); });
    const timers: ReturnType<typeof setTimeout>[] = [];
    timers.push(setTimeout(() => { void restMine(); }, 2500));
    timers.push(setTimeout(() => { void restMine(); void restShared(); }, 9000));
    const offs = [() => off1()];
    if (u.email && u.emailVerified) {
        const r2 = ref(db, `boq/shared/${ekey(u.email)}`);
        const unsub2 = onValue(r2, (s) => { const v = (s.val() || {}) as Record<string, { name: string; role: Role; ownerEmail: string }>; shared = Object.keys(v).map((id) => ({ id, name: v[id].name, role: v[id].role, ownerEmail: v[id].ownerEmail })); push(); }, (e) => { console.warn('boq-shared', e.message); void restShared(); });
        offs.push(() => { try { unsub2(); } catch (e) { void e; } });
    }
    return () => { timers.forEach((t) => clearTimeout(t)); offs.forEach((f) => { try { f(); } catch (e) { void e; } }); };
}
export async function listNow(u: User): Promise<{ id: string; name: string; role: Role }[]> {
    // قراءة واحدة مباشرة من الفهرس — للاستخدام لما محتاجين نعرف الأسماء دلوقتي مش لما الـ watcher يصحى
    const v = ((await dbGet(u, `boq/users/${u.uid}/index`)) || {}) as Record<string, { name: string; role: Role }>;
    return Object.keys(v).map((id) => ({ id, name: v[id].name, role: v[id].role }));
}
export async function saveLibCloud(u: User, json: string) { await set(ref(db, `boq/users/${u.uid}/lib`), json); }
export async function loadLibCloud(u: User): Promise<string | null> { const s = await get(ref(db, `boq/users/${u.uid}/lib`)); return s.exists() ? String(s.val()) : null; }
export async function indexRename(u: User, id: string, name: string) { await update(ref(db, `boq/users/${u.uid}/index/${id}`), { name }); await syncMeta(u); }
// وقت آخر حفظ بيتكتب في الفهرس نفسه، عشان الدخول من جهاز جديد يعرف أحدث مشروع من قراءة واحدة
// بدل ما يقرا تاريخ كل مشروع لوحده.
export async function indexTouch(u: User, id: string, ts: number) { try { await update(ref(db, `boq/users/${u.uid}/index/${id}`), { upd: ts }); } catch (e) { void e; } }

// آخر مشروع فتحه صاحبه من أي جهاز: بيتكتب مع كل فتحة، وبيتقرا بعد الدخول على جهاز جديد
// عشان التطبيق يفتح المشروع على طول بدل ما يقف على «تحب تبدأ إزاي؟» من غير أي حركة.
export async function getLastProject(u: User): Promise<string> {
    try { const v = await dbGet(u, `boq/users/${u.uid}/lastProject`); return typeof v === 'string' ? v : ''; } catch (e) { void e; return ''; }
}
export async function setLastProject(u: User, id: string) { try { await dbPut(u, `boq/users/${u.uid}/lastProject`, id); } catch (e) { void e; } }
// أول دخول على جهاز جديد ومفيش «آخر مشروع» محفوظ بعد: بنجيب أحدث مشروع في الحساب من updatedAt
// (القراءة خفيفة — قيمة واحدة لكل صف، وبتتقرا بالتوازي).
export async function newestProjectId(u: User, ids: string[], known?: Record<string, number>): Promise<string> {
    // لو الفهرس معاه التاريخ، مفيش داعي نقرا أي مشروع
    if (known) {
        const best = ids.map((id) => ({ id, t: known[id] || 0 })).sort((a, b) => b.t - a.t);
        if (best.length && best[0].t > 0) return best[0].id;
    }
    const rows = await Promise.all(ids.map(async (id) => {
        try { const v = await dbGet(u, `boq/projects/${id}/updatedAt`); return { id, t: typeof v === 'number' ? v : 0 }; } catch (e) { void e; return { id, t: 0 }; }
    }));
    rows.sort((a, b) => b.t - a.t);
    return rows.length && rows[0].t > 0 ? rows[0].id : '';
}

export async function saveProfile(u: User, json: string) { await set(ref(db, `boq/users/${u.uid}/profile`), json); }
export async function loadProfile(u: User): Promise<string | null> { const s = await get(ref(db, `boq/users/${u.uid}/profile`)); return s.exists() ? String(s.val()) : null; }

// إعادة تسمية مشروع سحابي: الاسم في المشروع نفسه وفي فهرس المستخدم مع بعض
export async function renameRemote(u: User, id: string, name: string) {
    await update(ref(db, `boq/projects/${id}`), { name });
    await update(ref(db, `boq/users/${u.uid}/index/${id}`), { name });
    await syncMeta(u);
}

// حظر حساب من لوحة الإدارة: علامة في قاعدة البيانات، والتطبيق بيوقف لها كل مزامنة سحابية للحساب ده
export async function setBlocked(u: User, uid: string, on: boolean) { await adminWrite(u, `boq/blocked/${uid}`, on ? true : null); }
// القواعد بتسمح بالقراءة لكل uid لوحده (boq/blocked/<uid>) ومش للعقدة كلها، فالقراءة الكلية كانت بترجع فاضية وتعرض كل الحسابات «شغالة/مجانية».
async function perUid<T>(u: User, base: string, uids: string[]): Promise<Record<string, T>> {
    const out: Record<string, T> = {};
    await Promise.all(uids.map(async (uid) => { try { const v = await adminGet(u, `${base}/${uid}`); if (v !== null && v !== undefined) out[uid] = v as T; } catch (e) { void e; } }));
    return out;
}
export async function listBlocked(u: User, uids: string[]): Promise<Record<string, boolean>> { return perUid<boolean>(u, 'boq/blocked', uids); }
export function watchBlocked(u: User, cb: (on: boolean) => void) {
    const r = ref(db, `boq/blocked/${u.uid}`);
    onValue(r, (s) => cb(s.exists() && s.val() === true), () => cb(false));
    return () => safeOff(r);
}

// بريميوم بخطة ومدة: كل تفعيل بيسجل الخطة وتاريخ البداية وتاريخ الانتهاء.
// القيمة في boq/premium/<uid> بقت { plan, startedAt, expiresAt } — و`true` القديمة بتتقرا كـ«بلا تاريخ انتهاء» لحد ما المالك يحدد خطة.
export type PremiumPlan = 'monthly' | 'yearly';
export const PLAN_DAYS: Record<PremiumPlan, number> = { monthly: 30, yearly: 365 };
export { PLAN_LABEL, premiumDoc, premiumActive, premiumDaysLeft };
export type { PremiumDoc };

export async function loadPremiumValue(u: User, uid = u.uid): Promise<unknown> {
    try {
        const s = await withTimeout(get(ref(db, `boq/premium/${uid}`)), 8000);
        return s.exists() ? s.val() : null;
    } catch (e) {
        const j = await restCall(u, `boq/premium/${uid}`, 'GET').catch((e2) => { throw new Error((e2 as Error).message || (e as Error).message || 'unknown'); });
        return j ?? null;
    }
}
export async function setPremiumPlan(u: User, uid: string, plan: PremiumPlan | null, extend = false, until?: string) {
    if (!plan) { await adminWrite(u, `boq/premium/${uid}`, null); return; }
    let base = Date.now();
    if (extend) {
        const cur = await loadPremiumValue(u, uid).catch(() => null);
        const d = premiumDoc(cur);
        if (d && Date.parse(d.expiresAt) > base) base = Date.parse(d.expiresAt);
    }
    // until: تاريخ انتهاء صريح (ترحيل مشترك قديم أو اختبار مسار الانتهاء) — بيتسجل زي ما هو
    const expiresAt = until && Number.isFinite(Date.parse(until))
        ? new Date(until).toISOString()
        : new Date(base + PLAN_DAYS[plan] * 86400000).toISOString();
    await adminWrite(u, `boq/premium/${uid}`, { plan, startedAt: new Date().toISOString(), expiresAt });
}
/** توافق قديم: true = بريميوم بلا تاريخ انتهاء، false/null = إلغاء */
export async function setPremium(u: User, uid: string, on: boolean) { await adminWrite(u, `boq/premium/${uid}`, on ? true : null); }
export async function listPremium(u: User, uids: string[]): Promise<Record<string, unknown>> { return perUid<unknown>(u, 'boq/premium', uids); }
export async function loadPremiumFlag(u: User): Promise<boolean> { return premiumActive(await loadPremiumValue(u)); }
export function watchPremium(u: User, cb: (on: boolean) => void) {
    const r = ref(db, `boq/premium/${u.uid}`);
    onValue(r, (s) => cb(premiumActive(s.exists() ? s.val() : null)), () => cb(false));
    return () => safeOff(r);
}

// عداد المحاولات المجانية لميزات «سلاحك السري»: لكل حساب في السحابة (مش لكل جهاز) — القواعد بتمنع المستخدم يصغّر أو يمسح عداده
export type AiFeature = 'ask' | 'cmd' | 'radar' | 'report';
export type AiUsage = Record<AiFeature, number>;
// على بعض الشبكات/المتصفحات اتصال الـ SDK بقاعدة البيانات بيعلّق للأبد (ويب سوكت أو لونج-بولينج محجوب) —
// فكل قراءة/كتابة ليها timeout، ولو الـ SDK فشل بنرجع لـ REST عادي على نفس الدومين المسموح في CSP
async function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
    return await Promise.race([p, new Promise<T>((_, rej) => { setTimeout(() => rej(new Error('timeout')), ms); })]);
}
async function restCall(u: User, path: string, method: 'GET' | 'PUT' | 'PATCH' | 'DELETE', val?: unknown, queryStr?: string, ms = 10000, outer?: AbortSignal): Promise<unknown> {
    const tok = await withTimeout(u.getIdToken(), 10000);
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), ms);
    const onOuter = () => ctl.abort();
    if (outer) { if (outer.aborted) throw new Error('cancelled'); outer.addEventListener('abort', onOuter); }
    try {
        const res = await fetch(`${config.databaseURL}/${path}.json?auth=${encodeURIComponent(tok)}${queryStr ? `&${queryStr}` : ''}`, { method, body: method === 'PUT' || method === 'PATCH' ? JSON.stringify(val) : undefined, signal: ctl.signal });
        if (res.status === 401 || res.status === 403) throw new Error('PERMISSION_DENIED');
        if (!res.ok) throw new Error(`HTTP_${res.status}`);
        return await res.json();
    } catch (e) {
        if ((e as Error).name === 'AbortError') throw new Error(outer && outer.aborted ? 'cancelled' : 'timeout');
        throw e;
    } finally { clearTimeout(t); if (outer) outer.removeEventListener('abort', onOuter); }
}
// كتابات وقراءات قاعدة البيانات العامة: على الشبكات اللي بتحجب ويب سوكت الـ SDK بيعلّق للأبد — فبعد ثانية ونص من غير رد بنبدأ REST موازي
// (نفس الدومين المسموح في CSP) وأول واحد يخلص يكسب، ولو الاتنين فشلوا بنرمي خطأ واضح. في سقف نهائي 25 ثانية عشان مفيش تعليق صامت تاني.
function dbUser(u: User | null): User { const user = u || auth.currentUser; if (!user) throw new Error('مش مسجّل الدخول'); return user; }
// لو REST كسب مرة في الجلسة دي يبقى الـSDK (ويب سوكت) محجوب أو بطيء: نبدأ REST على طول بدل ما نستنى ثانية ونص كل مرة
let restWins = 0;
async function hedged<T>(sdk: Promise<T>, startRest: () => Promise<T>, capMs = 25000): Promise<T> {
    const inner = new Promise<T>((resolve, reject) => {
        let done = false;
        let sdkBad: Error | null = null;
        let restBad: Error | null = null;
        let restStarted = false;
        let failFast: ReturnType<typeof setTimeout> | null = null;
        const check = () => { if (!done && sdkBad && restBad) { done = true; if (failFast) clearTimeout(failFast); reject(restBad); } };
        const win = (v: T) => { if (!done) { done = true; if (failFast) clearTimeout(failFast); resolve(v); } };
        const beginRest = () => {
            if (restStarted || done) return;
            restStarted = true;
            startRest().then((v) => { if (!done) restWins += 1; win(v); }, (e) => {
                restBad = e instanceof Error ? e : new Error(String(e));
                // REST فشل والـSDK ساكت: بنفشل بعد 8 ثواني بدل ما نسيب المستخدم مستني لحد سقف الـ25 ثانية
                if (!done && !sdkBad) failFast = setTimeout(() => { if (!done) { done = true; reject(restBad as Error); } }, 8000);
                check();
            });
        };
        const t = setTimeout(beginRest, restWins > 0 ? 0 : 600);
        sdk.then((v) => { clearTimeout(t); win(v); }, (e) => { sdkBad = e instanceof Error ? e : new Error(String(e)); beginRest(); check(); });
    });
    return await withTimeout(inner, capMs);
}
async function dbPut(u: User | null, path: string, val: unknown): Promise<void> {
    const user = dbUser(u);
    await hedged(set(ref(db, path), val), () => restCall(user, path, 'PUT', val, undefined, 14000).then(() => undefined as void), 12000);
}
async function dbPatch(u: User | null, path: string, val: unknown): Promise<void> {
    const user = dbUser(u);
    await hedged(update(ref(db, path), val), () => restCall(user, path, 'PATCH', val, undefined, 14000).then(() => undefined as void), 12000);
}
async function dbDel(u: User | null, path: string): Promise<void> {
    const user = dbUser(u);
    await hedged(remove(ref(db, path)), () => restCall(user, path, 'DELETE').then(() => undefined as void));
}
async function dbGet(u: User | null, path: string): Promise<unknown> {
    const user = dbUser(u);
    return await hedged(get(ref(db, path)).then((snap) => (snap.exists() ? snap.val() : null)), () => restCall(user, path, 'GET'));
}

// قراءات وكتابات لوحة الإدارة: نفس علاج العداد — الـ SDK بيعلّق على بعض الشبكات، فـ timeout وبعدين REST
async function adminGet(u: User, path: string): Promise<unknown> {
    try {
        const s = await withTimeout(get(ref(db, path)), 8000);
        return s.exists() ? s.val() : null;
    } catch (e) {
        return await restCall(u, path, 'GET').catch((e2) => { throw new Error((e2 as Error).message || (e as Error).message || 'unknown'); });
    }
}
async function adminWrite(u: User, path: string, val: unknown): Promise<void> {
    try {
        if (val === null || val === undefined) await withTimeout(remove(ref(db, path)), 8000);
        else await withTimeout(set(ref(db, path), val), 8000);
    } catch (e) {
        if (val === null || val === undefined) await restCall(u, path, 'DELETE').catch((e2) => { throw new Error((e2 as Error).message || (e as Error).message || 'unknown'); });
        else await restCall(u, path, 'PUT', val).catch((e2) => { throw new Error((e2 as Error).message || (e as Error).message || 'unknown'); });
    }
}
export async function loadAiUsage(u: User): Promise<AiUsage> {
    let v: Partial<AiUsage> = {};
    try {
        const s = await withTimeout(get(ref(db, `boq/aiusage/${u.uid}`)), 8000);
        v = (s.exists() ? s.val() : {}) as Partial<AiUsage>;
    } catch (e) {
        const j = await restCall(u, `boq/aiusage/${u.uid}`, 'GET').catch((e2) => { throw new Error((e2 as Error).message || (e as Error).message || 'unknown'); });
        v = (j || {}) as Partial<AiUsage>;
    }
    return { ask: Number(v.ask) || 0, cmd: Number(v.cmd) || 0, radar: Number(v.radar) || 0, report: Number(v.report) || 0 };
}
export async function bumpAiUsage(u: User, feature: AiFeature): Promise<number> {
    try {
        const r = await withTimeout(runTransaction(ref(db, `boq/aiusage/${u.uid}/${feature}`), (cur) => (typeof cur === 'number' ? cur : 0) + 1), 8000);
        return typeof r.snapshot.val() === 'number' ? (r.snapshot.val() as number) : 1;
    } catch (e) {
        // fallback REST: اقرأ وزوّد — القواعد بترفض أي قيمة أقل من الموجود، فلو حصل تزاحم نعيد القراءة مرة
        for (let i = 0; i < 2; i++) {
            const cur = await restCall(u, `boq/aiusage/${u.uid}/${feature}`, 'GET');
            const n = (typeof cur === 'number' ? cur : 0) + 1;
            try {
                await restCall(u, `boq/aiusage/${u.uid}/${feature}`, 'PUT', n);
                return n;
            } catch (e2) { if (i === 1) throw e2; }
        }
        return 1;
    }
}

// مسح بيانات مستخدم نهائياً: مشاريعه السحابية وفهرسه وسجل متابعته وعلامة حظره. حساب الدخول نفسه بيتعطّل/يتمسح من لوحة تحكم Firebase بس
export async function wipeUserData(u: User, uid: string) {
    let ownedIds: string[] = [];
    try {
        const owned = await withTimeout(get(query(ref(db, 'boq/projects'), orderByChild('owner'), equalTo(uid))), 8000);
        if (owned.exists()) ownedIds = Object.keys(owned.val() as Record<string, unknown>);
    } catch (e) {
        const j = await restCall(u, 'boq/projects', 'GET', undefined, `orderBy=${encodeURIComponent('"owner"')}&equalTo=${encodeURIComponent(`"${uid}"`)}`).catch((e2) => { throw new Error((e2 as Error).message || (e as Error).message || 'unknown'); });
        if (j && typeof j === 'object') ownedIds = Object.keys(j as Record<string, unknown>);
    }
    await Promise.all(ownedIds.map((id) => adminWrite(u, `boq/projects/${id}`, null)));
    await adminWrite(u, `boq/users/${uid}`, null);
    await adminWrite(u, `boq/meta/users/${uid}`, null);
    await adminWrite(u, `boq/blocked/${uid}`, null);
    await adminWrite(u, `boq/premium/${uid}`, null);
    await adminWrite(u, `boq/aiusage/${uid}`, null);
}
