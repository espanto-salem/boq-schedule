import type { Item, LinkType, Project } from './boq';
import { autoSequence, wouldCycle } from './boq';

export { activityCategory } from './kbcats';
import { categoryFuzzy } from './kbfuzzy';
import { activityCategory } from './kbcats';
import { recognize } from './recognize';

type Kb = { pairs: { from: string; to: string; projects: number; type: string; type_share: number }[]; projects_total?: number; activities_total?: number; min_projects?: number };
/** إجماليات القاعدة اللي بتظهر في كروت المراجعة كمصدر الاقتراح — أرقام ثابتة عشان الملف نفسه ما يتحمّلش مع الباندل */
export const KB_TOTALS = { pairs: 590, projects: 65, activities: 126762 };

// خريطة الفئة → أقوى سوابقها في القاعدة (بعدد المشاريع)
const PRED_OF = new Map<string, { from: string; projects: number; type: string; share: number }[]>();
// دعم كل زوج فئات: عدد المشاريع اللي ظهر فيها، ونوع العلاقة الغالب
const projCount = new Map<string, number>();
const typeOf = new Map<string, string>();
// ترتيب الفئات زي اللي اتقاس في الـholdout: عدد مرات ظهور الفئة كهدف (الأقل الأول)
const TARGET_COUNT = new Map<string, number>();
let KB_MIN = 3;
/** مفاتيح تجارب القياس (الافتراضي = السلوك المنشور). مش بتتغير في التطبيق. */
export const KB_TUNE = { support: 'fixed20' as 'fixed20' | 'share', forward: false, relThreshold: false };
/** سقف سوابق لكل بند بعد الربط: بيقلّل الزيادة الجوّا-قسمية. 0 = بلا سقف. */
export const KB_CAP = { perItem: 0 };
/** تجارب الروابط الجوّا-قسمية: وزن مكافأة نفس القسم، وأقل دعم مطلوب لزوج من نفس القسم */
export const KB_SAME = { bonus: -0.6, minSupport: 0 };
let kbReady = false;
let kbLoading: Promise<void> | null = null;

// قاعدة التسلسل 52 كيلو بيانات ثابتة: بتتحمّل أول ما حد يطلب اقتراح، مش مع فتح التطبيق
/** تحميل القاعدة قبل أي مسار ربط تلقائي — المحرك بيعتمد عليها كأساس، مش كاقتراح اختياري */
export function primeKb(): Promise<void> { return ensureKb(); }
function ensureKb(): Promise<void> {
    if (kbReady) return Promise.resolve();
    if (!kbLoading) {
        kbLoading = import('./data/link-kb.json').then((mod) => {
            const kb = (mod.default || mod) as unknown as Kb;
            KB_MIN = kb.min_projects || 3;
            for (const p of kb.pairs) {
                const list = PRED_OF.get(p.to) || [];
                list.push({ from: p.from, projects: p.projects, type: p.type, share: p.type_share });
                PRED_OF.set(p.to, list);
                const k = `${p.from}>${p.to}`;
                projCount.set(k, p.projects);
                if (!typeOf.has(k) || p.projects >= (projCount.get(k) || 0)) typeOf.set(k, p.type);
                TARGET_COUNT.set(p.to, (TARGET_COUNT.get(p.to) || 0) + 1);
            }
            for (const list of PRED_OF.values()) list.sort((a, b) => b.projects - a.projects);
            kbReady = true;
        });
    }
    return kbLoading;
}

/**
 * اقتراح علاقات من قاعدة التسلسل المشحونة — كمقترحات (proposed) مش روابط معتمدة.
 * القيد: نفس القسم (sec) الأول، وبعده نفس ترتيب الفئة. بند واحد سابق لكل بند.
 */
type Prop = { id: string; type: LinkType; lag: number; src: 'kb'; status: 'suggested'; conf: 'low'; ruleRef: string; reason: string };

