import type { Item } from './boq';
import { GLOBAL_PROD } from './globalseed';

export interface LibEntry { id: string; name: string; unit: string; prod: number; crew: number; note: string; origin: 'user' | 'learned' | 'global' }

export function libKey(name: string): string {
    return String(name || '')
        .replace(/[\u064B-\u065F\u0640]/g, '')
        .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
        .replace(/[^\u0600-\u06FFa-zA-Z0-9]+/g, ' ').trim().toLowerCase();
}

export function findEntry(lib: LibEntry[], name: string, unit?: string): LibEntry | null {
    const k = libKey(name);
    if (!k) return null;
    let best: LibEntry | null = null;
    let bestLen = 0;
    for (const e of lib) {
        const ek = libKey(e.name);
        if (!ek) continue;
        if (unit && e.unit && e.unit !== unit) continue;
        if ((k === ek || k.includes(ek)) && ek.length > bestLen) { best = e; bestLen = ek.length; }
    }
    return best;
}

export function applyLib(items: Item[], lib: LibEntry[]): Item[] {
    return items.map((item) => {
        const e = findEntry(lib, item.name, item.unit);
        if (!e) return item;
        return { ...item, prod: e.prod, crew: e.crew, prodSrc: e.origin === 'learned' ? 'user' : 'lib' };
    });
}

export function upsertEntry(lib: LibEntry[], item: Item, note: string): LibEntry[] {
    const k = libKey(item.name);
    const idx = lib.findIndex((e) => libKey(e.name) === k && e.unit === item.unit);
    const entry: LibEntry = { id: idx >= 0 ? lib[idx].id : Math.random().toString(36).slice(2, 10), name: item.name, unit: item.unit, prod: item.prod, crew: item.crew, note, origin: 'learned' };
    if (idx >= 0) return lib.map((e, i) => (i === idx ? { ...entry, origin: lib[idx].origin, note: lib[idx].origin === 'user' ? lib[idx].note : note } : e));
    return lib.concat([entry]);
}

/** المكتبة الفعّالة = مكتبة المستخدم الشخصية فوق القاعدة العامة لكل المستخدمين (الشخصية بتكسب عند التعارض). */
export function withGlobal(personal: LibEntry[]): LibEntry[] {
    const keys = new Set(personal.map((e) => `${libKey(e.name)}|${e.unit}`));
    return personal.concat(GLOBAL_PROD.filter((g) => !keys.has(`${libKey(g.name)}|${g.unit}`)));
}
