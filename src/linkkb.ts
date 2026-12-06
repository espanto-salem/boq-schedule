import kb from './data/link-kb.json';
import type { Item, LinkType, Project } from './boq';
import { autoSequence } from './boq';

export { activityCategory } from './kbcats';
import { categoryFuzzy } from './kbfuzzy';
import { activityCategory } from './kbcats';

type Kb = { pairs: { from: string; to: string; projects: number; type: string; type_share: number }[] };
const KB = kb as unknown as Kb;
const KB_MIN = ((kb as unknown as { min_projects?: number }).min_projects || 3);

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
    const cf = catFn || ((n: string) => activityCategory(n) || categoryFuzzy(n)?.cat || null);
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
    for (const p of KB.pairs) if (p.projects >= KB_MIN) typeOf.set(`${p.from}>${p.to}`, p.type);
    const additions = new Map<string, { id: string; type: LinkType; lag: number; src: 'rules'; status: 'suggested'; conf: 'med' }>();
    for (const cur of seq) {
        const i = pos.get(cur.it.id)!;
        if (!i) continue;
        const pick = (sameSec: boolean): Item | null => {
            let best: Item | null = null;
            for (let j = 0; j < i; j++) {
                const other = seq[j];
                if (!pairs.has(`${other.c}>${cur.c}`)) continue;
                if (sameSec && (other.it.sec || '') !== (cur.it.sec || '')) continue;
                best = other.it;
            }
            return best;
        };
        const best = (cur.it.sec ? pick(true) : null) || pick(false);
        if (!best) continue;
        const t = typeOf.get(`${cf(best.name)}>${cur.c}`) || 'FS';
        const type = (['FS', 'SS', 'FF', 'SF'].includes(t) ? t : 'FS') as LinkType;
        additions.set(cur.it.id, { id: best.id, type, lag: 0, src: 'rules', status: 'suggested', conf: 'med' });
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
    const kbBy = new Map<string, { id: string; type: LinkType; lag: number; src: 'rules'; status: 'suggested'; conf: 'med' }>();
    for (const it of kbp.items) {
        const last = (it.preds || []).slice(-1)[0] as { id: string; type: LinkType; lag: number; src: 'rules'; status: 'suggested'; conf: 'med' } | undefined;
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
