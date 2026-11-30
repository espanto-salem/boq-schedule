import type { Item, Pred, Project } from './boq';
import { auditSequencing, illogicalLink } from './sanity';

// تسلسل التنفيذ الهندسي (مراحل 1 إلى 14). الترتيب هنا هو أولوية المطابقة: الأخص الأول.
const RULES: { re: RegExp; stage: number }[] = [
    { re: /اختبار|تسليم|تشغيل|استلام/, stage: 14 },
    { re: /تمديد|مواسير|ماسورة|علب|تأريض|تاريض|تأسيس|صرف|تغذية|مجاري/, stage: 7 },
    { re: /أطقم|خلاط|نقاط|إنارة|اضاءة|إضاءة|مفاتيح|مآخذ|بريزات|تركيب.*(صحي|كهرب)|تنسيق|رصف|لاند/, stage: 13 },
    { re: /خزان|سخان|مضخ|طلمب/, stage: 12 },
    { re: /دهان|معجون|بويه|بوية|أبواب|ابواب|نجارة|ألومنيوم|الومنيوم|شبابيك|زجاج|لوحات|درابزين|حداد/, stage: 11 },
    { re: /جبس|معلق|بلاط(?!ات)|سيراميك|رخام|جرانيت|بورسلين|أرضيات|ارضيات|باركيه|أسلاك|اسلاك|كابلات|سحب/, stage: 10 },
    { re: /محارة|بياض|لياسة|طرطشة/, stage: 9 },
    { re: /عزل|رطوبة|بيتومين|ميمبرين/, stage: 8 },
    { re: /مباني|مبانى|طوب|بلوك|حوائط|حوايط/, stage: 7 },
    { re: /تغطية|كلادينج|صاج|ساندوتش|سندويش/, stage: 8 },
    { re: /هيكل معدني|الهيكل المعدني|ستيل|جمالون|جملون|هنجر|هنغار|معدنية/, stage: 7 },
    { re: /(حديد|تسليح|خرسانة|صب|شدة|شدات).*(أسقف|اسقف|سقف|بلاطات|بلاطة|كمرات|كمره|سلالم|سلم)|أسقف|اسقف|بلاطات|سلالم/, stage: 6 },
    { re: /(حديد|تسليح|خرسانة|صب|شدة|شدات).*(أعمدة|اعمدة|عمود|أعمده)|أعمدة|اعمدة/, stage: 5 },
    { re: /(خرسانة|صب).*(قواعد|لبشة|لبشه|ميد|أساس|اساس|رقاب|سملة|أرضية)|قواعد|لبشة|لبشه/, stage: 4 },
    { re: /(حديد|تسليح|شدة|شدات).*(قواعد|لبشة|لبشه|ميد|أساس|اساس|رقاب|سملة)/, stage: 3 },
    { re: /عادية|نظافة/, stage: 2 },
    { re: /حفر|ردم|تسوية|إزالة|ازالة|تمهيد|دك/, stage: 1 },
];
// نفس القواعد لكن حديد التسليح بتاع القواعد بيتحط قبل الخرسانة: فنقدّم قاعدة الحديد على الخرسانة في المطابقة
export function strictStage(name: string): number | null {
    const text = name || '';
    // بنية تحتية: ردم الخنادق بعد المواسير واختبار الضغط (اسم البند فيه قرينة السياق)
    if (/^\s*(ردم|دفان)/.test(text) && /مواسير|أنابيب|خندق|قناة|صرف|مياه/.test(text)) return 9;
    if (/(دك|تمهيد).*(أساس|رصف|أسفلت|اسفلت)/.test(text)) return 9;
    if (/اختبار.*ضغط|ضغط.*اختبار|فحص|تجربة/.test(text)) return 8;
    if (/عادية|نظافة/.test(text)) return 2;
    if (/^\s*(حفر|ردم|تسوية|إزالة|ازالة)/.test(text)) return 1;
    if (/(حديد|تسليح)/.test(text) && /(قواعد|لبشة|لبشه|ميد|أساس|اساس|رقاب|سملة)/.test(text)) return 3;
    for (const r of RULES) if (r.re.test(text)) return r.stage;
    if (/هوردي|فلات|سلاب|بلاطة|الأدوار|الادوار|كمرات|كمره/.test(text)) return 6;
    if (/خرسانة|صب|حديد|تسليح|شدة|شدات/.test(text)) return 6;
    return null;
}

