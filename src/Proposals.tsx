import React, { useEffect, useMemo, useRef, useState } from 'react';
import { compute, dateFor, durationOf, durSplit, fmtDate, type Item, type Project, arDay, arBand } from './boq';
import { costOf, money } from './analysis';
import { aiConsent, AI_CONSENT_TEXT, aiProposeAlternatives, setAiConsent, type AiAlts } from './ai';
import { ask } from './ask';
import { fastestPlanAsync, fastestPlanCached, type FastestPlan } from './fastest';
import { enforceLogic } from './logic';

// افتراضات التقدير (بتتعرض للمستخدم): تكلفة تسريع الأطقم والمصاريف غير المباشرة لليوم
const PREMIUM = 0.04;
const OVERHEAD_PER_DAY = 0.0005;

// فوق العدد ده بنستغنى عن محرك «الأسرع» الكامل (عشرات دورات CPM) ونقدّر بالقواعد
const FAST_FULL_MAX = 150;
// فوق العدد ده مفيش حساب تلقائي للبدايل خالص — المستخدم هو اللي بيقرر يضغط «احسب البدايل»
const BIG_AUTO_MAX = 1000;
function cheapFast(p: Project): FastestPlan {
    const r = boost(p, 2, 3, 2);
    const sch = compute(r.project);
    return { project: r.project, rows: [], total: sch.total, changed: r.changed, end: dateFor(r.project.start, Math.max(0, sch.total - 1), r.project.weekend) };
}

interface Option { key: 'fast' | 'balanced' | 'safe'; title: string; project: Project; changed: number; premium: number; days: number; end: Date; delta: number; /** فرق تاريخ النهاية بالتقويم — نفس التاريخ اللي الكارت بيطبعه */ calDelta: number; costDelta: number; pros: string; cons: string; /** مصدر البديل: رد النظام (ai) ولا قواعد الجهاز (rules) */ src: 'ai' | 'rules' }

function boost(project: Project, factor: number, minDur: number, passes: number): { project: Project; changed: Set<string> } {
    let cur = project; const changed = new Set<string>();
    for (let pass = 0; pass < passes; pass += 1) {
        const sch = compute(cur);
        if (sch.cycle) break;
        const crit = new Set(sch.items.filter((x) => x.critical && !(x.manual > 0)).map((x) => x.id));
        cur = { ...cur, items: cur.items.map((it) => {
            if (!crit.has(it.id) || changed.has(it.id) || durationOf(it) < minDur) return it;
            changed.add(it.id);
            return { ...it, crew: Math.ceil((it.crew || 1) * factor) };
        }) };
    }
    return { project: cur, changed };
}

// أطقم النظام: زيادة فقط، على بنود المسار الحرج غير اليدوية، بحد أدنى للمدة وأقصى 6 أطقم
function crewMoves(project: Project, moves: [number, number][], critList: Item[], minDur: number): { project: Project; changed: Set<string> } {
    const byId = new Map(moves.map(([idx, crew]) => [critList[idx - 1] ? critList[idx - 1].id : '', crew] as [string, number]));
    const changed = new Set<string>();
    const items = project.items.map((it) => {
        const crew = byId.get(it.id);
        if (!crew || it.manual > 0 || durationOf(it) < minDur) return it;
        const next = Math.min(6, Math.max(it.crew || 1, crew));
        if (next === (it.crew || 1)) return it;
        changed.add(it.id);
        return { ...it, crew: next };
    });
    return { project: { ...project, items }, changed };
}

// فواصل النظام: أيام فاصلة على روابط FS بين فئات مختلفة، بحد أقصى 5 أيام للعلاقة
function lagMoves(project: Project, moves: [number, number][], critList: Item[]): { project: Project; changed: Set<string> } {
    const byIdAll = new Map(project.items.map((x) => [x.id, x] as [string, Item]));
    const lagById = new Map(moves.map(([idx, days]) => [critList[idx - 1] ? critList[idx - 1].id : '', Math.min(3, Math.max(1, days))] as [string, number]));
    const changed = new Set<string>();
    const items = project.items.map((it) => {
        const days = lagById.get(it.id);
        if (!days) return it;
        let touched = false;
        const preds = it.preds.map((p) => {
            const src = byIdAll.get(p.id);
            if (src && p.type === 'FS' && src.trade !== it.trade) { touched = true; return { ...p, lag: Math.min(5, p.lag + days) }; }
            return p;
        });
        if (!touched) return it;
        changed.add(it.id);
        return { ...it, preds };
    });
    return { project: { ...project, items }, changed };
}