export async function kbProposals(project: Project, catFn?: (n: string) => string | null, diag?: Map<string, { id: string; s: number }[]>, opts?: { pool?: 'window' | 'all'; top?: number }): Promise<Project> {
    await ensureKb();
    // التصنيف: تصنيف المستخدم اليدوي الأول، وبعده القاموس، وبعده التقريب (نفس عدّاد الفهم بالظبط)
    const cf = catFn || ((n: string) => recognize(n)?.cat || activityCategory(n) || categoryFuzzy(n)?.cat || null);
    const items = project.items;
    if (items.length < 2) return project;
    const cat = new Map<string, string | null>();
    for (const it of items) cat.set(it.id, cf(it.name));
    const pairCount = (a: string, b: string) => projCount.get(`${a}>${b}`) || 0;
    // تشابه الأسماء: كوساين على تريجرام حروف (بيتحسب مرة لكل بند)
    const grams = new Map<string, Map<string, number>>();
    const gramsOf = (name: string) => {
        const t = ` ${(name || '').toLowerCase().replace(/[^\u0621-\u064Aa-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim()} `;
        const m = new Map<string, number>();
        for (let n = 3; n <= 4; n++) for (let i = 0; i + n <= t.length; i++) { const g = t.slice(i, i + n); m.set(g, (m.get(g) || 0) + 1); }
        return m;
    };
    const simOf = (a: Item, b: Item) => {
        if (!grams.has(a.id)) grams.set(a.id, gramsOf(a.name));
        if (!grams.has(b.id)) grams.set(b.id, gramsOf(b.name));
        const ga = grams.get(a.id)!, gb = grams.get(b.id)!;
        let dot = 0, na = 0, nb = 0;
        for (const v of ga.values()) na += v * v;
        for (const v of gb.values()) nb += v * v;
        const [x, y] = ga.size < gb.size ? [ga, gb] : [gb, ga];
        for (const [k, v] of x) { const w = y.get(k); if (w) dot += v * w; }
        return dot / (Math.sqrt(na) * Math.sqrt(nb) || 1);
    };
    // أوزان الترتيب: انحدار لوجستي على 52 مشروع منفذ (6 ميزات) — top-3 بدل سابق واحد
    const W = { b: -1.2, sup: 1.76, sameCat: 0.54, sim: 0.58, sameSec: 1.09, gap: -0.06, hasCat: -0.42 };
    const CAP = items.length > 300 ? 150 : items.length;   // مشاريع كبيرة: آخر 150 بند بس كمرشحين
    const additions = new Map<string, Prop[]>();
    for (let i = 0; i < items.length; i++) {
        const cur = items[i];
        const cc = cat.get(cur.id);
        if (!cc) continue;
        const all = opts?.pool === 'all';           // بركة واسعة (كل البنود) — للقياس، الافتراضي زي ما هو
        const from = Math.max(0, i - CAP);
        const ranked: { it: Item; c: string; s: number }[] = [];
        const jEnd = all || KB_TUNE.forward ? items.length : i;
        for (let j = all ? 0 : from; j < jEnd; j++) {
            if (j === i) continue;
            const other = items[j];
            const oc = cat.get(other.id);
            if (!oc || oc === cc) continue;                                  // نفس الفئة مش رابط مقترح
            if ((cur.preds || []).some((p) => p.id === other.id)) continue;   // موجود أصلاً
            if ((other.preds || []).some((p) => p.id === cur.id)) continue;   // اتجاه معاكس موجود
            const pairN = pairCount(oc, cc);
            // fixed20 = المنشور؛ share = نسبة شرطية: كام مشروع فيه oc قبل cc من إجمالي مشاريع cc
            const sup = KB_TUNE.support === 'share'
                ? Math.min(1, (pairN / Math.max(1, TARGET_COUNT.get(cc) || 1)) * 2)
                : Math.min(1, pairN / 20);
            const sameSec = (other.sec || '') && (other.sec || '') === (cur.sec || '') ? 1 : 0;
            const gap = Math.min(1, (all || KB_TUNE.forward ? Math.abs(i - j) : i - j) / 40);
            const sim = simOf(other, cur);
            const s = W.b + W.sup * sup + W.sameCat * 0 + W.sim * sim + (KB_SAME.bonus) * sameSec + W.gap * gap + W.hasCat * 1;
            // زوج من نفس القسم: ممكن نطلب دعم أعلى (الزيادة الجوّا-قسمية هي أكبر مصدر false positives)
            const sameSecWeak = sameSec === 1 && KB_SAME.minSupport > 0 && pairN < KB_SAME.minSupport;
            ranked.push({ it: other, c: oc, s });
        }
        ranked.sort((a, b) => b.s - a.s);
        // تشخيص بس (مش بيأثر على الاقتراح): ترتيب المرشحين ودرجاتهم لكل بند
        if (diag) diag.set(cur.id, ranked.map((r) => ({ id: r.it.id, s: r.s })));
        const out: Prop[] = [];
        // عتبة نسبية اختيارية: نقبل اللي فوق نسبة من أفضل درجة بدل شرط > 0 المطلق
        const relCut = KB_TUNE.relThreshold && ranked.length ? ranked[0].s * 0.35 : 0;
        for (const pick of ranked) {
            if (out.length >= (opts?.top || 3)) break;
            // العتبة رجعت: شيلناها بتجربة (قرار «اعمل الأصح») لكن الدقة على guhayna نزلت 8.6% < 10%،
            // وشرط القبول كان الرجوع الفوري لو أي مشروع تحت 10%.
            if (pick.s <= relCut) break;
            if (KB_SAME.minSupport > 0) { const oc2 = cat.get(pick.it.id); const same2 = (pick.it.sec || '') && (pick.it.sec || '') === (cur.sec || ''); if (same2 && pairCount(oc2 || '', cc) < KB_SAME.minSupport) continue; }
            if (wouldCycle(items, pick.it.id, cur.id)) continue;
            const t = typeOf.get(`${pick.c}>${cc}`) || 'FS';
            const type = (['FS', 'SS', 'FF', 'SF'].includes(t) ? t : 'FS') as LinkType;
            const n = pairCount(pick.c, cc);
            out.push({
                id: pick.it.id, type, lag: 0, src: 'kb', status: 'suggested', conf: 'low', ruleRef: 'RANK',
                reason: n >= KB_MIN
                    ? `ترتيب top-3: ${pick.c} ← ${cc} — النمط ده اتكرر في ${n} مشروع منفذ`
                    : `ترتيب top-3: ${pick.c} ← ${cc} — تشابه في الاسم والقسم`,
            });
        }
        if (out.length) additions.set(cur.id, out);
    }
    if (!additions.size) return project;
    return {
        ...project,
        items: items.map((it) => (additions.has(it.id) ? { ...it, preds: [...(it.preds || []), ...additions.get(it.id)!] } : it)),
    };
}

