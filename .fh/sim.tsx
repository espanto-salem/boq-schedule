declare const __BUILD__: string;
import React from 'react';
import { createRoot } from 'react-dom/client';
import { Sim } from '../src/Sim';
import { SAMPLE, compute, emptyProject, type Item } from '../src/boq';
import { importMspdi } from '../src/interop';

const params = new URLSearchParams(location.search);
const want = Number(params.get('n') || 119);
const theme = params.get('theme') || '';
if (theme) document.documentElement.setAttribute('data-boq-theme', theme);

function fixture(n: number) {
    if (n <= SAMPLE.items.length) return { project: SAMPLE, name: 'مشروع تجريبي' };
    const base = SAMPLE.items;
    const items: Item[] = [];
    const secs = ['أعمال الخرسانات المسلحة', 'أعمال المباني والتشطيبات', 'أعمال الكهرباء', 'أعمال الصحي', 'أعمال الطرق والرصف'];
    for (let i = 0; i < n; i += 1) {
        const b = base[i % base.length];
        const secIndex = i % secs.length;
        const preds = [] as { id: string; type: 'FS'; lag: number; src: 'rules'; reason: string; conf: 'low'; status: 'proposed' }[];
        // كل بند مربوط باللي قبله: خطة مربوطة زي خطته، مش بنود سايبة بتبدأ كلها يوم واحد
        if (i > 0) preds.push({ id: `f${i - 1}`, type: 'FS', lag: 0, src: 'rules', reason: 'سلسلة تجريبية', conf: 'low', status: 'proposed' });
        if (i >= secs.length) preds.push({ id: `f${i - secs.length}`, type: 'FS', lag: 0, src: 'rules', reason: 'سلسلة القسم', conf: 'low', status: 'proposed' });
        items.push({ ...b, id: `f${i}`, name: b.name, code: `C${String(i + 1).padStart(2, '0')}`, sec: secs[secIndex], stage: (i % 8) + 1, manual: Math.max(2, ((i * 7) % 21) + 2), manualSet: true, pin: 0, preds });
    }
    return { project: { ...emptyProject(), items }, name: 'مشروع تجريبي 119 بند' };
}

const gapMode = params.get('gap') === '1';
const real = params.get('real') === '1';
let project: any; let name: string;
if (real) {
    const xml = await (await fetch('his.xml')).text();
    const imp = importMspdi(xml);
    project = imp.project;
    name = imp.name || 'خطة مربوطة';
} else {
    const f = fixture(want);
    project = f.project; name = f.name;
    if (gapMode) {
        // فراغ مقصود: بند متأخر بفارق انتظار، عشان شاشة اليوم الفاضي تتجرب
        const items = project.items.map((it: any, i: number) => (i === project.items.length - 1 ? { ...it, pin: 0, preds: [{ id: project.items[i - 1].id, type: 'FS', lag: 8, src: 'user', status: 'approved' }] } : it));
        project = { ...project, items };
    }
}
const schedule = compute(project);
// خطّاف إثبات: أي يوم فيه كام بند بيبدأ وكام شغال — بيتقارن باللي على الشاشة
const counts: number[] = new Array(Math.max(1, schedule.total || 1)).fill(0);
const running: number[] = new Array(counts.length).fill(0);
for (const it of schedule.items as unknown as { es: number; ef: number }[]) {
    const s = Math.max(0, Math.min(counts.length - 1, Math.round(it.es || 0)));
    counts[s] += 1;
    const a = Math.max(0, Math.min(counts.length - 1, Math.round(it.es || 0)));
    const z = Math.max(0, Math.min(counts.length, Math.round(it.ef || 0)));
    for (let d = a; d < z; d += 1) running[d] += 1;
}
// البنود نفسها (بداية/نهاية) عشان الفحص يحسب التشغيل من الخطة مباشرة مش من الهوك
const raw = (schedule.items as unknown as { id: string; code?: string; name?: string; es: number; ef: number }[]).map((i) => ({ id: i.id, code: i.code || '', name: i.name || '', es: Math.round(i.es || 0), ef: Math.round(i.ef || 0) }));
(window as any).__proj = project;
(window as unknown as { __simPlan: unknown }).__simPlan = { name, total: schedule.total, starters: counts, running, items: raw, build: typeof __BUILD__ === 'string' ? __BUILD__ : 'nobuild' };

createRoot(document.getElementById('root') as HTMLElement).render(
    <div style={{ padding: 24, direction: 'rtl', maxWidth: 860, margin: '0 auto', minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
        <Sim project={project} schedule={schedule} onOpen={(id) => { (window as any).__opened = id; }} onCloseGap={(g) => { (window as any).__gapClose = g; }} />
    </div>,
);
