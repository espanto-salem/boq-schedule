import React, { useCallback, useEffect, useRef, useState } from 'react';

export function useLocalState(key: string, initial: unknown): [unknown, (value: unknown) => void, { ready: boolean; message?: string }] {
    const [value, setValue] = useState<unknown>(() => {
        try {
            const raw = localStorage.getItem(key);
            return raw ? JSON.parse(raw) : initial;
        } catch (e) { return initial; }
    });
    const pending = useRef<{ v: unknown } | null>(null);
    const timer = useRef<number>(0);
    const flush = useCallback(() => {
        if (!pending.current) return;
        const v = pending.current.v; pending.current = null; window.clearTimeout(timer.current);
        try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) { /* ignore */ }
    }, [key]);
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
    return [value, set, { ready: true, message: 'الشغل بيتحفظ على جهازك في المتصفح، ومحدش تاني بيشوفه.' }];
}

export function Group({ label, children }: { label: string; heading?: boolean; children?: React.ReactNode }) {
    return <div className="boq-group"><h2 className="boq-h2">{label}</h2>{children}</div>;
}
export function Paragraph({ children }: { children?: React.ReactNode }) { return <p className="boq-p">{children}</p>; }
export function Caption({ children }: { children?: React.ReactNode }) { return <p className="boq-caption">{children}</p>; }
export function Callout({ title, tone, children }: { title: string; tone?: string; children?: React.ReactNode }) {
    return <div className={`boq-callout is-${tone || 'note'}`}><strong>{title}</strong><div>{children}</div></div>;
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
    const send = (t: string, final: boolean) => {
        if (t.trim() === '') { setMsg(''); onCommit(lo > 0 ? lo : 0); return; }
        const n = parseNumber(t);
        if (n === null) { if (final) { setMsg('اكتب رقم صحيح'); setText(show(value)); last.current = show(value); } return; }
        if (n < lo) { setMsg(lo === 0 ? 'الرقم السالب مش مسموح، اتظبط على صفر' : `أقل قيمة ${lo}`); if (final) { setText(String(lo)); last.current = String(lo); } onCommit(lo); return; }
        if (n > hi) { setMsg(`أكبر قيمة مسموحة ${hi.toLocaleString('en')}، اتظبط عليها`); if (final) { setText(String(hi)); last.current = String(hi); } onCommit(hi); return; }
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