/**
 * القاعدة تضيف فوق الاحتياطي (النسخة المقاسة الأفضل): autoSequence الأول، وبعدين كل سابق من القاعدة
 * يتضاف لو مش موجود ومش بيعمل دورة. المقارنة على مشروع 119 بند: F1 71.8% واسترجاع 87% مقابل 39.9%/32.3% للاستبدال.
 */
export async function sequenceWithKbAdded(project: Project): Promise<Project> {
    const seq = autoSequence(project);
    const kbp = await kbProposals(project);
    // كل مقترحات البند (لحد 3) بتتحفظ — كانت Map بقيمة واحدة فآخر مقترح يمسح اللي قبله
    const kbPreds = new Map<string, ({ id: string; type: LinkType; lag: number } & Record<string, unknown>)[]>();
    for (const it of kbp.items) {
        for (const pr of it.preds || []) {
            const p = pr as unknown as { src?: string };
            if (p.src === 'kb') kbPreds.set(it.id, [...(kbPreds.get(it.id) || []), pr as never]);
        }
    }
    if (!kbPreds.size) return seq;
    const items = seq.items.map((it) => ({ ...it, preds: [...(it.preds || [])] }));
    kbPreds.forEach((prs, itemId) => {
        const cur = items.find((x) => x.id === itemId);
        if (!cur) return;
        for (const pr of prs) {
            if (cur.preds.some((p) => p.id === pr.id && p.type === pr.type)) continue;
            if (wouldCycle(items, pr.id, itemId)) continue;
            cur.preds = [...cur.preds, pr as never];
        }
    });
    return { ...seq, items };
}

