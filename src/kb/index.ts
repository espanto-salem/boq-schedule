// نقطة الدخول لقاعدة المعرفة المنظمة: تجميع كل السجلات + بحث بالمعرف + فحص سلامة.
import { KB_VERSION, CHANGELOG, type KBMeta } from './types';
import { PRECEDENCE_RULES, type PrecedenceRule } from './precedence';
import { STAGE_RULES, type StageRule } from './stages';
import { STAGE_SPECIAL } from './stageSpecial';
import { CROSS_RULES, type CrossRule } from './cross';
import { CURING_RULES, CUR_INSULATION_LAG, CUR_BACKFILL_LAG, DEFAULT_CURING_DAYS } from './curing';
import { PROD_RULES, type ProdRule } from './productivity';
import { REF_DURATIONS, type RefDuration } from './refs';
import { REL_RULES, REL_HEURISTICS, REL_TYPE_GUIDE, candidatesFor, defaultRelType, matchRelRules, type RelRule, type RelCandidate } from './relations';
import { ACTIVITY_TEMPLATES, SEQ_RC_CAST_IN_PLACE, METHOD_NOTES, templateFor, seqStepFor, type ActivityTemplate, type SequenceTemplate } from './activityDict';
import { VALIDATION_RULES, validateNetwork, validateSummary, type ValidationRule, type VIssue } from './validators';
import { USER_ACTIVITY_TYPES, USER_REL_RULES, USER_VALIDATION, USER_ACTIVITY_BY_NAME, SRC_USER_FILE, type UserActivityType } from './userFile';
import { CORPUS_PRIORS, CORPUS_TOTALS, CORPUS_REL_MIX, CORPUS_DURATION_PRIORS, CORPUS_CALENDAR_MIX, CORPUS_LAG_ANOMALIES, SRC_CORPUS, type CorpusPrior } from './corpus';

export { KB_VERSION, CHANGELOG };
export { REL_RULES, REL_HEURISTICS, REL_TYPE_GUIDE, candidatesFor, defaultRelType, matchRelRules };
export { ACTIVITY_TEMPLATES, SEQ_RC_CAST_IN_PLACE, METHOD_NOTES, templateFor, seqStepFor };
export { VALIDATION_RULES, validateNetwork, validateSummary };
export type { RelRule, RelCandidate, ActivityTemplate, SequenceTemplate, ValidationRule, VIssue };
export { KB_CATEGORIES, KB_REFERENCES, RESOURCE_DEP_RULES, LIB_VERSION, refsByCategory } from './library';
export type { KBCategory, KBReference, ResourceDepRule } from './library';
export { USER_ACTIVITY_TYPES, USER_REL_RULES, USER_VALIDATION, USER_ACTIVITY_BY_NAME, SRC_USER_FILE };
export type { UserActivityType };
export { CORPUS_PRIORS, CORPUS_TOTALS, CORPUS_REL_MIX, CORPUS_DURATION_PRIORS, CORPUS_CALENDAR_MIX, CORPUS_LAG_ANOMALIES, SRC_CORPUS };
export type { CorpusPrior };
export { PRECEDENCE_RULES, STAGE_RULES, STAGE_SPECIAL, CROSS_RULES, CURING_RULES, CUR_INSULATION_LAG, CUR_BACKFILL_LAG, PROD_RULES, REF_DURATIONS, DEFAULT_CURING_DAYS };
export type { PrecedenceRule, StageRule, CrossRule, ProdRule, RefDuration, KBMeta };

/** كل سجلات قاعدة المعرفة في قائمة واحدة */
export function allRules(): KBMeta[] {
    return [
        ...PRECEDENCE_RULES,
        ...STAGE_RULES,
        ...STAGE_SPECIAL,
        ...CROSS_RULES,
        ...CURING_RULES,
        CUR_INSULATION_LAG,
        CUR_BACKFILL_LAG,
        ...PROD_RULES,
        ...REF_DURATIONS,
        ...REL_RULES,
        ...REL_HEURISTICS,
        SEQ_RC_CAST_IN_PLACE,
        ...METHOD_NOTES,
        ...VALIDATION_RULES,
        ...USER_VALIDATION,
        ...CORPUS_PRIORS,
    ];
}

const BY_ID = new Map<string, KBMeta>(allRules().map((r) => [r.id, r]));

/** سجل قاعدة بالمعرف (لعرض السبب والمصدر في شاشة المراجعة) */
export function ruleById(id: string): KBMeta | null {
    return BY_ID.get(id) || null;
}

/** فحص سلامة قاعدة المعرفة: معرفات مكررة، سجلات ناقصة، مراجع معطلة. ترجع قائمة عيوب (فارغة = سليمة). */
export function kbAudit(): string[] {
    const bad: string[] = [];
    const rules = allRules();
    const seen = new Set<string>();
    for (const r of rules) {
        if (!r.id || seen.has(r.id)) bad.push(`معرف مكرر أو مفقود: ${r.id || '(فارغ)'}`);
        seen.add(r.id);
        if (!r.name) bad.push(`${r.id}: بدون اسم`);
        if (!r.reason) bad.push(`${r.id}: بدون سبب هندسي`);
        if (!(r.v > 0)) bad.push(`${r.id}: رقم نسخة غير صالح`);
        if (r.type !== 'hard' && r.type !== 'soft') bad.push(`${r.id}: نوع غير معروف`);
        if (!r.src || !r.src.ref || !r.src.status) bad.push(`${r.id}: بدون مصدر أو حالة تحقق`);
        if (r.src && r.src.status === 'unverified' && r.status === 'active') bad.push(`${r.id}: قاعدة غير موثقة ومفعّلة`);
        if (r.status !== 'active' && r.status !== 'deprecated') bad.push(`${r.id}: حالة غير معروفة`);
    }
    if (!KB_VERSION) bad.push('KB_VERSION مفقود');
    if (!CHANGELOG.length || CHANGELOG[CHANGELOG.length - 1].version !== KB_VERSION) bad.push('سجل التغييرات لا يطابق KB_VERSION');
    return bad;
}

/** ملخص قاعدة المعرفة للعرض */
export function kbStats(): { version: string; total: number; active: number; byStatus: Record<string, number> } {
    const rules = allRules();
    const byStatus: Record<string, number> = {};
    rules.forEach((r) => { byStatus[r.src.status] = (byStatus[r.src.status] || 0) + 1; });
    return { version: KB_VERSION, total: rules.length, active: rules.filter((r) => r.status === 'active').length, byStatus };
}
