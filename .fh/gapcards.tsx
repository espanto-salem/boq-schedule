import React from 'react';
import { createRoot } from 'react-dom/client';
import { Sim } from '../src/Sim';
import { SAMPLE, compute, emptyProject, emptyWorkdays, type Item, type Project } from '../src/boq';
import { applyCalDates } from '../src/calplan';

const q = new URLSearchParams(location.search);
const kind = q.get('case') || 'lag';
const mk = (id: string, code: string, name: string, dur: number): Item => ({ ...SAMPLE.items[0], id, code, name, manual: dur, manualSet: true, pin: 0, preds: [] } as Item);
const items: Item[] = [mk('a', 'T01', 'حفر الأساسات', 3), mk('b', 'T02', 'تجهيز الموقع', 1), mk('c', 'T03', 'خرسانة مسلحة للقواعد', 3)];
let day = 3;
if (kind === 'demo') {
    day = 22;
} else if (kind === 'lag') {
    items[2].preds = [{ id: 'b', type: 'FS', lag: 6, src: 'user' }];
    day = 3;
} else if (kind === 'pin') {
    items[0].manual = 4;
    items[1].manual = 2;
    items[1].preds = [{ id: 'a', type: 'FS', lag: 0, src: 'user' }];
    items[2].preds = [{ id: 'a', type: 'FS', lag: 0, src: 'user' }];
    items[2].pin = 12;
    day = 6;
}
const project: Project = kind === 'demo' ? SAMPLE : { ...emptyProject(), items };
const schedule = applyCalDates(project, compute(project));
const empty = emptyWorkdays(schedule);
(window as any).__plan = { kind, day, empty, starts: schedule.items.map((x) => [x.code, x.es, x.ef]), pins: project.items.map((x) => [x.code, x.pin || 0]), lags: project.items.flatMap((it) => it.preds.map((p) => [it.code, p.id, p.lag])) };
createRoot(document.getElementById('root') as HTMLElement).render(
    <div style={{ padding: 24, direction: 'rtl', maxWidth: 900, margin: '0 auto' }}>
        <Sim project={project} schedule={schedule} onOpen={(id) => { (window as any).__opened = id; }} onCloseGap={(d) => { (window as any).__gapClose = d; }} />
    </div>,
);