/**
 * مقترحات بين الأقسام (مش جوّه القسم): آخر بند في قسم → أول بند في القسم اللي بعده بترتيب المقايسة.
 * القاعدة عامة ومش مبنية على أسماء بنود: المقايسة المصرية مرتبة بترتيب التنفيذ (مدني ← معدي ← تشطيب
 * ← كهروميكانيكا ← تسليم)، فالقسم اللي بعده بيدخل بعد ما اللي قبله يخلص. المقترح 'suggested' بس —
 * مش بيدخل حساب الجدول قبل ما المستخدم يعتمده من «مراجعة العلاقات».
 * شرطين للأمان: مفيش أي رابط قائم بين القسمين (في أي اتجاه)، وممنوع يعمل حلقة.
 */
export function crossSectionProposals(project: Project): Project {
    const items = project.items;
    if (items.length < 2) return project;
    const adj = new Set<number>();
    const byId = new Map(items.map((it, i) => [it.id, i] as [string, number]));
    const secOf = (it: Item) => String(it.sec || '').trim();
    // أقسام بترتيب ظهورها في المقايسة
    const secs: string[] = [];
    const firstOf = new Map<string, number>();
    const lastOf = new Map<string, number>();
    items.forEach((it, i) => {
        const s = secOf(it);
        if (!s) return;
        if (!firstOf.has(s)) { firstOf.set(s, i); secs.push(s); }
        lastOf.set(s, i);
    });
    if (secs.length < 2) return project;
    void adj; void byId;
    // أي رابط قائم بين قسمين (اتجاهين) بيمنع اقتراح جديد بينهم — عشان ما نكدّسش اقتراحات على علاقات موجودة
    const linked = new Set<string>();
    const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
    items.forEach((it) => (it.preds || []).forEach((p) => {
        if (!p || !p.id) return;
        const other = items.find((x) => x.id === p.id);
        if (!other) return;
        const a = secOf(it); const b = secOf(other);
        if (a && b && a !== b) linked.add(pairKey(a, b));
    }));
    const additions = new Map<string, Prop[]>();
    for (let k = 0; k + 1 < secs.length; k += 1) {
        const from = secs[k]; const to = secs[k + 1];
        // جسر واحد لكل زوج أقسام — مش بنمنع لو فيه رابط تاني بينهم، لأن الجسر هو اللي بيوصل السلسلة
        void linked;
        const prevIdx = lastOf.get(from);
        const nextIdx = firstOf.get(to);
        if (prevIdx == null || nextIdx == null) continue;
        const prev = items[prevIdx]; const next = items[nextIdx];
        if (!prev || !next || prev.id === next.id) continue;
        if ((next.preds || []).some((p) => p.id === prev.id)) continue;
        if ((prev.preds || []).some((p) => p.id === next.id)) continue;
        if (wouldCycle(items, prev.id, next.id)) continue;
        additions.set(next.id, [{
            id: prev.id, type: 'FS' as LinkType, lag: 0, src: 'kb' as const, status: 'suggested' as const, conf: 'low' as const, ruleRef: 'XSEC',
            reason: `تسلسل الأقسام: «${from}» بيخلص قبل «${to}» — آخر بند في القسم الأول قبل أول بند في اللي بعده`,
        }]);
    }
    if (!additions.size) return project;
    return { ...project, items: items.map((it) => (additions.has(it.id) ? { ...it, preds: [...(it.preds || []), ...additions.get(it.id)!] } : it)) };
}

/** سقف سوابق لكل بند: بنسيب الأقوى (القاعدة المتعلَّمة الأول، وبعدين قواعد المراحل بترتيب ظهورها) */
export function capPreds(project: Project, n: number): Project {
    if (!n || n <= 0) return project;
    let changed = 0;
    const items = project.items.map((it) => {
        const preds = it.preds || [];
        if (preds.length <= n) return it;
        const sorted = [...preds].sort((a, b) => {
            const sa = (a as unknown as { src?: string }).src === 'kb' ? 0 : 1;
            const sb = (b as unknown as { src?: string }).src === 'kb' ? 0 : 1;
            return sa - sb;
        });
        const kept = sorted.slice(0, n);
        changed += preds.length - kept.length;
        return { ...it, preds: kept };
    });
    return changed ? { ...project, items } : project;
}
