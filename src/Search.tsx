// بحث سريع (Ctrl + K): مشاريع المكتبة + بنود المشروع الحالي. تنقّل بالكيبورد.
import React, { useEffect, useMemo, useRef, useState } from 'react';

export type SearchProject = { id: string; name: string };
export type SearchItem = { id: string; code?: string; name: string; sec?: string };

type Props = {
    open: boolean;
    onClose: () => void;
    projects: SearchProject[];
    items: SearchItem[];
    onPickProject: (id: string) => void;
    onPickItem: (id: string) => void;
};

type Row = { kind: 'project' | 'item'; id: string; label: string; meta: string };

export default function Search({ open, onClose, projects, items, onPickProject, onPickItem }: Props) {
    const [q, setQ] = useState('');
    const [idx, setIdx] = useState(0);
    const inputRef = useRef<HTMLInputElement | null>(null);

    useEffect(() => { if (open) { setQ(''); setIdx(0); const t = setTimeout(() => inputRef.current?.focus(), 30); return () => clearTimeout(t); } return undefined; }, [open]);

    const rows = useMemo<Row[]>(() => {
        const needle = q.trim().toLowerCase();
        const proj: Row[] = projects
            .filter((p) => !needle || p.name.toLowerCase().includes(needle))
            .slice(0, 6)
            .map((p) => ({ kind: 'project', id: p.id, label: p.name, meta: 'مشروع' }));
        const its: Row[] = needle
            ? items
                .filter((it) => `${it.name} ${it.code || ''} ${it.sec || ''}`.toLowerCase().includes(needle))
                .slice(0, 30)
                .map((it) => ({ kind: 'item', id: it.id, label: `${it.code ? `${it.code} · ` : ''}${it.name}`, meta: it.sec || 'بند' }))
            : [];
        return proj.concat(its);
    }, [q, projects, items]);

    useEffect(() => { setIdx(0); }, [q]);

    if (!open) return null;

    const pick = (row: Row) => {
        if (row.kind === 'project') onPickProject(row.id); else onPickItem(row.id);
        onClose();
    };

    const onKey = (e: React.KeyboardEvent) => {
        if (e.key === 'Escape') { e.preventDefault(); onClose(); return; }
        if (e.key === 'ArrowDown') { e.preventDefault(); setIdx((i) => Math.min(rows.length - 1, i + 1)); return; }
        if (e.key === 'ArrowUp') { e.preventDefault(); setIdx((i) => Math.max(0, i - 1)); return; }
        if (e.key === 'Enter' && rows[idx]) { e.preventDefault(); pick(rows[idx]); }
    };

    return <div className="gd-cmd-back" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
        <div className="gd-cmd" role="dialog" aria-modal="true" aria-label="بحث سريع">
            <div className="gd-cmd-in">
                <span aria-hidden>⌕</span>
                <input ref={inputRef} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onKey}
                    placeholder="ابحث عن مشروع أو بند…" aria-label="ابحث عن مشروع أو بند" />
                <span className="gd-kbd">Esc</span>
            </div>
            {rows.length ? <ul className="gd-cmd-list" role="listbox">
                {rows.map((row, i) => <li key={`${row.kind}-${row.id}`} role="option" aria-selected={i === idx}>
                    <button type="button" className={`gd-cmd-item${i === idx ? ' is-on' : ''}`}
                        onMouseEnter={() => setIdx(i)} onClick={() => pick(row)}>
                        <i aria-hidden>{row.kind === 'project' ? '▤' : '☰'}</i>
                        <span>{row.label}</span>
                        <small>{row.meta}</small>
                    </button>
                </li>)}
            </ul> : <p className="gd-cmd-empty">{q.trim() ? 'مفيش نتائج مطابقة.' : 'اكتب اسم مشروع أو بند.'}</p>}
            <div className="gd-cmd-foot"><span>↑↓ للتنقل</span><span>Enter للفتح</span><span>Esc للإغلاق</span></div>
        </div>
    </div>;
}
