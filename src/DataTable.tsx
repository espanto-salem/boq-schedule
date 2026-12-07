import React, { useState } from 'react';
import { useLocalState } from './ui';

// جدول واحد لكل جداول التطبيق: عروض أعمدة صريحة (colgroup + table-layout: fixed)،
// عمود أول ثابت مع السكرول، خلية نص سطر واحد + ellipsis + title، وزرار «الأعمدة»
// بيحفظ اختيار المستخدم لكل جدول ولكل مشروع.
export interface DCol<T> {
    k: string;
    label: string;
    w?: number;        // عرض صريح بالبكسل
    minW?: number;     // لو العمود مرن (بدون w) ده الحد الأدنى
    align?: 'start' | 'center' | 'end';
    title?: (row: T, i: number) => string;
    render: (row: T, i: number) => React.ReactNode;
}

export interface DataTableProps<T> {
    id: string;                 // اسم الجدول (لحفظ تفضيلات الأعمدة)
    projectKey: string;
    cols: DCol<T>[];
    rows: T[];
    rowKey: (row: T, i: number) => string;
    stickyFirst?: boolean;
    headH?: number;
    empty?: React.ReactNode;
    className?: string;
}

export function DataTable<T>({ id, projectKey, cols, rows, rowKey, stickyFirst = true, headH = 36, empty, className }: DataTableProps<T>) {
    const [hidRaw, setHid] = useLocalState(`boq.cols.${id}.${projectKey}`, []);
    const hid = Array.isArray(hidRaw) ? (hidRaw as string[]) : [];
    const [open, setOpen] = useState(false);
    const shown = cols.filter((c) => !hid.includes(c.k));
    const toggle = (k: string) => {
        const now = hid.includes(k);
        if (!now && shown.length <= 1) return; // لازم يفضل عمود واحد ظاهر
        setHid(now ? hid.filter((x) => x !== k) : hid.concat([k]));
    };
    return <div className={`boq-dt${className ? ` ${className}` : ''}`}>
        {cols.length > 2 ? <div className="boq-dt-bar">
            <button type="button" className="boq-btn is-quiet" aria-expanded={open} aria-label="الأعمدة" title="الأعمدة: إظهار/إخفاء أعمدة الجدول" onClick={() => setOpen(!open)}>▦ الأعمدة</button>
            {open ? <div className="boq-dt-panel" role="menu" aria-label="أعمدة الجدول">
                {cols.map((c) => <label key={c.k} className="boq-dt-opt" title={c.label}>
                    <input type="checkbox" checked={!hid.includes(c.k)} onChange={() => toggle(c.k)} />
                    <span>{c.label}</span>
                </label>)}
            </div> : null}
        </div> : null}
        <div className="boq-dt-scroll">
            <table className={`boq-dt-table${stickyFirst ? ' is-sticky' : ''}`} style={{ ['--boq-dt-head' as string]: `${headH}px` }}>
                <colgroup>{shown.map((c) => <col key={c.k} style={c.w ? { width: `${c.w}px` } : undefined} />)}</colgroup>
                <thead><tr>{shown.map((c, ci) => <th key={c.k} className={`${c.align ? `is-${c.align}` : ''}${stickyFirst && ci === 0 ? ' is-sticky' : ''}`} title={c.label}>{c.label}</th>)}</tr></thead>
                <tbody>
                    {rows.length === 0 ? <tr><td className="boq-dt-empty" colSpan={shown.length}>{empty || 'مفيش صفوف.'}</td></tr>
                        : rows.map((row, i) => <tr key={rowKey(row, i)}>{shown.map((c, ci) => {
                            const tip = c.title ? c.title(row, i) : undefined;
                            return <td key={c.k} className={`${c.align ? `is-${c.align}` : ''}${stickyFirst && ci === 0 ? ' is-sticky' : ''}`} title={tip}>{c.render(row, i)}</td>;
                        })}</tr>)}
                </tbody>
            </table>
        </div>
    </div>;
}

export default DataTable;
