import { useMemo, useState } from 'react';
import { automaticLinkNote, compute, linkStatus, linkStatusLabel, linkSourceLabel, isDemoLink, pendingDecisions, unlinkedItems, wouldCycle, arRel } from './boq';
import type { FeedbackEntry, Item, LinkType, Pred, Project } from './boq';
import { AI_NO_CONSENT_MSG, aiAuditRelations, ensureAiConsent, type AuditResult } from './ai';
import { ask } from './ask';
import { ruleById, CORPUS_TOTALS, STAGE_RULES } from './kb';
import { KB_TOTALS } from './linkkb';
import { auditLinks } from './logic';

// شاشة مراجعة العلاقات (م2): كل علاقة ليها سبب ومرجع قاعدة وثقة، والمهندس يعتمد أو يعدّل أو يرفض، وكل قرار بينسجل في سجل الملاحظات
const TYPES: LinkType[] = ['FS', 'SS', 'FF', 'SF'];
const SRC_LABEL: Record<string, string> = { file: 'من الملف', kb: 'قاعدة التسلسل', rules: 'قواعد المرحلة', ai: 'مدقق النظام', user: 'المهندس', demo: 'بيانات تجريبية' };
const CONF_LABEL: Record<string, string> = { high: 'ثقة عالية', med: 'ثقة متوسطة', low: 'ثقة منخفضة' };
const ACTION_LABEL: Record<FeedbackEntry['action'], string> = { accept: 'اعتمد', reject: 'رفض', modify: 'عدّل' };

// مصدر الاقتراح في سطر صغير جنب العلاقة نفسها: القاعدة اللي جاية منها ووزن مصدرها.
// الاقتراحات المبنية على إحصاء المشاريع المنفذة بتظهر بعدد المشاريع والأنشطة بدل رقم القاعدة.
const STATUS_AR: Record<string, string> = { verified: 'موثقة', 'expert-reviewed': 'راجعها خبير', general: 'معرفة عامة', unverified: 'غير موثقة' };
// مراجع قديمة قصيرة (STAGE) مش معرفات قواعد كاملة — عائلة قواعد المراحل كلها من مصدر واحد فالنسبة آمنة.
function legacySrc(ref: string) {
    if (ref === 'STAGE' && STAGE_RULES.length) return STAGE_RULES[0].src;
    return null;
}
function sourceLine(ref?: string): string {
    if (!ref) return '';
    // مراجع المقترحات الجديدة: قاعدة التسلسل المشحونة، وجسر الأقسام — لازم يبان مصدر لكل صف
    if (ref === 'RANK') return `قاعدة التسلسل: ${KB_TOTALS.pairs} نمط من ${KB_TOTALS.projects} مشروع منفذ`;
    if (ref === 'XSEC') return 'تسلسل الأقسام في المقايسة (ترتيب البنود في المستند)';
    if (ref === 'SEQ') return `من قاعدة التسلسل: ${KB_TOTALS.pairs} نمط من ${KB_TOTALS.projects} مشروع منفذ · ${KB_TOTALS.activities.toLocaleString('en-US')} نشاط`;
    const r = ruleById(ref);
    const src = r ? r.src : legacySrc(ref);
    if (!src) return '';
    if (r && /^CORP-/.test(r.id)) return `من ${CORPUS_TOTALS.projects} مشروع منفذ · ${CORPUS_TOTALS.activities.toLocaleString('en-US')} نشاط`;
    const t = src.ref.length > 70 ? src.ref.slice(0, 70).replace(/\s+\S*$/, '') + '…' : src.ref;
    return `${t} — ${STATUS_AR[src.status] || src.status}`;
}

interface RelRow { item: Item; pred: Pred; predItem?: Item }

// اسم البند في كروت المراجعة مختصر عشان الكارت يفضل مقروء، والاسم الكامل في التلميح
const short = (s: string, n = 90) => (s.length <= n ? s : s.slice(0, n).replace(/\s+\S*$/, '') + '…');

