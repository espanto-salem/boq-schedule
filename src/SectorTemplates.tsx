// قوالب القطاعات المرجعية — 11 قطاع من 57 مشروع منفذ (60 ملف XER) + قالب محطات وقود هندسي.
// للتصفح فقط: القالب نقطة بداية تتعدل، ومش بيلمس أي مشروع موجود، ومش بيتطبق على مشروع مستورد.
// كل قالب بيظهر بدرجة ثقته: عالي = قالب جاهز، متوسط = دعم أقل، منخفض = مرجع تسلسل.
import { useState } from 'react';
import type { TemplateLike } from './templateApply';
import { arBand, arProj } from './boq';

type Act = { id: string; ar: string; discipline: string; durationDays: number | null; appearsInProjects: number; share: number; milestone: boolean; examples: string[] };
type Rel = { from: string; to: string; type: string; lagDays: number; support: number; share: number };
type Tpl = {
    sector: string; sectorAr: string; source: string; projects: number; sampleSize: number; confidence: string;
    minProjectsPerActivity: number | null; calendar: { hoursPerDay: number | null; weekHours: number | null };
    criticalPathDays: number | null; activities: Act[]; relationships: Rel[];
    milestones: { name: string; projects: number }[]; criticalPathHint: string[];
};
type Pack = { meta: { built: string; corpus: string; method: string; order: string[] }; templates: Tpl[] };

/** أضعف نقطة في كل قالب، في سطر واحد يظهر جنبه */
const HELP: Record<string, string> = {
    RESIDENTIAL: 'تفاصيل التشطيبات (رخام، أسقف مستعارة، واجهات) ظهرت في 4–5 مشاريع بس — أي بند تشطيب ناقص زوّده يدوي.',
    ADMIN_BUILDINGS: '28 من 38 نشاط ظهروا في مشروع واحد — خُده كتسلسل عام.',
    INDUSTRIAL: 'دعم قوي (10–15 مشروع)، بس المعدات بتختلف من مصنع لمصنع ومش مغطاة.',
    FUEL_STATIONS: 'مفيش بيانات من مشاريع منفذة: الترتيب هندسي والمدد تقديرية — ثق في الترتيب مش في المدد.',
    HOTELS: '28 من 40 نشاط من مشروع واحد.',
    HOSPITALS: 'مشروع واحد؛ الغازات الطبية والأعمال المتخصصة مش موجودة.',
    OIL_GAS: 'الأنشطة مخرجات هندسية (تقارير واعتمادات) أكتر من تنفيذ.',
    ROADS_BRIDGES: 'مشروع واحد، ومفيش كوبري فعلي في العينة.',
    AIRPORTS: '15 نشاط من مشروعين متشابهين؛ أعمال الساحات غايبة.',
    HIGH_RISE: 'أغلب المشروع تقديمات واعتمادات، فالتسلسل التنفيذي أضعف.',
    SPORTS_HALL: 'مختصر جدًا — مرجع مش قالب.',
};

function badge(t: Tpl): { label: string; tone: string } {
    if (t.confidence === 'عالي') return { label: 'قالب جاهز', tone: 'is-ok' };
    if (t.confidence === 'متوسط') return { label: `دعم أقل — من ${t.sampleSize} مشاريع`, tone: 'is-warn' };
    if (t.sampleSize === 0) return { label: 'مرجع تسلسل — قاعدة هندسية مش من الكوربس', tone: 'is-warn' };
    return { label: `مرجع تسلسل — من ${arProj(t.sampleSize)}`, tone: 'is-warn' };
}

const days = (v: number | null) => (v === null || v === undefined ? '—' : `${Math.round(v * 10) / 10} يوم`);

