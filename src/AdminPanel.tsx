import React, { useEffect, useState } from 'react';
import { ADMIN_UID, listMetaUsers, type User } from './cloud';
import { Caption, Group } from './ui';

interface MetaRow { email?: string; verified?: boolean; lastSeen?: number; projects?: number; names?: string }

const fmtDay = (ts?: number) => {
    if (!ts) return '-';
    const d = new Date(ts);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

// لوحة الإدارة: متاحة لحساب مالك الموقع بس، والصلاحية متفرضة كمان من قواعد قاعدة البيانات نفسها
export function AdminPanel({ user }: { user: User }) {
    const [rows, setRows] = useState<Record<string, MetaRow> | null>(null);
    const [err, setErr] = useState('');
    const [ver, setVer] = useState('');
    useEffect(() => {
        let on = true;
        listMetaUsers()
            .then((r) => { if (on) setRows(r); })
            .catch((e) => { if (on) setErr(`مقدرتش أقرا بيانات المتابعة: ${String((e as Error).message || e).slice(0, 120)}`); });
        fetch('/version.json?t=' + Date.now(), { cache: 'no-store' }).then((r) => r.json()).then((j: { v?: string }) => { if (on && j.v) setVer(j.v); }).catch(() => undefined);
        return () => { on = false; };
    }, []);
    if (user.uid !== ADMIN_UID) return null;
    const list = rows ? Object.entries(rows).sort((a, b) => (b[1].lastSeen || 0) - (a[1].lastSeen || 0)) : [];
    const totalProjects = list.reduce((s, [, r]) => s + (r.projects || 0), 0);
    return <>
        <section className="boq-sec">
            <Group label="لوحة الإدارة">
                <Caption>متابعة الحسابات والنشاط على الموقع — متاحة لحساب مالك الموقع بس.</Caption>
                <div className="boq-kpis">
                    <div className="boq-kpi"><span className="boq-kpi-label">حسابات استخدمت السحابة</span><b className="boq-kpi-value">{rows ? list.length : '…'}</b></div>
                    <div className="boq-kpi"><span className="boq-kpi-label">مشاريع سحابية</span><b className="boq-kpi-value">{rows ? totalProjects : '…'}</b></div>
                    <div className="boq-kpi"><span className="boq-kpi-label">نسخة التطبيق</span><b className="boq-kpi-value" style={{ fontSize: 14, lineHeight: 1.4, direction: 'ltr', display: 'inline-block', wordBreak: 'break-all' }}>{ver || '…'}</b></div>
                </div>
                {err ? <p className="boq-note">{err}</p> : null}
                {rows && !list.length ? <p className="boq-note">لسه مفيش حسابات استخدمت التزامن السحابي.</p> : null}
                {list.length ? <div className="boq-table-wrap"><table className="boq-table"><thead><tr><th>الإيميل</th><th>موثّق</th><th>آخر نشاط</th><th>مشاريع</th><th>أسماء المشاريع</th></tr></thead>
                    <tbody>{list.map(([uid, r]) => <tr key={uid}><td dir="ltr">{r.email || '-'}</td><td>{r.verified ? 'أيوه' : 'لأ'}</td><td>{fmtDay(r.lastSeen)}</td><td>{r.projects ?? 0}</td><td>{r.names || '-'}</td></tr>)}</tbody></table></div> : null}
                <Caption>القائمة دي بتعرض الحسابات اللي استخدمت التزامن السحابي بس. السجل الكامل للحسابات (بما فيها اللي مش سحابي) موجود في لوحة تحكم Firebase — قسم Authentication. الباسوردات مش موجودة هنا ولا في أي حتة تقدر تشوفها: متخزنة مشفّرة عند Google، والاسترجاع بيتم بلينك على إيميل المستخدم نفسه.</Caption>
            </Group>
        </section>
    </>;
}
