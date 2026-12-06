// طبقة التحقق: قواعد منع الأخطاء في شبكة العلاقات + فحص الشبكة نفسه.
// المصدر: وثيقة المستخدم (قواعد منع الأخطاء) + PMI Practice Standard for Scheduling (الأنشطة المفتوحة) + AACE 24R-03.
import type { LinkType } from '../boq';
import { type KBMeta } from './types';
import { SRC_USER, SRC_PMI, SRC_AACE, SRC_P6 } from './sources';

export type Severity = 'error' | 'warning';

export interface ValidationRule extends KBMeta {
    /** خطورة المخالفة: error = البرنامج مرفوض/لازم يتصلح، warning = يظهر للمهندس */
    severity: Severity;
}

export const VALIDATION_RULES: ValidationRule[] = [
    { id: 'VAL-01', v: 1, name: 'منع العلاقات الدائرية', type: 'hard', src: SRC_USER, status: 'active', severity: 'error', reason: 'شبكة فيها A→B→C→A مستحيلة الحساب؛ لازم تتكسر قبل حساب التواريخ' },
    { id: 'VAL-02', v: 1, name: 'منع ربط النشاط بنفسه', type: 'hard', src: SRC_USER, status: 'active', severity: 'error', reason: 'النشاط ما يبقاش سابق ولا لاحق لنفسه' },
    { id: 'VAL-03', v: 1, name: 'كل علاقة تشير لنشاط موجود', type: 'hard', src: SRC_USER, status: 'active', severity: 'error', reason: 'علاقة لمعرف مش موجود = بيانات تالفة، لازم تتشال' },
    { id: 'VAL-04', v: 1, name: 'منع الأنشطة المفتوحة', type: 'hard', src: SRC_PMI, status: 'active', severity: 'warning', reason: 'أي نشاط بدون سابق أو بدون لاحق (ما عدا بداية ونهاية المشروع) لازم يتراجع' },
    { id: 'VAL-05', v: 1, name: 'تقليل علاقات SF', type: 'hard', src: SRC_USER, status: 'active', severity: 'warning', reason: 'SF نادرة ومربكة للمهندس؛ أي SF لازم يتبرر أو تتحول لـ FS/SS' },
    { id: 'VAL-06', v: 1, name: 'منع Lag طويل بدون تفسير', type: 'hard', src: SRC_USER, status: 'active', severity: 'warning', reason: 'Lag أطول من 30 يوم على علاقة واحدة معناه إن فيه نشاط ناقص في النص (انتظار اعتماد/توريد) مش تأخير' },
    { id: 'VAL-07', v: 1, name: 'الفارق السالب (Lead) بمبرر', type: 'hard', src: SRC_AACE, status: 'active', severity: 'warning', reason: 'فارق سالب بدون تفسير تنفيذي موثق = خطأ في شبكة العلاقات' },
    { id: 'VAL-08', v: 1, name: 'منع العلاقات المكررة أو المتناقضة', type: 'hard', src: SRC_USER, status: 'active', severity: 'error', reason: 'نفس الزوج بنوعين مختلفين (FS وSS) أو مكرر مرتين = شبكة غلط' },
    { id: 'VAL-09', v: 1, name: 'عدم ربط مناطق مختلفة بدون شرط', type: 'hard', src: SRC_USER, status: 'active', severity: 'warning', reason: 'ربط نشاط في منطقة بنشاط في منطقة تانية لازم يكون له شرط مكاني واضح (انتقال فرقة)' },
    { id: 'VAL-10', v: 1, name: 'التحقق من بداية ونهاية الشبكة', type: 'hard', src: SRC_PMI, status: 'active', severity: 'warning', reason: 'لازم يكون فيه بداية واحدة معروفة ونهاية واحدة (تسليم) عشان المسار الحرج يتحسب صح' },
    { id: 'VAL-11', v: 1, name: 'تطابق العلاقة مع قواعد المعرفة الصارمة', type: 'hard', src: SRC_USER, status: 'active', severity: 'error', reason: 'علاقة بتخالف قاعدة صارمة (hard) لازم تترفض أو تتحول لعلاقة القاعدة' },
    { id: 'VAL-12', v: 1, name: 'نسبة العلاقات غير المفسّرة', type: 'soft', src: SRC_P6, status: 'active', severity: 'warning', reason: 'أي علاقة من غير سبب ومصدر لازم تظهر كمراجعة مطلوبة قبل الاعتماد' },
];

