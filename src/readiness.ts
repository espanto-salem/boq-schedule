// «جاهزية التنفيذ»: فحص استعداد البنود القادمة + الجدولة العكسية للمشتريات + كاشف الإنتاجيات غير الواقعية.
// كل الحسابات هنا محلية وحتمية (من غير أي نموذج ذكاء اصطناعي) — الميزة تفضل شغالة حتى لو الخدمة المجانية وقعت.
import type { Computed, Item, Project } from './boq';
import type { Analysis } from './analysis';

/** قيود الجاهزية اللي المهندس بيأشر عليها لكل بند (السابق الجاهز بيتحسب تلقائيًا من نسب الإنجاز) */
export const READY_CHECKS = [
    { key: 'drawings', label: 'الرسومات التنفيذية معتمدة' },
    { key: 'materials', label: 'الخامات متوفرة بالموقع' },
    { key: 'equipment', label: 'المعدات جاهزة' },
    { key: 'crew', label: 'الفريق متاح' },
    { key: 'workfront', label: 'منطقة العمل متسلمة' },
] as const;
export type ReadyCheckKey = (typeof READY_CHECKS)[number]['key'];
/** 0 = لسه متأكدناش، 1 = جاهز، 2 = مانع (مش جاهز) — بتتخزن في project.readiness[itemId][key] */
export type ReadyMarks = Record<string, Record<string, number>>;

export interface MaterialLead { name: string; keys: string[]; approve: number; make: number; deliver: number }
/** مواعيد قياسية (أيام) لدورة اعتماد وتوريد الخامات الشائعة — قابلة للتعديل لاحقًا حسب المورد */
const MATERIALS: MaterialLead[] = [
    { name: 'خرسانة جاهزة', keys: ['خرسان', 'صب ', 'صبة'], approve: 7, make: 2, deliver: 1 },
    { name: 'حديد تسليح', keys: ['حديد', 'تسليح'], approve: 7, make: 5, deliver: 2 },
    { name: 'طوب / بلوك', keys: ['مباني', 'طوب', 'بلوك'], approve: 5, make: 3, deliver: 2 },
    { name: 'خامات المحارة (أسمنت ورمل)', keys: ['محارة', 'لياسة'], approve: 3, make: 2, deliver: 1 },
    { name: 'خامات العزل', keys: ['عزل'], approve: 10, make: 5, deliver: 2 },
    { name: 'سيراميك / بلاط', keys: ['سيراميك', 'بلاط', 'أرضيات', 'ارضيات'], approve: 10, make: 7, deliver: 2 },
    { name: 'دهانات', keys: ['دهان'], approve: 7, make: 5, deliver: 2 },
    { name: 'ألوميتال', keys: ['ألوميتال', 'الوميتال', 'شبابيك', 'واجهات'], approve: 10, make: 14, deliver: 2 },
    { name: 'خامات كهرباء (كابلات ولوحات)', keys: ['كهرباء', 'كابلات', 'أسلاك', 'اسلاك', 'لوحات'], approve: 10, make: 7, deliver: 2 },
    { name: 'خامات صحي (مواسير وأدوات)', keys: ['صحي', 'سباكة', 'مواسير'], approve: 7, make: 5, deliver: 2 },
    { name: 'مصعد', keys: ['مصعد', 'أسانسير', 'اسانسير'], approve: 14, make: 45, deliver: 7 },
    { name: 'معدات تكييف', keys: ['تكييف', 'تكيف'], approve: 14, make: 21, deliver: 3 },
];