type Kind = 'rebar' | 'concrete' | null;
export function elementOf(name: string): string | null {
    if (/قواعد|لبشة|لبشه|أساس|اساس|ميد|رقاب|سملة/.test(name)) return 'found';
    if (/أعمدة|اعمدة|عمود/.test(name)) return 'cols';
    if (/أسقف|اسقف|سقف|بلاطات|بلاطة|كمرات|كمره/.test(name)) return 'slab';
    if (/سلالم|سلم/.test(name)) return 'stairs';
    return null;
}
export function kindOf(name: string): Kind {
    if (/حديد|تسليح/.test(name)) return 'rebar';
    if (/خرسانة|صب/.test(name)) return 'concrete';
    return null;
}

// يراجع علاقات المشروع (من الذكاء الاصطناعي أو يدوية) على منطق التنفيذ ويصلّحها:
// 1) يشيل أي علاقة بتخلي بند لاحق في التسلسل الهندسي سابق لبند أبكر منه.
// 2) يضيف حديد التسليح قبل خرسانة نفس العنصر.
// 3) يضمن إن الأعمدة بعد القواعد والأسقف بعد الأعمدة لو الاتنين موجودين.
export function enforceLogic(project: Project, only?: Set<string>): { project: Project; removed: number; added: number; links: string[] } {
    const st = new Map<string, number | null>();
    project.items.forEach((it) => st.set(it.id, strictStage(it.name)));
    let removed = 0; let added = 0;
    const linked: string[] = [];
    const ctx = project.items.map((it) => it.name).join(' ');
    const items: Item[] = project.items.map((it) => {
        if (only && !only.has(it.id)) return it;
        const mine = st.get(it.id);
        if (mine == null) return it;
        const preds = it.preds.filter((p) => {
            const theirs = st.get(p.id);
            if (theirs != null && theirs > mine) { removed += 1; return false; }
            return true;
        });
        return preds.length === it.preds.length ? it : { ...it, preds };
    });
    // روابط معكوسة حسب قواعد التسلسل المعروفة (دهان قبل محارة، سقف قبل أعمدة...)
    const reversed = new Set(auditSequencing(items).filter((v) => v.kind === 'link').map((v) => `${v.bId}|${v.aId}`));
    if (reversed.size) {
        for (let i = 0; i < items.length; i += 1) {
            const keep = items[i].preds.filter((p) => !reversed.has(`${items[i].id}|${p.id}`));
            if (keep.length !== items[i].preds.length) { removed += items[i].preds.length - keep.length; items[i] = { ...items[i], preds: keep }; }
        }
    }
    // أي رابط مخالف للمنطق (منها تأسيسات صحي/كهرباء قبل عزل مكان غير مبلول)
    for (let i = 0; i < items.length; i += 1) {
        const it = items[i];
        const keep = it.preds.filter((p) => {
            const src = items.find((x) => x.id === p.id);
            const bad = src && illogicalLink(src, it, ctx);
            if (bad) removed += 1;
            return !bad;
        });
        if (keep.length !== it.preds.length) items[i] = { ...it, preds: keep };
    }
    // حديد قبل خرسانة لنفس العنصر
    const byElem = new Map<string, { rebar: Item[]; concrete: Item[] }>();
    items.forEach((it) => {
        const e = elementOf(it.name); const k = kindOf(it.name);
        if (!e || !k) return;
        const g = byElem.get(e) || { rebar: [], concrete: [] };
        g[k].push(it); byElem.set(e, g);
    });
    const addPred = (to: Item, from: Item) => {
        if (to.preds.some((p) => p.id === from.id) || from.id === to.id) return;
        const target = items.find((x) => x.id === to.id) as Item;
        if (reaches(items, from.id, to.id) || illogicalLink(from, to, ctx)) return; // دورة أو رابط مخالف للمنطق
        target.preds = target.preds.concat([{ id: from.id, type: 'FS', lag: 0 } as Pred]);
        added += 1;
        linked.push(`«${to.name}» بعد «${from.name}»`);
    };
    // نسخ الكائنات قبل التعديل
    for (let i = 0; i < items.length; i++) items[i] = { ...items[i], preds: items[i].preds.slice() };
    byElem.forEach((g, e) => {
        const idOf = (arr: Item[]) => arr.map((a) => items.find((x) => x.id === a.id) as Item);
        idOf(g.concrete).forEach((c) => idOf(g.rebar).forEach((r) => addPred(c, r)));
        void e;
    });
    // تسلسل العناصر الإنشائية
    const first = (e: string, k: Kind) => (byElem.get(e) ? byElem.get(e)![k as 'rebar' | 'concrete'] : []);
    const chain = [['found', 'cols'], ['cols', 'slab']];
    chain.forEach(([a, b]) => {
        const as = first(a, 'concrete'); const bs = first(b, 'rebar').concat(first(b, 'concrete'));
        as.forEach((x) => bs.forEach((y) => addPred(items.find((z) => z.id === y.id) as Item, items.find((z) => z.id === x.id) as Item)));
    });
    // بند من غير سابق وهو مش أول التسلسل: اربطه بأقرب مرحلة أسبق
    items.forEach((it, i) => {
        if (only && !only.has(it.id)) return;
        const mine = st.get(it.id);
        if (mine == null || mine <= 1 || items[i].preds.length) return;
        const lower = items.filter((o) => o.id !== it.id && st.get(o.id) != null && (st.get(o.id) as number) < mine);
        if (!lower.length) return;
        const top = Math.max(...lower.map((o) => st.get(o.id) as number));
        lower.filter((o) => st.get(o.id) === top).slice(0, 3).forEach((o) => { if (!reaches(items, o.id, it.id) && !illogicalLink(o, it, ctx)) { items[i].preds = items[i].preds.concat([{ id: o.id, type: 'FS', lag: 0 } as Pred]); added += 1; linked.push(`«${it.name}» بعد «${o.name}»`); } });
    });
    return { project: refineLinks({ ...project, items }), removed, added, links: linked };
}

