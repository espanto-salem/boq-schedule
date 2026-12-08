import React, { useEffect, useState } from 'react';
import { humanCode } from './human';
import { ADMIN_UID, listBlocked, listMetaUsers, listPremium, setBlocked, setPremiumPlan, loadPremiumValue, premiumDoc, premiumActive, premiumDaysLeft, PLAN_LABEL, wipeUserData, fetchRemote, deleteRemote, type User, type PremiumPlan } from './cloud';

declare const __BUILD__: string;
import { Caption, Group } from './ui';

interface MetaRow { email?: string; verified?: boolean; lastSeen?: number; projects?: number; names?: string }

// D-24 (خصوصية): البريد الكامل مايتعرضش في القايمة — أول حرف + •••@الدومين، وزرار «إظهار» للمالك
const maskEmail = (email: string) => {
    const at = email.indexOf('@');
    if (at < 1) return '•••';
    return `${email.slice(0, 1)}•••${email.slice(at)}`;
};

const fmtDay = (ts?: number) => {
    if (!ts) return '-';
    const d = new Date(ts);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${pad(d.getFullYear())} · ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

// لوحة الإدارة: متاحة لحساب مالك الموقع بس، والصلاحية متفرضة كمان من قواعد قاعدة البيانات نفسها
export function AdminPanel({ user }: { user: User }) {
    const [rows, setRows] = useState<Record<string, MetaRow> | null>(null);
    const [blocked, setBlockedSet] = useState<Record<string, boolean>>({});
    const [prem, setPremSet] = useState<Record<string, unknown>>({});
    // الخطة اللي التفعيل الجاي هياخدها — كل تفعيل بيسجل مدة وتاريخ انتهاء
    const [plan, setPlan] = useState<PremiumPlan>('monthly');
    // تاريخ انتهاء مخصص (اختياري): لترحيل مشترك قديم أو لتجربة مسار الانتهاء
    const [until, setUntil] = useState('');
    const [err, setErr] = useState('');
    const [actMsg, setActMsg] = useState('');
    const [busy, setBusy] = useState('');
    const [pid, setPid] = useState('');
    const [ver, setVer] = useState('');
    const [shownMail, setShownMail] = useState<Record<string, boolean>>({});
    const bundleVer = typeof __BUILD__ !== 'undefined' ? __BUILD__ : 'dev';
    useEffect(() => {
        let on = true;
        listMetaUsers(user)
            .then((r) => { if (on) setRows(r); })
            .catch((e) => { if (on) setErr(`مقدرتش أقرا بيانات المتابعة: ${humanCode(String((e as Error).message || e))}`); });
        listBlocked(user).then((b) => { if (on) setBlockedSet(b); }).catch(() => undefined);
        listPremium(user).then((p) => { if (on) setPremSet(p); }).catch(() => undefined);
        fetch('/version.json?t=' + Date.now(), { cache: 'no-store' }).then((r) => r.json()).then((j: { v?: string }) => { if (on && j.v) setVer(j.v); }).catch(() => undefined);
        return () => { on = false; };
    }, []);
    const explain = (e: unknown) => `العملية ماتمّتش: ${humanCode(String((e as Error).message || e))}. لو الرسالة عن صلاحية، يبقى قواعد قاعدة البيانات محتاجة تسمح لحساب المالك بالكتابة على boq/blocked وبيانات المستخدمين — تتظبط من Firebase Console ← Realtime Database ← Rules.`;
    const blockUser = async (uid: string, email: string, on: boolean) => {
        if (on && !window.confirm(`حظر ${email}؟ هيتوقف عنه الحفظ والمزامنة السحابية من التطبيق (شغله المحلي على جهازه مش بيتأثر).`)) return;
        setBusy(uid); setActMsg('');
        try {
            await setBlocked(user, uid, on);
            setBlockedSet((b) => { const n = { ...b }; if (on) n[uid] = true; else delete n[uid]; return n; });
            setActMsg(on ? `اتحظر ${email}: المزامنة السحابية متوقفة عنه.` : `اتفك حظر ${email}.`);
        } catch (e) { setActMsg(explain(e)); } finally { setBusy(''); }
    };
    const premiumUser = async (uid: string, email: string, act: PremiumPlan | null, extend: boolean) => {
        const label = act ? PLAN_LABEL[act] : '';
        if (act && !window.confirm(`${extend ? 'تمديد' : 'تفعيل'} بريميوم ${label} لـ ${email}؟ هيتسجل تاريخ انتهاء.`)) return;
        if (!act && !window.confirm(`إلغاء بريميوم ${email}؟ هيرجع لحالة ما بعد التجربة (الميزات مقفولة وبياناته مقروءة).`)) return;
        setBusy(uid); setActMsg('');
        try {
            await setPremiumPlan(user, uid, act, extend, extend ? undefined : (until || undefined));
            const v = await loadPremiumValue(user, uid).catch(() => null);
            setPremSet((p) => ({ ...p, [uid]: v }));
            const d = premiumDoc(v);
            setActMsg(act ? `اتفعّل بريميوم ${email} — ${label}${d ? `، بينتهي ${new Date(d.expiresAt).toLocaleDateString('ar-EG')}` : ''}.` : `اتلغى بريميوم ${email} — رجع لحالة ما بعد التجربة.`);
        } catch (e) { setActMsg(explain(e)); } finally { setBusy(''); }
    };
    const wipeUser = async (uid: string, email: string) => {
        if (!window.confirm(`مسح بيانات ${email} نهائياً؟ هيتمسح كل مشاريعه السحابية وفهرسه وسجل متابعته من قاعدة البيانات، ومفيش تراجع. حساب الدخول نفسه بيتمسح من Firebase Console ← Authentication.`)) return;
        if (!window.confirm('تأكيد أخير: كل المشاريع السحابية للمستخدم ده هتتمسح فعلاً. تكمّل؟')) return;
        setBusy(uid); setActMsg('');
        try {
            await wipeUserData(user, uid);
            setRows((r) => { if (!r) return r; const n = { ...r }; delete n[uid]; return n; });
            setBlockedSet((b) => { const n = { ...b }; delete n[uid]; return n; });
            setPremSet((p) => { const n = { ...p }; delete n[uid]; return n; });
            setActMsg(`اتمسحت بيانات ${email} من قاعدة البيانات. لو عايز تمسح حساب دخوله كمان: Firebase Console ← Authentication ← Users ← ⋮ ← Delete.`);
        } catch (e) { setActMsg(explain(e)); } finally { setBusy(''); }
    };
    if (user.uid !== ADMIN_UID) return null;
    const list = rows ? Object.entries(rows).sort((a, b) => (b[1].lastSeen || 0) - (a[1].lastSeen || 0)) : [];
    // مسح مشروع سحابي بالمعرّف: حساب المالك مسموح له بالقواعد يمسح أي مستند مشروع، ودي الطريق لتنضيف الصفوف القديمة
    const delProject = async () => {
        const id = pid.trim();
        if (!id) { setActMsg('اكتب معرّف المشروع الأول.'); return; }
        setBusy('del'); setActMsg('');
        try {
            const before = await fetchRemote(id).catch(() => null);
            const res = await deleteRemote(id, user);
            const after = await fetchRemote(id).catch(() => null);
            const label = (before && before.name) || id;
            if (after) setActMsg(`المشروع «${id}» لسه موجود بعد المحاولة — المسح فشل (${res.project}).`);
            else if (res.project === 'ok') setActMsg(`اتمسح «${label}» (المعرّف: ${id}) من السحابة نهائي.`);
            else setActMsg(`فشل مسح المعرّف «${id}» (${res.project})، والفهرس ما اتشالش.`);
        } catch (e) {
            setActMsg(`فشل حذف المعرّف «${id}»: ${humanCode(String((e as Error).message || e))}`);
        } finally { setBusy(''); }
    };
    const totalProjects = list.reduce((s, [, r]) => s + (r.projects || 0), 0);
    return <>
        <section className="boq-sec">
            <Group label="لوحة الإدارة">
                <Caption>متابعة الحسابات والنشاط على الموقع — متاحة لحساب مالك الموقع بس.</Caption>
                <div className="boq-kpis">
                    <div className="boq-kpi"><span className="boq-kpi-label">حسابات استخدمت السحابة</span><b className="boq-kpi-value">{rows ? list.length : '…'}</b></div>
                    <div className="boq-kpi"><span className="boq-kpi-label">مشاريع سحابية</span><b className="boq-kpi-value">{rows ? totalProjects : '…'}</b></div>
                    <div className="boq-kpi"><span className="boq-kpi-label">نسخة التطبيق عندك</span><b className="boq-kpi-value" style={{ fontSize: 14, lineHeight: 1.4, direction: 'ltr', display: 'inline-block', wordBreak: 'break-all' }}>{bundleVer}{ver && ver !== bundleVer ? ` (أحدث: ${ver})` : ''}</b></div>
                </div>
                {err ? <p className="boq-note">{err}</p> : null}
                {rows && !list.length ? <p className="boq-note">لسه مفيش حسابات استخدمت التزامن السحابي.</p> : null}
                {actMsg ? <p className="boq-export-msg is-ok" role="status">{actMsg}</p> : null}
                {list.length ? <div className="boq-table-wrap"><table className="boq-table is-admin"><thead><tr><th>البريد الإلكتروني</th><th>موثّق</th><th>آخر نشاط</th><th>مشاريع</th><th>أسماء المشاريع</th><th>بريميوم</th><th>الحالة</th><th>إجراءات</th></tr></thead>
                    <tbody>{list.map(([uid, r]) => <tr key={uid}><td className="is-email" dir="ltr">{r.email ? (shownMail[uid] ? <>{r.email}{' '}<button type="button" className="boq-btn is-quiet" onClick={() => setShownMail((m) => ({ ...m, [uid]: false }))}>إخفاء</button></> : <>{maskEmail(r.email)}{' '}<button type="button" className="boq-btn is-quiet" aria-label="إظهار البريد الكامل" onClick={() => setShownMail((m) => ({ ...m, [uid]: true }))}>إظهار</button></>) : '-'}</td><td>{r.verified ? 'أيوه' : 'لأ'}</td><td className="is-last" dir="ltr">{fmtDay(r.lastSeen)}</td><td>{r.projects ?? 0}</td><td className="is-names"><span className="is-names-in">{r.names || '-'}</span></td><td className="is-prem">{uid === ADMIN_UID ? <b className="boq-cmdok">المالك ✓</b> : (() => {
                            const v = prem[uid];
                            if (!premiumActive(v)) return 'مجاني';
                            const d = premiumDoc(v);
                            const left = premiumDaysLeft(v);
                            return <b className="boq-cmdok">{d ? `بريميوم ✓ · باقي ${left} يوم` : 'بريميوم ✓'}<small dir="ltr">{d ? new Date(d.expiresAt).toLocaleDateString('ar-EG') : 'بلا تاريخ انتهاء'}</small></b>;
                        })()}</td><td className="is-status">{blocked[uid] ? 'محظور' : 'شغال'}</td><td><div className="boq-tools" style={{ flexWrap: 'wrap' }}>
                        {uid === ADMIN_UID ? null : <>
                            <button type="button" className="boq-btn is-quiet" disabled={busy === uid} onClick={() => void premiumUser(uid, r.email || uid, plan, false)}>{premiumActive(prem[uid]) ? 'غيّر الخطة' : 'فعّل بريميوم'}</button>
                            {premiumActive(prem[uid]) ? <button type="button" className="boq-btn is-quiet" disabled={busy === uid} onClick={() => void premiumUser(uid, r.email || uid, plan, true)}>مدّد</button> : null}
                            {premiumActive(prem[uid]) ? <button type="button" className="boq-btn is-quiet" disabled={busy === uid} onClick={() => void premiumUser(uid, r.email || uid, null, false)}>ألغِ</button> : null}
                        </>}
                        <button type="button" className="boq-btn is-quiet" disabled={busy === uid} onClick={() => void blockUser(uid, r.email || uid, !blocked[uid])}>{blocked[uid] ? 'فك الحظر' : 'احظر'}</button>
                        <button type="button" className="boq-btn is-quiet" disabled={busy === uid} onClick={() => void wipeUser(uid, r.email || uid)}>امسح بياناته</button>
                    </div></td></tr>)}</tbody></table></div> : null}
                <div className="boq-field">
                    <span>مسح مشروع سحابي بالمعرّف (لحساب المالك بس)</span>
                    <div className="boq-tools">
                        <input className="boq-input" dir="ltr" placeholder="مثال: ilc0tbi6fduv" value={pid} onChange={(e) => setPid(e.target.value)} aria-label="معرّف المشروع السحابي" />
                        <button type="button" className="boq-btn is-danger" disabled={busy === 'del' || !pid.trim()} onClick={() => void delProject()}>{busy === 'del' ? 'بيمسح…' : 'امسح المشروع'}</button>
                    </div>
                    <em>بيمسح مستند المشروع وفهرسه نهائيًا، وبيتأكد بعد المسح إنه راح فعلًا. النسخ المحلية على الأجهزة مش بتتأثر.</em>
                </div>
                <div className="boq-field">
                    <span>الخطة عند التفعيل</span>
                    <div className="boq-tools">
                        <select className="boq-input" value={plan} onChange={(e) => setPlan(e.target.value === 'yearly' ? 'yearly' : 'monthly')} aria-label="خطة بريميوم">
                            <option value="monthly">شهري · 30 يوم — 299 ج.م</option>
                            <option value="yearly">سنوي · 365 يوم — 2,400 ج.م</option>
                        </select>
                    </div>
                    <em>كل تفعيل بيسجل الخطة وتاريخ البداية وتاريخ الانتهاء. «مدّد» بيضيف المدة على آخر تاريخ انتهاء لو الحساب لسه نشط. عند الانتهاء الحساب بيرجع لحالة ما بعد التجربة: الميزات مقفولة والبيانات مقروءة.</em>
                    <span>تاريخ انتهاء مخصص (اختياري)</span>
                    <div className="boq-tools">
                        <input className="boq-input" type="date" dir="ltr" value={until} onChange={(e) => setUntil(e.target.value)} aria-label="تاريخ انتهاء مخصص للاشتراك" />
                        {until ? <button type="button" className="boq-btn is-quiet" onClick={() => setUntil('')}>امسح التاريخ</button> : null}
                    </div>
                    <em>لو حطيت تاريخ، التفعيل الجاي بينتهي فيه بالظبط (مفيد لترحيل مشترك قديم، أو لاختبار إن الحساب بيرجع لحالة ما بعد التجربة بعد الانتهاء). «مدّد» بيتجاهله.</em>
                </div>
                <Caption>«فعّل بريميوم» بيسجّل الاشتراك بمدة (30 يوم للشهري، 365 للسنوي) بعد تأكيد الدفع على واتساب. «ألغِ» بيرجّع الحساب فورًا لحالة ما بعد التجربة.</Caption>
                <Caption>الحظر من هنا بيوقف الحفظ والمزامنة السحابية للحساب من التطبيق نفسه (شغله المحلي على جهازه مش بيتأثر). «امسح بياناته» بيمسح مشاريعه السحابية وفهرسه نهائياً من قاعدة البيانات. تعطيل أو مسح حساب الدخول نفسه مش متاح من أي تطبيق ويب في النسخة المجانية — بيتم من Firebase Console ← Authentication ← Users (مجاني برضه): من هناك تقدر تعطّل الحساب (Disable) أو تمسحه (Delete).</Caption>
                <Caption>القائمة دي بتعرض الحسابات اللي استخدمت التزامن السحابي بس. السجل الكامل للحسابات (بما فيها اللي مش سحابي) موجود في لوحة تحكم Firebase — قسم Authentication. كلمات السر مش موجودة هنا ولا في أي حتة تقدر تشوفها: متخزنة مشفّرة عند Google، والاسترجاع بيتم بلينك على إيميل المستخدم نفسه.</Caption>
            </Group>
        </section>
    </>;
}
