import React, { useEffect, useMemo, useRef, useState } from 'react';
import { pendingDecisions as pendingDecisionsOf, Project, Schedule, TERM_TIP, TRADE_LABEL, TRADE_ORDER, Trade, arBand, dateFor, fmtDate, criticalPath, durText, type Item, arRel } from './boq';
import { Analysis, costOf, money, workersOf, itemPlanned } from './analysis';
import { scheduleQuality, approvalState, planRepair, applyRepair, INFORMATIONAL, type RepairPlan, type QualityKind } from './quality';
import { planCloseout, FAR_GAP_SHARE } from './closeout';
// نسب صحيحة بتجمع ١٠٠ بالظبط: بنقرّب لتحت وبنوزّع الباقي على أكبر كسور (أكبر باقي)
const pctSplit = (vals: number[], total: number): number[] => {
    if (total <= 0) return vals.map(() => 0);
    const raw = vals.map((v) => (v / total) * 100);
    const base = raw.map((v) => Math.floor(v));
    let rem = 100 - base.reduce((a, b) => a + b, 0);
    const order = raw.map((v, i) => [v - Math.floor(v), i] as [number, number]).sort((a, b) => b[0] - a[0]);
    for (let k = 0; k < order.length && rem > 0; k += 1) { base[order[k][1]] += 1; rem -= 1; }
    if (rem < 0) base[raw.indexOf(Math.max(...raw))] += rem;
    return base;
};


// داشبورد: كل الأرقام محسوبة من محرك الجدول والتكلفة الموجود — من غير أي نداء تلقائي.
// قاعدة مهمة: أي حاجة «فعلية» مش مسجلة بتتعرض «غير مسجل» — مش صفر، ومش مستنتجة من تاريخ اليوم.
// التقسيمة بتاعة الأعمال جاية من أقسام المقايسة نفسها (sec/sub) — مفيش أي تجميع من عندنا.

type Props = {
    project: Project;
    schedule: Schedule;
    an: Analysis;
    title?: string;
    onOpenItem?: (id: string) => void;
    onGoPage?: (page: string) => void;
    onApprove?: (a: { at: string; score: number; by: string; reason?: string }) => void;
    onApplyCloseout?: (items: Item[]) => void;
    onChange?: (next: { items: Item[]; qDismissed: string[] }) => void;
};

const NO_SEC = 'من غير قسم';
// عدّاد بسيط: 1 ثانية، ease-out — وبيبقى ثابت على الرقم لو المستخدم طالب حركة أقل
const short = (value: number): string => {
    if (!Number.isFinite(value)) return '0';
    if (Math.abs(value) >= 1e6) return `${+(value / 1e6).toFixed(1)} مليون`;
    if (Math.abs(value) >= 1e3) return `${+(value / 1e3).toFixed(1)} ألف`;
    return `${+value.toFixed(1)}`;
};

// اسم البند في الديالوج بيتقصّر: أسماء المقايسة الحقيقية ممكن تبقى فقرة مواصفات كاملة
const KIND_LABEL: Record<string, string> = {
    'high-float': 'بنود بسماحية عالية (مش على المسار الحرج)',
    'duplicate-name': 'بنود بنفس الاسم متكررة',
    'long-lag': 'علاقات فارقها أطول من مدة البند اللي قبلها',
    'open-finish': 'بنود بتخلص من غير لاحق',
    'dayzero': 'بنود بتبدأ أول يوم ومش مربوطة بسابق',
    'open-start': 'بنود بتبدأ بعد بداية المشروع ومش مربوطة بسابق',
    'no-logic': 'بنود معزولة — مفيش سابق ولا لاحق',
    cycle: 'روابط دائرية (حلقة مقفولة)',
    reversed: 'روابط معكوسة',
    'absurd-duration': 'مدة كلية مش منطقية',
    'zero-duration': 'بنود مدتها صفر',
};
const shortName = (n: string): string => (n.length > 60 ? `${n.slice(0, 60)}…` : n);

const sectionOf = (item: { sec?: string; trade?: Trade }): string => {
    const value = (item.sec || '').trim();
    if (value) return value;
    // مشروع مستورد من MS Project/Primavera غالبًا من غير أقسام مقايسة — بنجمّع على التخصص
    // بدل ما كل التكلفة تقع تحت «من غير قسم» (وكان بيخالف توزيع العمالة اللي بيستخدم التخصص)
    const t = item.trade;
    return t && TRADE_LABEL[t] ? TRADE_LABEL[t] : NO_SEC;
};

type PrintToggles = { kpi: boolean; curve: boolean; cost: boolean; labor: boolean; crit: boolean; attn: boolean };