export function ReviewPanel(props: { project: Project; onChange: (p: Project) => void; initialAudit?: AuditResult | null; startClipped?: Set<string> }) {
    const { project } = props;
    const [filter, setFilter] = useState<'proposed' | 'accepted' | 'file' | 'demo' | 'all'>('all');
    const [audit, setAudit] = useState<AuditResult | null>(props.initialAudit ?? null);
    const [auditBusy, setAuditBusy] = useState(false);
    const [auditErr, setAuditErr] = useState('');
    const [note, setNote] = useState('');
    const [qIdx, setQIdx] = useState(0);
    const byId = useMemo(() => new Map(project.items.map((it) => [it.id, it])), [project.items]);
    const rows = useMemo(() => {
        const out: RelRow[] = [];
        project.items.forEach((item) => { if (item.id.startsWith('__')) return; (item.preds || []).forEach((pred) => { if (!pred.id.startsWith('__')) out.push({ item, pred, predItem: byId.get(pred.id) }); }); });
        return out;
    }, [project.items, byId]);
    // الرابط الجاي من الملف أو من المهندس مالوش status — ده رابط حقيقي معتمد، مش مقترح
    // الرابط الجاي من الملف مالوش status: ده مش «معتمد منك» — بنسميه «من الملف» ونحسبه لوحده
    // اقتراح لنفس الرابط الموجود أصلًا من الملف = تأكيد مش قرار: الرابط شغال في الجدول بالفعل
    const dupOfFile = (r: RelRow) => ((r.item.preds || []).some((p) => p !== r.pred && !p.status && p.id === r.pred.id && p.type === r.pred.type));
    const statusOf = (r: RelRow): 'accepted' | 'proposed' | 'suggested' | 'rejected' | 'file' | 'demo' => {
        if (isDemoLink(r.pred) && linkStatus(r.pred) === 'accepted') return 'demo';
        const st = linkStatus(r.pred);
        if (st !== 'accepted' && dupOfFile(r)) return 'file';
        return st === 'accepted' ? 'accepted' : st === 'rejected' ? 'rejected' : st === 'proposed' ? 'proposed' : st === 'suggested' ? 'suggested' : 'file';
    };
    // مقترح القاعدة ('suggested') بيتعامل زي المقترح: بيظهر هنا وبس، ومش بيدخل حساب الجدول قبل الاعتماد
    const isProposal = (st: string) => st === 'proposed' || st === 'suggested';
    const proposed = rows.filter((r) => isProposal(statusOf(r)));
    const accepted = rows.filter((r) => statusOf(r) === 'accepted');
    const fromFile = rows.filter((r) => statusOf(r) === 'file');
    const demoRows = rows.filter((r) => statusOf(r) === 'demo');
    // المقترحات معروضة في طابور القرار فوق — تكرارها في القائمة تحت بيضاعف الشغل على المهندس
    const shown = filter === 'all' ? rows.filter((r) => !isProposal(statusOf(r)) && statusOf(r) !== 'rejected') : filter === 'accepted' ? accepted : filter === 'file' ? fromFile : filter === 'demo' ? demoRows : proposed;
    const log = project.feedback || [];
    // الفحص المحلي: بيشتغل أوفلاين بالكامل — دورات، فوارق سالبة، أزواج مكررة، تواريخ مستحيلة
    const localIssues = useMemo(() => auditLinks(project), [project.items]);
    // عدد الروابط/البنود المتأثرة، مش عدد سطور الملاحظات (ملاحظة واحدة ممكن تلم 2 رابط)
    const localCount = (k: string) => {
        const list = localIssues.filter((i) => i.kind === k);
        if (k === 'neglag' || k === 'duplicate' || k === 'baddate') return new Set(list.flatMap((i) => i.ids || [])).size;
        return list.length;
    };

    const record = (entry: FeedbackEntry, items: Item[]) => {
        props.onChange({ ...project, items, feedback: (project.feedback || []).concat([entry]) });
    };
    // الروابط المقترحة من القاعدة مش داخلة حساب الجدول، فمينفعش تتحسب في كشف الحلقة قبل ما تتعتمد.
    // الـset بيضم اللي هيتعتمد في نفس الضغطة عشان الاعتماد الجماعي ما يعملش حلقة هو كمان.
    const activeItems = (extra?: Set<string>) => project.items.map((it) => ({
        ...it,
        preds: (it.preds || []).filter((p) => (p.status !== 'suggested' && p.status !== 'rejected') || (!!extra && extra.has(`${it.id}|${p.id}|${p.type}`))),
    }));
    const cycleMsg = (fromName: string, toName: string) => `مش هينفع نعتمد «${short(toName)}» بعد «${short(fromName)}»: كده الجدول بيبقى فيه حلقة مقفولة (كل بند مستني التاني). العلاقة سايبها من غير اعتماد.`;
    const act = (row: RelRow, action: 'accept' | 'reject') => {
        if (action === 'accept' && wouldCycle(activeItems(), row.pred.id, row.item.id)) {
            setNote(cycleMsg(row.predItem ? row.predItem.name : row.pred.id, row.item.name));
            return;
        }
        setNote('');
        const items = project.items.map((it) => {
            if (it.id !== row.item.id) return it;
            // الرفض بيشيل المقترح نفسه بس — مش رابط أصلي من الملف أو رابط معتمد
            if (action === 'reject') return { ...it, preds: it.preds.filter((p) => !(p.id === row.pred.id && p.type === row.pred.type && (p.status === 'proposed' || p.status === 'suggested'))) };
            return { ...it, preds: it.preds.map((p) => (p.id === row.pred.id && p.type === row.pred.type ? { ...p, status: 'accepted' as const } : p)) };
        });
        // لو الرابط كان موجود أصلًا من الملف، الاعتماد بيسجّل موافقتك بس ومش بيغيّر الجدول — لازم نقولها صريح
        const existedBefore = !row.pred.status;
        record({ ts: new Date().toISOString(), itemId: row.item.id, predId: row.pred.id, action }, items);
        const tail = ' «تراجع» بيرجّع العلاقة، لكن سطر السجل بيفضل محفوظ (السجل append-only).';
        if (action === 'accept' && existedBefore) setNote('الرابط ده كان موجود أصلًا من الملف وشغّال في الجدول — الاعتماد سجّل موافقتك بس، فالتواريخ مش هتتغير.' + tail);
        else setNote((action === 'accept' ? 'اتسجّل الاعتماد.' : 'اتشال الاقتراح.') + tail);
    };
    const modify = (row: RelRow, type: LinkType, lag: number) => {
        if (wouldCycle(activeItems(), row.pred.id, row.item.id)) {
            setNote(cycleMsg(row.predItem ? row.predItem.name : row.pred.id, row.item.name));
            return;
        }
        setNote('');
        const items = project.items.map((it) => it.id !== row.item.id ? it : {
            ...it,
            preds: it.preds.map((p) => (p.id === row.pred.id && p.type === row.pred.type ? { ...p, type, lag, src: 'user' as const, status: 'accepted' as const } : p)),
        });
        record({ ts: new Date().toISOString(), itemId: row.item.id, predId: row.pred.id, action: 'modify', note: `${type}+${lag}` }, items);
    };

    // اعتماد دفعة واحدة لكل العلاقات المقترحة المعروضة في الفلتر الحالي — قرار صريح من المهندس وكل علاقة بتتسجل في السجل
    const [skippedLinks, setSkippedLinks] = useState<{ to: string; from: string; type: string; why: string }[]>([]);
    const [skippedOpen, setSkippedOpen] = useState(false);
    const acceptShown = async () => {
        // كل المقترحات بما فيهم منخفضة الثقة — بس بعد تأكيد صريح بيقول العدد وإن منهم أقل ثقة
        const targets = rows.filter((r) => isProposal(statusOf(r)));
        const lowCount = targets.filter((r) => r.pred.conf === 'low').length;
        // اقتراحات مدقق النظام جزء من «المقترحة» — بتتعرض في قسم لوحدها، فلازم تتحسب في الزر وتتعتمد معاها بضغطة
        const aiList = audit?.missing || [];
        const total = targets.length + aiList.length;
        if (!total) return;
        const msg = `اعتماد جماعي: هيتعمد ${arRel(total)} مرة واحدة، وكل واحدة هتتسجل في سجل الملاحظات.`
            + (lowCount ? ` منهم ${arRel(lowCount)} أقل ثقة (قاعدة التسلسل/الأنشطة) — تقدر تعتمدهم فردي لو تحب.` : '')
            + ' أي علاقة هتعمل حلقة مقفولة في الجدول هتتخطى ومش هتتعمد. تكمّل؟';
        if (!(await ask({ title: 'اعتماد جماعي للعلاقات', body: msg, label: 'أيوه، اعتمد', danger: true }))) return;
        setSkippedLinks([]);
        setSkippedOpen(false);
        const keys = new Set<string>();
        const acceptedTargets: RelRow[] = [];
        let skipped = 0;
        const skippedRows: { to: string; from: string; type: string; why: string }[] = [];
        for (const r of targets) {
            const k = `${r.item.id}|${r.pred.id}|${r.pred.type}`;
            if (wouldCycle(activeItems(keys), r.pred.id, r.item.id)) {
                skipped++;
                skippedRows.push({ to: r.item.name, from: r.predItem ? r.predItem.name : r.pred.id, type: r.pred.type, why: 'لو اتعمدت هتعمل حلقة مقفولة (كل بند يستنى التاني)' });
                continue;
            }
            keys.add(k); acceptedTargets.push(r);
        }
        let items = project.items.map((it) => ({
            ...it,
            preds: it.preds.map((p) => (keys.has(`${it.id}|${p.id}|${p.type}`) ? { ...p, status: 'accepted' as const } : p)),
        }));
        const entries: FeedbackEntry[] = acceptedTargets.map((r) => ({ ts: new Date().toISOString(), itemId: r.item.id, predId: r.pred.id, action: 'accept' as const, note: 'اعتماد جماعي' }));
        aiList.forEach((m) => {
            const actNow = items.map((it) => ({ ...it, preds: (it.preds || []).filter((p) => p.status !== 'suggested' && p.status !== 'rejected') }));
            if (wouldCycle(actNow, m.from, m.to)) {
                skipped += 1;
                const toName = project.items.find((x) => x.id === m.to)?.name || m.to;
                const fromName = project.items.find((x) => x.id === m.from)?.name || m.from;
                skippedRows.push({ to: toName, from: fromName, type: 'FS', why: 'اقتراح مدقق النظام — هيعمل حلقة مقفولة' });
                return;
            }
            items = items.map((it) => it.id !== m.to ? it : {
                ...it,
                preds: it.preds.some((p) => p.id === m.from)
                    ? it.preds.map((p) => (p.id === m.from ? { ...p, status: 'accepted' as const } : p))
                    : it.preds.concat([{ id: m.from, type: 'FS' as LinkType, lag: 0, src: 'ai' as const, reason: `اقتراح مدقق النظام: ${m.why}`, conf: 'med' as const, status: 'accepted' as const }]),
            });
            entries.push({ ts: new Date().toISOString(), itemId: m.to, predId: m.from, action: 'accept' as const, note: 'اعتماد علاقة من اقتراح المدقق (جماعي)' });
        });
        props.onChange({ ...project, items, feedback: (project.feedback || []).concat(entries) });
        if (audit) setAudit({ ...audit, missing: [] });
        setSkippedLinks(skippedRows);
        setNote(skipped ? `اتعمد ${arRel(acceptedTargets.length)}، و${arRel(skipped)} سيبتها من غير اعتماد لأنها كانت هتعمل حلقة مقفولة في الجدول.` : `اتعمد ${arRel(acceptedTargets.length)}.`);
    };
    // رفض جماعي للاقتراحات: ضغطة واحدة تشيل كل المقترحات، وتراجع يرجّعها
    const suggestedTotal = project.items.reduce((sum, it) => sum + (it.preds || []).filter((p) => p.status === 'suggested' || p.status === 'proposed').length, 0);
    const [bulkRejectAsk, setBulkRejectAsk] = useState(false);
    const [bulkRejectUndo, setBulkRejectUndo] = useState<Project | null>(null);
    const doBulkReject = () => {
        const before = project;
        const items = project.items.map((it) => ({ ...it, preds: (it.preds || []).filter((p) => p.status !== 'suggested' && p.status !== 'proposed') }));
        props.onChange({ ...project, items });
        setBulkRejectUndo(before);
        setBulkRejectAsk(false);
        const activeProposed = project.items.reduce((n, it) => n + (it.preds || []).filter((p) => p.status === 'proposed').length, 0);
        setNote(`اتشال ${suggestedTotal} اقتراح بضغطة واحدة${activeProposed ? ` — منهم ${activeProposed} كانوا شغّالين في الجدول، فالتواريخ ممكن تتغير` : ' — ولا واحد منهم كان شغّال، فالتواريخ زي ما هي'}. تقدر ترجّعهم بزر «تراجع».`);
    };
    const undoBulkReject = () => {
        if (!bulkRejectUndo) return;
        props.onChange(bulkRejectUndo);
        setBulkRejectUndo(null);
        setNote('رجّعنا الاقتراحات اللي اتشالت.');
    };
    const proposedTotal = proposed.length + (audit?.missing?.length || 0);
    // أثر المقترحات قبل الاعتماد: لو اعتمدت المعروض كله، النهاية والحرجة بيروحوا فين؟ وفيه حلقة؟
    // ده مش زرار اعتماد جماعي — ده تحذير بيمنع الاعتماد الأعمى
    const impact = useMemo(() => {
        const list = proposed.filter((r) => r.pred.status === 'suggested');
        if (!list.length) return null;
        const keys = new Set(list.map((r) => `${r.item.id}|${r.pred.id}|${r.pred.type}`));
        const items = project.items.map((it) => ({
            ...it,
            preds: it.preds.map((p) => (keys.has(`${it.id}|${p.id}|${p.type}`) ? { ...p, status: 'accepted' as const } : p)),
        }));
        const before = compute(project);
        const after = compute({ ...project, items });
        return {
            n: list.length,
            t0: Math.round(before.total), t1: Math.round(after.total),
            c0: before.criticalIds.length, c1: after.criticalIds.length,
            cycle: !!after.cycle,
        };
    }, [project, proposed]);
    // «اعتماد الكل» بيعد اللي يستاهل اعتماد جماعي بس — المقترحات منخفضة الثقة بتتعرض كفكرة وتتعمد فردي
    const acceptCount = proposed.filter((r) => r.pred.conf !== 'low').length + (audit?.missing?.length || 0);

    const flagFor = (row: RelRow) => (audit?.flags || []).filter((f) => f.from === row.pred.id && f.to === row.item.id);
    const runAudit = async () => {
        setAuditBusy(true); setAuditErr('');
        if (!(await ensureAiConsent())) { setAuditBusy(false); setAuditErr(AI_NO_CONSENT_MSG); return; }
        try { setAudit(await aiAuditRelations(project)); } catch (e) {
            const code = e instanceof Error ? e.message : '';
            setAuditErr(code === 'busy' ? 'الخدمة المجانية مضغوطة دلوقتي — استنى دقيقة وجرب تاني.'
                : code === 'slow' ? 'الخدمة بطيئة مع حجم المشروع — جرب تاني، ولو تكرر قسّم المراجعة على مراحل.'
                : 'مدقق النظام مش متاح دلوقتي — جرب تاني بعد شوية.');
        }
        setAuditBusy(false);
    };
    // اعتماد علاقة مقترحة من المدقق على طول (إضافة + اعتماد في ضغطة واحدة) بدل ما تتضاف للمراجعة
    const acceptMissing = (from: string, to: string, why: string) => {
        const items = project.items.map((it) => it.id !== to ? it : {
            ...it,
            preds: it.preds.some((p) => p.id === from) ? it.preds.map((p) => (p.id === from ? { ...p, type: 'FS' as LinkType, lag: 0, src: 'ai' as const, reason: `اقتراح مدقق النظام: ${why}`, status: 'accepted' as const } : p)) : it.preds.concat([{ id: from, type: 'FS' as LinkType, lag: 0, src: 'ai' as const, reason: `اقتراح مدقق النظام: ${why}`, conf: 'med' as const, status: 'accepted' as const }]),
        });
        record({ ts: new Date().toISOString(), itemId: to, predId: from, action: 'accept', note: 'اعتماد علاقة من اقتراح المدقق' }, items);
        setAudit(audit ? { ...audit, missing: audit.missing.filter((m) => !(m.from === from && m.to === to)) } : audit);
    };
    const addMissing = (from: string, to: string, why: string) => {
        const items = project.items.map((it) => it.id !== to ? it : {
            ...it,
            preds: it.preds.some((p) => p.id === from && p.status !== 'suggested' && p.status !== 'rejected')
                ? it.preds
                : it.preds.filter((p) => p.id !== from).concat([{ id: from, type: 'FS' as LinkType, lag: 0, src: 'ai' as const, reason: `اقتراح مدقق النظام: ${why}`, conf: 'med' as const, status: 'proposed' as const }]),
        });
        record({ ts: new Date().toISOString(), itemId: to, predId: from, action: 'modify', note: 'إضافة علاقة من اقتراح المدقق' }, items);
        setAudit(audit ? { ...audit, missing: audit.missing.filter((m) => !(m.from === from && m.to === to)) } : audit);
    };

    return (
        <div className="review-panel">
            <p className="boq-muted" style={{ margin: '4px 0 10px' }}>
                كل علاقة ليها سبب ومرجع قاعدة ودرجة ثقة. راجع المقترحة واعتمدها أو عدّلها أو ارفضها — كل قرار بينسجل في سجل الملاحظات تحت.
            </p>
            <p className="boq-muted" style={{ margin: '0 0 8px' }}>
                فحص محلي أوفلاين (من غير أي اتصال): دورات {localCount('cycle')} · فوارق سالبة {localCount('neglag')} · أزواج مكررة {localCount('duplicate')} · تواريخ مستحيلة {localCount('baddate')} · ترتيب معكوس {localCount('reversed')} · بنود مش مربوط بسابق {localCount('dayzero')}. مدقق النظام الخارجي اختياري وزيادة عليه.
            </p>
            {localIssues.length ? (() => {
                // تجميع الملاحظات بالسبب: نفس السبب في 11 بند يتعرض مرة واحدة + قايمة أسماء تفتح
                const groups = new Map<string, string[]>();
                localIssues.forEach((it) => {
                    const txt = it.text;
                    const cut = txt.indexOf('»');
                    const why = cut > 0 ? txt.slice(cut + 1).replace(/^\s*[،,]?\s*/, '') : txt;
                    const who = cut > 0 ? txt.slice(0, cut + 1) : '';
                    const arr = groups.get(why) || [];
                    arr.push(who);
                    groups.set(why, arr);
                });
                return <details className="boq-details"><summary>{localIssues.length} ملاحظة من الفحص المحلي — {groups.size === 1 ? 'كلهم نفس السبب' : `${groups.size} أسباب`}</summary>
                    <ul className="boq-issues">{[...groups.entries()].map(([why, who], k) => <li key={k}><b>{who.length === 1 ? 'ملاحظة واحدة' : `${who.length} ملاحظة`}:</b> {why}
                        {who.length ? <details className="boq-details" style={{ marginTop: 4 }}><summary>اعرض البنود ({who.length})</summary><ul className="boq-issues is-scroll">{who.map((w, j) => <li key={j}>{w || '—'}</li>)}</ul></details> : null}
                    </li>)}</ul></details>;
            })() : <p className="boq-note" role="status">الفحص المحلي: مفيش ملاحظات (0).</p>}
            {(proposed.length + unlinkedItems(project).length) > 0 && (() => {
                // الطابور بيضم نوعين قرار: رابط مقترح محتاج اعتماد/رفض، وبند مش مربوط بسابق محتاج يتوصل
                const noPred = unlinkedItems(project);
                // نفس دالة الشريط والپيل — عشان الرقم مايتفرّقش بين شاشتين
                const pend = pendingDecisions(project);
                const total = pend.total;
                // طابور القرارات: قرار واحد في المرة، بعدّاد واضح — عشان المستخدم مايعتمدش من غير ما يقرا
                if (qIdx >= total) {
                    // «خلصت» معناها إن العدّاد بقى صفر فعلًا — مش إن المستخدم شافهم. غير كده بنقول الحقيقة
                    return total === 0
                        ? <div className="boq-queue is-done" role="status">
                            <div className="boq-queue-head"><b>خلصت — مفيش قرارات معلّقة</b><span>الجدول جاهز للمراجعة</span></div>
                        </div>
                        : <div className="boq-queue is-done" role="status">
                            <div className="boq-queue-head"><b>{pend.blocking === 1 ? 'قرار واحد مانع' : `${pend.blocking} قرارات مانعة`}{pend.suggested ? ` · و${pend.suggested === 1 ? 'اقتراح واحد' : pend.suggested === 2 ? 'اقتراحين' : pend.suggested <= 10 ? `${pend.suggested} اقتراحات` : `${pend.suggested} اقتراح`} مش مانع` : ''}</b><span>شوفت الـ{total} كلهم</span></div>
                            <div className="boq-queue-acts" style={{ marginTop: 8 }}><button type="button" className="boq-btn is-primary" onClick={() => setQIdx(0)}>رجّعني للأول</button></div>
                        </div>;
                }
                const i = Math.min(qIdx, total - 1);
                const isLink = i < proposed.length;
                const cur = isLink ? proposed[i] : null;
                const lonely = isLink ? null : noPred[i - proposed.length];
                const why = cur ? (cur.pred.reason || (cur.pred.ruleRef === 'XSEC' ? 'تسلسل الأقسام في المقايسة' : 'قاعدة التسلسل')) : '';
                return <div className="boq-queue" role="region" aria-label="طابور القرارات">
                    <div className="boq-queue-head">
                        {/* المانع (بنود مش مربوطة بسابق) هو اللي بيوقف الاعتماد؛ الاقتراحات بتتعدّ لوحدها */}
                                                <b>{pend.blocking === 1 ? 'قرار واحد مانع' : pend.blocking === 2 ? 'قرارين مانعين' : pend.blocking <= 10 ? `${pend.blocking} قرارات مانعة` : `${pend.blocking} قرار مانع`}{pend.suggested ? ` · و${pend.suggested === 1 ? 'اقتراح واحد' : pend.suggested === 2 ? 'اقتراحين' : pend.suggested <= 10 ? `${pend.suggested} اقتراحات` : `${pend.suggested} اقتراح`} مش مانع` : ''}</b>
                        <span>{isLink ? `اقتراح ${i + 1} من ${proposed.length}` : (pend.blocking === 1 ? 'القرار المانع الوحيد' : `القرار المانع ${i - proposed.length + 1} من ${pend.blocking}`)}</span>
                    </div>
                    <div className="boq-queue-body">
                        {isLink && cur ? <>
                            <p className="boq-queue-main">«{short(cur.item.name, 110)}» يبدأ بعد «{short(cur.predItem ? cur.predItem.name : cur.pred.id, 110)}»؟</p>
                            <p className="boq-queue-why">ليه ده مقترح: {why}</p>
                            <div className="boq-queue-acts">
                                <button type="button" className="boq-btn is-primary" onClick={() => { act(cur, 'accept'); }}>اعتمد</button>
                                <button type="button" className="boq-btn" onClick={() => { act(cur, 'reject'); }}>ارفض</button>
                                <button type="button" className="boq-btn is-quiet" onClick={() => setQIdx(i + 1)}>اللي بعده</button>
                            </div>
                        </> : lonely ? <>
                            <p className="boq-queue-main">«{short(lonely.name, 110)}» مفيش له بند سابق — بيبدأ من أول المشروع.</p>
                            <p className="boq-queue-why">القرار: لو ده مش بداية فعلية، حدد البند اللي بيسبقه من «العلاقات ← ربط على الجدول»، أو علّمه كبداية معتمدة.</p>
                            <div className="boq-queue-acts">
                                <button type="button" className="boq-btn is-primary" onClick={() => record({ ts: new Date().toISOString(), itemId: lonely.id, predId: '', action: 'modify', note: 'نقطة بداية معتمدة' }, project.items.map((it) => (it.id === lonely.id ? { ...it, entry: true } : it)))}>دي نقطة بداية معتمدة</button>
                                <button type="button" className="boq-btn is-quiet" onClick={() => setQIdx(i + 1)}>اللي بعده</button>
                            </div>
                        </> : null}
                    </div>
                </div>;
            })()}
            <div className="boq-review-filters" role="group" aria-label="فلاتر العلاقات">
                <button type="button" className={`boq-btn is-quiet${filter === 'proposed' ? ' is-active' : ''}`} onClick={() => setFilter('proposed')}>المقترحة ({proposedTotal})</button>
                <button type="button" className={`boq-btn is-quiet${filter === 'file' ? ' is-active' : ''}`} onClick={() => setFilter('file')}>من الملف — شغّالة ({fromFile.length})</button>
                <button type="button" className={`boq-btn is-quiet${filter === 'accepted' ? ' is-active' : ''}`} onClick={() => setFilter('accepted')}>اعتمدتها بنفسي ({accepted.length})</button>
                {demoRows.length ? <button type="button" className={`boq-btn is-quiet${filter === 'demo' ? ' is-active' : ''}`} onClick={() => setFilter('demo')}>بيانات تجريبية ({demoRows.length})</button> : null}
                <button type="button" className={`boq-btn is-quiet${filter === 'all' ? ' is-active' : ''}`} onClick={() => setFilter('all')}>الشغّالة كلها ({rows.filter((r) => !isProposal(statusOf(r)) && statusOf(r) !== 'rejected').length})</button>
                <span className="boq-review-bulklabel">إجراءات جماعية:</span>
                <button type="button" className="boq-btn is-quiet" disabled={auditBusy} onClick={runAudit}>{auditBusy ? 'المدقق شغّال...' : 'شغّل مدقق النظام'}</button>
                {proposedTotal > 0 ? <button type="button" className="boq-btn is-quiet" onClick={acceptShown}>اعتماد كل المقترحات ({proposedTotal})</button> : null}
                {suggestedTotal > 0 && !bulkRejectAsk ? <button type="button" className="boq-btn is-quiet" onClick={() => setBulkRejectAsk(true)}>ارفض كل الاقتراحات ({suggestedTotal})</button> : null}
                {bulkRejectAsk ? <span className="boq-impact is-bad">هتشيل <b>{suggestedTotal}</b> اقتراح مرة واحدة — اللي حالته «شغّالة — مستنية اعتمادك» هيتشال من الحساب والتواريخ ممكن تتغير، والمقترح المش شغّال مش هيأثر. <button type="button" className="boq-btn is-danger" onClick={doBulkReject}>أيوه، ارفضهم كلهم</button> <button type="button" className="boq-linkbtn" onClick={() => setBulkRejectAsk(false)}>إلغاء</button></span> : null}
                {bulkRejectUndo ? <button type="button" className="boq-linkbtn" onClick={undoBulkReject}>تراجع عن الرفض الجماعي</button> : null}
                {/* مفيش اعتماد جماعي: الاعتماد واحد واحد بحرس حلقة — أثر الاعتماد كله معروض كتحذير */}
                {impact ? <span className={`boq-impact${impact.cycle || impact.t1 < impact.t0 ? ' is-bad' : ''}`}>
                    لو اعتمدت الـ{impact.n} المقترحين المش شغّالين: النهاية {impact.t0} ← {impact.t1} يوم عمل · الحرجة {impact.c0} ← {impact.c1} (الشغّالة مستنية اعتمادك داخلة الحساب أصلًا)
                    {impact.cycle ? ' · هيطلع حلقة دائرية — مفيش اعتماد جماعي، اعتمد واحد واحد' : ''}
                </span> : null}
            </div>
            {auditErr && <p className="boq-warn">{auditErr}</p>}
            {audit && <p className="boq-muted" style={{ margin: '0 0 8px' }}>مدقق النظام: {audit.flags.length} ملاحظة على علاقات موجودة، {audit.missing.length} علاقة مقترح إضافتها. ملاحظاته للمراجعة بس، ومبتتطبقش إلا بضغطة منك.</p>}
            {audit && audit.missing.length > 0 && (
                <div className="boq-depcard" style={{ display: 'block', marginBottom: 8 }}>
                    <div style={{ fontWeight: 600, marginBottom: 4 }}>علاقات المدقق بيقترح إضافتها</div>
                    {audit.missing.map((m, i) => (
                        <div key={i} style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', padding: '3px 0', fontSize: 13 }}>
                            <span title={`${byId.get(m.to)?.name || m.to} ← ${byId.get(m.from)?.name || m.from}`}>«{short(byId.get(m.to)?.name || m.to)}» بعد «{short(byId.get(m.from)?.name || m.from)}»</span>
                            <span className="boq-muted">— {m.why}</span>
                            <button type="button" className="boq-linkbtn" onClick={() => acceptMissing(m.from, m.to, m.why)}>اعتماد</button>
                            <button type="button" className="boq-linkbtn" onClick={() => addMissing(m.from, m.to, m.why)}>أضفها للمراجعة</button>
                        </div>
                    ))}
                </div>
            )}
            {note && <p className="boq-warn" style={{ fontSize: 13, margin: '4px 0 8px' }}>{note}</p>}
            {skippedLinks.length ? <div style={{ margin: '0 0 8px' }}>
                <button type="button" className="boq-linkbtn" aria-expanded={skippedOpen} onClick={() => setSkippedOpen(!skippedOpen)}>{skippedOpen ? 'اقفل' : 'شوف اللي اتخطى'} ({skippedLinks.length})</button>
                {skippedOpen ? <ul className="boq-issues is-scroll">{skippedLinks.map((x, i) => <li key={i}>«{short(x.to, 70)}» بعد «{short(x.from, 70)}» ({x.type}) — {x.why}</li>)}</ul> : null}
            </div> : null}
            {shown.length === 0 && <p className="boq-muted">{filter === 'proposed' ? 'مفيش علاقات مقترحة مستنية المراجعة.' : filter === 'file' ? 'مفيش روابط جاية من ملف مستورد في المشروع ده — الروابط الشغّالة إما اعتمدتها بنفسك أو بيانات تجريبية أو مقترحة مستنية قرارك.' : filter === 'accepted' ? 'لسه ما اعتمدتش أي علاقة بنفسك.' : filter === 'demo' ? 'مفيش علاقات تجريبية هنا.' : 'مفيش علاقات هنا.'}</p>}
            <div style={{ display: 'grid', gap: 8 }}>
                {shown.map((row, i) => {
                    const st = statusOf(row);
                    return (
                        <div className="boq-depcard" key={`${row.item.id}-${row.pred.id}-${i}`} style={{ display: 'block' }}>
                            <div style={{ fontWeight: 600 }} title={`${row.item.name} ← ${row.predItem ? row.predItem.name : row.pred.id}`}>
                                «{short(row.item.name)}» بعد «{short(row.predItem ? row.predItem.name : row.pred.id)}»
                                <span className="boq-muted"> — {row.pred.type}{row.pred.lag > 0 ? `+${row.pred.lag}` : row.pred.lag < 0 ? row.pred.lag : ''}</span>
                                {row.pred.lag < 0 ? <span className="boq-warn" style={{ fontSize: 12, marginInlineStart: 8 }}>فارق سالب {row.pred.lag} — تداخل</span> : null}
                                {props.startClipped && props.startClipped.has(row.item.id) ? <span className="boq-warn" style={{ fontSize: 12, marginInlineStart: 8 }}>الفارق اتقصّ عند بداية المشروع — مفيش جدولة قبل بداية المشروع</span> : null}
                            </div>
                            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', margin: '6px 0', fontSize: 12 }}>
                                <span className="boq-deptag">{linkSourceLabel(row.pred)}</span>
                                <span className="boq-deptag">{linkStatusLabel(row.pred)}</span>
                                {row.pred.conf && <span className="boq-deptag">{CONF_LABEL[row.pred.conf]}</span>}
                                {row.pred.ruleRef && <span className="boq-deptag">مرجع: {row.pred.ruleRef}</span>}
                                
                            </div>
                            {automaticLinkNote(row.pred) && <div className="boq-muted boq-rel-reason">{automaticLinkNote(row.pred)}</div>}
                            {sourceLine(row.pred.ruleRef) && <div className="boq-muted" style={{ fontSize: 12, marginBottom: 6 }}>المصدر: {sourceLine(row.pred.ruleRef)}</div>}
                            {flagFor(row).map((f, i) => <div key={i} className="boq-warn" style={{ fontSize: 13, marginBottom: 6 }}>ملاحظة المدقق: {f.why}</div>)}
                            <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                                {st !== 'accepted' && st !== 'demo' && <button type="button" className="boq-linkbtn" onClick={() => act(row, 'accept')}>اعتماد</button>}
                                {(st === 'proposed' || st === 'suggested') && <button type="button" className="boq-linkbtn" onClick={() => act(row, 'reject')}>رفض</button>}
                                <select className="boq-input boq-lktype" style={{ width: 'auto', minWidth: 132, padding: '2px 6px' }} value={row.pred.type} onChange={(e) => modify(row, e.target.value as LinkType, row.pred.lag)}>
                                    {TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                                </select>
                                <input className="boq-input" style={{ width: 64, padding: '2px 6px' }} type="number" min={-365} max={365} value={row.pred.lag}
                                    onChange={(e) => modify(row, row.pred.type, Math.max(-365, Math.min(365, Math.round(Number(e.target.value) || 0))))} />
                                <span className="boq-muted" style={{ fontSize: 12 }}>نوع العلاقة وفارق الأيام (أي تعديل بيتعتمد ويتسجل)</span>
                            </div>
                        </div>
                    );
                })}
            </div>
            <details style={{ marginTop: 10 }}>
                <summary>سجل ملاحظات المهندس ({log.length})</summary>
                {log.length === 0 && <p className="boq-muted">لسه مفيش قرارات مسجلة.</p>}
                <div style={{ maxHeight: 200, overflowY: 'auto' }}>
                    {log.slice().reverse().slice(0, 50).map((f, i) => {
                        const it = byId.get(f.itemId); const pr = byId.get(f.predId);
                        return (
                            <div key={i} className="boq-muted" style={{ fontSize: 12, padding: '3px 0' }}>
                                {ACTION_LABEL[f.action]} «{short(it ? it.name : f.itemId, 60)}» بعد «{short(pr ? pr.name : f.predId, 60)}»{f.note ? ` (${f.note})` : ''} — {new Date(f.ts).toLocaleString('ar-EG-u-nu-latn')}
                            </div>
                        );
                    })}
                </div>
                {log.length > 50 ? <p className="boq-muted" style={{ fontSize: 12, margin: '6px 0 0' }}>باقي {log.length - 50} ملاحظة مش ظاهرة هنا — السجل كامل محفوظ مع المشروع.</p> : null}
            </details>
        </div>
    );
}
