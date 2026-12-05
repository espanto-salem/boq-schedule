import React from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/ibm-plex-sans-arabic/arabic-400.css';
import '@fontsource/ibm-plex-sans-arabic/arabic-600.css';
import '@fontsource/ibm-plex-sans-arabic/latin-400.css';
import '@fontsource/ibm-plex-sans-arabic/latin-600.css';
import { App } from './App';
import { emptyProject } from './boq';
import './style.css';

class Guard extends React.Component<{ children: React.ReactNode }, { err: string; tries: number; stack: string }> {
    state = { err: '', tries: 0, stack: '' };
    static getDerivedStateFromError(e: Error) {
        try { console.error('[gadwal] render error:', e); } catch (x) { void x; }
        return { err: String(e && e.message ? e.message : e) };
    }
    componentDidCatch(e: Error, info: React.ErrorInfo) {
        try { this.setState({ stack: `${String((e && e.stack) || e)}\n${String((info && info.componentStack) || '')}`.slice(0, 4000) }); } catch (x) { void x; }
    }
    // «جرّب تاني»: يعيد الرندر فعليًا. بعد محاولتين فاشلتين بنعرض المخارج الآمنة بس
    retry = () => this.setState((prev) => ({ err: '', tries: prev.tries + 1 }));
    // تنزيل نسخة من بيانات المستخدم — قبل أي مسح، ومتاح دايمًا
    backup = () => {
        try {
            const data: Record<string, string> = {};
            for (let i = 0; i < localStorage.length; i += 1) {
                const k = localStorage.key(i);
                if (k && k.startsWith('boq.')) data[k] = localStorage.getItem(k) || '';
            }
            const blob = new Blob([JSON.stringify({ at: new Date().toISOString(), build: __BUILD__, data }, null, 1)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url; link.download = `gadwal-backup-${new Date().toISOString().slice(0, 10)}.json`;
            document.body.appendChild(link); link.click(); link.remove();
            window.setTimeout(() => URL.revokeObjectURL(url), 2000);
        } catch (e) { void e; }
    };
    // نسخة قديمة عالقة (service worker أو كاش): امسحهم وأعد التحميل برابط جديد
    fresh = () => {
        try { if ('serviceWorker' in navigator) void navigator.serviceWorker.getRegistrations().then((rs) => rs.forEach((r) => r.unregister())).catch(() => undefined); } catch (e) { void e; }
        try { if ('caches' in window) void caches.keys().then((ks) => ks.forEach((k) => { void caches.delete(k); })).catch(() => undefined); } catch (e) { void e; }
        window.setTimeout(() => { window.location.replace(window.location.pathname + '?fresh=' + Date.now()); }, 400);
    };
    // مخرج غير مدمّر: نشيل المشروع المفتوح من قايمة الفتح (بنحتفظ بيه في خانة منفصلة) والباقي زي ما هو
    quarantine = (alsoDelete: boolean) => {
        try {
            const raw = localStorage.getItem('boq.projects.v1');
            if (raw) {
                const lib = JSON.parse(raw) as { current?: string; list?: { id: string; name?: string }[] };
                const list = Array.isArray(lib.list) ? lib.list : [];
                const bad = list.find((e) => e.id === lib.current);
                const rest = list.filter((e) => e.id !== lib.current);
                localStorage.setItem('boq.quarantine.v1', JSON.stringify({ at: new Date().toISOString(), entry: bad || null }));
                // غير مدمّر: بنفتح أول مشروع تاني؛ لو مفيش، بنفتح مشروع فاضي ونحتفظ بالمشروع القديم في المكتبة
                const nextList = alsoDelete || rest.length ? rest : list;
                const nextCurrent = alsoDelete || rest.length ? (rest[0] ? rest[0].id : '') : 'safe-empty';
                if (!alsoDelete && !rest.length) nextList.push({ id: 'safe-empty', name: 'مشروع فاضي (وضع آمن)', project: emptyProject() as unknown as never });
                localStorage.setItem('boq.projects.v1', JSON.stringify({ current: nextCurrent, list: nextList }));
            }
        } catch (e) { void e; }
        location.reload();
    };
    render() {
        if (!this.state.err) return this.props.children;
        const dead = this.state.tries >= 2;
        return <div dir="rtl" lang="ar" style={{ maxWidth: 520, margin: '10vh auto', padding: 24, textAlign: 'right', fontFamily: 'system-ui, sans-serif', lineHeight: 1.7 }}>
            <h2 style={{ margin: '0 0 8px' }}>حصلت مشكلة في عرض المشروع</h2>
            <p style={{ margin: '0 0 10px' }}>شغلك المحفوظ زي ما هو — مفيش حاجة اتمسحت. جرّب تحمّل الصفحة تاني، ولو المشكلة رجعت اختار واحد من المخارج تحت.</p>
            <p style={{ margin: '0 0 14px', display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button type="button" className="boq-btn is-primary" onClick={this.backup}>نزّل نسخة من بياناتي</button>
                {!dead ? <button type="button" className="boq-btn" onClick={this.retry}>جرّب تاني</button> : null}
                <button type="button" className="boq-btn" onClick={() => this.quarantine(false)}>افتح باقي المشاريع (من غير المسح)</button>
                <button type="button" className="boq-btn" onClick={this.fresh}>امسح الكاش وأعد التحميل</button>
                <button type="button" className="boq-btn is-quiet" onClick={() => this.quarantine(true)}>اقفل المشروع ده بس (بعد ما تنزّل نسختك)</button>
            </p>
            {dead ? <p style={{ margin: '0 0 12px', color: '#8a4b00' }}>جرّبنا نعيد التحميل مرتين والمشكلة رجعت، فبنعرض عليك المخارج الآمنة. بياناتك محفوظة في نسخة الاحتياطي اللي نزّلتها.</p> : null}
            <details style={{ fontSize: 12, color: '#555' }}>
                <summary>تفاصيل تقنية للدعم</summary>
                <p style={{ margin: '6px 0' }}>رقم البناء: {String(__BUILD__)}</p>
                <pre style={{ whiteSpace: 'pre-wrap', direction: 'ltr', textAlign: 'left', fontSize: 11, maxHeight: 220, overflow: 'auto', background: '#f5f5f5', padding: 8, borderRadius: 8 }}>{this.state.err + '\n' + this.state.stack}</pre>
            </details>
        </div>;
    }
}

createRoot(document.getElementById('root')!).render(<Guard><App /></Guard>);

// منع أي نسخة قديمة: شيل أي service worker وكاش قديم، وتحقق من رقم الإصدار
declare const __BUILD__: string;
try {
    if ('serviceWorker' in navigator) navigator.serviceWorker.getRegistrations().then((rs) => rs.forEach((r) => r.unregister())).catch(() => undefined);
    if ('caches' in window) caches.keys().then((ks) => ks.forEach((k) => caches.delete(k))).catch(() => undefined);
} catch (e) { /* ignore */ }
// تعديلات لسه ممكن تضيع: التطبيق بيعلّم الوقت ده كل ما المشروع أو المكتبة يتغيروا
const hasPendingEdits = () => {
    try { return Number((window as unknown as { __boqDirtyUntil?: number }).__boqDirtyUntil || 0) > Date.now(); } catch (e) { void e; return false; }
};
// أي كتابة في خانة قابلة للتحرير بتحط علم «فيه حاجة لسه ما اتسجلتش» — النص المكتوب بيمنع الريلود التلقائي
const markEditing = () => {
    try {
        (window as unknown as { __boqDirtyUntil?: number }).__boqDirtyUntil = Date.now() + 4000;
        window.dispatchEvent(new CustomEvent('boq:editing'));
    } catch (e) { void e; }
};
const isEditable = (t: EventTarget | null) => {
    const el = t as HTMLElement | null;
    if (!el || !el.tagName) return false;
    const tag = el.tagName.toUpperCase();
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable === true;
};
// الخانات اللي فيها نص متغيّر عن اللي كانت عليه: طول ما فيه واحدة كده، علم التعديل فاضل شغال
const dirtyFields = new Set<HTMLElement>();
const fieldInitial = new WeakMap<HTMLElement, string>();
const fieldValue = (el: HTMLElement) => {
    const anyEl = el as unknown as { value?: string; isContentEditable?: boolean; textContent?: string | null };
    if (typeof anyEl.value === 'string') return anyEl.value;
    return anyEl.textContent || '';
};
try {
    document.addEventListener('focusin', (e) => {
        const el = e.target as HTMLElement | null;
        if (el && isEditable(e.target) && !fieldInitial.has(el)) fieldInitial.set(el, fieldValue(el));
    }, true);
    document.addEventListener('input', (e) => {
        const el = e.target as HTMLElement | null;
        if (!el || !isEditable(e.target)) return;
        if (!fieldInitial.has(el)) fieldInitial.set(el, '');
        if (fieldValue(el) !== fieldInitial.get(el)) dirtyFields.add(el); else dirtyFields.delete(el);
        markEditing();
    }, true);
    document.addEventListener('keydown', (e) => { if (isEditable(e.target)) markEditing(); }, true);
    document.addEventListener('change', (e) => { if (isEditable(e.target)) markEditing(); }, true);
    document.addEventListener('compositionupdate', (e) => { if (isEditable(e.target)) markEditing(); }, true);
    // طول ما فيه خانة فيها نص مش متسجل، بنجدّد العلم — فالريلود التلقائي ممنوع لحد ما تتفرّغ أو تتسجل
    setInterval(() => {
        dirtyFields.forEach((el) => {
            if (!el.isConnected || !document.contains(el)) { dirtyFields.delete(el); return; }
            // لو التطبيق فضّى الخانة أو حفظها، النص بقى زي الأول — مش تعديل معلّق خلاص
            if (fieldValue(el) === (fieldInitial.get(el) ?? '')) dirtyFields.delete(el);
        });
        if (dirtyFields.size) markEditing();
    }, 1000);
} catch (e) { void e; }
const checkVersion = () => {
    fetch('/version.json?t=' + Date.now(), { cache: 'no-store' }).then((r) => r.json()).then((j: { v?: string }) => {
        if (!j || !j.v) return;
        if (j.v === __BUILD__) { try { sessionStorage.removeItem('boq.autoupdate'); } catch (e) { void e; } return; }
        window.dispatchEvent(new CustomEvent('boq:newversion', { detail: j.v }));
        // تحديث تلقائي بعد ثواني (شغل المستخدم محفوظ محليًا) — التنقل لرابط فيه ?v= بيكسر أي كاش عنيد (متصفح أو بروكسي شبكة) لأن الرابط نفسه اتغير، عكس الريلود العادي. لو الكاش/البروكسي رجّع نسخة قديمة تاني بعد المحاولة، بنعيد المحاولة بباراميتر إضافي متغير (&r=) لحد 3 مرات، وبعدين بنسيب زر «حدّث دلوقتي» في الشريط بدل ما نسكت للأبد
        try {
            const seen = sessionStorage.getItem('boq.autoupdate') || '';
            const attempt = seen.startsWith(j.v + ':') ? (parseInt(seen.slice(j.v.length + 1), 10) || 1) : (seen === j.v ? 1 : 0);
            // فيه تعديلات لسه: ممنوع ريلود تلقائي — البانر بيفضل والمستخدم هو اللي يقرر
            if (attempt < 3 && !hasPendingEdits()) {
                sessionStorage.setItem('boq.autoupdate', j.v + ':' + String(attempt + 1));
                const target = j.v;
                const next = attempt + 1;
                setTimeout(() => {
                    if (hasPendingEdits()) return;
                    const bust = next > 1 ? '&r=' + Date.now() : '';
                    window.location.replace(window.location.pathname + '?v=' + encodeURIComponent(target) + bust + window.location.hash);
                }, next === 1 ? 5000 : 2000);
            }
        } catch (e) { void e; }
    }).catch(() => undefined);
};
checkVersion();
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkVersion(); });
setInterval(checkVersion, 60000);

// build bump to test the no-reload guard

// bump for reload-guard acceptance test
