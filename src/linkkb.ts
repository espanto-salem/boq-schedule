import kb from './data/link-kb.json';
import type { Item, LinkType, Project } from './boq';
import { autoSequence, wouldCycle } from './boq';

export { activityCategory } from './kbcats';
import { categoryFuzzy } from './kbfuzzy';
import { activityCategory } from './kbcats';
import { recognize } from './recognize';

type Kb = { pairs: { from: string; to: string; projects: number; type: string; type_share: number }[]; projects_total?: number; activities_total?: number };
const KB = kb as unknown as Kb;
const KB_MIN = ((kb as unknown as { min_projects?: number }).min_projects || 3);
/** إجماليات القاعدة اللي بتظهر في كروت المراجعة كمصدر الاقتراح */
export const KB_TOTALS = {
    pairs: KB.pairs.length,
    projects: (kb as unknown as { projects_total?: number }).projects_total || 65,
    activities: (kb as unknown as { activities_total?: number }).activities_total || 126762,
};

// خريطة الفئة → أقوى سوابقها في القاعدة (بعدد المشاريع)
const PRED_OF = new Map<string, { from: string; projects: number; type: string; share: number }[]>();
for (const p of KB.pairs) {
    const list = PRED_OF.get(p.to) || [];
    list.push({ from: p.from, projects: p.projects, type: p.type, share: p.type_share });
    PRED_OF.set(p.to, list);
}
for (const list of PRED_OF.values()) list.sort((a, b) => b.projects - a.projects);

// ترتيب الفئات زي اللي اتقاس في الـholdout: عدد مرات ظهور الفئة كهدف (الأقل الأول)
const TARGET_COUNT = new Map<string, number>();
for (const p of KB.pairs) TARGET_COUNT.set(p.to, (TARGET_COUNT.get(p.to) || 0) + 1);

/**
 * اقتراح علاقات من قاعدة التسلسل المشحونة — كمقترحات (proposed) مش روابط معتمدة.
 * القيد: نفس القسم (sec) الأول، وبعده نفس ترتيب الفئة. بند واحد سابق لكل بند.
 */
export function kbProposals(project: Project, catFn?: (n: string) => string | null): Project {
    // التصنيف: تصنيف المستخدم اليدوي الأول، وبعده القاموس، وبعده التقريب (نفس عدّاد الفهم بالظبط)
    const cf = catFn || ((n: string) => recognize(n)?.cat || activityCategory(n) || categoryFuzzy(n)?.cat || null);
    const items = project.items;
    if (items.length < 2) return project;
    const cat = new Map<string, string | null>();
    for (const it of items) cat.set(it.id, cf(it.name));
    const seq = items
        .map((it, i) => ({ it, i, c: cat.get(it.id) || '' }))
        .filter((x) => x.c);
    seq.sort((a, b) => ((TARGET_COUNT.get(a.c) || 0) - (TARGET_COUNT.get(b.c) || 0)) || (a.i - b.i));
    const pos = new Map(seq.map((o, i) => [o.it.id, i]));
    const pairs = new Set(KB.pairs.filter((p) => p.projects >= KB_MIN).map((p) => `${p.from}>${p.to}`));
    const typeOf = new Map<string, string>();
    const projCount = new Map<string, number>();
    for (const p of KB.pairs) if (p.projects >= KB_MIN) { typeOf.set(`${p.from}>${p.to}`, p.type); projCount.set(`${p.from}>${p.to}`, p.projects); }
    const additions = new Map<string, { id: string; type: LinkType; lag: number; src: 'kb'; status: 'suggested'; conf: 'low'; ruleRef: string; reason: string }>();
    for (const cur of seq) {
        const i = pos.get(cur.it.id)!;
        if (!i) continue;
        const pick = (sameSec: boolean): Item | null => {
            let best: Item | null = null;
            for (let j = 0; j < i; j++) {
                const other = seq[j];
                if (!pairs.has(`${other.c}>${cur.c}`)) continue;
                if (sameSec && (other.it.sec || '') !== (cur.it.sec || '')) continue;
                // ما نقترحش علاقة موجودة أصلاً، ولا نعكس اتجاه رابط موجود (ده اللي كان بيعكس روابط الملف)
                if ((cur.it.preds || []).some((p) => p.id === other.it.id)) continue;
                if ((other.it.preds || []).some((p) => p.id === cur.it.id)) continue;
                best = other.it;
            }
            return best;
        };
        const best = (cur.it.sec ? pick(true) : null) || pick(false);
        if (!best) continue;
        // اعتماد المقترح مينفعش يعمل حلقة: لو البند اللي هنربطه بقى بيعتمد (بشكل مباشر أو متسلسل) على البند الحالي، المقترح بيتشال
        if (wouldCycle(items, best.id, cur.it.id)) continue;
        const fromCat = cf(best.name) || '';
        const t = typeOf.get(`${fromCat}>${cur.c}`) || 'FS';
        const type = (['FS', 'SS', 'FF', 'SF'].includes(t) ? t : 'FS') as LinkType;
        const n = projCount.get(`${fromCat}>${cur.c}`) || KB_MIN;
        additions.set(cur.it.id, {
            id: best.id, type, lag: 0, src: 'kb', status: 'suggested', conf: 'low', ruleRef: 'SEQ',
            reason: `قاعدة التسلسل: ${fromCat} ← ${cur.c} — النمط ده اتكرر في ${n} مشروع منفذ`,
        });
    }
    if (!additions.size) return project;
    return {
        ...project,
        items: items.map((it) => (additions.has(it.id) ? { ...it, preds: [...(it.preds || []), additions.get(it.id)!] } : it)),
    };
}

/**
 * تسلسل كامل: قواعد المراحل زي ما هي، وبعدين مقترحات القاعدة بتغلب على قواعد المراحل
 * في البنود اللي القاعدة عندها سابق واضح ليها (دقة القاعدة أعلى من قواعد المراحل على الـholdout).
 */
export function sequenceWithKb(project: Project): Project {
    const kbp = kbProposals(project);
    const seq = autoSequence(project);
    const kbBy = new Map<string, { id: string; type: LinkType; lag: number; src: 'kb'; status: 'suggested'; conf: 'low'; ruleRef: string; reason: string }>();
    for (const it of kbp.items) {
        const last = (it.preds || []).slice(-1)[0] as { id: string; type: LinkType; lag: number; src: 'kb'; status: 'suggested'; conf: 'low'; ruleRef: string; reason: string } | undefined;
        if (last) kbBy.set(it.id, last);
    }
    if (!kbBy.size) return seq;
    return {
        ...seq,
        items: seq.items.map((it) => {
            const k = kbBy.get(it.id);
            return k ? { ...it, preds: [k] } : it;
        }),
    };
}
