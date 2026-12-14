// تخزين مضغوط للمكتبة: نصوص الأسباب ومراجع القواعد بتتخزن مرة واحدة في جدول،
// والروابط بتشاور عليها برقم؛ وسجل الاعتماد بيتخزن صف واحد لكل (وقت + فعل + ملاحظة) مع قائمة الأزواج.
// القياس على مقايسة 1,192 بند: المشروع 4,144,937 حرف، منها 528 ألف نص أسباب مكرر (27 جملة)
// و1,716,175 سجل اعتماد كلهم بنفس التوقيت والفعل والملاحظة.
// القراءة متوافقة مع الشكلين (القديم فيه النصوص، الجديد فيه الأرقام) — مفيش هجرة ولا كتابة فوق مشروع محفوظ.
import type { FeedbackEntry, Item, Pred, Project } from './boq';

type AnyRec = Record<string, unknown>;
type Lib = { current: string; list: { id: string; name?: string; cloudId?: string; project: Project }[] };

const asRec = (v: unknown): AnyRec => (v && typeof v === 'object' ? (v as AnyRec) : {});

/** المشروع → شكل التخزين المضغوط (نسخة جديدة، الأصل ما بيتغيرش) */
export function packProject(project: Project): Project {
    try {
        const reasons: string[] = []; const rules: string[] = [];
        const rIdx = new Map<string, number>(); const lIdx = new Map<string, number>();
        const items = (project.items || []).map((it) => {
            const preds = (it.preds || []).map((pr) => {
                const out: AnyRec = { ...asRec(pr) };
                const reason = typeof out.reason === 'string' ? out.reason : '';
                if (reason) {
                    let i = rIdx.get(reason);
                    if (i === undefined) { i = reasons.length; reasons.push(reason); rIdx.set(reason, i); }
                    delete out.reason; out.ri = i;
                }
                const ruleRef = typeof out.ruleRef === 'string' ? out.ruleRef : '';
                if (ruleRef) {
                    let i = lIdx.get(ruleRef);
                    if (i === undefined) { i = rules.length; rules.push(ruleRef); lIdx.set(ruleRef, i); }
                    delete out.ruleRef; out.rr = i;
                }
                return out as unknown as Pred;
            });
            return { ...it, preds } as Item;
        });
        const groups = new Map<string, { ts: string; action: string; note?: string; pairs: string[] }>();
        (project.feedback || []).forEach((f) => {
            if (!f || typeof f !== 'object') return;
            const key = `${f.ts}|${f.action}|${f.note || ''}`;
            const g = groups.get(key) || { ts: f.ts, action: f.action, note: f.note, pairs: [] as string[] };
            g.pairs.push(`${f.itemId}|${f.predId}`);
            groups.set(key, g);
        });
        const packed = { ...project, items, feedback: Array.from(groups.values()) as unknown as FeedbackEntry[] };
        const rec = packed as unknown as AnyRec;
        if (reasons.length) rec.reasonTable = reasons;
        if (rules.length) rec.ruleTable = rules;
        return packed as Project;
    } catch (e) { void e; return project; }
}

/** شكل التخزين → المشروع اللي الكود بيتعامل معاه (بيقرا القديم والجديد) */
export function unpackProject(project: Project): Project {
    try {
        const rec = project as unknown as AnyRec;
        const reasons = Array.isArray(rec.reasonTable) ? (rec.reasonTable as string[]) : [];
        const rules = Array.isArray(rec.ruleTable) ? (rec.ruleTable as string[]) : [];
        const items = (project.items || []).map((it) => {
            let changed = false;
            const preds = (it.preds || []).map((pr) => {
                const out: AnyRec = { ...asRec(pr) };
                if (out.ri !== undefined && out.reason === undefined) {
                    const text = reasons[Number(out.ri)];
                    if (typeof text === 'string') { out.reason = text; delete out.ri; changed = true; }
                }
                if (out.rr !== undefined && out.ruleRef === undefined) {
                    const text = rules[Number(out.rr)];
                    if (typeof text === 'string') { out.ruleRef = text; delete out.rr; changed = true; }
                }
                return changed ? (out as unknown as Pred) : pr;
            });
            return changed ? ({ ...it, preds } as Item) : it;
        });
        const fbRaw = (project.feedback || []) as unknown as AnyRec[];
        const feedback: FeedbackEntry[] = [];
        fbRaw.forEach((f) => {
            if (Array.isArray(f.pairs)) {
                const ts = String(f.ts || ''); const action = f.action as FeedbackEntry['action'];
                const note = typeof f.note === 'string' ? f.note : undefined;
                (f.pairs as string[]).forEach((pair) => {
                    const [itemId, predId] = String(pair).split('|');
                    if (itemId && predId) feedback.push({ ts, itemId, predId, action, ...(note ? { note } : {}) });
                });
            } else if (f.itemId && f.predId) {
                feedback.push(f as unknown as FeedbackEntry);
            }
        });
        const out = { ...project, items, feedback } as Project;
        delete (out as unknown as AnyRec).reasonTable;
        delete (out as unknown as AnyRec).ruleTable;
        return out;
    } catch (e) { void e; return project; }
}

export function packLib(lib: Lib): Lib {
    return { ...lib, list: (lib.list || []).map((e) => ({ ...e, project: packProject(e.project) })) };
}
export function unpackLib(lib: Lib): Lib {
    return { ...lib, list: (lib.list || []).map((e) => ({ ...e, project: unpackProject(e.project) })) };
}
