import { emptyProject, SAMPLE, proposeGapClosure, closeScheduleGaps, emptyWorkdays, compute, type Project, type Item } from '../src/boq';
const mk = (id: string, code: string, name: string, manual: number): Item => ({ ...SAMPLE.items[0], id, code, name, manual, manualSet: true, pin: 0, preds: [] } as Item);
const run = (label: string, items: Item[], day: number) => {
    const p: Project = { ...emptyProject(), items };
    const sch = compute(p);
    const days = emptyWorkdays(sch);
    const r = proposeGapClosure(p, day);
    const cl = closeScheduleGaps(p);
    console.log(JSON.stringify({
        label,
        starts: sch.items.map((x) => [x.code, x.es, x.ef]),
        emptyDays: days,
        day,
        explain: r.explain,
        beforeCount: r.beforeCount,
        afterCount: r.afterCount,
        accepted: !!r.project,
        engineClosed: cl.closed,
        engineAdded: cl.project.items.flatMap((it) => it.preds.filter((x) => x.ruleRef === 'CONTINUITY').map(() => it.code)),
        reasons: cl.gaps.map((g) => [g.day, g.reason]),
    }));
};
// 1) فراغ ماسكه فارق انتظار على الرابط B→C (زي عيّنة T01/T02/T03)
const lag = [mk('a', 'T01', 'حفر الأساسات', 3), mk('b', 'T02', 'تجهيز الموقع', 1), mk('c', 'T03', 'خرسانة مسلحة للقواعد', 3)];
lag[2].preds = [{ id: 'b', type: 'FS', lag: 6, src: 'user' }];
run('lag', lag, 3);
// 2) فراغ ماسكه تثبيت على البند اللي بعده
const pin = [mk('a', 'T01', 'حفر الأساسات', 4), mk('b', 'T02', 'تجهيز الموقع', 2), mk('c', 'T03', 'خرسانة مسلحة للقواعد', 3)];
pin[1].preds = [{ id: 'a', type: 'FS', lag: 0, src: 'user' }];
pin[2].preds = [{ id: 'a', type: 'FS', lag: 0, src: 'user' }];
pin[2].pin = 12;
run('pin', pin, 6);
// 3) فراغ في أول المشروع: مفيش بند خلص قبله — لازم يقول مفيش رابط آمن
const head = [mk('a', 'T01', 'حفر الأساسات', 3)];
head[0].pin = 5;
run('head', head, 0);
