import { CATS } from './kbcats';

// تطبيع عربي: همزات، ى/ي، ة/ه، تشكيل وتطويل، علامات، و«ال» التعريف
const AR_MAP: [RegExp, string][] = [
    [/[\u064B-\u0652\u0670\u0640]/g, ''],
    [/[أإآٱ]/g, 'ا'], [/ى/g, 'ي'], [/ؤ/g, 'و'], [/ئ/g, 'ي'], [/ة/g, 'ه'],
];
const STOP = new Set(['من', 'في', 'على', 'مع', 'و', 'او', 'ثم', 'جميع', 'كامل', 'عام', 'اعمال', 'عمل', 'بند', 'بنود', 'توريد', 'تركيب', 'تنفيذ', 'جمله', 'مقطوعيه', 'بالموقع', 'الموقع', 'داخل', 'خارج', 'حتى', 'الي', 'علي', 'عن', 'ما', 'لا', 'ب', 'ل', 'ال', 'the', 'of', 'and', 'for', 'with', 'works', 'work', 'item', 'supply', 'install', 'including', 'all', 'to', 'in', 'on']);

export function normText(s: string): string {
    let t = (s || '').toLowerCase();
    for (const [rx, rep] of AR_MAP) t = t.replace(rx, rep);
    t = t.replace(/[^\p{L}\p{N}]+/gu, ' ').replace(/\s+/g, ' ').trim();
    return t;
}
export function tokens(s: string): string[] {
    return normText(s).split(' ').filter((w) => w.length > 1 && !STOP.has(w)).map((w) => (w.length > 3 && w.startsWith('ال') ? w.slice(2) : w));
}

// كلمات كل فئة من نفس تعبيرات القاموس
const KEYWORDS: { cat: string; keys: string[] }[] = CATS.map(([k, rx]) => ({
    cat: k.replace(/_AR2$/, '').replace(/_AR$/, ''),
    keys: rx.replace(/\\b/g, '').replace(/[()]/g, ' ').split('|').map((x) => normText(x.trim())).filter((x) => x.length > 1),
}));

function ratio(a: string, b: string): number {
    if (a === b) return 1;
    const m = a.length, n = b.length;
    if (!m || !n) return 0;
    if (Math.abs(m - n) > 3) return 0;
    const dp = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
    for (let j = 0; j <= n; j++) dp[0][j] = j;
    for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return 1 - dp[m][n] / Math.max(m, n);
}

export type FuzzyHit = { cat: string; score: number };
/** أقرب فئة بالتشابه — بترجع null لو الثقة أقل من الحد (مبنخمّنش) */
export function categoryFuzzy(name: string, minScore = 0.62): FuzzyHit | null {
    const toks = tokens(name);
    if (!toks.length) return null;
    let best: FuzzyHit | null = null;
    for (const { cat, keys } of KEYWORDS) {
        let score = 0;
        for (const key of keys) {
            const kt = tokens(key);
            if (!kt.length) continue;
            const all = kt.every((k) => toks.some((t) => t === k || t.startsWith(k) || k.startsWith(t) || ratio(t, k) >= 0.82));
            if (all) { score = Math.max(score, 0.75 + 0.25 * Math.min(1, kt.length / Math.max(1, toks.length))); }
        }
        if (score > (best?.score || 0)) best = { cat, score };
    }
    return best && best.score >= minScore ? best : null;
}