export default function Dashboard({ project, schedule, an, title, onOpenItem, onGoPage, onApprove, onApplyCloseout, onChange }: Props) {
    const [sec, setSec] = useState<string>('all');
    const [asTable, setAsTable] = useState(false);
    const [printOpen, setPrintOpen] = useState(false);
    const [paper, setPaper] = useState<'A4' | 'A3'>('A4');
    const [orient, setOrient] = useState<'portrait' | 'landscape'>('landscape');
    const [inc, setInc] = useState<PrintToggles>({ kpi: true, curve: true, cost: true, labor: true, crit: true, attn: true });
    const [preview, setPreview] = useState(false);
    const frameRef = useRef<HTMLIFrameElement | null>(null);

    const sections = useMemo(() => {
        const seen: string[] = [];
        project.items.forEach((item) => {
            const key = sectionOf(item);
            if (!seen.includes(key)) seen.push(key);
        });
        return seen;
    }, [project.items]);

    const filtered = useMemo(() => schedule.items.filter((item) => sec === 'all' || sectionOf(item) === sec), [schedule.items, sec]);

    const hasProgress = project.items.some((item) => (item.progress || 0) > 0);
    const hasPrices = project.items.some((item) => (item.rate || 0) > 0 || (item.extraCost || 0) > 0);
    const cyc = schedule.cycle;
    // F09: الإنجاز المخطط دالة في الجدول وتاريخ المتابعة — مايستناش تقدم مسجل عشان يتحسب
    // F09: الرقم بعُشر واحد زي تاب المتابعة بالظبط — التقريب لعدد صحيح كان بيخلي 1.3% يبان 1% هنا و1.3% هناك
    const plannedNow = cyc || schedule.items.length === 0 ? null : an.plannedNow;
    const actualNow = hasProgress && !cyc ? an.actualNow : null;
    // الوزن بالتكلفة جزئي لما فيه بنود من غير سعر — لازم يتقال جنب الرقم مش في تاب تاني
    const costPartial = an.byCost && an.costCoverage.priced < an.costCoverage.total;
    const lateDays = hasProgress && !cyc && an.late > 0 ? Math.round(an.late) : hasProgress && !cyc ? 0 : null;
    // W-3: مشروع من غير بنود مالوش تاريخ نهاية ولا جودة ولا منحنى — ما نعرضش أرقام كأنها حقيقية
    const noItems = schedule.items.length === 0;
    const end = schedule.cycle || noItems ? null : dateFor(project.start, Math.max(0, schedule.total - 1), project.weekend);
    const quality = useMemo(() => scheduleQuality(schedule, project), [schedule, project]);
    // F04: بوابة الاعتماد — العتبة 90، والتجاوز بالاسم والسبب ومسجّل مع المشروع
    const QUALITY_GATE = 90;
    const [approver, setApprover] = useState('');
    const [plan, setPlan] = useState<ReturnType<typeof planCloseout> | null>(null);
    const [closeApplied, setCloseApplied] = useState<Item[] | null>(null);
    const [ovReason, setOvReason] = useState('');
    const approved = project.approval;
    const belowGate = quality.score < QUALITY_GATE;
    // إصلاح الملاحظات: خطة بتتعرض الأول، ولقطة كاملة قبل أي تغيير عشان «تراجع» يرجّع كل حاجة مرة واحدة
    const [fixPlan, setFixPlan] = useState<RepairPlan | null>(null);
    const [bulk, setBulk] = useState(false);
    const [fixNote, setFixNote] = useState<string | null>(null);
    const [undoSnap, setUndoSnap] = useState<{ items: Item[]; qDismissed: string[]; score: number } | null>(null);
    const fixIssue = fixPlan ? quality.issues.find((entry) => entry.kind === fixPlan.kind) : undefined;
    const dismissed = project.qDismissed || [];
    const apply = (items: Item[], qDismissed: string[], note: string) => {
        if (!onChange) return;
        setUndoSnap({ items: project.items.slice(), qDismissed: dismissed.slice(), score: quality.score });
        setFixNote(note);
        onChange({ items, qDismissed });
    };
    // دفعة واحدة: بس اللي ليه إصلاح حقيقي — المعلوماتي واللي محتاج قراره مبيتدخلش في الدفعة
    const batchOf = () => {
        const rev = planRepair('reversed', project, quality);
        const lag = planRepair('long-lag', project, quality);
        const fin = planRepair('open-finish', project, quality);
        const orph = planRepair('no-logic', project, quality);
        // البنود المعلّقة والمعزولة بتدخل الدفعة بالاقتراح الافتراضي: رابط واحد لكل بند
        const finLinks = fin.defaults && fin.defaults.length ? fin.defaults : fin.links.filter((f) => !f.alt);
        const orphLinks = orph.defaults && orph.defaults.length ? orph.defaults : orph.links.filter((f) => !f.alt);
        return { pairs: [...rev.pairs, ...rev.choices], lags: lag.lags, links: [...finLinks, ...orphLinks], blocked: [...rev.blocked, ...lag.blocked, ...fin.blocked, ...orph.blocked] };
    };
    const batch = batchOf();
    const batchCount = batch.pairs.length + batch.lags.length + batch.links.length;
    const skipped = quality.issues.filter((entry) => { const q = planRepair(entry.kind, project, quality); return INFORMATIONAL.includes(entry.kind) || (!q.pairs.length && !q.lags.length && !q.links.length); }).map((entry) => entry.text);
    const startFix = (kind: QualityKind) => {
        setFixNote(null); setBulk(false);
        const plan = planRepair(kind, project, quality);
        if (!plan.pairs.length && !plan.lags.length && !plan.links.length) { setFixPlan({ ...plan, manual: plan.manual || plan.blocked[0] || 'مفيش إصلاح تلقائي آمن في الملاحظة دي.' } as RepairPlan); return; }
        setFixPlan(plan);
    };
    const startFixAll = () => {
        setFixNote(null); setBulk(true);
        const empty = !batch.pairs.length && !batch.lags.length && !batch.links.length;
        setFixPlan({ kind: 'reversed', pairs: batch.pairs, lags: batch.lags, links: batch.links, choices: [], blocked: batch.blocked,
            ...(empty ? { manual: `مفيش حاجة تتصح تلقائيًا في الملاحظات الباقية. ${batch.blocked.length ? batch.blocked.join(' ') : 'كل واحدة محتاجة قرارك من زر «صلح» بتاعها.'}` } : {}) } as RepairPlan);
    };
    const restore = (kind: QualityKind) => apply(project.items, dismissed.filter((k) => k !== kind), 'الملاحظة رجعت للتقييم تاني — بتحسب على الدرجة زي الأول.');
    const dismiss = (kind: QualityKind) => apply(project.items, [...dismissed, kind], 'الملاحظة دي اتشالت من التقييم: طلعت من القائمة ومش بتتحسب على الدرجة. «تراجع» أو «رجّعها للتقييم» بيرجّعوها.');
    const doFix = () => {
        if (!fixPlan || (!fixPlan.pairs.length && !fixPlan.lags.length && !fixPlan.links.length) || !onChange) return;
        // لو فيه اقتراح افتراضي للبنود المعلّقة، التنفيذ بيطبق الاقتراح كله مرة واحدة — والصفوف تفضل للقرار اليدوي
        const planToApply = fixPlan.defaults && fixPlan.defaults.length ? { ...fixPlan, links: fixPlan.defaults } : fixPlan;
        const { items, note } = applyRepair(project, planToApply);
        setFixPlan(null); setBulk(false);
        apply(items, dismissed, note);
    };
    const forceFlip = (pr: { a: string; b: string; type: string; lag: number }) => {
        if (!onChange) return;
        const plan = { kind: 'reversed' as QualityKind, pairs: [pr], lags: [], links: [], choices: [], blocked: [] } as RepairPlan;
        const { items } = applyRepair(project, plan);
        setFixPlan(null); setBulk(false);
        apply(items, dismissed, 'اتقلبت العلاقة اللي انت اخترتها — «تراجع» بيرجّعها زي ما كانت.');
    };
    const forceLink = (f: { from: string; to: string; fromName: string; toName: string; why: string }) => {
        if (!onChange) return;
        const plan = { kind: 'open-finish' as QualityKind, pairs: [], lags: [], links: [{ ...f, alt: false }], choices: [], blocked: [] } as RepairPlan;
        const { items } = applyRepair(project, plan);
        setFixPlan(null); setBulk(false);
        apply(items, dismissed, 'اتضاف الرابط اللي انت اخترته — «تراجع» بيرجّعه زي ما كان.');
    };
    const undoRepair = () => {
        if (!undoSnap || !onChange) return;
        apply(undoSnap.items, undoSnap.qDismissed, 'رجعت زي ما كانت بالظبط قبل الإصلاح.');
    };
    // الدرجة بعشر عشرية: رقم بيقرر الاعتماد عند 90 مينفعش يتقرب لعدد صحيح
    const scoreText = (n: number) => n.toFixed(1);
    // لو الإصلاح شال ملحوظة والدرجة زي ما هي، الكارت ميقولش «الدرجة اتحدّثت» وهو مش محدَّث
    const fixNoteShown = (() => {
        if (!fixNote) return null;
        if (!/الدرجة اتحدّثت/.test(fixNote)) return fixNote;
        const same = undoSnap ? Math.abs(quality.score - undoSnap.score) < 0.05 : false;
        if (!same) return fixNote;
        const trimmed = fixNote.replace(/\s*—?\s*الدرجة اتحدّثت[،.]?\s*/g, ' ').replace(/\s+/g, ' ').trim();
        return `${trimmed} الملحوظة اتصلحت — الدرجة زي ما هي ${scoreText(quality.score)}.`;
    })();
    const astate = approvalState(quality, QUALITY_GATE);
    const needOv = belowGate || astate.needsOverride;
    const canApprove = approver.trim().length >= 3;
    const canOverride = canApprove && ovReason.trim().length >= 15;
    // F05/قرار 4: أي تأخير عن تاريخ التسليم بيمنع الاعتماد لحد قرار موثق (خطة ضغط أو تمديد)
    const finishISO = schedule.cycle || !project.items.length ? '' : dateFor(project.start, Math.max(0, schedule.total - 1), project.weekend).toISOString().slice(0, 10);
    const delayDays = project.deadline && finishISO ? Math.round((Date.parse(finishISO) - Date.parse(project.deadline)) / 86400000) : 0;
    const lateBlock = delayDays > 0;
    const [delayPlan, setDelayPlan] = useState('');
    // قرارات معلّقة = روابط مقترحة محتاجة اعتماد + بنود مش مربوط بسابق — الاعتماد مايتمش وهما موجودين
    // مصدر واحد للعدّ: نفس دالة الشريط والطابور والتصدير — المانع (بنود مش مربوط بسابق) بس
    const pendingDecisions = useMemo(() => pendingDecisionsOf(project).blocking, [project.items]);
    // الاقتراحات مش مانعة للاعتماد، بس لازم تتقال عشان القارئ مايفتكرش إن مفيش حاجة تانية في الطابور
    const suggestedCount = useMemo(() => pendingDecisionsOf(project).suggested, [project.items]);
    // أسماء الموانع الحقيقية اللي واقفة في طريق الاعتماد — من الملاحظات نفسها، مش قايمة احتمالات
    // «راجعهم» تفتح البند المانع نفسه، مش ترجّعك لأول تاب
    const blockerTarget = useMemo(() => {
        const kinds = ['cycle', 'reversed', 'dayzero', 'no-logic', 'unplaced', 'end-driver', 'absurd-prod'];
        const hit = quality.issues.find((issue) => kinds.includes(issue.kind) && (issue.ids || []).length);
        return hit && hit.ids ? hit.ids[0] : null;
    }, [quality.issues]);
    const blockerNames = useMemo(() => {
        const kinds = ['cycle', 'reversed', 'dayzero', 'no-logic', 'unplaced', 'end-driver', 'absurd-prod'];
        const clip = (s: string) => { const x = (s || '').replace(/\s+/g, ' ').trim(); return x.length > 44 ? `${x.slice(0, 44).trim()}…` : x; };
        const label = (issue: { kind: string; count: number; items?: string[]; short?: string; text?: string }): string => {
            const first = clip((issue.items || [])[0] || issue.short || issue.text || '');
            const name = first ? `«${first}»` : '';
            switch (issue.kind) {
                case 'cycle': return 'فيه حلقة دائرية في العلاقات لازم تتفك';
                case 'reversed': return `${issue.count === 1 ? 'علاقة معكوسة واحدة' : `${issue.count} علاقات معكوسة`}`;
                case 'end-driver': return `${name} نهاية المشروع معلّقة عليه — مش رقم صالح للاعتماد`;
                case 'absurd-prod': return `${name} إنتاجيته مش واقعية للوحدة`;
                case 'no-logic': return `${name} معزول — مفيش سابق ولا لاحق`;
                case 'dayzero': return `${name} بيبدأ أول يوم ومش مربوط بسابق`;
                case 'unplaced': return `${name} بيبدأ بعد البداية ومش مربوط بسابق`;
                default: return name || 'قرار محتاج مراجعتك';
            }
        };
        const seen = new Set<string>();
        const out: string[] = [];
        quality.issues.filter((issue) => kinds.includes(issue.kind)).forEach((issue) => {
            const l = label(issue as unknown as { kind: string; count: number; items?: string[]; short?: string; text?: string });
            if (!l || seen.has(l)) return;
            seen.add(l);
            out.push(l);
        });
        return out.slice(0, 3);
    }, [quality.issues]);
    const canApproveNow = pendingDecisions === 0 && !astate.hardBlock && (needOv ? canOverride : canApprove) && (!lateBlock || delayPlan.trim().length >= 20);

    const curve = useMemo(() => {
        const total = Math.max(1, schedule.total);
        const step = Math.max(1, Math.round(total / 60));
        const points: { x: number; y: number }[] = [];
        for (let day = 0; day < total; day += step) points.push({ x: day / total, y: Math.max(0, Math.min(100, an.cum[day] || 0)) });
        points.push({ x: 1, y: 100 });
        return points;
    }, [an.cum, schedule.total]);

    // التكلفة على أقسام المقايسة زي ما هي في الملف
    const costBySection = useMemo(() => {
        const map = new Map<string, number>();
        filtered.forEach((item) => map.set(sectionOf(item), (map.get(sectionOf(item)) || 0) + costOf(item)));
        return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
    }, [filtered]);

    const laborByTrade = useMemo(() => TRADE_ORDER.map((key) => ({
        trade: key,
        label: TRADE_LABEL[key],
        manDays: filtered.filter((item) => item.trade === key).reduce((sum, item) => sum + workersOf(item) * Math.max(1, item.dur), 0),
    })).filter((row) => row.manDays > 0), [filtered]);

    // المسار الحرج الحقيقي (أطول سلسلة واحدة) — عشان الرقم في النص يطابق مدة المشروع بالظبط
    const path = useMemo(() => criticalPath(schedule), [schedule]);
    const pathIds = useMemo(() => new Set(path.ids), [path]);
    const critBySection = useMemo(() => {
        const map = new Map<string, number>();
        filtered.filter((item) => item.critical && pathIds.has(item.id)).forEach((item) => map.set(sectionOf(item), (map.get(sectionOf(item)) || 0) + Math.max(1, item.dur)));
        return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
    }, [filtered, pathIds]);

    const attention = useMemo(() => filtered
        .map((item) => {
            const planned = hasProgress ? itemPlanned(item, an.statusIdx) : null;
            const actual = (item.progress || 0) > 0 ? item.progress || 0 : null;
            const gap = planned != null && actual != null ? planned - actual : 0;
            return { item, planned, actual, gap };
        })
        .filter((row) => row.item.critical || row.gap > 5)
        .sort((a, b) => b.gap - a.gap || (b.item.critical ? 1 : 0) - (a.item.critical ? 1 : 0)), [filtered, hasProgress, an.statusIdx]);
    // بنعرض أول ٥ وبنسيب عدد الباقي ظاهر — قائمة بتقص في صمت ممنوعة
    const attentionShown = useMemo(() => attention.slice(0, 5), [attention]);
    const attentionRest = attention.length - attentionShown.length;

    const palette = ['#c2412d', '#d98324', '#2a6f62', '#3b6ea5', '#7a5ba6', '#8a6d3b', '#4a7a8c'];
    // لون واحد لكل قسم في كل كروت الصفحة: نفس ترتيب المخروط (تكلفة من الأكبر)
    const colorOf = useMemo(() => {
        const map = new Map(costBySection.map(([name], i) => [name, palette[i % palette.length]] as [string, string]));
        return (name: string) => map.get(name) || palette[0];
    }, [costBySection]);
    const maxCost = Math.max(1, ...costBySection.map((row) => row[1]));
    const maxLabor = Math.max(1, ...laborByTrade.map((row) => row.manDays));
    const critRaw = critBySection.reduce((sum, row) => sum + row[1], 0);
    const critTotal = path.days > 0 ? path.days : critRaw;
    const critScale = critRaw > 0 ? critTotal / critRaw : 1; // نسب الأقسام بتتوزع على طول المسار الفعلي فمجموعها 100%
    // ── شريط النظرة العامة (شكل Vela): مخروط الأقسام + التكلفة + كارت غامق ──
    // كل رقم من محرك الجدول/التكلفة نفسه: مفيش رقم مزوّر ولا نسبة مخترعة
    const totalCost = an.totalCost || 0;

    const funnelCols = useMemo(() => {
        // مخروط الأقسام كان بيرسم أول ٥ أقسام بس، فأي قسم سادس كان بيفضل بره المجموع
        // (مشروع فيه ٦ أقسام: الأعمدة بتجمع أقل من الإجمالي بـقيمة القسم السادس)
        const head = costBySection.slice(0, 5);
        const rest = costBySection.slice(5);
        const rows: [string, number][] = rest.length
            ? [...head, ['باقي الأقسام', rest.reduce((acc, r) => acc + r[1], 0)] as [string, number]]
            : head;
        const max = Math.max(1, ...rows.map((r) => r[1]));
        const pcts = pctSplit(rows.map((r) => r[1]), totalCost);
        return rows.map(([name, cost], i) => ({
            name, cost,
            pct: pcts[i],
            h: Math.round((cost / max) * 100),
            // العمود الغامق هو الأكبر (زي الريفيرنس)، ولونه من بالِت الأقسام نفسه
            active: i === 0,
            color: palette[i % palette.length],
        }));
    }, [costBySection, totalCost, critBySection]);
    const critItems = useMemo(() => filtered.filter((item) => item.critical && pathIds.has(item.id)), [filtered, pathIds]);
    // الرقم بيغطي كل البنود الحرجة (مش أطول مسار بس) — عشان العدد والرقم يتكلموا عن نفس المجموعة
    // المعلَم المحسوب («تسليم المشروع») صف على الشاشة بس، مش بند مقايسة — مش داخل عدّاد الحرجة
    const critAll = useMemo(() => filtered.filter((item) => item.critical && item.id !== schedule.finishId), [filtered, schedule.finishId]);
    const critUnpriced = useMemo(() => critAll.filter((item) => !((item.rate || 0) > 0 || (item.extraCost || 0) > 0)), [critAll]);
    const critCost = useMemo(() => critAll.reduce((sum, item) => sum + costOf(item), 0), [critAll]);
    const legendRows = useMemo(() => {
        const head = costBySection.slice(0, 3).map(([name, cost], i) => ({
            name, cost, color: palette[i % palette.length], pct: 0,
        }));
        // الليجند كان بيقف عند ٣ أقسام والشريحة بتقول ٦: بنلم الباقي في سطر واحد
        const rest = costBySection.slice(3);
        if (rest.length) {
            head.push({
                name: rest.length === 1 ? 'وقسم تاني' : `و${rest.length} أقسام تانية`,
                cost: rest.reduce((acc, r) => acc + r[1], 0),
                color: '#94a3b8',
                pct: 0,
            });
        }
        const pcts = pctSplit(head.map((r) => r.cost), totalCost);
        head.forEach((r, i) => { r.pct = pcts[i]; });
        return head;
    }, [costBySection, totalCost]);


    // مستند طباعة مستقل: HTML كامل جوه iframe — مفيش أي اعتماد على تنسيقات الشاشة
    // الطباعة بنفس شكل الشاشة: بناخد نسخة من كارت الداشبورد الحقيقي ونحطها في إطار الطباعة
    // مع نفس تنسيقات التطبيق (بما فيها المتغيّرات والألوان والخطوط)، فالمطبوع = المعروض.
    const buildPrintHtml = (): string => {
        const live = typeof document !== 'undefined' ? document.querySelector('.boq-dash') : null;
        const clone = live ? (live.cloneNode(true) as HTMLElement) : null;
        if (clone) {
            clone.querySelectorAll('.boq-dash-tools, .boq-dash-printpanel, .boq-printpreview, .boq-btn, .boq-pill, .boq-filterchips').forEach((node) => node.remove());
            clone.querySelectorAll('[aria-expanded]').forEach((node) => node.removeAttribute('aria-expanded'));
        }
        let css = '';
        try {
            Array.from(document.styleSheets).forEach((sheet) => {
                try { Array.from(sheet.cssRules).forEach((rule) => { css += rule.cssText + '\n'; }); } catch (e) { void e; }
            });
        } catch (e) { void e; }
        const theme = document.documentElement.getAttribute('data-boq-theme') || 'light';
        const body = clone ? clone.outerHTML : '<p>مفيش محتوى للطباعة.</p>';
        const extra = `
@page { size: ${paper} ${orient}; margin: 8mm; }
html, body { background: #fff !important; }
body { margin: 0; padding: 0; }
.boq-dash { max-width: none !important; width: 100% !important; padding: 0 !important; border: 0 !important; background: transparent !important; box-shadow: none !important; }
.boq-dash * { break-inside: avoid; page-break-inside: avoid; }
.boq-dash-head { margin: 0 0 8px !important; }
.boq-dash-grid, .boq-dash-row, .boq-dash-cards { break-inside: auto; }
.boq-gantt, .boq-table-wrap { overflow: visible !important; max-height: none !important; }
.boq-btn, .boq-pill, button { display: none !important; }
`;
        return `<!doctype html><html dir="rtl" lang="ar" data-boq-theme="${theme}"><head><meta charset="utf-8"><base href="${location.origin}/"><title>${title || 'داشبورد'}</title><style>${css}</style><style>${extra}</style></head><body>${body}</body></html>`;
    };

    // الطباعة من مستند مستقل: بنفتح معاينة (iframe) وبنطبع منها — مفيش أي اعتماد على تنسيقات الشاشة
    const openPreview = () => { setPreview(true); };

    const printNow = () => {
        setPreview(true);
        window.setTimeout(() => {
            const frame = frameRef.current;
            try {
                if (frame && frame.contentWindow) { frame.contentWindow.focus(); frame.contentWindow.print(); return; }
            } catch (e) { /* fall through */ }
            try { window.print(); } catch (e) { /* المستخدم يقدر يطبع من معاينة المتصفح */ }
        }, 400);
    };

    // تاريخ مختصر (يوم/شهر) لسطر الميتا في كارت البند
    const ddmm = (d: Date) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
    // خط صغير جوّه كارت المؤشر: بيرسم سلسلة حقيقية من الجدول المحسوب، ومش بيرسم حاجة لو مفيش سلسلة
    const spark = (vals: number[]) => {
        const v = (vals || []).filter((n) => Number.isFinite(n));
        if (v.length < 2) return null;
        const max = Math.max(...v), min = Math.min(...v, 0);
        const span = max - min || 1;
        const pts = v.map((n, i) => `${((i / (v.length - 1)) * 96 + 2).toFixed(1)},${(22 - ((n - min) / span) * 20).toFixed(1)}`).join(' ');
        return <svg className="boq-kpi-spark" viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden="true" focusable="false"><polyline points={pts} /></svg>;
    };
    return <section className="boq-sec boq-dash" id="boq-s-dash">
        <div className="boq-dash-head">
            <div>
                <h2 className="boq-dash-title">داشبورد</h2>
                <p className="boq-dash-sub">نظرة واحدة على المشروع: المدة والتكلفة والمسار الحرج واللي محتاج عينك — الأرقام من الجدول المحسوب، والأقسام زي ما هي في المقايسة.</p>
            </div>
            <div className="boq-dash-tools">
                <button type="button" className={`boq-btn is-quiet${asTable ? ' is-active' : ''}`} aria-pressed={asTable} onClick={() => setAsTable(!asTable)}>{asTable ? 'عرض كرسوم' : 'عرض كجداول'}</button>
                <button type="button" className={`boq-btn${printOpen ? ' is-active' : ''}`} aria-expanded={printOpen} onClick={() => setPrintOpen(!printOpen)}>طباعة</button>
                <button type="button" className="boq-btn is-primary" onClick={openPreview}>معاينة الطباعة</button>
            </div>
        </div>

        {/* سطر حالة واحد تحت العنوان: الحالة في سطر بدل ما تتجمع من ست كروت */}
        <p className="boq-dash-status">
            {noItems ? 'مفيش بنود لسه — ابدأ من تاب البنود عشان الأرقام تتحسب.' : <>
                <span>{schedule.cycle ? 'الجدول فيه حلقة دائرية محتاجة فك' : `${schedule.total} يوم عمل`}</span>
                <span>بينتهي {end ? fmtDate(end) : '—'}</span>
                <span>الإنجاز المخطط {plannedNow == null ? 'غير مسجل' : <><bdi dir="ltr">{`${plannedNow.toFixed(1)}%`}</bdi>{costPartial ? ` (موزون بالتكلفة — جزئي: ${an.costCoverage.priced} من ${arBand(an.costCoverage.total)} مسعّر)` : ''}</>}</span>
                <span>{lateDays == null ? 'التأخير غير متاح' : lateDays > 0 ? `متأخر ${lateDays} يوم عن الخطة` : 'مطابق للخطة'}</span>
            </>}
        </p>

        {printOpen ? <div className="boq-dash-printpanel">
            <div className="boq-dash-printrow">
                <span className="boq-dash-filter-label">مقاس الورق</span>
                <button type="button" className={`boq-pill${paper === 'A4' ? ' is-on' : ''}`} onClick={() => setPaper('A4')}>A4</button>
                <button type="button" className={`boq-pill${paper === 'A3' ? ' is-on' : ''}`} onClick={() => setPaper('A3')}>A3</button>
                <span className="boq-dash-filter-label">الاتجاه</span>
                <button type="button" className={`boq-pill${orient === 'portrait' ? ' is-on' : ''}`} onClick={() => setOrient('portrait')}>طولي</button>
                <button type="button" className={`boq-pill${orient === 'landscape' ? ' is-on' : ''}`} onClick={() => setOrient('landscape')}>عرضي</button>
            </div>
            <div className="boq-dash-printrow">
                <span className="boq-dash-filter-label">اللي يتحط في الطباعة</span>
                {([['kpi', 'المؤشرات'], ['curve', 'منحنى S'], ['cost', 'التكلفة على الأقسام'], ['labor', 'العمالة'], ['crit', 'المسار الحرج'], ['attn', 'البنود المحتاجة عينك']] as [keyof PrintToggles, string][]).map(([key, label]) => (
                    <button key={key} type="button" className={`boq-pill${inc[key] ? ' is-on' : ''}`} aria-pressed={inc[key]} onClick={() => setInc({ ...inc, [key]: !inc[key] })}>{label}</button>
                ))}
            </div>
            <div className="boq-dash-printrow">
                <button type="button" className="boq-btn is-primary" onClick={printNow}>طباعة / حفظ PDF</button>
                <small className="boq-muted">هيتطبع القسم الحالي بس (الفلتر اللي مختاره). اختار «كل الأقسام» لو عايز المشروع كله.</small>
            </div>
        </div> : null}

        {sections.length > 1 ? <div className="boq-dash-filters" role="group" aria-label="فلاتر الداشبورد">
            <span className="boq-dash-filter-label">القسم (زي المقايسة)</span>
            <button type="button" className={`boq-pill${sec === 'all' ? ' is-on' : ''}`} onClick={() => setSec('all')}>كل الأقسام</button>
            {sections.map((name) => <button key={name} type="button" className={`boq-pill${sec === name ? ' is-on' : ''}`} onClick={() => setSec(name)}>{name}</button>)}
        </div> : null}

        <div className="boq-dash-printhead">
            <b>{title || 'داشبورد المشروع'}</b>
            <span>{sec === 'all' ? 'كل الأقسام' : sec} · {new Date().toLocaleDateString('ar-EG-u-nu-latn')}</span>
        </div>

        {inc.kpi ? <div className="boq-vz">
            <div className="boq-vz-card boq-vz-funnel">
                <div className="boq-vz-head">
                    <b>توزيع التكلفة على الأقسام</b>
                    <span className="boq-vz-hint">{hasPrices ? (project.items.some((it) => it.rate > 0 && it.rateSrc !== 'file' && it.rateSrc !== 'manual') ? 'فيها أسعار تقديرية — راجع مصدر كل سعر' : 'من أسعار مؤكدة (ملفك أو إدخالك)') : 'البنود من غير أسعار'}</span>
                </div>
                {noItems || !funnelCols.length ? <p className="boq-dash-empty">{noItems ? 'مفيش بنود لسه — ضيف بنود المقايسة عشان التوزيع يتحسب.' : 'مفيش أقسام في المقايسة.'}</p> : <div className="boq-vz-cols" role="list">
                    {funnelCols.map((col) => <div role="listitem" key={col.name} className={`boq-vz-col${col.active ? ' is-on' : ''}`} title={`${col.name} — ${hasPrices ? `${money(col.cost)} ج.م` : 'من غير سعر'} (${col.pct}%)`}>
                        <span className="boq-vz-cname">{col.name}</span>
                        <b className="boq-vz-cval">{hasPrices ? money(col.cost) : '—'}</b>
                        <span className="boq-vz-pctm">{col.pct}%</span>
                        <span className="boq-vz-pct">{col.pct}%</span>
                        <div className="boq-vz-track"><div className="boq-vz-bar" style={{ ['--vzh' as string]: `${Math.max(4, col.h)}%`, background: col.color } as React.CSSProperties} /></div>
                    </div>)}
                </div>}
            </div>

            <div className="boq-vz-card boq-vz-total">
                <div className="boq-vz-head"><b>{project.items.some((it) => !(it.rate > 0)) ? 'إجمالي البنود المسعّرة' : 'إجمالي التكلفة'}</b><span className="boq-vz-hint">{project.items.length} بند{project.items.some((it) => !(it.rate > 0)) ? ` · ${project.items.filter((it) => !(it.rate > 0)).length} من غير سعر` : ''}</span></div>
                <b className="boq-vz-big" title="مجموع تكلفة كل البنود المسعّرة">{hasPrices ? money(totalCost) : 'غير مسجل'}</b>
                {hasPrices ? <span className="boq-vz-unit">ج.م{project.items.some((it) => it.rate > 0 && it.rateSrc !== 'file' && it.rateSrc !== 'manual') ? ' · فيها تقديري' : ' · مؤكدة'}</span> : null}
                <span className={`boq-vz-chip${hasPrices ? '' : ' is-muted'}`}>{hasPrices ? `${costBySection.length} أقسام · ${critItems.length} على أطول مسار حرج` : 'البنود من غير أسعار'}</span>
                {hasPrices && legendRows.length ? <>
                    <div className="boq-vz-stack" aria-hidden="true">
                        {legendRows.map((row) => <span key={row.name} style={{ width: `${Math.max(4, row.pct)}%`, background: row.color }} />)}
                    </div>
                    <ul className="boq-vz-legend">
                        {legendRows.map((row) => <li key={row.name}><span className="boq-vz-dot" style={{ background: row.color }} />{row.name}<b>{row.pct}%</b><span className="boq-vz-amt">{money(row.cost)}</span></li>)}
                    </ul>
                </> : null}
            </div>

            <div className="boq-vz-card boq-vz-dark">
                <span className="boq-vz-dbadge">جدول</span>
                {hasPrices ? <span className="boq-vz-dlabel">تكلفة البنود الحرجة{critUnpriced.length ? ' (جزئي)' : ''}</span> : null}
                <b className="boq-vz-dbig">{hasPrices ? money(critCost) : `${arBand(critAll.length)}`}</b>
                {hasPrices ? <span className="boq-vz-dunit">ج.م</span> : null}
                <p className="boq-vz-dnote">{arBand(critAll.length)} حرجة{critUnpriced.length ? ` · ${critUnpriced.length} من غير سعر (مش داخل الرقم)` : ' · كلهم مسعّرين'}</p>
                <p className="boq-vz-dnote">منهم {critItems.length} على أطول مسار حرج</p>
                {(() => { const zero = schedule.items.filter((it) => it.critical && it.id !== schedule.finishId).length; const extra = zero - critItems.length; return extra > 0 ? <p className="boq-vz-dnote">وفيه {extra} حرجة على مسارات موازية</p> : null; })()}
                <div className="boq-vz-dbtns">
                    {onGoPage ? <button type="button" className="boq-vz-pill" onClick={() => onGoPage('items')}>راجع البنود</button> : null}
                    {onGoPage ? <button type="button" className="boq-vz-ghost" onClick={() => onGoPage('schedule')}>الخطة</button> : null}
                </div>
            </div>
        </div> : null}

        {inc.kpi ? <p className="boq-muted boq-unitnote">المدد كلها بأيام عمل (من غير الإجازة الأسبوعية المحددة في إعدادات المشروع)، وتواريخ البداية والنهاية تقويمية.</p> : null}
        {inc.kpi && onGoPage && actualNow == null ? <div className="boq-dash-cta"><span>كارت الإنجاز الفعلي فاضي لأن مفيش تقدم متسجل لسه.</span> <button type="button" className="boq-btn is-primary" onClick={() => onGoPage('progress')}>سجّل التقدم من المتابعة</button></div> : null}

        <div className="boq-dash-card boq-quality">
            <div className="boq-dash-card-head"><b>جودة الجدول</b><span>{noItems ? 'مفيش بنود لسه' : `الدرجة ${scoreText(quality.score)}/100 · ${pendingDecisions > 0 && !astate.hardBlock ? 'مبدئيًا — مش جاهز' : astate.label}`}</span></div>
            {!noItems && quality.scoreNote ? <p className="boq-note is-warn" role="status">{quality.scoreNote}</p> : null}
            <p className="boq-dash-empty">{noItems ? 'ضيف بنود الأول، وبعدها الدرجة دي هتقولك إيه اللي محتاج ضبط في الجدول.' : (pendingDecisions > 0 && /^الجدول سليم/.test(quality.summary) ? `مفيش تعارضات في التواريخ — فاضل ${pendingDecisions} قرار تشغيلي.` : pendingDecisions > 0 ? `${quality.summary} وفاضل ${pendingDecisions} قرار تشغيلي.` : quality.summary)}</p>
            <details className="boq-qhelp"><summary>إزاي الدرجة دي بتتحسب؟</summary><p className="boq-muted">الدرجة من 100 بتنزل بحسب نوع الملاحظات المذكورة تحت وعدد البنود المتأثرة. أكتر خصم للبنود اللي من غير أي علاقة ربط، وبعدها البنود المفتوحة البداية أو النهاية، وبعدها باقي الملاحظات (تأخير طويل، عوم عالي). كل ما تعالج ملاحظة الدرجة بتعلى.</p></details>
            {!noItems ? <div className="boq-fixbar">
                <button type="button" className="boq-btn is-primary boq-fixall" disabled={!onChange} title={batchCount ? '' : 'مفيش إصلاح تلقائي في اللي فاضل — اضغط وشوف السبب'} onClick={startFixAll}>✦ صلح كل الملاحظات{batchCount ? ` (${batchCount})` : ''}</button>
            </div> : null}
            {!noItems && quality.issues.length ? <ul className="boq-issues">
                {quality.issues.map((entry) => <li key={entry.kind}>
                    <span className="boq-issue-text"><b>{arBand(entry.count)}</b> — {entry.text}{entry.items.length ? <span className="boq-muted"> (مثال: {entry.items.slice(0, 3).join('، ')})</span> : null}</span>
                    <span className="boq-issue-acts">
                        {INFORMATIONAL.includes(entry.kind)
                            ? <button type="button" className="boq-btn boq-dismissbtn" disabled={!onChange} onClick={() => dismiss(entry.kind)}>تجاهل من التقييم</button>
                            : (() => {
                                const p = planRepair(entry.kind, project, quality);
                                const auto = !!(p.pairs.length || p.lags.length || p.links.length);
                                // مفيش إصلاح تلقائي آمن: الزرار ما يوعدش بحاجة، بيشرح ويوديك للبند
                                return auto
                                    ? <button type="button" className="boq-btn is-primary boq-fixbtn" disabled={!onChange} onClick={() => startFix(entry.kind)}>✦ صلح</button>
                                    : <button type="button" className="boq-btn boq-fixbtn" disabled={!onChange} onClick={() => startFix(entry.kind)}>إزاي أصلحها؟</button>;
                            })()}
                    </span>
                </li>)}
            </ul> : null}
            {dismissed.length ? <details className="boq-qdismissed"><summary>ملاحظات متجاهلة ({dismissed.length})</summary>
                <ul className="boq-issues">{dismissed.map((kind) => <li key={'d' + kind}>
                    <span className="boq-issue-text">{KIND_LABEL[kind] || kind}</span>
                    <span className="boq-issue-acts"><button type="button" className="boq-btn boq-dismissbtn" disabled={!onChange} onClick={() => restore(kind as QualityKind)}>رجّعها للتقييم</button></span>
                </li>)}</ul>
            </details> : null}
            {fixNoteShown ? <p className="boq-note is-ok" role="status">{fixNoteShown}{undoSnap ? <> <button type="button" className="boq-btn is-quiet" onClick={undoRepair}>تراجع</button></> : null}</p> : null}
            {fixPlan ? <div className="boq-modal" role="dialog" aria-label={bulk ? 'صلح كل الملاحظات' : 'صلح'}>
                <div className="boq-modal-head"><h2>{bulk ? 'صلح كل الملاحظات' : 'صلح'}</h2><button type="button" className="boq-x" aria-label="اقفل" onClick={() => { setFixPlan(null); setBulk(false); }}>×</button></div>
                {fixPlan.manual ? <p className="boq-p">{fixPlan.manual}</p> : <>
                    {bulk ? <p className="boq-p">الدفعة فيها {fixPlan.pairs.length + fixPlan.lags.length + (fixPlan.defaults && fixPlan.defaults.length ? fixPlan.defaults.length : fixPlan.links.length)} إصلاح: {[fixPlan.pairs.length ? `${fixPlan.pairs.length} اتجاه رابط` : '', fixPlan.lags.length ? `${fixPlan.lags.length} فارق رابط` : '', (fixPlan.defaults && fixPlan.defaults.length ? fixPlan.defaults.length : fixPlan.links.length) ? `${arRel(fixPlan.defaults && fixPlan.defaults.length ? fixPlan.defaults.length : fixPlan.links.length)} جديد` : ''].filter(Boolean).join(' و')}. «تراجع» واحد بيرجّع الدفعة كلها.</p> : null}
                    {fixPlan.pairs.length ? <>
                        <p className="boq-p">{fixPlan.pairs.length === 1 ? 'هقلب رابط واحد لاتجاهه الصح' : fixPlan.pairs.length === 2 ? 'هقلب رابطين لاتجاههم الصح' : `هقلب ${fixPlan.pairs.length} روابط لاتجاهها الصح`} — دي العلاقات اللي هتتغير بالظبط:</p>
                        <ul className="boq-issues">{fixPlan.pairs.map((pr) => <li key={pr.a + pr.b}><span className="boq-issue-text">«{shortName(pr.bName)}» سابق «{shortName(pr.aName)}» (بدل العكس) — نفس النوع {pr.type}{pr.lag ? ` والفارق ${pr.lag} يوم` : ''}</span></li>)}</ul>
                    </> : null}
                    {fixPlan.lags.length ? <>
                        <p className="boq-p">{fixPlan.lags.length === 1 ? 'هقصّر فارق رابط واحد لصفر' : fixPlan.lags.length === 2 ? 'هقصّر فارقي رابطين لصفر' : `هقصّر فروق ${fixPlan.lags.length} روابط لصفر`} — الفارق أطول من مدة البند اللي قبله، فمش وقت شغل معتاد:</p>
                        <ul className="boq-issues">{fixPlan.lags.map((f) => <li key={f.from + '>' + f.to}><span className="boq-issue-text">«{shortName(f.fromName)}» → «{shortName(f.toName)}»: الفارق من {f.lag} يوم إلى 0 — اللاحق بيتحرك بدري بالفارق ده إلا لو رابط تاني ماسكه، والتراجع متاح.</span></li>)}</ul>
                    </> : null}
                    {fixPlan.links.length ? <>
                        {fixPlan.defaults && fixPlan.defaults.length ? <p className="boq-p">اربط الـ{fixPlan.itemsCount || fixPlan.defaults.length} كلهم — {fixPlan.itemsCount || fixPlan.defaults.length} بند محتاج رابط، والاقتراح {fixPlan.defaults.length} رابط: كل بند لأقرب بند بعده في نفس القسم، وإلا نهاية المشروع.{fixPlan.links.length > fixPlan.defaults.length ? ` وفيه ${fixPlan.links.length - fixPlan.defaults.length} اقتراح بديل تختاره بنفسك من الصفوف.` : ''}</p> : <p className="boq-p">{fixPlan.links.length === 1 ? 'هضيف رابط واحد للبند اللي كان معلّق' : `هضيف ${fixPlan.links.length} روابط للبنود اللي كانت معلّقة`} — دي الروابط بالظبط:</p>}
                        <details className="boq-qhelp" {...(fixPlan.links.length > 8 ? {} : { open: true })}><summary>{fixPlan.links.length > 8 ? `اعرض الـ${fixPlan.links.length} رابط` : 'الروابط بالظبط'}</summary><ul className="boq-issues">{fixPlan.links.map((f) => <li key={f.from + '>' + f.to}>
                            <span className="boq-issue-text">«{shortName(f.fromName)}» سابق «{shortName(f.toName)}» — {f.why}.</span>
                            {f.alt ? <span className="boq-issue-acts"><button type="button" className="boq-btn is-primary boq-fixbtn" onClick={() => forceLink(f)}>اربطها كده</button></span> : null}
                        </li>)}</ul></details>
                    </> : null}
                    {fixPlan.choices.length ? <>
                        <p className="boq-p">دي أزواج مفيش قاعدة بتحدد اتجاهها الصح — تقلبها بنفسك أو تسيبها:</p>
                        <ul className="boq-issues">{fixPlan.choices.map((pr) => <li key={'c' + pr.a + pr.b}>
                            <span className="boq-issue-text">«{shortName(pr.aName)}» سابق «{shortName(pr.bName)}» — {pr.type}{pr.lag ? ` والفارق ${pr.lag} يوم` : ''}</span>
                            <span className="boq-issue-acts">
                                <button type="button" className="boq-btn is-primary boq-fixbtn" onClick={() => forceFlip(pr)}>اقلبها</button>
                            </span>
                        </li>)}</ul>
                    </> : null}
                    {bulk && skipped.length ? <p className="boq-note">مش هلمس: {skipped.join(' · ')} — دي معلومات أو محتاجة قرارك، مش إصلاح تلقائي.</p> : null}
                    {fixPlan.blocked.length ? <p className="boq-note is-warn">{fixPlan.blocked.join(' ')}</p> : null}
                </>}
                <div className="boq-modal-acts">
                    {fixPlan.manual ? <>
                        {fixIssue?.ids?.length ? <button type="button" className="boq-btn is-primary" onClick={() => { setFixPlan(null); onOpenItem?.(fixIssue.ids[0]); }}>افتح البند</button> : null}
                        <button type="button" className="boq-btn" onClick={() => { setFixPlan(null); onGoPage?.('schedule'); }}>افتح العلاقات ← مراجعة المقترحات</button>
                        <button type="button" className="boq-btn is-quiet" onClick={() => setFixPlan(null)}>اقفل</button>
                    </> : <>
                        {fixPlan.pairs.length || fixPlan.lags.length || fixPlan.links.length ? <button type="button" className="boq-btn is-primary" onClick={doFix}>{bulk ? 'نفّذ الدفعة' : 'نفّذ الإصلاح'}</button> : null}
                        <button type="button" className="boq-btn is-quiet" onClick={() => { setFixPlan(null); setBulk(false); }}>إلغاء</button>
                    </>}
                </div>
            </div> : null}
            {onApprove ? <div className="boq-approve">
                {approved ? <p className="boq-note is-ok" role="status">معتمد في {fmtDate(new Date(approved.at))} بدرجة {scoreText(approved.score)}/100 — باسم {approved.by}{approved.reason ? ` · تجاوز بسبب: ${approved.reason}` : ''}{approved.delayPlan ? ` · قرار التأخير: ${approved.delayPlan}` : ''}</p> : <div className="boq-approve-form">
                    {pendingDecisions > 0 && !astate.hardBlock && !needOv ? <p className="boq-note is-warn" role="status">الحالة: <b>مش جاهز للاعتماد</b> — فاضل {pendingDecisions} قرار معلّق. الدرجة {scoreText(quality.score)} — {belowGate ? `تحت العتبة (${QUALITY_GATE})` : `عدّت العتبة (${QUALITY_GATE})`}، بس الجدول فيه قرارات لسه محتاجة قرارك.</p> : null}
                    {pendingDecisions === 0 && suggestedCount > 0 && !astate.hardBlock ? <p className="boq-note" role="status">فيه <b>{suggestedCount === 1 ? 'اقتراح واحد' : suggestedCount === 2 ? 'اقتراحين' : suggestedCount <= 10 ? `${suggestedCount} اقتراحات` : `${suggestedCount} اقتراح`}</b> في الطابور — مش مانعين للاعتماد، بس لسه محتاجين مراجعتك.</p> : null}
                    {astate.hardBlock ? <p className="boq-note is-err" role="alert">الجدول غير صالح للاعتماد ومفيش تجاوز: {astate.reasons.join('، ')}. صلّح العلاقات في «العلاقات ← مراجعة المقترحات» الأول.</p> : needOv ? <p className="boq-note is-warn">الحالة «{astate.label}»: {astate.reasons.join('، ')}. الدرجة {scoreText(quality.score)} — {belowGate ? `تحت العتبة (${QUALITY_GATE})` : `فوق العتبة (${QUALITY_GATE})`}. الاعتماد مقفول إلا بتجاوز مكتوب: الاسم والسبب بيتسجلوا مع المشروع وبيظهروا في التقرير.</p> : pendingDecisions > 0 ? null : <p className="boq-note">الدرجة {scoreText(quality.score)} — عدّت العتبة ({QUALITY_GATE}). اكتب اسم المعتمِد واضغط اعتماد.</p>}
                    <label className="boq-field"><span>اسم المعتمِد</span><input className="boq-input" value={approver} onChange={(e) => setApprover(e.target.value)} placeholder="اسمك كما تحب يظهر في التقرير" /></label>
                    {needOv ? <label className="boq-field"><span>سبب التجاوز (15 حرف على الأقل)</span><textarea className="boq-input" rows={2} value={ovReason} onChange={(e) => setOvReason(e.target.value)} placeholder="مثال: المسار الحرج متعمد، والسماحية العالية على بنود التوريد" /></label> : null}
                    {lateBlock ? <div className="boq-approve-late"><p className="boq-note is-err" role="alert">الجدول متأخر <b>{delayDays}</b> يوم تقويمي عن تاريخ التسليم ({project.deadline}). ممنوع الاعتماد قبل قرار موثق: خطة ضغط بمدد فعلية أو تمديد رسمي.</p><label className="boq-field"><span>قرار موثق للتأخير (20 حرف على الأقل)</span><textarea className="boq-input" rows={2} value={delayPlan} onChange={(e) => setDelayPlan(e.target.value)} placeholder="مثال: تمديد معتمد من المالك 160 يوم بخطاب رقم 12، أو خطة ضغط بزيادة أطقم بنود المسار الحرج" /></label></div> : null}
                    {pendingDecisions > 0 ? <p className="boq-note is-err" role="alert">فاضل <b>{pendingDecisions === 1 ? 'قرار واحد' : pendingDecisions === 2 ? 'قرارين' : pendingDecisions <= 10 ? `${pendingDecisions} قرارات` : `${pendingDecisions} قرار`}</b> قبل الاعتماد: {blockerNames.length ? blockerNames.join(' · ') : `${suggestedCount === 1 ? 'رابط مقترح واحد' : `${suggestedCount} روابط مقترحة`} محتاجة قرارك`}. والاعتماد مقفول لحد ما تحسمها. <button type="button" className="boq-linkbtn" onClick={() => { if (blockerTarget && onOpenItem) onOpenItem(blockerTarget); else onGoPage?.('schedule'); }}>راجعهم</button>{suggestedCount > 0 ? <span className="boq-muted"> · +{suggestedCount === 1 ? 'اقتراح واحد' : suggestedCount === 2 ? 'اقتراحين' : suggestedCount <= 10 ? `${suggestedCount} اقتراحات` : `${suggestedCount} اقتراح`} في الطابور (مش مانعين للاعتماد)</span> : null}</p> : null}
                    <button type="button" className="boq-btn is-primary" disabled={!canApproveNow} title={pendingDecisions > 0 ? 'فاضل قرارات معلّقة — راجعها الأول' : !canApproveNow ? (lateBlock && delayPlan.trim().length < 20 ? 'اكتب قرار التأخير الموثق الأول' : needOv ? 'اكتب الاسم وسبب التجاوز' : 'اكتب اسم المعتمِد') : 'اعتماد'} onClick={() => onApprove({ at: new Date().toISOString(), score: quality.score, by: approver.trim(), ...(needOv ? { reason: ovReason.trim() } : {}), ...(lateBlock ? { delayPlan: delayPlan.trim() } : {}) })}>{lateBlock ? 'اعتماد بتأخير موثق' : needOv ? 'اعتماد بتجاوز' : 'اعتماد الجدول'}</button>
                </div>}
            </div> : null}
        </div>

        {!noItems && onApplyCloseout ? <div className="boq-dash-card">
            <div className="boq-dash-card-head"><b>إغلاق الأطراف المفتوحة</b><span>اقتراح للعرض — مش بيتطبق لوحده</span></div>
            <details className="boq-qhelp" onToggle={(e) => { if ((e.target as HTMLDetailsElement).open && !plan) setPlan(planCloseout(schedule, project, () => 'cl' + Math.random().toString(36).slice(2, 9))); }}>
                <summary>اعرض الاقتراح</summary>
                {plan ? <>
                    <p className="boq-muted">المقترح: معلَم تسليم لكل تخصص فيه أطراف مفتوحة، وبعده «تسليم المشروع»، و{arBand(plan.open)} مفتوح يتوصل بمعلَم تخصصه بعلاقة FS بفارق صفر — {plan.newItems.length} معلَم و{plan.links} علاقة. مفيش أي تغيير على الجدول قبل ما تدوس «طبّق».</p>
                    <div className="boq-scroll"><table className="boq-table2"><thead><tr><th>المعلَم</th><th>البنود المربوطة</th></tr></thead><tbody>
                        {plan.byTrade.map((t) => <tr key={t.code}><td>{t.name}</td><td>{arBand(t.count)}</td></tr>)}
                        <tr><td>{plan.handover.name}</td><td>{arBand(plan.byTrade.length)}</td></tr>
                    </tbody></table></div>
                    {plan.ends.some((e) => e.farGap) ? <p className="boq-note is-warn">فيه {arBand(plan.ends.filter((e) => e.farGap).length)} بيفضل له أكتر من {Math.round(FAR_GAP_SHARE * 100)}% من مدة المشروع قبل التسليم — دول ناقصهم تابع جوه الشغل نفسه، مش بس معلَم تسليم: {plan.ends.filter((e) => e.farGap).slice(0, 5).map((e) => e.code || e.name.slice(0, 20)).join('، ')}.</p> : null}
                    <div className="boq-tools">
                        <button type="button" className="boq-btn is-primary" onClick={() => { setCloseApplied(project.items); onApplyCloseout(project.items.concat(plan.newItems)); setPlan(null); }}>طبّق الاقتراح</button>
                    </div>
                </> : null}
                {closeApplied ? <div className="boq-tools"><button type="button" className="boq-btn" onClick={() => { onApplyCloseout(closeApplied); setCloseApplied(null); setPlan(null); }}>ارجع زي ما كان</button><span className="boq-muted">طبّقت الاقتراح — ده بيرجّع البنود والعلاقات زي ما كانت قبل التطبيق بالظبط.</span></div> : null}
            </details>
        </div> : null}

        <div className="boq-dash-row boq-row-a">
            {inc.curve ? (cyc || noItems ? <div className="boq-dash-card">
                <div className="boq-dash-card-head"><b>منحنى S (ملخص) — المخطط مقابل خط مرجعي</b><span>{noItems ? 'مفيش بيانات' : 'متوقف'}</span></div>
                <p className="boq-dash-empty">{noItems ? 'مفيش منحنى لسه: ضيف بنود ومددها، وبعدها المنحنى هيترسم لوحده.' : <>مفيش منحنى محسوب: في الجدول حلقة مقفولة في العلاقات، وأي رقم هنا هيطلع كاذب. صلّح العلاقات من «العلاقات ← مراجعة المقترحات»، والمنحنى هيرجع لوحده.{onGoPage ? <> <button type="button" className="boq-linkbtn" onClick={() => onGoPage('schedule')}>افتح الجدول</button></> : null}</>}</p>
            </div> : <div className="boq-dash-card">
                <div className="boq-dash-card-head"><b>منحنى S (ملخص) — المخطط مقابل خط مرجعي</b><span>% من الشغل التراكمي</span></div>
                <svg className="boq-dash-svg" viewBox="0 0 320 150" role="img" aria-label="منحنى S">
                    <line x1="34" y1="10" x2="34" y2="128" className="boq-dash-axis" />
                    <line x1="34" y1="128" x2="312" y2="128" className="boq-dash-axis" />
                    {[0, 25, 50, 75, 100].map((value) => <g key={value}>
                        <line x1="30" y1={128 - (value / 100) * 112} x2="312" y2={128 - (value / 100) * 112} className="boq-dash-grid" />
                        <text x="28" y={132 - (value / 100) * 112} className="boq-dash-tick" textAnchor="end">{value}</text>
                    </g>)}
                    <polyline className="boq-dash-linear" points="34,128 312,16" />
                    <polyline className="boq-dash-planned" points={curve.map((point) => `${34 + point.x * 278},${128 - (point.y / 100) * 112}`).join(' ')} />
                    {curve.filter((_, i) => i % Math.max(1, Math.round(curve.length / 6)) === 0).map((point) => <circle key={`d${point.x}`} cx={34 + point.x * 278} cy={128 - (point.y / 100) * 112} r="2.6" className="boq-dash-cdot" />)}
                    {actualNow != null && an.statusIdx >= 0 ? <g>
                        <line x1={34 + (an.statusIdx / Math.max(1, schedule.total)) * 278} y1="10" x2={34 + (an.statusIdx / Math.max(1, schedule.total)) * 278} y2="128" className="boq-dash-statusline" />
                        <circle cx={34 + (an.statusIdx / Math.max(1, schedule.total)) * 278} cy={128 - (actualNow / 100) * 112} r="4.5" className="boq-dash-actualdot" />
                        <text x={34 + (an.statusIdx / Math.max(1, schedule.total)) * 278} y={128 - (actualNow / 100) * 112 - 8} className="boq-dash-dotlabel" textAnchor="middle">{actualNow.toFixed(1)}%</text>
                    </g> : null}
                </svg>
                <div className="boq-dash-legend">
                    <span><i className="boq-dash-key is-planned" />المخطط</span>
                    <span><i className="boq-dash-key is-linear" />خط مرجعي خطي</span>
                    <span>{actualNow == null ? <em className="boq-dash-muted">الفعلي: غير مسجل</em> : <><i className="boq-dash-key is-actual" />الفعلي</>}</span>
                </div>
                <p className="boq-dash-sub">النسخة التفصيلية بمؤشرات SPI والمتأخرات تحت في نفس الصفحة: «منحنى S والتقدم المخطط (تفصيلي)».</p>
            </div>) : null}

            {inc.cost ? <div className="boq-dash-card">
                <div className="boq-dash-card-head"><b>توزيع التكلفة على أقسام المقايسة (ملخص)</b><span>{hasPrices ? 'تقديرية' : 'غير مسجل'}</span></div>
                {!hasPrices ? <p className="boq-dash-empty">مفيش أسعار مسجلة على البنود — التكلفة هتفضل «غير مسجل» لحد ما تحط الأسعار.{onGoPage ? <> <button type="button" className="boq-linkbtn" onClick={() => onGoPage('cost')}>افتح تاب التكلفة</button></> : null}</p>
                    : asTable ? <table className="boq-dash-table"><thead><tr><th>القسم</th><th>التكلفة</th></tr></thead><tbody>
                        {costBySection.map(([name, value]) => <tr key={name}><td>{name}</td><td>{money(value)}</td></tr>)}
                    </tbody></table>
                        : <div className="boq-dash-bars">
                            {costBySection.map(([name, value]) => <div className="boq-dash-bar" key={name}>
                                <span className="boq-dash-bar-label" title={name}>{name}</span>
                                <span className="boq-dash-bar-track"><i style={{ width: `${(value / maxCost) * 100}%`, background: colorOf(name) }} /></span>
                                <span className="boq-dash-bar-value">{money(value)}</span>
                            </div>)}
                        </div>}
            </div> : null}

            <div className="boq-dash-card boq-counts">
                <div className="boq-dash-card-head"><b>أعداد المشروع</b><span>{sec === 'all' ? 'كل الأقسام' : sec}</span></div>
                <div className="boq-counts-grid">
                    <div><b>{schedule.itemCount || schedule.items.length}</b><span>بند في الجدول</span></div>
                    <div><b>{sections.length}</b><span>قسم في المقايسة</span></div>
                    <div><b>{critAll.length}</b><span>بند حرج (سماحية صفر)</span></div>
                    <div><b>{Math.round(schedule.total)}</b><span>يوم عمل</span></div>
                </div>
                {/* رقم واحد للحرج في كل الشاشات: سماحية صفر. والشرح بيقول الرقم ده جاي منين */}
                <p className="boq-dash-sub boq-critnote">{critAll.length === critItems.length
                    ? `الـ${critAll.length} كلهم على أطول مسار واحد.`
                    : `${critItems.length} على أطول مسار + ${critAll.length - critItems.length} على مسارات موازية — الرقم واحد في كل الشاشات: سماحية صفر.`}</p>
            </div>
        </div>

        <div className="boq-dash-row boq-row-b">
            {inc.labor ? <div className="boq-dash-card">
                <div className="boq-dash-card-head"><b>العمالة حسب التخصص</b><span>يوم عمل = عمال البند × مدته</span></div>
                {laborByTrade.length === 0 ? <p className="boq-dash-empty">مفيش بنود في الفلتر الحالي.</p>
                    : asTable ? <table className="boq-dash-table"><thead><tr><th>التخصص</th><th>أيام عمل</th></tr></thead><tbody>
                        {laborByTrade.map((row) => <tr key={row.trade}><td>{row.label}</td><td>{Math.round(row.manDays)}</td></tr>)}
                    </tbody></table>
                        : <div className="boq-dash-bars">
                            {laborByTrade.map((row) => <div className="boq-dash-bar" key={row.trade}>
                                <span className="boq-dash-bar-label">{row.label}</span>
                                <span className="boq-dash-bar-track"><i className="is-alt" style={{ width: `${(row.manDays / maxLabor) * 100}%`, background: colorOf(row.label) }} /></span>
                                <span className="boq-dash-bar-value">{Math.round(row.manDays)}</span>
                            </div>)}
                        </div>}
            </div> : null}

            {inc.crit ? <div className="boq-dash-card">
                <div className="boq-dash-card-head"><b>المسار الحرج</b><span>{cyc ? 'متوقف' : 'حسب أقسام المقايسة'}</span></div>
                {cyc ? <p className="boq-dash-empty">مفيش مسار حرج محسوب: في الجدول حلقة مقفولة في العلاقات، فطول المسار ده رقم كاذب. صلّح العلاقات من «العلاقات ← مراجعة المقترحات» والمسار هيرجع لوحده.</p>
                    : critTotal === 0 ? <p className="boq-dash-empty">مفيش بنود حرجة في الفلتر الحالي.</p>
                    : <div className="boq-dash-donut-wrap">
                        <svg viewBox="0 0 120 120" className="boq-dash-donut" role="img" aria-label="المسار الحرج">
                            {(() => {
                                let offset = 0;
                                return critBySection.map(([name, days], index) => {
                                    const dash = critRaw > 0 ? (days / critRaw) * 100 : 0;
                                    const circle = <circle key={name} cx="60" cy="60" r="46" fill="none" stroke={colorOf(name)} strokeWidth="16"
                                        strokeDasharray={`${dash} ${100 - dash}`} strokeDashoffset={-offset} transform="rotate(-90 60 60)" />;
                                    offset += dash;
                                    return circle;
                                });
                            })()}
                            <text x="60" y="56" textAnchor="middle" className="boq-dash-donut-value">{Math.round(critTotal)}</text>
                            <text x="60" y="70" textAnchor="middle" className="boq-dash-donut-label">مدة المشروع</text>
                            <text x="60" y="82" textAnchor="middle" className="boq-dash-donut-label">(يوم)</text>
                        </svg>
                        <ul className="boq-dash-legend-list">
                            {critBySection.map(([name, days]) => <li key={name}><i style={{ background: colorOf(name) }} />{name}<span>{days} يوم · {critRaw ? Math.round((days / critRaw) * 100) : 0}%</span></li>)}
                        </ul>
                        {critRaw !== critTotal ? <p className="boq-dash-sub">مجموع مدد بنود المسار {critRaw} يوم، ومدة المشروع {Math.round(critTotal)} يوم — الفرق فواصل معالجة وانتظار بين البنود على المسار نفسه.</p> : null}
                    </div>}
            </div> : null}
        </div>

        {inc.attn ? <div className="boq-dash-card">
            <div className="boq-dash-card-head"><b>أهم 5 بنود محتاجة عينك</b><span>{cyc ? 'متوقف' : 'حرجة أو متأخرة'}</span></div>
            {cyc ? <p className="boq-dash-empty">مفيش بنود حرجة محسوبة: في الجدول حلقة مقفولة في العلاقات، فتصنيف «حرج» هنا رقم كاذب. صلّح العلاقات من «العلاقات ← مراجعة المقترحات» والتصنيف هيرجع لوحده.</p>
                : attention.length === 0 ? <p className="boq-dash-empty">مفيش بنود حرجة أو متأخرة في الفلتر الحالي.</p>
                : <div className="boq-dash-attn">
                    {attentionShown.map((row) => <button type="button" key={row.item.id} className="boq-dash-attn-row" onClick={() => onOpenItem && onOpenItem(row.item.id)}>
                        <span className="boq-dash-attn-name">{row.item.code ? `${row.item.code} · ` : ''}{row.item.name}</span>
                        <span className="boq-task-meta">
                            <span className="boq-task-chip">{sectionOf(row.item) || 'بدون قسم'}</span>
                            <i className="boq-task-dot" aria-hidden="true" style={{ background: colorOf(sectionOf(row.item)) }} />
                            <span className="boq-task-date">{ddmm(dateFor(project.start, row.item.es, project.weekend))} — {ddmm(dateFor(project.start, Math.max(row.item.es, row.item.ef - 1), project.weekend))}</span>
                            <span className="boq-task-dur">{row.item.dur} يوم</span>
                        </span>
                        <span className="boq-dash-attn-tags">
                            {!cyc && row.item.critical ? <i className="boq-badge is-crit">حرج</i> : null}
                            {row.actual == null ? <span className="boq-dash-muted">الفعلي غير مسجل</span> : <span>{row.actual}%</span>}
                            {row.planned != null ? <span className="boq-dash-muted">مخطط {Math.round(row.planned)}%</span> : null}
                        </span>
                        <span className="boq-attn-tl" aria-hidden="true"><i style={{ insetInlineStart: `${(row.item.es / Math.max(1, schedule.total)) * 100}%`, width: `${Math.max(1.5, (row.item.dur / Math.max(1, schedule.total)) * 100)}%`, background: palette[Math.max(0, sections.indexOf(sectionOf(row.item))) % palette.length] }} /></span>
                    </button>)}
                    {attentionRest > 0 ? <p className="boq-dash-muted">وفيه {arBand(attentionRest)} تانية محتاجة انتباه — شوف صفحة المتابعة.</p> : null}
                </div>}
        </div> : null}
        {preview ? <div className="boq-printpreview" role="dialog" aria-label="معاينة الطباعة">
            <div className="boq-printpreview-bar">
                <b>معاينة الطباعة — {paper} {orient === 'portrait' ? 'طولي' : 'عرضي'}</b>
                <span className="boq-printpreview-acts">
                    <button type="button" className="boq-btn is-primary" onClick={printNow}>طباعة / حفظ PDF</button>
                    <button type="button" className="boq-btn is-quiet" onClick={() => setPreview(false)}>إغلاق</button>
                </span>
            </div>
            <iframe ref={frameRef} className="boq-printpreview-frame" title="معاينة الطباعة" srcDoc={buildPrintHtml()} />
        </div> : null}
    </section>;
}
