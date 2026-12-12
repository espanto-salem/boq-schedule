declare const __BUILD__: string;
import React from 'react';
import { createRoot } from 'react-dom/client';
import { Late } from '../src/Late';
import { SAMPLE, compute, emptyProject, type Item } from '../src/boq';

const params = new URLSearchParams(location.search);
const want = Number(params.get('n') || 23);
const theme = params.get('theme') || '';
if (theme) document.documentElement.setAttribute('data-boq-theme', theme);

function fixture(n: number) {
    if (n <= SAMPLE.items.length) return { project: SAMPLE, name: 'مشروع تجريبي' };
    const base = SAMPLE.items;
    const items: Item[] = [];
    const secs = ['أعمال الخرسانات المسلحة', 'أعمال المباني والتشطيبات', 'أعمال الكهرباء', 'أعمال الصحي', 'أعمال الطرق والرصف'];
    for (let i = 0; i < n; i += 1) {
        const b = base[i % base.length];
        const secIndex = i % secs.length; const preds = [] as { id: string; type: 'FS'; lag: number; src: 'rules'; reason: string; conf: 'low'; status: 'proposed' }[]; if (i >= secs.length) preds.push({ id: `f${i - secs.length}`, type: 'FS', lag: 0, src: 'rules', reason: 'سلسلة تجريبية', conf: 'low', status: 'proposed' }); if (i > 0 && secIndex === 0) preds.push({ id: `f${i - 1}`, type: 'FS', lag: 0, src: 'rules', reason: 'وصلة أقسام', conf: 'low', status: 'proposed' }); items.push({ ...b, id: `f${i}`, name: b.name, code: `C${String(i + 1).padStart(2, '0')}`, sec: secs[secIndex], stage: (i % 8) + 1, manual: Math.max(2, ((i * 7) % 21) + 2), manualSet: true, pin: 0, preds });
    }
    return { project: { ...emptyProject(), items }, name: 'مشروع تجريبي 119 بند' };
}

const { project, name } = fixture(want);
const schedule = compute(project);
createRoot(document.getElementById('root') as HTMLElement).render(
    <div style={{ padding: 24, fontFamily: 'system-ui', direction: 'rtl' }}>
        <Late project={project} schedule={schedule} name={name} stamp={typeof __BUILD__ === 'string' ? __BUILD__ : 'nobuild'} />
    </div>,
);