function safeBuffer(project: Project): { project: Project; changed: Set<string> } {
    const sch = compute(project);
    const crit = new Set(sch.items.filter((x) => x.critical).map((x) => x.id));
    const byId = new Map(project.items.map((x) => [x.id, x] as [string, Item]));
    const changed = new Set<string>();
    const items = project.items.map((it) => {
        if (!crit.has(it.id)) return it;
        let touched = false;
        const preds = it.preds.map((p) => {
            const src = byId.get(p.id);
            if (src && p.type === 'FS' && src.trade !== it.trade && p.lag < 1) { touched = true; return { ...p, lag: p.lag + 1 }; }
            return p;
        });
        if (touched) changed.add(it.id);
        return touched ? { ...it, preds } : it;
    });
    return { project: { ...project, items }, changed };
}

/**
 * بدائل الجدول. القاعدة: كل البدائل بتتحسب من **الجدول الرئيسي** (base) مش من البديل المطبَّق،
 * فالتبديل بينهم حر وبيتبدّل من غير ما الأرقام تتغيّر، والرجوع للرئيسي بيرجّع الجدول زي ما كان.
 */
export function Proposals({ project, base, appliedKey, baseReady = true, onApply, onReset, onConvert }: {
    project: Project;
    base: Project | null;
    appliedKey: string | null;
    baseReady?: boolean;
    onApply: (key: string, next: Project) => void;
    onReset: () => void;
    onConvert: (next: Project) => void;
}) {
    // الجدول المرجعي: الأصل المحفوظ وقت أول تطبيق، وإلا المشروع الحالي
    const ref = base || project;
    // مشروع كبير: مفيش أي حساب تلقائي وقت الفتح — المستخدم هو اللي يقرر (زرار «احسب البدايل»)
    const bigAuto = ref.items.length > BIG_AUTO_MAX;
    const [bigRun, setBigRun] = useState(false);
    const baseSch = useMemo(() => (bigAuto && !bigRun ? ({ items: [], total: 0, cycle: false } as unknown as ReturnType<typeof compute>) : compute(ref)), [ref, bigAuto, bigRun]);
    const baseCost = useMemo(() => ref.items.reduce((s, it) => s + costOf(it), 0), [ref]);
    // كل مدة مثبتة (مش محسوبة) فبدايل «زيادة الأطقم» مالهاش حاجة تعملها. بنفرّق في التسمية بين
    // مدد جاية من ملف مستورد ومدد كتبها المستخدم بإيده — الاتنين مش حاجة واحدة، والقرار بيبان بالأرقام.
    const pinnedAll = ref.items.filter((it) => !it.milestone).length > 0 && ref.items.filter((it) => !it.milestone).every((it) => (it.manual || 0) > 0);
    const pinnedItems = ref.items.filter((it) => !it.milestone && (it.manual || 0) > 0);
    const pinnedFromFile = pinnedItems.filter((it) => it.prodSrc === 'file').length;
    const pinnedCount = pinnedItems.length;
    const pinnedFromFileAll = pinnedCount > 0 && (pinnedFromFile === pinnedCount || (pinnedFromFile === 0 && !!ref.importedAsIs));
    const pinnedLabel = pinnedFromFileAll
        ? 'مدد جاية من الملف المستورد زي ما هي'
        : pinnedFromFile > 0
            ? `مدد مثبتة: ${pinnedFromFile} من الملف و${pinnedCount - pinnedFromFile} بإيدك`
            : 'مدد مثبتة يدويًا';
    const convPreview = useMemo(() => (pinnedAll ? compute({ ...ref, items: ref.items.map((it) => ({ ...it, manualSet: false, manual: 0 })) }) : null), [pinnedAll, ref]);

    // بنود المسار الحرج (غير اليدوية) بالترتيب — مرجع أرقام النظام
    const critList = useMemo(() => (baseSch.cycle ? [] : baseSch.items.filter((x) => x.critical && !(x.manual > 0)).map((x) => ref.items.find((t) => t.id === x.id)).filter(Boolean) as Item[]), [baseSch, ref]);

    // بدائل النظام: بتتسأل مرة واحدة لكل حالة جدول (بصمة)، ومتخزنة محليًا لنفس البصمة
    const [ai, setAi] = useState<{ state: 'idle' | 'loading' | 'done' | 'failed'; model: string; alts: AiAlts | null }>({ state: 'idle', model: '', alts: null });
    const [retry, setRetry] = useState(0);
    const fpRef = useRef('');
    const fp = useMemo(() => {
        const s = JSON.stringify(ref.items.map((t) => [t.id, t.qty, t.unit, t.prod, t.crew, t.manual, (t.preds || []).map((p) => p.id + p.type + p.lag).sort().join('')]));
        let h = 5381;
        for (let i = 0; i < s.length; i += 1) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
        return h;
    }, [ref]);
    // مفيش أي إرسال تلقائي: بنقرا الكاش المحلي بس. الطلب بيتبعت لما المستخدم يضغط بنفسه وبعد موافقته
    useEffect(() => {
        if (!ref.items.length || baseSch.cycle || !critList.length) { setAi({ state: 'idle', model: '', alts: null }); return; }
        const cacheKey = `boq-ai-alts:v1:${fp}`;
        let cached: AiAlts | null = null;
        try { const raw = localStorage.getItem(cacheKey); cached = raw ? JSON.parse(raw) : null; } catch { cached = null; }
        if (cached && ((cached.fast && cached.fast.length) || (cached.balanced && cached.balanced.length) || (cached.safe && cached.safe.length))) {
            setAi({ state: 'done', model: cached.model || '', alts: cached });
            return;
        }
        setAi({ state: 'idle', model: '', alts: null });
    }, [fp, ref, baseSch, critList]);

    // الطلب اليدوي: أول مرة بيسأل المستخدم، والموافقة بتتخزن على جهازه
    const runAi = async () => {
        if (!critList.length) return;
        if (!aiConsent()) {
            if (!(await ask({ title: 'موافقة الذكاء الاصطناعي', body: AI_CONSENT_TEXT, label: 'موافق', cancelLabel: 'مش موافق', blocking: true }))) return;
            setAiConsent(true);
        }
        const cacheKey = `boq-ai-alts:v1:${fp}`;
        setAi({ state: 'loading', model: '', alts: null });
        aiProposeAlternatives(critList.map((item) => ({ item, dur: durationOf(item) })), baseSch.total)
            .then((alts) => { try { localStorage.setItem(cacheKey, JSON.stringify(alts)); } catch (e) { void e; } setAi({ state: 'done', model: alts.model, alts }); })
            .catch(() => setAi({ state: 'failed', model: '', alts: null }));
    };
    const [fastP, setFastP] = useState<{ key: Project; plan: FastestPlan } | null>(null);
    const projKey = `${ref.name || ''}|${ref.start}|${ref.items.length}`;
    useEffect(() => { setBigRun(false); }, [projKey]);
    useEffect(() => {
        if (bigAuto && !bigRun) { setFastP(null); return undefined; }
        if (baseSch.cycle || !ref.items.length) return undefined;
        const hit = fastestPlanCached(ref);
        if (hit) { setFastP({ key: ref, plan: hit }); return undefined; }
        // مشروع كبير: حساب «الأسرع» الكامل بيعمل عشرات دورات CPM ويقفل الصفحة (500 بند = 20 ثانية، 1000 = 82 ثانية)
        // فبنستخدم تقدير بالقواعد فورًا بدل ما الصفحة تتعلّق
        if (ref.items.length > FAST_FULL_MAX) { setFastP({ key: ref, plan: cheapFast(ref) }); return undefined; }
        let dead = false;
        void fastestPlanAsync(ref, 40, () => dead).then((plan) => { if (!dead && plan) setFastP({ key: ref, plan }); });
        return () => { dead = true; };
    }, [ref, baseSch, bigAuto, bigRun]);
    const fastReady = fastP && fastP.key === ref ? fastP.plan : null;
    const options = useMemo((): Option[] => {
        if (baseSch.cycle || !ref.items.length || !fastReady) return [];
        const mk = (key: Option['key'], title: string, r: { project: Project; changed: Set<string> }, pros: string, cons: string, src: Option['src']): Option => {
            // الرقم اللي بيتكتب على الكارت لازم يكون رقم الجدول اللي هيتطبَّق فعلًا:
            // التطبيق بيمرّ على enforceLogic، فلازم الكارت يمر عليه كمان وإلا يوعد برقم مش هيتحقق
            const applied = enforceLogic(r.project).project;
            const s = compute(applied);
            const premium = ref.items.reduce((sum, it) => (r.changed.has(it.id) && key !== 'safe' ? sum + costOf(it) * PREMIUM : sum), 0);
            const delta = s.total - baseSch.total;
            const end = dateFor(ref.start, Math.max(0, s.total - 1), ref.weekend);
            const baseEnd = dateFor(ref.start, Math.max(0, baseSch.total - 1), ref.weekend);
            // فرق التاريخ نفسه (تقويم) — هو اللي المستخدم بيحسبه لما يطرح «النهاية» من «النهاية»
            const calDelta = baseEnd && end ? Math.round((end.getTime() - baseEnd.getTime()) / 86400000) : delta;
            return { key, title, project: applied, changed: r.changed.size, premium, days: s.total, end, delta, calDelta, costDelta: premium + delta * baseCost * OVERHEAD_PER_DAY, pros, cons, src };
        };
        const heuristic = (): Option[] => [
            mk('fast', 'الأسرع', fastReady, 'بينهي المشروع أبكر ما يمكن بزيادة الأطقم على بنود المسار الحرج.', 'محتاج أطقم ومعدات أكتر وتنسيق أصعب، والتكلفة أعلى، وأي تأخير في التوريد بيظهر بسرعة.', 'rules'),
            mk('balanced', 'المتوازن', boost(ref, 1.5, 8, 2), 'بيوفر وقت معقول من غير ضغط كبير: بيزوّد الأطقم على أطول بنود المسار الحرج بس.', 'التوفير في الوقت أقل من الأسرع، وفي الغالب لسه محتاج متابعة للمسار الحرج.', 'rules'),
            mk('safe', 'الأكثر أمانًا', safeBuffer(ref), 'بيحط يوم فاصل قبل تسليم الشغل بين الفئات على المسار الحرج، فالأخطاء والتشطيبات بتتصلّح من غير ما الجدول يتهز.', 'المشروع بيخلص متأخر شوية، ومفيش توفير في الوقت.', 'rules'),
        ];
        // بدائل النظام: لو النموذج رد وطلّع تغيير حقيقي في بديل واحد على الأقل، هو الأساس — وإلا قواعد
        if (ai.state === 'done' && ai.alts) {
            // الأسرع دايمًا محرك الجهاز (fastestPlan) — رد النموذج مابيلمسوش. المتوازن والأمان من رد النموذج،
            // ولو رد النموذج مطلعش تغيير حقيقي في واحد منهم بنرجع لقواعد الجهاز لنفس البديل،
            // بدل ما البديل يفضل «مفيش تغيير» لأن الرد كان ناقص أو أرقامه برّه القايمة.
            const rules = heuristic();
            const aiFast = mk('fast', 'الأسرع', fastReady, 'بينهي المشروع أبكر ما يمكن بزيادة الأطقم على بنود المسار الحرج.', 'محتاج أطقم ومعدات أكتر وتنسيق أصعب، والتكلفة أعلى، وأي تأخير في التوريد بيظهر بسرعة.', 'rules');
            const aiBal = mk('balanced', 'المتوازن', crewMoves(ref, ai.alts.balanced, critList, 5), 'بيوفر وقت معقول من غير ضغط كبير: النظام زوّد أطقم أطول بنود المسار الحرج بس.', 'التوفير في الوقت أقل من الأسرع، وفي الغالب لسه محتاج متابعة للمسار الحرج.', 'ai');
            const aiSafe = mk('safe', 'الأكثر أمانًا', lagMoves(ref, ai.alts.safe, critList), 'النظام حط فواصل زمنية قبل البنود اللي بتستلم شغل فئة تانية على المسار الحرج، فالأخطاء بتتصلّح من غير ما الجدول يتهز.', 'المشروع بيخلص متأخر شوية، ومفيش توفير في الوقت.', 'ai');
            const merged = [aiFast, aiBal.changed > 0 ? aiBal : rules[1], aiSafe.changed > 0 ? aiSafe : rules[2]];
            if (merged.some((o) => o.changed > 0)) return merged;
        }
        return heuristic();
    }, [ref, baseSch, baseCost, ai, critList, fastReady]);

    if (bigAuto && !bigRun) return <div className="boq-note" role="status" style={{ padding: '20px 16px', border: '1px dashed var(--line, #cbd5e1)', borderRadius: 12, margin: '8px 0' }}>
        <p style={{ margin: '0 0 12px', fontWeight: 700 }}>المشروع كبير ({arBand(ref.items.length)}): مش بنحسب البدايل تلقائيًا عشان الصفحة تفضل سريعة.</p>
        <button type="button" className="boq-btn" onClick={() => setBigRun(true)}>احسب البدايل (بطيء)</button>
    </div>;
    if (!options.length) return <p className="boq-muted">{!baseSch.cycle && ref.items.length && !fastReady ? 'بنحسب البدايل…' : 'ضيف بنود وراجع الجدول الأول عشان نقترح بدايل.'}</p>;
    const dl = ref.deadline ? new Date(ref.deadline + 'T00:00:00') : null;
    const baseEnd = dateFor(ref.start, Math.max(0, baseSch.total - 1), ref.weekend);
    let rec: Option['key'] = 'balanced';
    let why = 'بيوفر وقت من غير تكلفة وضغط كبيرين.';
    const bal = options.find((o) => o.key === 'balanced') as Option; const fast = options.find((o) => o.key === 'fast') as Option;
    if (dl && baseEnd > dl) {
        if (bal.end <= dl) { rec = 'balanced'; why = 'الجدول الحالي بيعدّي الموعد النهائي، والمتوازن بيلحقه.'; }
        else if (fast.end <= dl) { rec = 'fast'; why = 'الجدول الحالي بيعدّي الموعد النهائي، والأسرع بس هو اللي بيلحقه.'; }
        else { rec = 'fast'; why = 'ولا بديل بيلحق الموعد النهائي بالكامل، والأسرع أقرب واحد ليه.'; }
    } else if (bal.delta === 0 && fast.delta === 0) { rec = 'safe'; why = 'التسريع مش بيوفر وقت هنا، فالأمان أحسن.'; }

    // قبل أي «طبّق»: أرقام اللي هيتغيّر فعلاً — زيادة الأطقم، شيل تثبيت المدة، العلاقات، والمدة الكلية
    const applyWithNumbers = async (o: Option) => {
        // نفس المسار اللي هيتحفظ فعلًا: التطبيق بيعمل enforceLogic تاني قبل الحفظ، وده ممكن يغيّر علاقة
        // زيادة، فالأرقام لازم تتحسب على النسخة النهائية دي مش على البديل قبل التطبيق.
        const saved = enforceLogic(o.project).project;
        const byId = new Map(saved.items.map((it) => [it.id, it] as [string, Item]));
        let crewUp = 0; let pinCleared = 0; let lagMoved = 0;
        // المقارنة مع المشروع اللي قدام المستخدم دلوقتي (مش مع الجدول المرجعي) — الأرقام لازم توصف اللي هيحصل فعلًا
        project.items.forEach((it) => {
            const next = byId.get(it.id);
            if (!next) return;
            if ((next.crew || 1) > (it.crew || 1)) crewUp += 1;
            if ((it.manual || 0) > 0 && !((next.manual || 0) > 0)) pinCleared += 1;
            // ترتيب ثابت للطرفين — enforceLogic بيعيد ترتيب preds، وفرق الترتيب مش تغيير حقيقي في العلاقة
            const before = (it.preds || []).map((x) => x.id + x.type + x.lag).sort().join(',');
            const after = (next.preds || []).map((x) => x.id + x.type + x.lag).sort().join(',');
            if (before !== after) lagMoved += 1;
        });
        const durLine = `${Math.round(liveSch.cycle ? o.days : liveSch.total)} لـ ${Math.round(compute(saved).total)} يوم عمل`;
        const body = `هيزوّد أطقم ${crewUp} بند · هيشيل تثبيت المدة عن ${pinCleared} بند · هيغيّر علاقات ${lagMoved} بند · المدة ${durLine}.`;
        if (!(await ask({ title: `تطبيق «${o.title}»`, body, label: 'أيوه، طبّق' }))) return;
        onApply(o.key, o.project);
    };
    const applied = appliedKey ? options.find((o) => o.key === appliedKey) : null;
    // فرق تاريخ النهاية (تقويم) — نفس الرقم اللي بيطلع لو المستخدم طرح التاريخين المكتوبين على الكارت
    const fmtCalDelta = (d: number) => (d === 0 ? <span>النهاية: نفس التاريخ</span> : d < 0 ? <b className="boq-good">النهاية أبكر بـ {-d} يوم تقويمي</b> : <b className="boq-bad">النهاية أبعد بـ {arDay(d)} تقويمي</b>);
    // وفرق أيام العمل في المدد بيتقال صريح باسمه، عشان مفيش رقمين بيتخانقوا على نفس المعنى
    const fmtWorkDelta = (d: number) => (d === 0 ? null : <span className="boq-muted">المدد: {Math.abs(d)} يوم عمل {d < 0 ? 'أقل' : 'أكتر'}</span>);
    const fmtCost = (c: number) => (Math.abs(c) < 1 ? <span>مفيش تغيير</span> : c < 0 ? <b className="boq-good">توفير {money(Math.abs(c))} ج.م تقريبًا</b> : <b className="boq-bad">زيادة تكلفة {money(Math.abs(c))} ج.م تقريبًا</b>);
    const fromAi = options.filter((o) => o.src === 'ai').length;
    const liveSch = compute(project);

    return <div className="boq-prop">
        {ai.state === 'done' && ai.alts && options.some((o) => o.changed > 0) && fromAi === options.length ? <p className="boq-muted">البدائل دي ظبطها النظام على بنود المسار الحرج في مشروعك تحديدًا: اختار أنهي بنود تتسرّع وأنهي بنود تحتاج فاصل أمان. تقدير التكلفة بافتراض {PREMIUM * 100}% زيادة على بنود الأطقم المزودة و{OVERHEAD_PER_DAY * 100}% من قيمة المشروع مصاريف غير مباشرة لكل يوم، فاعتبره تقدير مش رقم مضمون.</p> : <p className="boq-muted">{ai.state === 'done' && fromAi > 0 ? `النظام ظبط ${fromAi} من البدائل دي على بنود المسار الحرج، والباقي محسوب على جهازك بقواعد بسيطة — مكتوب على كل كارت مصدره. ` : 'الاقتراحات دي محسوبة بقواعد وأرقام بسيطة — مش تقدير هندسي معتمد: بنزوّد أطقم بنود المسار الحرج أو بنحط يوم فاصل. '}تقدير التكلفة بافتراض {PREMIUM * 100}% زيادة على بنود الأطقم المزودة و{OVERHEAD_PER_DAY * 100}% من قيمة المشروع مصاريف غير مباشرة لكل يوم، فاعتبره تقدير مش رقم مضمون.{ai.state === 'loading' ? ' بنبعت طلب البدائل للخدمة الخارجية وبنستنى الرد…' : ''}{ai.state === 'failed' ? ' طلب البدائل ما نجحش دلوقتي فدي بالقواعد —' : ''}{ai.state === 'failed' ? <button type="button" className="boq-btn is-quiet" onClick={runAi}>جرّب تاني</button> : null}</p>}
        {ai.state === 'idle' ? <p className="boq-muted">البدائل تحت دي محسوبة على جهازك بقواعد بسيطة. لو عايز اقتراحات محسوبة على بنودك من خدمة خارجية، اضغط «اقترح بدائل» — هيظهرلك تنبيه قبل أي إرسال. <button type="button" className="boq-btn is-quiet" onClick={runAi}>اقترح بدائل</button></p> : null}
        <p className="boq-legend"><b className="boq-good">أخضر = توفير / أسرع</b> <b className="boq-bad">أحمر = زيادة تكلفة / أبطأ</b></p>
        {pinnedAll ? <p className="boq-note is-warn">كل المدد في المشروع ده {pinnedLabel} ({arBand(pinnedCount)})، فالبدائل اللي بتزوّد أطقم مش هتقصّرها. لو عايز البدائل تشتغل، حوّل المدد لمدد محسوبة الأول — القرار قرارك، ومفيش حاجة بتتغيّر غير لما توافق.
            {' '}<button type="button" className="boq-btn" onClick={async () => {
                if (!convPreview) return;
                const msg = `هيتم إلغاء تثبيت المدة في ${arBand(pinnedCount)} (${pinnedLabel}). المدة هتتحسب من الكمية والإنتاجية والأطقم، وإجمالي المشروع هيتغيّر من ${Math.round(baseSch.total)} لـ ${Math.round(convPreview.total)} يوم عمل، والنهاية والمسار الحرج هيتغيّروا معاه. تحب نكمل؟`;
                if (!(await ask({ title: 'تحويل المدد لمدد محسوبة', body: msg, label: 'أيوه، حوّل', danger: true }))) return;
                onConvert({ ...ref, items: ref.items.map((it) => ({ ...it, manualSet: false, manual: 0 })) });
            }}>حوّل {pinnedCount} مدة مثبتة لمدد محسوبة</button>
        </p> : null}

        {(project.calendars || []).length > 0 ? <p className="boq-muted">الحساب في الشاشة دي بتقويم المشروع الافتراضي بس، مش بتقاويم البنود. فأرقام «يوم عمل» هنا ممكن تفرق عن الكروت الرئيسية في المشاريع متعددة التقاويم.</p> : null}
        <div className="boq-proplive" role="status">
            <span>الجدول المطبَّق دلوقتي: <b>{applied ? `بديل «${applied.title}»` : !baseReady ? '…' : base ? 'الجدول الرئيسي (الأصلي)' : 'الجدول المرجعي مش متاح'}</b></span>
            <span>مدة المشروع: <b>{liveSch.cycle ? '—' : `${durSplit(project, liveSch).work} يوم عمل`}</b>{liveSch.cycle ? null : <span> · {durSplit(project, liveSch).cal} يوم تقويمي</span>}</span>
            <span>النهاية: <b>{fmtDate(dateFor(project.start, Math.max(0, liveSch.total - 1), project.weekend))}</b></span>
        </div>
        {baseReady && base && !baseSch.cycle && !liveSch.cycle && Math.round(baseSch.total) !== Math.round(liveSch.total)
            ? <p className="boq-note is-warn" role="status">الجدول الرئيسي متجمّد على <b>{arDay(baseSch.total)} عمل</b>، والمشروع دلوقتي <b>{arDay(liveSch.total)} عمل</b> — يعني فيه تعديلات بعد ما بدأت المقارنة. البدائل تحت محسوبة من الرئيسي (بأرقامه هو)، مش من الوضع الحالي، عشان تقدر تقارن على أساس ثابت.</p>
            : null}
        <p className="boq-caption">{baseReady && base
            ? 'كل البدائل محسوبة من الجدول الرئيسي، فتقدر تبدّل بينهم براحتك من غير ما أرقامهم تتغيّر، وترجع للرئيسي في أي وقت. أي تعديل يدوي في أي بند بيبدأ مقارنة جديدة من الجدول اللي بعده.'
            : 'البدائل تحت محسوبة من الجدول الحالي، لأن مرجع المشروع (الجدول الرئيسي) مش موجود على الجهاز ده — يعني الأرقام دي مقارنة بالوضع الحالي، مش بخط أساس محفوظ.'}</p>

        <div className="boq-propgrid">
            <div className={`boq-propcard is-base${!baseReady || !base ? '' : appliedKey ? '' : ' is-on'}`}><b>{baseReady && !base ? 'الجدول المرجعي مش متاح' : 'الجدول الرئيسي (الأصلي)'}{!baseReady || !base ? null : appliedKey ? null : <span className="boq-proprec">مطبَّق</span>}</b>
                {baseReady && !base
                    ? <span className="boq-muted">مرجع المشروع مش موجود على الجهاز ده، فمش بنعرض «الأصلي» غلط. البدائل تحت محسوبة من الجدول الحالي.</span>
                    : <>
                        <span className="boq-propnum">{baseReady ? arDay(baseSch.total) : '…'} عمل</span><span>النهاية: {baseReady ? fmtDate(baseEnd) : '…'}</span>
                        <span>إجمالي التكلفة: {baseReady ? money(baseCost) : '…'} ج.م</span>
                        {!baseReady ? <span className="boq-muted">بنتأكد من الجدول المرجعي…</span> : appliedKey ? <button type="button" className="boq-btn" onClick={onReset}>ارجع للجدول الرئيسي</button> : <span className="boq-muted">ده الجدول اللي شغال عليه.</span>}
                    </>}
            </div>
            <p className="boq-muted" style={{ fontSize: 12, margin: '2px 0 8px' }}>كل المدد بأيام العمل. الفرق في تاريخ النهاية بأيام تقويمية، ومكتوب جنبه «تقويمي».</p>
            {options.map((o) => {
                const isOn = appliedKey === o.key;
                return <div key={o.key} className={`boq-propcard${rec === o.key ? ' is-rec' : ''}${isOn ? ' is-on' : ''}`}>
                    <b className="boq-proptitle"><span>{o.title}</span>{isOn ? <span className="boq-proprec is-live">مطبَّق دلوقتي</span> : rec === o.key ? <span className="boq-proprec">المقترح</span> : null}{ai.state === 'done' ? <span className="boq-proprec">{o.src === 'ai' ? 'من النظام' : 'قواعد الجهاز'}</span> : null}</b>
                    <span className="boq-propnum">{arDay(o.days)} يوم عمل</span><span>{fmtCalDelta(o.calDelta)}</span>{fmtWorkDelta(o.delta)}
                    <span>النهاية: {fmtDate(o.end)}</span>
                    <span>تكلفة الأطقم الإضافية: {o.premium > 0 ? <b className="boq-bad">زيادة تكلفة {money(o.premium)} ج.م تقريبًا</b> : 'مفيش'}</span>
                    <span>المصاريف غير المباشرة: {fmtCost(o.delta * baseCost * OVERHEAD_PER_DAY)}</span>
                    <span><span>الأثر الصافي: {fmtCost(o.costDelta)}</span></span>
                    <span>اتعدّل: {arBand(o.changed)}</span>
                    <p><b>المميزات:</b> {o.pros}</p>
                    <p><b>العيوب:</b> {o.cons}</p>
                    {rec === o.key ? <p className="boq-propwhy">ليه مقترح: {why}</p> : null}
                    <button type="button" className={`boq-btn${isOn ? '' : rec === o.key ? ' is-primary' : ''}`} disabled={isOn || o.changed === 0} onClick={() => void applyWithNumbers(o)}>{isOn ? 'مطبَّق' : o.changed === 0 ? (pinnedAll ? (pinnedFromFileAll ? 'مفيش تغيير — المدد جاية من الملف' : 'مفيش تغيير — المدد مثبتة يدويًا') : 'مفيش تغيير') : `طبّق «${o.title}»`}</button>
                </div>;
            })}
        </div>
    </div>;
}