function reaches(items: Item[], from: string, target: string): boolean {
    const seen = new Set<string>(); const stack = [from];
    while (stack.length) {
        const id = stack.pop() as string;
        if (id === target) return true;
        if (seen.has(id)) continue;
        seen.add(id);
        const it = items.find((x) => x.id === id);
        (it ? it.preds : []).forEach((p) => stack.push(p.id));
    }
    return false;
}

// تحسينات هندسية على العلاقات: الحديد يتداخل مع الصب (مش FS كامل)، وأي بند من غير لاحق يتربط بالمرحلة اللي بعده.
export function refineLinks(project: Project): Project {
    const ctx = project.items.map((it) => it.name).join(' ');
    const info = new Map<string, { st: number | null; el: string | null; kind: Kind }>();
    project.items.forEach((it) => info.set(it.id, { st: strictStage(it.name), el: elementOf(it.name), kind: kindOf(it.name) }));
    const dur = (it: Item) => (it.manual > 0 ? it.manual : Math.max(1, Math.ceil((it.qty || 0) / Math.max(0.0001, (it.prod || 1) * (it.crew || 1)))));
    const byId = new Map(project.items.map((it) => [it.id, it] as [string, Item]));
    let items: Item[] = project.items.map((it) => {
        const mine = info.get(it.id) as { st: number | null; el: string | null; kind: Kind };
        if (mine.kind !== 'concrete' || !mine.el) return it;
        const preds = it.preds.map((p) => {
            const pi = info.get(p.id);
            const pr = byId.get(p.id);
            if (!pi || !pr || pi.kind !== 'rebar' || pi.el !== mine.el || p.type !== 'FS' || p.lag !== 0) return p;
            const rd = dur(pr);
            if (rd < 3) return p;
            return { id: p.id, type: 'SS' as const, lag: Math.max(1, Math.ceil(rd * 0.4)) };
        });
        return { ...it, preds };
    });
    // بند من غير لاحق (غير آخر مرحلة): اربطه بأقرب بند في مرحلة أحدث
    const hasSucc = new Set<string>();
    items.forEach((it) => it.preds.forEach((p) => hasSucc.add(p.id)));
    items = items.map((it) => ({ ...it, preds: it.preds.slice() }));
    items.forEach((it) => {
        const mine = info.get(it.id) as { st: number | null };
        if (hasSucc.has(it.id) || mine.st == null || mine.st >= 13) return;
        const higher = items.filter((o) => o.id !== it.id && o.trade === it.trade && info.get(o.id)!.st != null && (info.get(o.id)!.st as number) > (mine.st as number) && !illogicalLink(it, o, ctx));
        if (!higher.length) return;
        const low = Math.min(...higher.map((o) => info.get(o.id)!.st as number));
        higher.filter((o) => info.get(o.id)!.st === low).slice(0, 2).forEach((o) => {
            if (o.preds.some((p) => p.id === it.id) || reaches(items, o.id, it.id)) return;
            o.preds.push({ id: it.id, type: 'FS', lag: 0 } as Pred);
            hasSucc.add(it.id);
        });
    });
    return applyCuring({ ...project, items }, false);
}

