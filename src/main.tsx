import React from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/ibm-plex-sans-arabic/arabic-400.css';
import '@fontsource/ibm-plex-sans-arabic/arabic-600.css';
import '@fontsource/ibm-plex-sans-arabic/latin-400.css';
import '@fontsource/ibm-plex-sans-arabic/latin-600.css';
import { App } from './App';
import './style.css';

class Guard extends React.Component<{ children: React.ReactNode }, { err: string }> {
    state = { err: '' };
    static getDerivedStateFromError(e: Error) {
        // الخطأ الخام بيتسجل في الكونسول للدعم بس — المستخدم بيشوف رسالة مفهومة
        try { console.error('[gadwal] render error:', e); } catch (x) { void x; }
        return { err: String(e && e.message ? e.message : e) };
    }
    reset = () => {
        try {
            const lib = localStorage.getItem('boq.projects.v1');
            if (lib) localStorage.setItem('boq.corrupt.v1', lib);
            localStorage.removeItem('boq.projects.v1'); localStorage.removeItem('boq.project.v2');
        } catch (e) { void e; }
        location.reload();
    };
    render() {
        if (!this.state.err) return this.props.children;
        return <div dir="rtl" lang="ar" style={{ maxWidth: 460, margin: '12vh auto', padding: 24, textAlign: 'right' }}>
            <h2>حصلت مشكلة في عرض المشروع</h2>
            <p>غالباً فيه رقم غير منطقي في بيانات محفوظة. نسخة من شغلك القديم اتحفظت احتياطي.</p>
            <button type="button" className="boq-btn" onClick={() => location.reload()}>جرّب تاني</button>{' '}
            <button type="button" className="boq-btn is-primary" onClick={this.reset}>امسح المشروع المعطوب وابدأ من جديد</button>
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
