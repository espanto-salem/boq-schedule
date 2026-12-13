// تحويل قالب قطاع لمشروع جديد بالكامل — نقطة بداية يتعدل عليها، ومش بيلمس أي مشروع موجود.
// المدد بتتحط كمدد يدوية (manualSet) لأنها وسيط من مشاريع منفذة مش إنتاجية، والمستخدم يعدلها.
import { arProj, emptyProject, guessStage, guessTrade, type Item, type LinkType, type Pred, type Project, type Trade } from './boq';

type Act = { id: string; ar: string; discipline: string; durationDays: number | null; appearsInProjects: number; share: number; milestone: boolean; examples: string[] };
type Rel = { from: string; to: string; type: string; lagDays: number; support: number; share: number };
export interface TemplateLike { sector: string; sectorAr: string; sampleSize: number; confidence: string; activities: Act[]; relationships: Rel[] }

const TRADE_BY_DISCIPLINE: Record<string, Trade> = {
    SUBSTRUCTURE: 'civil', SUPERSTRUCTURE: 'civil', MASONRY: 'civil', EXTERNAL_WORKS: 'civil',
    FINISHES: 'arch', INSULATION_WATERPROOFING: 'arch', MANAGEMENT: 'arch', PROCUREMENT_DESIGN: 'arch',
    MEP_PLUMBING: 'plumbing', MEP_ELECTRICAL: 'electrical', MEP_MECHANICAL: 'mech', FIRE_PROTECTION: 'mech', COMMISSIONING: 'mech',
};

/** هل فيه طريق من from لـ to في العلاقات اللي اتبنت لحد دلوقتي؟ (حماية من أي حلقة مقفولة) */
function reaches(items: Item[], fromId: string, toId: string): boolean {
    const seen = new Set<string>();
    const stack = [fromId];
    while (stack.length) {
        const id = stack.pop() as string;
        if (id === toId) return true;
        if (seen.has(id)) continue;
        seen.add(id);
        const it = items.find((x) => x.id === id);
        if (it) it.preds.forEach((p) => stack.push(p.id));
    }
    return false;
}

/** مشروع جديد كامل من قالب قطاع. بيرجع المشروع واسمه المقترح. */
export function projectFromTemplate(t: TemplateLike, startISO: string): { project: Project; name: string; links: number } {
    const items: Item[] = t.activities.map((a, i) => {
        const trade = guessTrade(a.ar) || TRADE_BY_DISCIPLINE[a.discipline] || 'arch';
        const dur = a.milestone ? 0 : Math.max(1, Math.round(a.durationDays ?? 1));
        return {
            id: 'TP' + (i + 1),
            code: 'T' + String(i + 1).padStart(2, '0'),
            trade,
            name: a.ar,
            unit: 'عدد',
            qty: 0,
            crew: 1,
            prod: 1,
            stage: guessStage(a.ar, trade),
            manual: dur,
            manualSet: true,
            pin: 0,
            preds: [],
            milestone: !!a.milestone,
        };
    });
    const byKey = new Map<string, Item>();
    t.activities.forEach((a, i) => byKey.set(a.id, items[i]));
    let links = 0;
    t.relationships.forEach((r) => {
        const from = byKey.get(r.from);
        const to = byKey.get(r.to);
        if (!from || !to || from.id === to.id) return;
        if (to.preds.some((p) => p.id === from.id)) return;
        if (reaches(items, from.id, to.id)) return; // مش بنضيف وصلة تعمل حلقة
        const share = typeof r.share === 'number' ? r.share : 0;
        const pred: Pred = {
            id: from.id,
            type: (r.type as LinkType) || 'FS',
            lag: Math.max(0, Math.round(r.lagDays || 0)),
            src: 'rules',
            reason: `قالب قطاع ${t.sectorAr} — الوصلة دي موجودة في ${r.support} من ${arProj(t.sampleSize)} منفّذة`,
            ruleRef: 'TPL-' + t.sector,
            conf: share >= 0.8 ? 'high' : share >= 0.5 ? 'med' : 'low',
            status: 'accepted',
        };
        to.preds.push(pred);
        links += 1;
    });
    return { project: { ...emptyProject(), start: startISO, items }, name: `${t.sectorAr} — قالب`, links };
}