// فترة معالجة الخرسانة بين صبّتين متتاليتين (قواعد ← أعمدة ← أسقف). force=true يغيّر اللاج الموجود لقيمة الإعداد
export const DEFAULT_CURING = 7;
export function applyCuring(project: Project, force: boolean): Project {
    const cur = project.curing ?? DEFAULT_CURING;
    const order = ['found', 'cols', 'slab'];
    const pours = project.items.map((it) => ({ it, el: kindOf(it.name) === 'concrete' ? elementOf(it.name) : null }));
    const items = project.items.map((it) => ({ ...it, preds: it.preds.slice() }));
    const get = (id: string) => items.find((x) => x.id === id) as Item;
    pours.forEach((b) => {
        const bi = b.el ? order.indexOf(b.el) : -1;
        if (bi < 1) return;
        pours.filter((a) => a.el === order[bi - 1]).forEach((a) => {
            const B = get(b.it.id);
            const ex = B.preds.find((p) => p.id === a.it.id);
            if (ex) {
                if (ex.type === 'FS' && (force || ex.lag < cur)) ex.lag = cur;
            } else if (cur > 0 && !reaches(items, B.id, a.it.id)) {
                B.preds.push({ id: a.it.id, type: 'FS', lag: cur } as Pred);
            }
        });
    });
    return { ...project, items };
}

export function noSuccessor(project: Project): Item[] {
    const has = new Set<string>();
    project.items.forEach((it) => it.preds.forEach((p) => has.add(p.id)));
    const maxStage = Math.max(0, ...project.items.map((it) => strictStage(it.name) || it.stage || 0));
    return project.items.filter((it) => !has.has(it.id) && (strictStage(it.name) || it.stage || 0) < Math.max(13, maxStage));
}

/** تقرير البنود اليتيمة: من غير سابق (عدا أول مرحلة في المشروع) ومن غير لاحق (عدا آخر مرحلة). */
export function orphanReport(project: Project): { noPred: Item[]; noSucc: Item[] } {
    if (!project.items.length) return { noPred: [], noSucc: [] };
    const stages = project.items.map((it) => strictStage(it.name) || it.stage || 0);
    const minSt = Math.min(...stages);
    const maxSt = Math.max(...stages);
    const hasSucc = new Set<string>();
    project.items.forEach((it) => it.preds.forEach((p) => hasSucc.add(p.id)));
    const noPred = project.items.filter((it, i) => it.preds.length === 0 && stages[i] > minSt && it.pin === 0);
    // بند من غير لاحق ومن غير سابق = منعزل تماماً عن الشبكة. أما بنود آخر كل تخصص (زي الفرش) فطبيعي ميكونش ليها لاحق.
    const noSucc = project.items.filter((it, i) => !hasSucc.has(it.id) && stages[i] < maxSt && it.preds.length === 0);
    return { noPred, noSucc };
}
