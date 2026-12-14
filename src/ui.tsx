import React, { useCallback, useEffect, useRef, useState } from 'react';
import { arBand } from './boq';

// شواهد المسح: معرّفات المشاريع اللي المستخدم مسحها بنفسه — الحرس بيستخدمها عشان يفرّق بين مسح مقصود وكتابة ناقصة
export const DELETED_KEY = 'boq.deleted.v1';
export function markDeleted(id: string) {
    try {
        const raw = localStorage.getItem(DELETED_KEY);
        const arr = raw ? JSON.parse(raw) : [];
        const next = Array.from(new Set((Array.isArray(arr) ? arr : []).concat([id]))).slice(-300);
        localStorage.setItem(DELETED_KEY, JSON.stringify(next));
    } catch (e) { void e; }
}
// «تراجع» صريح معناه إن المشروع رجع بإرادة المستخدم — المعرّف لازم يخرج من قايمة المسح،
// وإلا الاسترجاع (recoverRows) هيرفض يرجّعه تاني لو الصف اتشال من المكتبة لأي سبب.
export function unmarkDeleted(id: string) {
    try {
        const raw = localStorage.getItem(DELETED_KEY);
        const arr = raw ? JSON.parse(raw) : [];
        const next = (Array.isArray(arr) ? arr : []).filter((x) => x !== id);
        localStorage.setItem(DELETED_KEY, JSON.stringify(next));
    } catch (e) { void e; }
}
export function useLocalState(key: string, initial: unknown, opts?: { keepListRows?: boolean; pack?: (v: never) => unknown; unpack?: (v: never) => unknown }): [unknown, (value: unknown) => void, { ready: boolean; message?: string }] {
    const [value, setValue] = useState<unknown>(() => {
        try {
            const raw = localStorage.getItem(key);
            if (!raw) return initial;
            const parsed = JSON.parse(raw);
            // القراءة بتفكّ الشكل المضغوط (أو بترجّع القديم زي ما هو)
            return opts && opts.unpack ? (opts.unpack as (v: unknown) => unknown)(parsed) : parsed;
        } catch (e) { return initial; }
    });
    const pending = useRef<{ v: unknown } | null>(null);
    const timer = useRef<number>(0);
    // فشل الحفظ على الجهاز (مساحة ممتلئة أو تخزين مقفول) لازم يتقال — مش يتسكت عنه
    const [writeErr, setWriteErr] = useState(false);
    // تاب تاني كتب المفتاح ده بعد ما إحنا قفلنا آخر قراءة — التعديل هنا يبقى مش محفوظ وبنقولها
    const [conflict, setConflict] = useState(false);
    // بصمة آخر قراءة/كتابة للمفتاح: قبل أي كتابة بنقارنها بالمخزّن عشان ما نكتبش فوق شغل تاب أحدث
    const lastSeen = useRef<string | null>(null);
    const flush = useCallback(() => {
        if (!pending.current) return;
        const v = pending.current.v; pending.current = null; window.clearTimeout(timer.current);
        // حرس المكتبة: أي كتابة بتشيل صف موجود في التخزين من غير مسح صريح بترجّعه — التخزين ما يصغرش بصمت
        let out = v;
        if (opts && opts.keepListRows) {
            try {
                const curRaw = localStorage.getItem(key);
                const cur = curRaw ? JSON.parse(curRaw) : null;
                const nextList = (v as { list?: { id?: string }[] } | null)?.list;
                const curList = cur?.list;
                if (Array.isArray(nextList) && Array.isArray(curList)) {
                    const rawDel = localStorage.getItem(DELETED_KEY);
                    const gone = new Set<string>(rawDel ? (JSON.parse(rawDel) as string[]) : []);
                    const have = new Set(nextList.map((e) => e?.id));
                    const back = curList.filter((e) => e && e.id && !have.has(e.id) && !gone.has(e.id));
                    if (back.length) out = { ...(v as object), list: nextList.concat(back) };
                }
            } catch (e) { void e; }
        }
        try {
            const payload = JSON.stringify(opts && opts.pack ? (opts.pack as (v: unknown) => unknown)(out) : out);
            const cur = localStorage.getItem(key) ?? '';
            // حد تاني كتب المفتاح من بعد آخر قراءة/كتابة عندنا: مانكتبش فوق شغله
            if (lastSeen.current !== null && cur !== lastSeen.current) {
                setConflict(true);
                // إشعار فوري: تعديل المستخدم اترفض، ولازم يشوف السبب مش يسيب التغيير يضيع في صمت
                try { window.dispatchEvent(new CustomEvent('boq:writeblocked', { detail: key })); } catch (e) { void e; }
                return;
            }
            localStorage.setItem(key, payload);
            lastSeen.current = payload;
            setConflict(false);
            setWriteErr(false);
        } catch (e) { setWriteErr(true); }
    }, [key]);
    // أول قراءة: بنثبت البصمة على اللي في التخزين وقت الفتح
    useEffect(() => {
        try { lastSeen.current = localStorage.getItem(key) ?? ''; } catch (e) { void e; }
    }, [key]);
    // تاب تاني كتب: بنتبنى القيمة الجديدة بدل ما نفضل بحالة قديمة ونكتبها فوقه بعدين
    useEffect(() => {
        const onStorage = (event: StorageEvent) => {
            if (event.key !== key) return;
            lastSeen.current = event.newValue ?? '';
            try {
                const parsed = event.newValue ? JSON.parse(event.newValue) : initial;
                setValue(opts && opts.unpack && event.newValue ? (opts.unpack as (v: unknown) => unknown)(parsed) : parsed);
            } catch (e) { void e; }
        };
        window.addEventListener('storage', onStorage);
        return () => window.removeEventListener('storage', onStorage);
    }, [key, initial]);
    useEffect(() => {
        const h = () => flush();
        window.addEventListener('pagehide', h); window.addEventListener('beforeunload', h);
        document.addEventListener('visibilitychange', h);
        return () => { h(); window.removeEventListener('pagehide', h); window.removeEventListener('beforeunload', h); document.removeEventListener('visibilitychange', h); };
    }, [flush]);
    const set = useCallback((next: unknown) => {
        setValue(next);
        pending.current = { v: next };
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(flush, 600);
    }, [flush]);
    return [value, set, { ready: true, message: conflict ? 'فيه تاب تاني عدّل بعد ما فتحت الصفحة دي — عشان مانكتبش فوق شغله، تعديلك هنا مش محفوظ. اعمل ريفريش وكرّر التعديل.' : writeErr ? 'المتصفح رفض يحفظ على الجهاز (مساحة ممتلئة أو التخزين مقفول). آخر تغيير ظاهر على الشاشة بس ومش محفوظ — نزّل نسخة من المشروع قبل ما تقفل الصفحة.' : 'الشغل بيتحفظ على جهازك في المتصفح، ومحدش تاني بيشوفه.' }];
}

