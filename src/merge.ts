// دمج مشروعين لنفس المشروع السحابي اتعملوا على جهازين.
// القاعدة: ممنوع نضيّع شغل حد — اتحاد على مستوى البند، وشواهد الحذف (deletedIds) بتمنع رجوع بند محذوف،
// وتعارض نفس البند بيندمج على مستوى الرابط (اتحاد العلاقات بهويتها سابق+نوع) بدل ما نسخة تمسح تعديلات التانية.
import type { Project, Item, DelayEntry, Pred } from './boq';

export interface MergeResult {
    project: Project;
    fromTheirs: number;
    conflicts: number;
}

const same = (a: unknown, b: unknown) => {
    try { return JSON.stringify(a) === JSON.stringify(b); } catch (e) { void e; return false; }
};

function unionBy<T>(mine: T[] | undefined, theirs: T[] | undefined, key: (row: T) => string): { list: T[]; added: number } {
    const a = Array.isArray(mine) ? mine : [];
    const b = Array.isArray(theirs) ? theirs : [];
    const have = new Set(a.map(key));
    const extra = b.filter((row) => !have.has(key(row)));
    return { list: a.concat(extra), added: extra.length };
}

const linkKey = (p: Pred) => `${p.id}|${p.type}`;
// دمج علاقات بند متعارض: اتحاد بالهوية؛ نفس الهوية مختلفة -> اللي اتغيرت عن الأساس تكسب، ولو الاتنين اتغيروا المحلية تكسب
function mergePreds(mine: Pred[], theirs: Pred[], base: Pred[]): Pred[] {
    const baseBy = new Map(base.map((p) => [linkKey(p), p]));
    const out = new Map<string, Pred>();
    mine.forEach((p) => out.set(linkKey(p), p));
    theirs.forEach((p) => {
        const k = linkKey(p);
        const local = out.get(k);
        if (!local) {
            const b0 = baseBy.get(k);
            if (b0 && same(p, b0)) return; // كان في الأساس وأنا مسحته وهم ما لمسوهش: الحذف يكسب
            out.set(k, p); return;
        }
        if (same(local, p)) return;
        const b = baseBy.get(k);
        if (b && same(local, b)) out.set(k, p); // أنا ما لمستهاش وهم عدّلوها
    });
    // رابط عندي كان في الأساس وهم مسحوه وأنا ما لمستهوش: الحذف يكسب
    out.forEach((p, k) => { const b0 = baseBy.get(k); if (b0 && same(p, b0) && !theirs.some((q) => linkKey(q) === k)) out.delete(k); });
    return Array.from(out.values());
}

export function mergeProjects(mine: Project, theirs: Project, base?: Project | null): MergeResult {
    const mineItems: Item[] = Array.isArray(mine.items) ? mine.items : [];
    const theirItems: Item[] = Array.isArray(theirs.items) ? theirs.items : [];
    const tomb = new Set([...(mine.deletedIds || []), ...(theirs.deletedIds || [])]);
    const byId = new Map<string, Item>();
    mineItems.forEach((it) => { if (!tomb.has(it.id)) byId.set(it.id, it); });
    const baseById = new Map<string, Item>();
    (base && Array.isArray(base.items) ? base.items : []).forEach((it) => baseById.set(it.id, it));
    let fromTheirs = 0;
    let conflicts = 0;
    theirItems.forEach((it) => {
        if (tomb.has(it.id)) return; // محذوف على أي جهاز: ما يرجعش
        const local = byId.get(it.id);
        if (!local) { byId.set(it.id, it); fromTheirs += 1; return; }
        if (same(local, it)) return;
        const b = baseById.get(it.id);
        if (b && same(local, b)) { byId.set(it.id, it); fromTheirs += 1; return; }
        if (b && same(it, b)) return;
        conflicts += 1;
        // تعارض حقيقي: الحقول المحلية تكسب، بس العلاقات بتندمج رابط رابط عشان تعديلات الجهاز التاني ما تضيعش
        byId.set(it.id, { ...local, preds: mergePreds(local.preds || [], it.preds || [], b?.preds || []) });
    });
    // روابط بتشاور على بند محذوف بتتشال من الناتج
    const items = Array.from(byId.values()).map((it) => {
        const preds = (it.preds || []).filter((p) => !tomb.has(p.id));
        return preds.length === (it.preds || []).length ? it : { ...it, preds };
    });

    const delays = unionBy<DelayEntry>(mine.delays, theirs.delays, (d) => d.id || `${d.date}|${d.text}`);
    fromTheirs += delays.added;
    const feedbackKey = (f: { ts?: string; itemId?: string; predId?: string; action?: string }) => `${f.ts}|${f.itemId}|${f.predId}|${f.action}`;
    const feedback = unionBy(mine.feedback, theirs.feedback, feedbackKey);
    fromTheirs += feedback.added;
    const readiness: Record<string, Record<string, number>> = { ...(theirs.readiness || {}) };
    Object.entries(mine.readiness || {}).forEach(([itemId, row]) => { readiness[itemId] = { ...(readiness[itemId] || {}), ...row }; });
    const logKey = (l: { at?: string; text?: string }) => `${l.at}|${l.text}`;
    const log = unionBy(mine.log, theirs.log, logKey).list.slice(-200);

    const project: Project = {
        ...mine,
        items,
        deletedIds: Array.from(tomb),
        delays: delays.list,
        feedback: feedback.list,
        readiness,
        log,
    };
    return { project, fromTheirs, conflicts };
}

export function projectsDiffer(a: Project, b: Project): boolean {
    return !same(a, b);
}