const norm = (s: string) => `${s || ''}`
    .replace(/[\u064B-\u065F\u0640\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه');

/** مطابقة البند بخامة حرجة — على اسم البند (العنوان) فقط، مش الوصف الطويل، عشان الكلمات العارضة متلخبطش النتيجة */
export function materialOf(item: Item): MaterialLead | null {
    const n = norm(item.name);
    let best: MaterialLead | null = null;
    let bestLen = 0;
    for (const m of MATERIALS) {
        for (const k of m.keys) {
            const kk = norm(k).trim();
            if (kk.length > bestLen && n.includes(kk)) { best = m; bestLen = kk.length; }
        }
    }
    return best;
}

export interface ProcurePlan { material: string; submit: number; approve: number; supply: number; total: number }
/** الجدولة العكسية للمشتريات: آخر موعد لكل مرحلة (بأيام العمل من بداية المشروع زي باقي التطبيق) بحيث الخامة تكون بالموقع مع بداية البند */
export function procurePlan(item: Computed): ProcurePlan | null {
    const m = materialOf(item);
    if (!m) return null;
    const supply = item.es - m.deliver;
    const approve = supply - m.make;
    const submit = approve - m.approve;
    return { material: m.name, submit, approve, supply, total: m.approve + m.make + m.deliver };
}

export interface ProdIssue { item: Computed; implied: number; bench: number; needCrews: number; minDur: number }
/** كاشف الإنتاجيات غير الواقعية: الإنتاجية الضمنية من المدة الحالية مقارنة بمعدل المكتبة للفريق الواحد */
export function prodIssues(schedule: Computed[]): ProdIssue[] {
    const out: ProdIssue[] = [];
    for (const it of schedule) {
        if (!(it.prod > 0) || !(it.qty > 0) || !(it.dur > 0) || (Number(it.progress) || 0) >= 100) continue;
        const crew = Math.max(1, it.crew || 1);
        const implied = it.qty / (it.dur * crew);
        if (implied > it.prod * 1.25) {
            const needCrews = Math.ceil(it.qty / (it.dur * it.prod));
            const minDur = Math.ceil(it.qty / (it.prod * 6));
            out.push({ item: it, implied, bench: it.prod, needCrews, minDur });
        }
    }
    return out.sort((a, b) => (b.implied / b.bench) - (a.implied / a.bench));
}

export interface ReadyRow { item: Computed; predsDone: boolean; pendingPreds: string[]; plan: ProcurePlan | null; daysLeft: number }
/** البنود اللي بتبدأ خلال النافذة القادمة (أو شغالة دلوقتي) ومش منتهية — مرتبة بالبداية */
export function readinessRows(project: Project, schedule: Computed[], an: Analysis, windowDays = 21): ReadyRow[] {
    void project;
    const byId = new Map(schedule.map((it) => [it.id, it]));
    return schedule
        .filter((it) => (Number(it.progress) || 0) < 100 && it.es <= an.statusIdx + windowDays && it.ef > an.statusIdx)
        .sort((a, b) => a.es - b.es)
        .map((it) => {
            const pendingPreds = it.preds
                .map((p) => byId.get(p.id))
                .filter((p): p is Computed => !!p)
                .filter((p) => (Number(p.progress) || 0) < 100 && p.ef > an.statusIdx)
                .map((p) => p.name);
            return { item: it, predsDone: pendingPreds.length === 0, pendingPreds, plan: procurePlan(it), daysLeft: it.es - an.statusIdx };
        });
}

export type ReadyVerdict = 'ready' | 'partial' | 'blocked';
export const VERDICT_LABEL: Record<ReadyVerdict, string> = { ready: 'جاهز', partial: 'جاهز جزئيًا', blocked: 'مش جاهز' };
export function verdictOf(row: ReadyRow, marks: Record<string, number>): ReadyVerdict {
    const states = READY_CHECKS.map((c) => marks[c.key] || 0);
    if (!row.predsDone || states.some((s) => s === 2)) return 'blocked';
    return states.every((s) => s === 1) ? 'ready' : 'partial';
}

export type ProcureUrgency = 'late' | 'soon' | 'ok';
export function procureUrgency(plan: ProcurePlan, statusIdx: number): ProcureUrgency {
    if (plan.submit < statusIdx) return 'late';
    if (plan.submit - statusIdx <= 7) return 'soon';
    return 'ok';
}