export function Group({ label, children }: { label: string; heading?: boolean; children?: React.ReactNode }) {
    return <div className="boq-group"><h2 className="boq-h2">{label}</h2>{children}</div>;
}
export function Paragraph({ children }: { children?: React.ReactNode }) { return <p className="boq-p">{children}</p>; }
export function Caption({ children }: { children?: React.ReactNode }) { return <p className="boq-caption">{children}</p>; }
export function Callout({ title, tone, children, more }: { title: string; tone?: string; children?: React.ReactNode; more?: boolean }) {
    const [open, setOpen] = useState(false);
    const warn = tone === 'warning';
    return <div className={`boq-callout is-${tone || 'note'}${more && !open ? ' is-clamped' : ''}`} role={warn ? 'alert' : undefined} aria-live={warn ? 'assertive' : undefined}>
        <strong>{title}</strong>
        <div>{children}</div>
        {more ? <button type="button" className="boq-callout-more" onClick={() => setOpen(!open)}>{open ? 'أقل' : 'التفاصيل'}</button> : null}
    </div>;
}
export function Closing({ children }: { children?: React.ReactNode }) { return <p className="boq-closing">{children}</p>; }
export function CopyButton({ text, label, variant }: { text: string; label: string; variant?: string }) {
    const [done, setDone] = useState(false);
    return <button type="button" className={`boq-btn${variant ? '' : ' is-primary'}`} onClick={() => {
        const fin = () => { setDone(true); setTimeout(() => setDone(false), 1500); };
        if (navigator.clipboard) navigator.clipboard.writeText(text).then(fin, fin); else fin();
    }}>{done ? 'اتنسخ ✓' : label}</button>;
}

