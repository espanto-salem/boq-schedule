// D19: استيراد MS Project — أسبوع 7 أيام، علاقات على مهام ملخّصة، وحدات الفاصل الزمني
import { DOMParser } from '@xmldom/xmldom';
globalThis.DOMParser = DOMParser;
import { importMspdi } from '../src/interop.ts';
let bad = 0;
const chk = (name, got, want) => { if (JSON.stringify(got) !== JSON.stringify(want)) { console.log(`خلل: ${name} — الناتج ${JSON.stringify(got)} والمتوقع ${JSON.stringify(want)}`); bad += 1; } };
const wd = (n, w) => `<WeekDay><DayType>${n}</DayType><DayWorking>${w}</DayWorking></WeekDay>`;
const mk = (week, tasks) => `<?xml version="1.0"?><Project xmlns="http://schemas.microsoft.com/project"><Name>x</Name><MinutesPerDay>480</MinutesPerDay><CalendarUID>1</CalendarUID><Calendars><Calendar><UID>1</UID><WeekDays>${week}</WeekDays></Calendar></Calendars><Tasks>${tasks}</Tasks></Project>`;
const task = (u, name, dur, summ, lvl, preds = '') => `<Task><UID>${u}</UID><Name>${name}</Name><Summary>${summ}</Summary><OutlineLevel>${lvl}</OutlineLevel><Duration>${dur}</Duration><Start>2026-12-06T08:00:00</Start>${preds}</Task>`;
const link = (u, t, lag, fmt) => `<PredecessorLink><PredecessorUID>${u}</PredecessorUID><Type>${t}</Type><LinkLag>${lag}</LinkLag><LagFormat>${fmt}</LagFormat></PredecessorLink>`;
const all7 = [1, 2, 3, 4, 5, 6, 7].map((n) => wd(n, 1)).join('');
const fri = [1, 2, 3, 4, 5, 6, 7].map((n) => wd(n, n === 6 || n === 7 ? 0 : 1)).join('');

let p = importMspdi(mk(all7, task(1, 'A', 'PT40H0M0S', 0, 1))).project;
chk('أسبوع 7 أيام: الراحة فاضية', p.weekend, []);
p = importMspdi(mk(fri, task(1, 'A', 'PT40H0M0S', 0, 1))).project;
chk('جمعة/سبت راحة', p.weekend, [5, 6]);

const t = task(1, 'Phase', 'PT80H0M0S', 1, 1) + task(2, 'A', 'PT40H0M0S', 0, 2) + task(3, 'B', 'PT40H0M0S', 0, 2)
    + task(4, 'C', 'PT40H0M0S', 0, 1, link(1, 1, 0, 7)) + task(5, 'D', 'PT40H0M0S', 0, 1, link(2, 1, 5 * 480 * 10, 9)) + task(6, 'E', 'PT40H0M0S', 0, 1, link(2, 1, 2 * 60 * 10, 3));
const r = importMspdi(mk(fri, t));
const by = (n) => r.project.items.find((i) => i.name === n);
const nameOf = (id) => r.project.items.find((i) => i.id === id)?.name;
chk('سوابق C (ملخّص Phase) = A وB', by('C').preds.map((x) => nameOf(x.id)).sort(), ['A', 'B']);
chk('فاصل أسبوع = 5 أيام', by('D').preds.map((x) => x.type + x.lag), ['FS5']);
chk('فاصل ساعتين = 0.25 يوم', by('E').preds.map((x) => x.type + x.lag), ['FS0.25']);
chk('ملاحظة العلاقات الملخّصة', r.notes.some((n) => /ملخّصة/.test(n)), true);

const u = importMspdi(mk(fri, task(1, 'A', 'PT40H0M0S', 0, 1) + task(2, 'B', 'PT40H0M0S', 0, 1, link(1, 1, 50, 19))));
chk('نسبة مئوية: تنبيه صريح', u.notes.some((n) => /مش مدعومة/.test(n)), true);
console.log(`MSP-GATE defects: ${bad}`);
