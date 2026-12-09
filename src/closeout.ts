// اقتراح إغلاق الأطراف المفتوحة: معلَم تسليم لكل تخصص + «تسليم المشروع»، وكل بند مفتوح يتوصل بمعلَم تخصصه.
// المقترح بيتعرض قبل أي تطبيق — مفيش أي تغيير على الجدول غير لما المهندس يدوس «طبّق».
import type { Item, Project, Schedule, Trade } from './boq';
import { TRADE_LABEL, TRADE_ORDER } from './boq';

export interface CloseEnd { id: string; code: string; name: string; trade: Trade; daysBefore: number; farGap: boolean }
export interface CloseoutPlan {
    open: number;
    ends: CloseEnd[];
    byTrade: { trade: Trade; label: string; count: number; name: string; code: string }[];
    handover: { name: string; code: string };
    links: number;
    newItems: Item[];
}
/** نسبة من مدة المشروع: البند اللي بيفضل له أكتر من كده قبل التسليم مش «آخر شغل» — ناقصه تابع جوه الشغل */
export const FAR_GAP_SHARE = 0.2;

export function planCloseout(schedule: Schedule, project: Project, uid: () => string): CloseoutPlan {
    const items = schedule.items || [];
    const total = Math.max(1, schedule.total || 1);
    const succ = new Map<string, number>();
    items.forEach((it) => (it.preds || []).forEach((p) => { if (items.some((x) => x.id === p.id)) succ.set(p.id, (succ.get(p.id) || 0) + 1); }));
    const openItems = items.filter((it) => !it.milestone && (succ.get(it.id) || 0) === 0 && (it.ef || 0) < total);
    const ends: CloseEnd[] = openItems.map((it) => ({
        id: it.id,
        code: it.code || '',
        name: it.name,
        trade: (it.trade || 'civil') as Trade,
        daysBefore: Math.max(0, total - (it.ef || 0)),
        farGap: (total - (it.ef || 0)) > total * FAR_GAP_SHARE,
    }));
    const trades = TRADE_ORDER.filter((t) => ends.some((e) => e.trade === t));
    const newItems: Item[] = [];
    const byTrade = trades.map((t) => {
        const name = `تسليم ${TRADE_LABEL[t]}`;
        const code = `CL-${t}`;
        newItems.push({ id: uid(), code, name, trade: t, unit: 'عدد', qty: 0, rate: 0, crew: 1, prod: 1, milestone: true, preds: ends.filter((e) => e.trade === t).map((e) => ({ id: e.id, type: 'FS' as const, lag: 0 })) });
        return { trade: t, label: TRADE_LABEL[t], count: ends.filter((e) => e.trade === t).length, name, code };
    });
    const handover = { name: 'تسليم المشروع', code: 'CL-HO' };
    newItems.push({ id: uid(), code: handover.code, name: handover.name, trade: 'civil', unit: 'عدد', qty: 0, rate: 0, crew: 1, prod: 1, milestone: true, preds: newItems.map((it) => ({ id: it.id, type: 'FS' as const, lag: 0 })) });
    return { open: ends.length, ends, byTrade, handover, links: ends.length + newItems.length - 1, newItems };
}