// حالة على مستوى الجلسة (بتتمسح لما المتصفح يتقفل)
export function useSessionState(key: string, initial: boolean): [boolean, (value: boolean) => void] {
    const [value, setValue] = useState<boolean>(() => { try { return sessionStorage.getItem(key) === '1' ? true : initial; } catch (e) { return initial; } });
    const set = useCallback((next: boolean) => { setValue(next); try { if (next) sessionStorage.setItem(key, '1'); else sessionStorage.removeItem(key); } catch (e) { /* ignore */ } }, [key]);
    return [value, set];
}

// خانة رقم بتحتفظ بالنص محلياً وبتبعت القيمة بعد وقفة صغيرة، فمفيش إعادة رسم للتطبيق مع كل ضغطة
export function parseNumber(value: string): number | null {
    const t = String(value).replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x660)).replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x6F0)).replace(/\u066B/g, '.').replace(/\u066C/g, '').replace(/,/g, '.').trim();
    if (!/^-?\d*\.?\d+$/.test(t)) return null;
    return Number(t);
}
export function DNum({ value, onCommit, blankZero, ...rest }: { value: number; onCommit: (n: number) => void; blankZero?: boolean } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'>) {
    const show = (v: number) => (blankZero && !v ? '' : Number.isFinite(v) ? String(v) : '0');
    const [text, setText] = useState(show(value));
    const [msg, setMsg] = useState('');
    const focus = useRef(false);
    const timer = useRef<number>(0);
    const last = useRef(text);
    const lo = rest.min !== undefined ? Number(rest.min) : 0;
    const hi = rest.max !== undefined ? Number(rest.max) : 1e7;
    useEffect(() => { if (!focus.current) { setText(show(value)); last.current = show(value); } }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
    // D9: مفيش تصليح صامت — أي قيمة خارج المدى بترجع للقيمة القديمة مع رسالة واضحة
    const revert = (text: string) => { setMsg(text); setText(show(value)); last.current = show(value); };
    const send = (t: string, final: boolean) => {
        if (t.trim() === '') {
            if (blankZero) { setMsg(''); onCommit(0); return; }
            if (final) revert(`لازم تكتب رقم بين ${lo.toLocaleString('en')} و ${hi.toLocaleString('en')}. رجّعنا القيمة القديمة.`);
            return;
        }
        const n = parseNumber(t);
        if (n === null) { if (final) revert('اكتب رقم صحيح. رجّعنا القيمة القديمة.'); return; }
        if (n < lo || n > hi) {
            if (final) revert(`القيمة لازم تكون بين ${lo.toLocaleString('en')} و ${hi.toLocaleString('en')}. رجّعنا القيمة القديمة.`);
            return;
        }
        setMsg(''); onCommit(n);
    };
    const { min: _min, max: _max, ...inputProps } = rest; void _min; void _max;
    return <>
        <input {...inputProps} type="text" inputMode={rest.inputMode || 'decimal'} value={text}
            onFocus={(e) => { focus.current = true; rest.onFocus?.(e); }}
            onChange={(e) => { const t = e.target.value; setText(t); last.current = t; window.clearTimeout(timer.current); timer.current = window.setTimeout(() => send(t, false), 300); }}
            onBlur={(e) => { focus.current = false; window.clearTimeout(timer.current); if (last.current !== show(value) || msg) send(last.current, true); rest.onBlur?.(e); }} />
        {msg ? <small className="boq-fix" role="alert">{msg}</small> : null}
    </>;
}

/** مقبض سحب لتوسيع/تضييق عمود الاسم في الجداول. السحب بيقيس عرض الخلية الحقيقي، والدبل كليك بيرجّع العمود تلقائي. */
export function ColDrag({ onDrag, label, onCommit }: { onDrag: (width: number) => void; label: string; onCommit?: (width: number) => void }) {
    const start = useRef<{ x: number; w: number; dir: number } | null>(null);
    const frame = useRef(0);
    const pendingW = useRef(0);
    const emit = () => { frame.current = 0; onDrag(pendingW.current); };
    const stop = (commit: boolean) => {
        if (!start.current) return;
        start.current = null;
        if (frame.current) { window.cancelAnimationFrame(frame.current); frame.current = 0; onDrag(pendingW.current); }
        if (commit && onCommit) onCommit(pendingW.current);
    };
    return <span
        className="boq-coldrag"
        role="separator"
        aria-label={label}
        title="اسحب لتوسيع أو تضييق العمود، ودوس مرتين يرجّعه لحجمه الأصلي"
        onPointerDown={(event) => {
            event.preventDefault();
            const cell = event.currentTarget.parentElement;
            const w = cell ? Math.round(cell.getBoundingClientRect().width) : 240;
            // اتجاه السحب يتبع اتجاه الصفحة: RTL العمود على اليمين فيتوسّع بالسحب شمال، LTR العكس
            const dir = getComputedStyle(event.currentTarget).direction === 'ltr' ? 1 : -1;
            start.current = { x: event.clientX, w, dir };
            pendingW.current = w;
            try { event.currentTarget.setPointerCapture(event.pointerId); } catch (e) { void e; }
        }}
        onPointerMove={(event) => {
            if (!start.current) return;
            const max = Math.max(240, Math.min(900, Math.round(window.innerWidth * 0.62)));
            pendingW.current = Math.max(96, Math.min(max, start.current.w + start.current.dir * (event.clientX - start.current.x)));
            if (!frame.current) frame.current = window.requestAnimationFrame(emit);
        }}
        onPointerUp={() => stop(true)}
        onPointerCancel={() => stop(false)}
        onDoubleClick={() => { pendingW.current = 0; onDrag(0); if (onCommit) onCommit(0); }}
    />;
}

/** اختيار بند بالبحث بالاسم أو الكود — بدل تقليب قائمة طويلة */
export function ItemPick({ items, value, onChange, label, placeholder }: {
    items: { id: string; code: string; name: string; sec?: string }[];
    value: string;
    onChange: (id: string) => void;
    label: string;
    placeholder?: string;
}) {
    const [q, setQ] = useState('');
    const [open, setOpen] = useState(false);
    const chosen = items.find((it) => it.id === value) || items[0];
    const needle = q.trim();
    const list = (needle ? items.filter((it) => it.name.includes(needle) || it.code.includes(needle) || (it.sec || '').includes(needle)) : items).slice(0, 40);
    const total = needle ? items.filter((it) => it.name.includes(needle) || it.code.includes(needle) || (it.sec || '').includes(needle)).length : items.length;
    return <div className="boq-pick">
        <span className="boq-pick-label">{label}</span>
        <button type="button" className="boq-pick-cur" aria-expanded={open} onClick={() => setOpen(!open)}>
            <b>{chosen ? `${chosen.code ? `${chosen.code} · ` : ''}${chosen.name}` : 'اختار بند'}</b>
            <em>{open ? 'اقفل' : 'غيّر'}</em>
        </button>
        {open ? <div className="boq-pick-panel">
            <input className="boq-input" autoFocus value={q} onChange={(event) => setQ(event.target.value)} placeholder={placeholder || 'ابحث بالاسم أو الكود…'} aria-label={label} />
            <p className="boq-pick-count">{total ? `${arBand(total)}${needle ? ' مطابقة' : ''}${total > list.length ? ` · معروض ${list.length}` : ''}` : 'مفيش بند بالاسم أو الكود ده.'}</p>
            <div className="boq-pick-list" role="listbox" aria-label={label}>
                {list.map((it) => <button key={it.id} type="button" role="option" aria-selected={it.id === value} className={`boq-pick-opt${it.id === value ? ' is-on' : ''}`} onClick={() => { onChange(it.id); setOpen(false); setQ(''); }}>
                    <b>{it.code ? `${it.code} · ` : ''}{it.name}</b>
                    {it.sec ? <small>{it.sec}</small> : null}
                </button>)}
            </div>
        </div> : null}
    </div>;
}

/** شريط تقدم أنيق لأي شغل تلقائي: الكلمة جنبها بار لطيف، ولو مفيش دفعات بيتحرك جيئة وذهاب. */
export function AiBar({ label, prog, onCancel }: { label: string; prog: { done: number; total: number } | null; onCancel?: () => void }) {
    const pct = prog && prog.total ? Math.round((prog.done / prog.total) * 100) : 0;
    return <div className="boq-aibar" role="status">
        <span className="boq-aibar-label">{label}</span>
        <span className={`boq-aibar-track${prog ? '' : ' is-indet'}`}><i style={prog ? { width: `${pct}%` } : undefined} /></span>
        {prog ? <span className="boq-aibar-pct">{pct}%</span> : null}
        {onCancel ? <button type="button" className="boq-btn is-quiet" onClick={onCancel}>إلغاء</button> : null}
    </div>;
}