export interface VItem {
    id: string;
    name: string;
    zone?: string;
    floor?: string;
}

export interface VLink {
    pred: string;
    succ: string;
    type: LinkType;
    lag: number;
    /** هل للعلاقة سبب مكتوب؟ (لو مش موجود تبقى VAL-12) */
    reason?: string;
    /** هل هي علاقة مقصودة كقيد موارد مش علاقة فنية */
    resourceOnly?: boolean;
}

export interface VIssue {
    ruleId: string;
    severity: Severity;
    message: string;
    /** فهرس العلاقة في المصفوفة (لو المخالفة على علاقة) */
    linkIndex?: number;
    itemId?: string;
}

export interface VOpts {
    /** أقصى Lag مسموح على علاقة واحدة (افتراضي 30 يوم) */
    maxLag?: number;
    /** أنشطة بداية معروفة (لو مش موجودة تُستنتج) */
    startIds?: string[];
    /** أنشطة نهاية معروفة (لو مش موجودة تُستنتج) */
    endIds?: string[];
}

const DEF_MAX_LAG = 30;

/** فحص شبكة العلاقات — يرجع كل المخالفات مع القاعدة اللي اتكسرت */
export function validateNetwork(items: VItem[], links: VLink[], opts: VOpts = {}): VIssue[] {
    const issues: VIssue[] = [];
    const byId = new Map(items.map((i) => [i.id, i]));
    const maxLag = opts.maxLag ?? DEF_MAX_LAG;

    // VAL-02 / VAL-03
    links.forEach((l, idx) => {
        if (l.pred === l.succ) issues.push({ ruleId: 'VAL-02', severity: 'error', message: `النشاط «${byId.get(l.pred)?.name || l.pred}» مربوط بنفسه`, linkIndex: idx, itemId: l.pred });
        if (!byId.has(l.pred)) issues.push({ ruleId: 'VAL-03', severity: 'error', message: `العلاقة رقم ${idx + 1} سابقها غير موجود (${l.pred})`, linkIndex: idx });
        if (!byId.has(l.succ)) issues.push({ ruleId: 'VAL-03', severity: 'error', message: `العلاقة رقم ${idx + 1} لاحقها غير موجود (${l.succ})`, linkIndex: idx });
    });

    // VAL-08 تكرار / تناقض
    const seenPair = new Map<string, { type: LinkType; idx: number }[]>();
    links.forEach((l, idx) => {
        const key = `${l.pred}>${l.succ}`;
        const arr = seenPair.get(key) || [];
        arr.push({ type: l.type, idx });
        seenPair.set(key, arr);
    });
    seenPair.forEach((arr, key) => {
        if (arr.length > 1) {
            const types = new Set(arr.map((a) => a.type));
            issues.push({
                ruleId: 'VAL-08', severity: 'error',
                message: types.size > 1
                    ? `الزوج ${key} مربوط بأكثر من نوع علاقة (${Array.from(types).join(' / ')})`
                    : `الزوج ${key} مكرر ${arr.length} مرات`,
                linkIndex: arr[1].idx,
            });
        }
    });

    // VAL-01 دوائر (DFS)
    const adj = new Map<string, number[]>();
    links.forEach((l, idx) => {
        if (!byId.has(l.pred) || !byId.has(l.succ) || l.pred === l.succ) return;
        const a = adj.get(l.pred) || [];
        a.push(idx);
        adj.set(l.pred, a);
    });
    const state = new Map<string, 0 | 1 | 2>();
    const stack: string[] = [];
    const cycleAt = new Set<string>();
    const dfs = (node: string) => {
        state.set(node, 1);
        stack.push(node);
        for (const idx of adj.get(node) || []) {
            const next = links[idx].succ;
            const st = state.get(next) || 0;
            if (st === 1) {
                const from = stack.indexOf(next);
                const ring = stack.slice(from >= 0 ? from : 0).concat(next);
                ring.forEach((n) => cycleAt.add(n));
                issues.push({ ruleId: 'VAL-01', severity: 'error', message: `علاقة دائرية: ${ring.map((n) => byId.get(n)?.name || n).join(' ← ')}`, linkIndex: idx });
            } else if (st === 0) {
                dfs(next);
            }
        }
        stack.pop();
        state.set(node, 2);
    };
    items.forEach((i) => { if ((state.get(i.id) || 0) === 0) dfs(i.id); });

    // VAL-05 / VAL-06 / VAL-07 / VAL-09 / VAL-12
    links.forEach((l, idx) => {
        const pred = byId.get(l.pred);
        const succ = byId.get(l.succ);
        if (l.type === 'SF') issues.push({ ruleId: 'VAL-05', severity: 'warning', message: `علاقة SF بين «${pred?.name || l.pred}» و«${succ?.name || l.succ}» — نادرة، تحتاج تبرير`, linkIndex: idx });
        if (l.lag > maxLag) issues.push({ ruleId: 'VAL-06', severity: 'warning', message: `Lag ${l.lag} يوم بين «${pred?.name || l.pred}» و«${succ?.name || l.succ}» — أطول من ${maxLag} يوم، فيه نشاط ناقص في النص؟`, linkIndex: idx });
        if (l.lag < 0) issues.push({ ruleId: 'VAL-07', severity: 'warning', message: `فارق سالب (${l.lag}) بين «${pred?.name || l.pred}» و«${succ?.name || l.succ}» — يحتاج مبرر تنفيذي`, linkIndex: idx });
        if (pred?.zone && succ?.zone && pred.zone !== succ.zone && !l.reason) {
            issues.push({ ruleId: 'VAL-09', severity: 'warning', message: `ربط بين منطقتين مختلفتين (${pred.zone} / ${succ.zone}) بدون شرط مكاني مكتوب`, linkIndex: idx });
        }
        if (!l.reason && !l.resourceOnly) issues.push({ ruleId: 'VAL-12', severity: 'warning', message: `العلاقة بين «${pred?.name || l.pred}» و«${succ?.name || l.succ}» بدون سبب مكتوب`, linkIndex: idx });
    });

    // VAL-04 أنشطة مفتوحة
    const hasPred = new Set(links.filter((l) => byId.has(l.succ)).map((l) => l.succ));
    const hasSucc = new Set(links.filter((l) => byId.has(l.pred)).map((l) => l.pred));
    const startIds = new Set(opts.startIds || []);
    const endIds = new Set(opts.endIds || []);
    items.forEach((i) => {
        if (!hasPred.has(i.id) && !startIds.has(i.id)) {
            issues.push({ ruleId: 'VAL-04', severity: 'warning', message: `«${i.name}» بدون نشاط سابق (Open Start)`, itemId: i.id });
        }
        if (!hasSucc.has(i.id) && !endIds.has(i.id)) {
            issues.push({ ruleId: 'VAL-04', severity: 'warning', message: `«${i.name}» بدون نشاط لاحق (Open End)`, itemId: i.id });
        }
    });

    return issues;
}

/** ملخص سريع للفحص: عدد الأخطاء والتحذيرات */
export function validateSummary(issues: VIssue[]): { errors: number; warnings: number; byRule: Record<string, number> } {
    const byRule: Record<string, number> = {};
    let errors = 0;
    let warnings = 0;
    issues.forEach((i) => {
        byRule[i.ruleId] = (byRule[i.ruleId] || 0) + 1;
        if (i.severity === 'error') errors += 1; else warnings += 1;
    });
    return { errors, warnings, byRule };
}
