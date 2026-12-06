// نسبة فهم البنود: التعريف الوحيد المستخدم في الواجهة وفي القياسات
// «مفهوم» = مطابقة حرفية في قاموس المصطلحات (activityCategory) أو مطابقة تقريبية بدرجة ≥ 0.62 (categoryFuzzy)
// أو تصنيف علّمه المستخدم بنفسه. غير كده = «غير مصنّف».
import { activityCategory, isAdminName } from './kbcats';
import { categoryFuzzy } from './kbfuzzy';
import { labelKey, learnedSync } from './learn';

export type How = 'user' | 'kb' | 'fuzzy';
export type Hit = { cat: string; how: How };

/** تصنيف بند واحد بنفس الترتيب اللي بتشتغل بيه مقترحات العلاقات */
export function recognize(name: string): Hit | null {
    const user = learnedSync().get(labelKey(name));
    if (user) return { cat: user, how: 'user' };
    if (isAdminName(name)) return null;   // إداري/تعاقدي: غير مصنف حتى لو التقريب لقى كلمة
    const lit = activityCategory(name);
    if (lit) return { cat: lit, how: 'kb' };
    const fz = categoryFuzzy(name);
    if (fz) return { cat: fz.cat, how: 'fuzzy' };
    return null;
}

export type Stats = { total: number; known: number; kb: number; fuzzy: number; user: number; unknown: string[] };

export function recognizeAll(names: string[], cap = 4000): Stats {
    const list = names.length > cap ? names.slice(0, cap) : names;
    const out: Stats = { total: names.length, known: 0, kb: 0, fuzzy: 0, user: 0, unknown: [] };
    for (const name of list) {
        const hit = recognize(name);
        if (!hit) { out.unknown.push(name); continue; }
        out.known += 1;
        out[hit.how] += 1;
    }
    if (names.length > cap) out.unknown.push(...[]);
    return out;
}
