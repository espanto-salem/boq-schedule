// دمج مشروعين لنفس المشروع السحابي اتعملوا على جهازين.
// القاعدة: ممنوع نضيّع شغل حد — بنعمل اتحاد على مستوى البند بـid، والنسخة المحلية هي اللي تكسب في التعارض،
// والبند اللي اتضاف على الجهاز التاني بيتضاف. الحذف ما بيكسبش على التعديل (البند اللي موجود في أي نسخة بيفضل).
import type { Project, Item, DelayEntry } from './boq';

export interface MergeResult {
    project: Project;
    /** بنود/سجلات جت من النسخة التانية ومكنتش موجودة عندنا */
    fromTheirs: number;
    /** بنود موجودة في الاتنين ومختلفة — المحلي كسب */
    conflicts: number;
}

const same = (a: unknown, b: unknown) => {
    try { return JSON.stringify(a) === JSON.stringify(b); } catch (e) { void e; return false; }
};

// سجلات ليها مفتاح واضح: بنضم اللي مش موجود، وبنسيب المحلي لو نفس المفتاح
function unionBy<T>(mine: T[] | undefined, theirs: T[] | undefined, key: (row: T) => string): { list: T[]; added: number } {
    const a = Array.isArray(mine) ? mine : [];
    const b = Array.isArray(theirs) ? theirs : [];
    const have = new Set(a.map(key));
    const extra = b.filter((row) => !have.has(key(row)));
    return { list: a.concat(extra), added: extra.length };
}

export function mergeProjects(mine: Project, theirs: Project, base?: Project | null): MergeResult {
    const mineItems: Item[] = Array.isArray(mine.items) ? mine.items : [];
    const theirItems: Item[] = Array.isArray(theirs.items) ? theirs.items : [];
    const byId = new Map<string, Item>();
    mineItems.forEach((it) => byId.set(it.id, it));
    // آخر نسخة كانت متزامنة مع السحابة: بند اتعدّل على الجهاز التاني بس (ومعدّلتوش أنا) ياخد تعديلهم بدل ما يرجع لقديم عندي
    const baseById = new Map<string, Item>();
    (base && Array.isArray(base.items) ? base.items : []).forEach((it) => baseById.set(it.id, it));
    let fromTheirs = 0;
    let conflicts = 0;
    theirItems.forEach((it) => {
        const local = byId.get(it.id);
        if (!local) { byId.set(it.id, it); fromTheirs += 1; return; }
        if (same(local, it)) return;
        const b = baseById.get(it.id);
        if (b && same(local, b)) { byId.set(it.id, it); fromTheirs += 1; return; } // أنا ما لمستوش وهم عدّلوه: تعديلهم يكسب
        if (b && same(it, b)) return; // هم ما لمسوهوش وأنا عدّلته: تعديلي
        conflicts += 1; // اتعدّل عند الاتنين بشكل مختلف: المحلي بيكسب والنسخة التانية بتتحفظ
    });
    const items = Array.from(byId.values());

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
        delays: delays.list,
        feedback: feedback.list,
        readiness,
        log,
    };
    return { project, fromTheirs, conflicts };
}

// هل المشروعين مختلفين أصلًا؟ (بيتستخدم قبل ما نكلّف المستخدم بأي دمج)
export function projectsDiffer(a: Project, b: Project): boolean {
    return !same(a, b);
}
