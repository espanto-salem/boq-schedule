import { useMemo, useState } from 'react';
import { TRADE_LABEL, TRADE_ORDER, type Project, type Trade, arDay } from './boq';
import { money } from './analysis';
import { analyseRecovery, describeProblem, finishDate, messageFor, type Problem, type Solution } from './recovery';
import { Caption, Callout, Group, ItemPick, Paragraph } from './ui';
import { SugBtn } from './Extras';

export function Advisor({ project, update }: { project: Project; update: (next: Project) => void }) {
    const items = project.items;
    const totalCost = items.reduce((s, it) => s + (it.qty || 0) * (it.rate || 0), 0);
    const [kind, setKind] = useState<'delay' | 'labor'>('delay');
    const [itemId, setItemId] = useState('');
    const [days, setDays] = useState(7);
    const [mode, setMode] = useState<'start' | 'slow'>('start');
    const [trade, setTrade] = useState<Trade | 'all'>('all');
    const [pct, setPct] = useState(30);
    const [note, setNote] = useState('');
    const [eotClass, setEotClass] = useState<'excusable' | 'compensable' | 'non'>('excusable');
    const [wage, setWage] = useState(450);
    const [pen, setPen] = useState(0);
    const [over, setOver] = useState<number | null>(null);
    const [problem, setProblem] = useState<Problem | null>(null);
    const [open, setOpen] = useState<string>('');
    const [pick, setPick] = useState<string>('');
    const [aud, setAud] = useState<'contractor' | 'client'>('contractor');
    const [undo, setUndo] = useState<Project | null>(null);
    const [copied, setCopied] = useState(false);
    const indirect = over === null ? Math.max(1000, Math.round((totalCost * 0.0005) / 100) * 100) : over;
    const overhead = indirect + pen;
    const ass = { wage, overhead };
    const result = useMemo(() => (problem && items.length ? analyseRecovery(project, problem, { wage, overhead }) : null), [problem, project, wage, overhead, items.length]);
    const best: Solution | null = result && result.solutions.length ? result.solutions[0] : null;
    const chosen: Solution | null = result ? result.solutions.find((s) => s.key === pick) || best : null;
    const ordered = result ? result.solutions : [];

    const run = () => {
        if (!items.length) return;
        setPick(''); setOpen('');
        setProblem(kind === 'delay' ? { kind, id: itemId || items[0].id, days, note, mode } : { kind, trade, pct, note });
    };
    const apply = (s: Solution) => {
        setUndo(project);
        update({ ...s.project, whatIf: null });
        setProblem(null); setOpen('');
    };
    const msg = result && problem ? messageFor(aud, project, problem, result, chosen, ass) : '';
    const copy = () => { try { navigator.clipboard.writeText(msg); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch (e) { /* ignore */ } };
    const dl = result && result.deadlineIdx !== null ? result.deadlineIdx : null;

    return (
        <Group label="مستشار التعافي" heading>
            <Paragraph>حصلت مشكلة في الموقع؟ وصفها هنا، والتطبيق يحسب تأثيرها على ميعاد التسليم والتكلفة بإعادة حساب المسار الحرج كله، ويقترح حلول مرتبة، كل حل بأثره المحسوب، وتقدر تعاينه وتطبقه بضغطة.</Paragraph>
            <div className="boq-adv-form">
                <label className="boq-field"><span>نوع المشكلة</span>
                    <select value={kind} onChange={(e) => setKind(e.target.value as 'delay' | 'labor')}>
                        <option value="delay">بند اتأخر</option>
                        <option value="labor">نقص في العمالة</option>
                    </select></label>
                {kind === 'delay'
                    ? <>
                        <ItemPick items={items} value={itemId || (items[0] ? items[0].id : '')} onChange={setItemId} label="البند المتأخر" placeholder="ابحث بالاسم أو الكود أو القسم…" />
                        <label className="boq-field"><span>شكل التأخير</span>
                            <select value={mode} onChange={(e) => setMode(e.target.value as 'start' | 'slow')}>
                                <option value="start">تأخر البداية (توريد أو تسليم موقع)</option>
                                <option value="slow">بطء في التنفيذ (مدة البند زادت)</option>
                            </select></label>
                        <label className="boq-field"><span>التأخير (أيام)</span><input type="number" min={1} value={days} onChange={(e) => setDays(Math.max(1, Math.round(Number(e.target.value) || 1)))} /></label>
                    </>
                    : <>
                        <label className="boq-field"><span>التخصص</span>
                            <select value={trade} onChange={(e) => setTrade(e.target.value as Trade | 'all')}>
                                <option value="all">كل التخصصات</option>
                                {TRADE_ORDER.map((t) => <option key={t} value={t}>{TRADE_LABEL[t]}</option>)}
                            </select></label>
                        <label className="boq-field"><span>نقص الإنتاجية (%)</span><input type="number" min={5} max={80} value={pct} onChange={(e) => setPct(Math.min(80, Math.max(5, Math.round(Number(e.target.value) || 5))))} /><SugBtn get={() => ({ value: 30, basis: 'نقص 30% هو سيناريو شائع لنقص عمالة أو مواد في المواقع' })} apply={(v) => setPct(v)} /></label>
                    </>}
                <label className="boq-field boq-adv-wide"><span>وصف المشكلة (اختياري، بيدخل في الرسالة)</span><input value={note} placeholder="مثال: تأخر توريد الحديد أسبوع" onChange={(e) => setNote(e.target.value)} /></label>
            </div>
            <details className="boq-details"><summary>افتراضات التكلفة (تقدر تعدّلها)</summary>
                <div className="boq-adv-form">
                    <label className="boq-field"><span>أجر العامل اليومي (ج.م)</span><input type="number" min={100} value={wage} onChange={(e) => setWage(Math.max(100, Math.round(Number(e.target.value) || 100)))} /><SugBtn get={() => ({ value: 450, basis: 'متوسط أجر عامل يومي تقديري في مصر. راجع أجور موقعك' })} apply={(v) => setWage(v)} /></label>
                    <label className="boq-field"><span>مصاريف عامة وإشراف لليوم (ج.م)</span><input type="number" min={0} value={indirect} onChange={(e) => setOver(Math.max(0, Math.round(Number(e.target.value) || 0)))} /></label>
                    <label className="boq-field"><span>غرامة التأخير لليوم (ج.م، لو في عقد)</span><input type="number" min={0} value={pen} onChange={(e) => setPen(Math.max(0, Math.round(Number(e.target.value) || 0)))} /></label>
                </div>
                <Caption>تكلفة اليوم الإضافي = المصاريف العامة + الغرامة = {money(overhead)} ج.م، وبتدخل في كل الحلول. المصاريف العامة مقدّرة تلقائياً بحوالي 0.05% من إجمالي التكلفة لو فيه أسعار. اضبطها بمصاريفك الفعلية لنتائج أدق.</Caption>
            </details>
            <div className="boq-tools">
                <button type="button" className="boq-btn is-primary" disabled={!items.length} onClick={run}>احسب تأثير التأخير واقترح الحلول</button>
                {problem ? <button type="button" className="boq-btn is-quiet" onClick={() => { setProblem(null); setOpen(''); }}>مسح النتيجة</button> : null}
            </div>
            {undo ? <Callout title="اتطبق الحل على الجدول" tone="note">التعديلات دخلت المشروع. لو مش عاجبك ارجع للحالة اللي قبلها.
                <button type="button" className="boq-linkbtn" onClick={() => { update(undo); setUndo(null); }}>تراجع عن التطبيق</button></Callout> : null}

            {(project.calendars || []).length > 0 ? <p className="boq-muted">الحساب في الشاشة دي بتقويم المشروع الافتراضي بس، مش بتقاويم البنود. فأرقام «يوم» هنا ممكن تفرق عن الكروت الرئيسية في المشاريع متعددة التقاويم.</p> : null}
            {result && problem ? <>
                <div className={`boq-adv-impact ${result.delay > 0 ? 'is-bad' : 'is-ok'}`}>
                    <div className="boq-adv-h">{describeProblem(project, problem)}</div>
                    <div className="boq-adv-kpis">
                        <div><span>تأخير النهاية</span><b>{arDay(result.delay)}</b></div>
                        <div><span>النهاية بعد المشكلة</span><b>{finishDate(project, result.problemTotal)}</b></div>
                        <div><span>تكلفة التأخير</span><b>{money(result.delay * overhead)} ج.م</b></div>
                        {dl !== null ? <div><span>مقارنة بميعاد التسليم</span><b>{result.problemTotal > dl ? `بعده بـ ${result.problemTotal - dl} يوم` : 'داخل الميعاد'}</b></div> : null}
                    </div>
                    {result.delay <= 0 ? <p className="boq-note">المشكلة اتمتصت جوه سماحية البنود (مش على المسار الحرج). المشروع مش متأثر، ومفيش حل مطلوب. تقدر تبعت رسالة للإحاطة بس.</p> : null}
                </div>
                {result.delay > 0 ? <div className="boq-adv-impact">
                    <div className="boq-adv-h">طلب تمديد مدة (EOT)</div>
                    <div className="boq-adv-kpis">
                        <div><span>أيام التأخير على المسار الحرج</span><b>{arDay(result.delay)}</b></div>
                        <div><span>النهاية الأصلية</span><b>{finishDate(project, result.baseTotal)}</b></div>
                        <div><span>النهاية الجديدة لو التمديد اتقبل</span><b>{eotClass === 'non' ? 'مفيش تمديد' : finishDate(project, result.problemTotal)}</b></div>
                    </div>
                    <label className="boq-field"><span>تصنيف التأخير</span>
                        <select value={eotClass} onChange={(e) => setEotClass(e.target.value as 'excusable' | 'compensable' | 'non')}>
                            <option value="excusable">مبرر (تمديد بدون تعويض)</option>
                            <option value="compensable">مبرر وله تعويض (تمديد + مصاريف)</option>
                            <option value="non">غير مبرر (على المقاول، بدون تمديد)</option>
                        </select>
                    </label>
                    <p className="boq-note">{eotClass === 'non' ? 'التأخير على مسؤولية المقاول، فالمطلوب هو خطة تعافي للرجوع لميعاد النهاية الأصلي (الحلول تحت). الأيام الزيادة عن الأصلي بتظهر منفصلة.' : `التأخير مبرر: بيتطلب تمديد ${arDay(result.delay)} لميعاد النهاية${eotClass === 'compensable' ? '، وتكلفة التأخير التقديرية ' + money(result.delay * overhead) + ' ج.م مطلوبة كتعويض' : ''}. الحلول تحت بتوريك لو تحب تتعافى بدل التمديد.`}</p>
                </div> : null}
                {ordered.length ? <div className="boq-adv-list">
                    {ordered.map((s, i) => <div key={s.key} className={`boq-adv-card${chosen && chosen.key === s.key ? ' is-picked' : ''}`}>
                        <div className="boq-adv-top"><b>{i + 1}. {s.title}</b>{i === 0 ? <span className="boq-badge">الأفضل</span> : null}</div>
                        <p className="boq-adv-sum">{s.summary}</p>
                        <div className="boq-adv-kpis">
                            <div><span>بيعوّض</span><b>{Math.min(s.recovered, result.delay)} من {result.delay} يوم{s.early > 0 ? ` (+${s.early} زيادة)` : ''}</b></div>
                            <div><span>النهاية الجديدة</span><b>{finishDate(project, s.total)}</b></div>
                            <div><span>تكلفة الحل</span><b>{s.extraCost > 0 ? money(s.extraCost) + ' ج.م' : 'بدون تكلفة مباشرة'}</b></div>
                            <div><span>الصافي مع توفير التأخير</span><b className={s.net <= 0 ? 'is-good' : ''}>{s.net <= 0 ? 'توفير ' : '+'}{money(Math.abs(s.net))} ج.م</b></div>
                            <div><span>ذروة العمالة</span><b>{s.peak} عامل</b></div>
                            <div><span>المخاطرة</span><b>{s.risk}</b></div>
                        </div>
                        <p className="boq-why"><b>ليه بينفع:</b> {s.why}</p>
                        {s.early > 0 ? <p className="boq-note">النهاية بعد الحل بتسبق الخطة الأصلية بـ {arDay(s.early)} (من حبّات الأيام، مش وعد). الأفضل ما تعتمدش عليها.</p> : null}
                        {s.extraCost > result.delay * overhead && result.delay > 0 ? <p className="boq-note is-warn">تحذير: تكلفة الحل ({money(s.extraCost)} ج.م) أكبر من تكلفة التأخير نفسه ({money(result.delay * overhead)} ج.م). اتأكد إن الميعاد يستاهل.</p> : null}
                        {s.delayLeft > 0 ? <p className="boq-note">متبقي {arDay(s.delayLeft)} تأخير بعد الحل ده. ممكن تدمجه مع حل تاني بعد ما تطبقه.</p> : null}
                        {open === s.key ? <div className="boq-adv-prev">
                            <div className="boq-adv-h">معاينة: قبل وبعد</div>
                            <div className="boq-adv-bars">
                                <div><span>بعد المشكلة</span><i style={{ width: '100%' }} /><em>{arDay(result.problemTotal)}</em></div>
                                <div><span>بعد الحل</span><i className="is-new" style={{ width: `${Math.max(8, (s.total / result.problemTotal) * 100)}%` }} /><em>{arDay(s.total)}</em></div>
                                <div><span>الجدول الأصلي</span><i className="is-old" style={{ width: `${Math.max(8, (result.baseTotal / result.problemTotal) * 100)}%` }} /><em>{arDay(result.baseTotal)}</em></div>
                            </div>
                            <ul className="boq-adv-ch">{s.changes.slice(0, 12).map((c) => <li key={c.id + c.text}>{c.text}</li>)}{s.changes.length > 12 ? <li>وغيرهم {s.changes.length - 12} تعديل</li> : null}</ul>
                            <p className="boq-note"><b>المخاطرة:</b> {s.riskNote}</p>
                            <Caption>الافتراضات: {s.assumptions}</Caption>
                        </div> : null}
                        <div className="boq-tools">
                            <button type="button" className="boq-btn" onClick={() => { setOpen(open === s.key ? '' : s.key); setPick(s.key); }}>{open === s.key ? 'اقفل المعاينة' : 'معاينة'}</button>
                            {(() => { const n = s.project.items.filter((it) => (it.pin || 0) > 0 && !(project.items.find((x) => x.id === it.id)?.pin)).length; return n > 0 ? <Caption>هيثبّت {n === 1 ? 'بند واحد' : n === 2 ? 'بندين' : n <= 10 ? `${n} بنود` : `${n} بند`} على تواريخ محددة.</Caption> : null; })()}
                            <button type="button" className="boq-btn is-primary" onClick={() => apply(s)}>طبّق الحل</button>
                        </div>
                    </div>)}
                </div> : result.delay > 0 ? <p className="boq-note">مفيش حل بيقصّر المسار الحرج بشكل حقيقي في الحالة دي. راجع العلاقات أو اتفق مع العميل على تمديد.</p> : null}
                <div className="boq-adv-msg">
                    <div className="boq-adv-h">رسالة جاهزة للإرسال</div>
                    <div className="boq-tools">
                        <select value={aud} onChange={(e) => setAud(e.target.value as 'contractor' | 'client')} aria-label="المرسل إليه">
                            <option value="contractor">للمقاول</option>
                            <option value="client">للعميل</option>
                        </select>
                        <button type="button" className="boq-btn" onClick={copy}>{copied ? 'اتنسخت' : 'انسخ الرسالة'}</button>
                        <a className="boq-btn" href={`https://wa.me/?text=${encodeURIComponent(msg)}`} target="_blank" rel="noreferrer">افتح في واتساب</a>
                    </div>
                    <textarea className="boq-adv-ta" readOnly value={msg} rows={9} />
                    <Caption>الرسالة مبنية على الحل المعروض {chosen ? `(${chosen.title})` : ''}. اختار «معاينة» لحل تاني وهتتغير.</Caption>
                </div>
            </> : null}
        </Group>
    );
}