export function SectorTemplates(props: { onApply?: (t: TemplateLike) => void }) {
    const [pack, setPack] = useState<Pack | null>(null);
    const [err, setErr] = useState('');
    const load = () => {
        if (pack || err) return;
        void import('./data/sector-templates.json')
            .then((m) => setPack(((m as unknown as { default?: Pack }).default || (m as unknown as Pack))))
            .catch(() => setErr('مش قادر أحمّل القوالب دلوقتي. جرّب تاني بعد شوية.'));
    };
    return <details className="boq-details" onToggle={(e) => { if ((e.target as HTMLDetailsElement).open) load(); }}>
        <summary>قوالب القطاعات (11)</summary>
        <p className="boq-muted" style={{ fontSize: 13 }}>القالب نقطة بداية تتعدل عليها، مش بيلمس أي جدول موجود، ومش بيتطبق على مشروع مستورد من XER أو MS Project. كل قالب جاي من مشاريع منفذة بعددها، ودرجة الثقة بتقولك تعتمد عليه قد إيه.</p>
        {err && <p className="boq-warn">{err}</p>}
        {!pack && !err && <p className="boq-muted">بيحمّل القوالب…</p>}
        {pack && pack.templates.slice().sort((a, b) => pack.meta.order.indexOf(a.sector) - pack.meta.order.indexOf(b.sector)).map((t) => {
            const b = badge(t);
            const byId = new Map(t.activities.map((a) => [a.id, a]));
            return <details className="boq-depcard" key={t.sector} style={{ display: 'block' }}>
                <summary style={{ cursor: 'pointer' }}>
                    <b>{t.sectorAr}</b>
                    <span className="boq-deptag">{b.label}</span>
                    <span className="boq-deptag">{t.activities.length} نشاط</span>
                    <span className="boq-deptag">{t.relationships.length} وصلة</span>
                    <span className="boq-deptag">{t.sampleSize > 0 ? `${arProj(t.sampleSize)}` : 'بدون عينة'}</span>
                </summary>
                <div className="boq-muted" style={{ fontSize: 13, margin: '6px 0' }}>{HELP[t.sector]}</div>
                <div className="boq-muted" style={{ fontSize: 12, marginBottom: 6 }}>المصدر: {t.source}{t.criticalPathDays && t.sampleSize > 0 ? ` · المسار الحرج في العينة ${days(t.criticalPathDays)}` : ''}{t.sampleSize === 0 ? ' · المدد تقديرية للترتيب فقط' : ''}{t.calendar.hoursPerDay ? ` · ${t.calendar.hoursPerDay} ساعة/يوم` : ''}</div>
                {props.onApply && t.confidence === 'عالي' ? <div style={{ margin: '8px 0' }}>
                    <button type="button" className="boq-btn is-primary" onClick={() => props.onApply && props.onApply(t)}>ابدأ مشروع من القالب ده</button>
                    <small className="boq-muted" style={{ display: 'block', marginTop: 4 }}>هيتعمل مشروع جديد بالكامل ({arBand(t.activities.length)} و{t.relationships.length} وصلة) — مشروعك الحالي مش هيتلمس.</small>
                </div> : <small className="boq-muted" style={{ display: 'block', margin: '8px 0' }}>مرجع تسلسل — بتتفرج عليه وتستعير منه، مش بيتطبق بضغطة.</small>}
                <div className="boq-sub">التسلسل ({t.relationships.length} وصلة بنسبة دعمها)</div>
                <div style={{ maxHeight: 220, overflowY: 'auto', fontSize: 13 }}>
                    {t.relationships.map((r, i) => {
                        const a = byId.get(r.from); const c = byId.get(r.to);
                        return <div key={i} style={{ padding: '2px 0' }}>
                            «{c ? c.ar : r.to}» بعد «{a ? a.ar : r.from}» <span className="boq-muted">— {r.type}{r.lagDays ? `+${Math.round(r.lagDays * 10) / 10}` : ''} · {t.sampleSize > 0 ? `الوصلة دي موجودة في ${r.support} من ${t.sampleSize} ${t.sampleSize === 1 ? 'مشروع' : 'مشاريع'}` : 'وصلة من قاعدة هندسية مرجعية'}</span>
                        </div>;
                    })}
                </div>
                <div className="boq-sub">الأنشطة ({t.activities.length})</div>
                <div style={{ maxHeight: 220, overflowY: 'auto', fontSize: 13 }}>
                    {t.activities.map((a) => <div key={a.id} style={{ padding: '2px 0' }}>
                        {a.ar} <span className="boq-muted">— {a.discipline} · مدة وسيطة {days(a.durationDays)} · ظهر في {arProj(a.appearsInProjects)}{a.milestone ? ' · محطة' : ''}</span>
                        {a.examples.length > 0 && <small className="boq-muted" style={{ display: 'block' }} dir="ltr">{a.examples.join(' / ')}</small>}
                    </div>)}
                </div>
                {t.milestones.length > 0 && <>
                    <div className="boq-sub">المحطات ({t.milestones.length})</div>
                    <div style={{ fontSize: 13 }}>{t.milestones.map((m) => `${m.name} (${m.projects})`).join(' · ')}</div>
                </>}
                {t.criticalPathHint.length > 0 && <>
                    <div className="boq-sub">أول الطريق الحرج في العينة</div>
                    <div className="boq-muted" style={{ fontSize: 13 }}>{t.criticalPathHint.slice(0, 8).join(' ← ')}</div>
                </>}
            </details>;
        })}
        {pack && <p className="boq-muted" style={{ fontSize: 12 }}>{pack.meta.corpus} · {pack.meta.method}</p>}
    </details>;
}
