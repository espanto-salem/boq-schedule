const { importMspdi } = await import('../src/interop');
const { compute } = await import('../src/boq');
// ملف فيه تواريخ بداية ونهايات ومن غير أي علاقات
const mk = (uid: number, name: string, start: string, finish: string) => `<Task><UID>${uid}</UID><ID>${uid}</ID><Name>${name}</Name><Type>0</Type><IsNull>0</IsNull><Start>${start}T08:00:00</Start><Finish>${finish}T17:00:00</Finish><Duration>PT24H0M0S</Duration><DurationFormat>7</DurationFormat><Work>PT24H0M0S</Work></Task>`;
const xml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Project xmlns="http://schemas.microsoft.com/project"><SaveVersion>14</SaveVersion><Name>PIN-RULE</Name>
<StartDate>2027-01-03T08:00:00</StartDate><FinishDate>2027-02-28T17:00:00</FinishDate><ScheduleFromStart>1</ScheduleFromStart><MinutesPerDay>480</MinutesPerDay><MinutesPerWeek>2400</MinutesPerWeek><DaysPerMonth>20</DaysPerMonth><CalendarUID>1</CalendarUID>
<Calendars><Calendar><UID>1</UID><Name>Standard</Name><IsBaseCalendar>1</IsBaseCalendar><WeekDays><WeekDay><DayType>1</DayType><DayWorking>1</DayWorking></WeekDay><WeekDay><DayType>2</DayType><DayWorking>1</DayWorking></WeekDay><WeekDay><DayType>3</DayType><DayWorking>1</DayWorking></WeekDay><WeekDay><DayType>4</DayType><DayWorking>1</DayWorking></WeekDay><WeekDay><DayType>5</DayType><DayWorking>1</DayWorking></WeekDay><WeekDay><DayType>6</DayType><DayWorking>0</DayWorking></WeekDay><WeekDay><DayType>7</DayType><DayWorking>0</DayWorking></WeekDay></WeekDays></Calendar></Calendars>
<Tasks>${mk(1, 'بند أول', '2027-01-03', '2027-01-05')}${mk(2, 'بند تاني', '2027-01-20', '2027-01-22')}${mk(3, 'بند تالت', '2027-02-10', '2027-02-12')}</Tasks></Project>`;
const r = importMspdi(xml);
const pins = r.project.items.map((i: any) => ({ name: i.name, pin: i.pin || 0, fileStart: i.fileStart || null }));
const sch = compute(r.project) as any;
(window as any).__rule = {
  items: r.project.items.length,
  pins: pins.filter((p: any) => p.pin > 0).length,
  perItem: pins,
  total: sch.total,
  starts: sch.items.map((i: any) => ({ name: i.name, es: i.es, ef: i.ef })),
};
