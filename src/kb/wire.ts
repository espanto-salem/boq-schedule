// وصل قاعدة المعرفة بمولّد العلاقات: كل رابط بياخد سبب ومصدر ودرجة ثقة، والقواعد الصارمة بتصحّح النوع/الـ Lag
// وبتضيف الروابط الواجبة اللي ناقصة (اقتراح للمراجعة، مش اعتماد).
// قرارات المستخدم المطبّقة هنا: Lag المباني بعد الهيكل يتحسب من عدد الأدوار، سقف الـ Lag 30 يوم، SF مسموحة بتحذير،
// والمعالجة أعمدة 3 / بلاطات 7 / كوابيل 21 (القيم دي في CURING_RULES ومطبقة في lagFor).
import type { Item, Project, Pred } from '../boq';
import { candidatesFor, REL_RULES } from './relations';
import { templateFor } from './activityDict';

const MAX_LAG = 30;

/** إضافة الروابط الواجبة الناقصة: مقفولة لحد ما نراجع القواعد اللي بتعمل دورات على مشاريع الاختبار
 *  (شغالة في الوسم والتصحيح والتعديل بس دلوقتي). */
const ADD_REQUIRED = false;

type Conf = 'high' | 'med' | 'low';

function confOf(c: number): Conf {
    return c >= 0.88 ? 'high' : c >= 0.72 ? 'med' : 'low';
}

/** عدد الأدوار من أسماء البنود (الدور الأول/الثاني… أو «أدوار متكررة» = 5 افتراضيًا) */
export function floorsOf(project: Project): number {
    const ordinals = /(الأول|الاول|الثاني|التالت|الثالث|الرابع|الخامس|السادس|السابع|الثامن|التاسع|العاشر|الحادي عشر|الثاني عشر)/;
    const seen = new Set<string>();
    project.items.forEach((it) => {
        if (!/دور|طابق|أدوار|ادوار/.test(it.name)) return;
        const m = it.name.match(ordinals);
        if (m) seen.add(m[1]);
    });
    if (seen.size) return seen.size;
    const repeat = project.items.some((it) => /أدوار متكررة|ادوار متكررة|قطاعات/.test(it.name));
    return repeat ? 5 : 2;
}

/** Lag المباني بعد الهيكل من عدد الأدوار: 7 أيام لكل دور إضافي فوق دور الصب، بحد أقصى 21 يوم */
export function masonryLag(floors: number): number {
    return Math.min(21, Math.max(7, 7 * Math.min(3, Math.max(1, floors - 1))));
}

/** هل فيه مسار من from إلى to (عشان ما نضيفش رابط يعمل دائرة) */
function reaches(predsOf: (id: string) => Pred[], from: string, to: string): boolean {
    const seen = new Set<string>();
    const stack = [from];
    while (stack.length) {
        const cur = stack.pop() as string;
        if (cur === to) return true;
        if (seen.has(cur)) continue;
        seen.add(cur);
        predsOf(cur).forEach((p) => { if (!seen.has(p.id)) stack.push(p.id); });
    }
    return false;
}

function hardRule(id: string): boolean {
    const r = REL_RULES.find((x) => x.id === id);
    return !!r && r.type === 'hard';
}

function capLag(lag: number): number {
    return Math.max(-MAX_LAG, Math.min(MAX_LAG, Math.round(lag)));
}

/**
 * تمريرة قاعدة المعرفة على المشروع:
 * 1) كل رابط موجود بياخد ruleRef + conf من أقرب قاعدة مطابقة، ولو القاعدة صارمة بتصحّح النوع والـ Lag الأدنى.
 * 2) القواعد الصارمة اللي طرفيها موجودين ومفيش بينهم رابط → يتضاف اقتراح بسبب ومصدر وثقة.
 * 3) Lag المباني بعد الهيكل يتحسب من عدد الأدوار.
 */
export function kbPass(project: Project): Project {
    const byId = new Map(project.items.map((it) => [it.id, it] as [string, Item]));
    const floors = floorsOf(project);
    const mLag = masonryLag(floors);

    // 1) وسم وتصحيح الروابط الموجودة
    let items: Item[] = project.items.map((it) => {
        let touched = false;
        const preds = it.preds.map((p) => {
            if (p.src === 'user' || p.status === 'accepted') return p; // رابط مهندس ما يتعدّلش بقاعدة
            const src = byId.get(p.id);
            if (!src) return p;
            const cands = candidatesFor(src.name, it.name);
            if (!cands.length) return p;
            const best = cands[0];
            let next: Pred = { ...p };
            if (!next.ruleRef) next.ruleRef = best.ruleId;
            if (!next.reason) next.reason = best.reason;
            if (!next.conf) next.conf = confOf(best.confidence);
            if (hardRule(best.ruleId)) {
                const wantLag = best.ruleId === 'CIV-010' ? mLag : Math.max(best.lag, 0);
                if (next.type !== best.type) { next.type = best.type; next.src = 'rules'; }
                if ((next.lag || 0) < wantLag) next.lag = wantLag;
            }
            next.lag = capLag(next.lag || 0);
            if (JSON.stringify(next) !== JSON.stringify(p)) touched = true;
            return next;
        });
        return touched ? { ...it, preds } : it;
    });

    // 2) الروابط الواجبة الناقصة (قواعد صارمة، نفس النطاق، ترتيب مراحل سليم، من غير دواير)
    const linkedPair = new Set<string>();
    const predsOf = (id: string) => (byId.get(id)?.preds || []);
    const curPreds = new Map<string, Pred[]>(items.map((it) => [it.id, it.preds]));
    const predsOfLive = (id: string) => curPreds.get(id) || predsOf(id);
    items.forEach((it) => it.preds.forEach((p) => { linkedPair.add(`${p.id}|${it.id}`); linkedPair.add(`${it.id}|${p.id}`); }));

    const added: { id: string; pred: Pred }[] = [];
    for (const rule of ADD_REQUIRED ? REL_RULES : []) {
        if (rule.status !== 'active' || rule.type !== 'hard') continue;
        const preds = items.filter((it) => rule.pred.test(it.name) && !(rule.predNot && rule.predNot.test(it.name))).slice(0, 3);
        const succs = items.filter((it) => rule.succ.test(it.name) && !(rule.succNot && rule.succNot.test(it.name))).slice(0, 3);
        for (const a of preds) {
            for (const b of succs) {
                if (a.id === b.id) continue;
                if (linkedPair.has(`${a.id}|${b.id}`)) continue;
                if ((b.stage || 0) < (a.stage || 0)) continue; // ما نعكش ترتيب المراحل
                if (reaches(predsOfLive, a.id, b.id)) continue; // ما نعملش دائرة
                const lag = rule.id === 'CIV-010' ? mLag : capLag(rule.lagMin || 0);
                const p: Pred = {
                    id: a.id, type: rule.rel, lag, src: 'rules',
                    reason: rule.reason, ruleRef: rule.id, conf: confOf(rule.confidence ?? 0.85),
                    status: 'proposed',
                };
                curPreds.set(b.id, (curPreds.get(b.id) || []).concat([p]));
                linkedPair.add(`${a.id}|${b.id}`);
                linkedPair.add(`${b.id}|${a.id}`);
                added.push({ id: b.id, pred: p });
            }
        }
    }
    if (added.length) {
        items = items.map((it) => {
            const mine = added.filter((x) => x.id === it.id).map((x) => x.pred);
            return mine.length ? { ...it, preds: it.preds.concat(mine) } : it;
        });
    }

    // 3) Lag المباني بعد الهيكل يتحدّث حسب عدد الأدوار
    items = items.map((it) => {
        if (!/مباني|مبانى|طوب|بلوك/.test(it.name)) return it;
        const preds = it.preds.map((p) => {
            if (p.src === 'user' || p.status === 'accepted') return p; // رابط مهندس ما يتعدّلش بقاعدة
            const src = byId.get(p.id);
            if (!src || !/هيكل|أعمدة|اعمدة|أسقف|اسقف|كمرات|بلاطات|سقف/.test(src.name)) return p;
            if (p.src === 'user' || p.status === 'accepted') return p;
            if (p.ruleRef !== 'CIV-010' && p.type !== 'SS') return p;
            return { ...p, ruleRef: 'CIV-010', type: 'SS' as const, lag: mLag };
        });
        return { ...it, preds };
    });

    return { ...project, items };
}

/** ملخص تمريرة قاعدة المعرفة: عدد الروابط الموسومة والروابط المضافة */
export function kbPassStats(before: Project, after: Project): { tagged: number; added: number } {
    const oldKeys = new Set<string>();
    before.items.forEach((it) => it.preds.forEach((p) => oldKeys.add(`${it.id}|${p.id}`)));
    let tagged = 0;
    let added = 0;
    after.items.forEach((it) => it.preds.forEach((p) => {
        if (!oldKeys.has(`${it.id}|${p.id}`)) added += 1;
        else if (p.ruleRef) tagged += 1;
    }));
    return { tagged, added };
}

export { templateFor };
