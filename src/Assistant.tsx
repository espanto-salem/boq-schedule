import { APP_BILLING_REPLY, isAppBillingQuestion } from './billingQuestion';
import { aiErrorMessage, ensureAiConsent } from './ai';
import { aiFetch, aiFailureMessage } from './aiGateway';
import { TRIAL_TXT } from './pricing';
import { arBand, arRel, durLabel } from './boq';
import React, { useMemo, useRef, useState } from 'react';
import { compute, dateFor, fmtFull, wouldCycle, LINK_LABEL, type Computed, type Item, type LinkType, type Pred, type Project } from './boq';
import { analyse, costOf, itemPlanned, money, type Analysis } from './analysis';
import { exportTextPdf } from './pdftext';
import { Sim } from './Sim';
import { Late } from './Late';
import { READY_CHECKS, VERDICT_LABEL, prodIssues, procureUrgency, readinessRows, verdictOf, type ProdIssue, type ReadyCheckKey, type ReadyMarks, type ReadyRow } from './readiness';

export { AI_TAB_LABEL } from './labels';

/** نظام الفريميوم: محاولة مجانية واحدة لكل ميزة لكل حساب (عداد سحابي)، وبريميوم يفتح الكل */
export type AiFeature = 'ask' | 'cmd' | 'radar' | 'report' | 'ready' | 'film' | 'late';
export type AiUsage = Record<AiFeature, number>;
const AI_FREE_LIMIT = 1;
const DEV_WA = `https://wa.me/201022311617?text=${encodeURIComponent('أهلاً، عايز أشترك في بريميوم في تطبيق جدول — ميزات «سلاحك السري»')}`;

/** F08: السعر معلن في كل مكان بيتكلم عن بريميوم — مفيش اشتراك من غير رقم */
// مفيش سعر في الكارت: التسعير موقوف بقرار المستخدم، والبريميوم بيتم بالتواصل مع المطور
function PriceLine({ compact }: { compact?: boolean }) {
    return <p className={compact ? 'boq-price-line is-compact' : 'boq-price-line'}>
        <b>البريميوم بالتواصل مع المطور</b> · {TRIAL_TXT.replace('14', '١٤')}
    </p>;
}
const AI_FEATURE_NAME: Record<AiFeature, string> = { ask: '«اسأل جدولك»', cmd: '«عدّل الجدول بأمر نصي»', radar: '«رادار المخاطر المصري»', report: '«تقرير الاستشاري بضغطة»', ready: '«جاهزية التنفيذ»', film: '«الفيلم»' };

/** أزرار ثابتة تحت أي نتيجة من «سلاحك السري»: «تمام» يخفي النتيجة، «انسخ» ينسخها، «طلّعها في تقرير» يصدّرها PDF مستقل */
function ResultActions({ text, pdfTitle, project, filename, onDismiss }: { text: string; pdfTitle: string; project: string; filename: string; onDismiss: () => void }) {
    const [copied, setCopied] = useState(false);
    const [pdfBusy, setPdfBusy] = useState(false);
    const copy = () => {
        const fin = () => { setCopied(true); setTimeout(() => setCopied(false), 1500); };
        if (navigator.clipboard) navigator.clipboard.writeText(text).then(fin, fin); else fin();
    };
    const makePdf = async () => {
        if (pdfBusy) return;
        setPdfBusy(true);
        try { await exportTextPdf({ title: pdfTitle, body: text, project, filename }); } catch (e) { void e; } finally { setPdfBusy(false); }
    };
    return <div className="boq-result-acts">
        <button type="button" className="boq-btn is-quiet" onClick={onDismiss}>تمام</button>
        <button type="button" className="boq-btn is-quiet" onClick={copy}>{copied ? 'اتنسخ ✓' : 'انسخ'}</button>
        <button type="button" className="boq-btn is-quiet" disabled={pdfBusy} onClick={() => void makePdf()}>{pdfBusy ? 'بيجهّز التقرير…' : 'طلّعها في تقرير'}</button>
    </div>;
}

function UpgradeCard({ feature }: { feature: AiFeature }) {
    return <div className="boq-upgrade">
        <span className="boq-upgrade-badge">بريميوم</span>
        <h3>خلصت محاولتك المجانية في {AI_FEATURE_NAME[feature]}</h3>
        <p>اشترك في بريميوم وافتح «سلاحك السري» كله من غير حدود:</p>
        <ul>
            <li>اسأل جدولك بلا حدود — إجابات من حسابات مشروعك الحقيقية</li>
            <li>عدّل الجدول بأمر نصي في أي وقت</li>
            <li>رادار المخاطر المصري قبل كل تعديل كبير</li>
            <li>تقرير الاستشاري الأسبوعي بضغطة</li>
            <li>الفيلم المتحرك — مشروعك بيتبني على الشاشة، جاهز يتبعت للعميل</li>
        </ul>
        <PriceLine />
        <a className="boq-btn boq-upgrade-cta" href={DEV_WA} target="_blank" rel="noreferrer">كلّم المطور على واتساب</a>
        <small>الاشتراك بيتفعّل على حسابك بعد الاتفاق مع المطور على واتساب — ومحاولتك المجانية مرة واحدة لكل ميزة لكل حساب.</small>
    </div>;
}

function SignInGate({ onSignIn }: { onSignIn: () => void }) {
    return <section className="boq-sec">
        <h1 className="boq-h1">سلاحك السري</h1>
        <p className="boq-note">الأمر وبيانات المشروع بتتبعت لمزوّد خارجي (Cloudflare Workers AI) لمعالجتها.</p>
        <div className="boq-upgrade">
            <span className="boq-upgrade-badge">للمسجلين بس — أنت داخل كضيف دلوقتي</span>
            <h3>سجّل الدخول بحساب مجاني علشان تفتح «سلاحك السري»</h3>
            <p>«سلاحك السري» متاح للحسابات المسجلة. لو بتجرّب كضيف، تقدر تستخدم الجدول والتكلفة والتحليل، وتسجّل الدخول لما تحب تجرّب الميزات دي.</p>
            <button type="button" className="boq-btn boq-upgrade-cta" onClick={onSignIn}>سجّل الدخول / أنشئ حساب مجاني</button>
            <small>التسجيل مجاني — بريد إلكتروني وكلمة سر بس، وشغلك الحالي على الجهاز مش بيضيع.</small>
        </div>
    </section>;
}

interface Msg { role: 'user' | 'bot'; text: string }

const fmtDay = (project: Project, workIndex: number): string => fmtFull(dateFor(project.start, Math.max(0, workIndex), project.weekend));

/** ملخص حقائق المشروع المحسوبة فعلياً — مرجع الردود، وبيتحط في برومبت الـ AI عشان ميهبدش */
function digest(project: Project, schedule: ReturnType<typeof compute>, an: Analysis, name: string): string {
    const end = fmtDay(project, schedule.total - 1);
    const crit = schedule.items.filter((it) => it.critical).sort((a, b) => costOf(b) - costOf(a)).slice(0, 8);
    const behind = schedule.items
        .map((it) => ({ it, planned: itemPlanned(it, an.statusIdx), actual: Math.min(100, Math.max(0, Number(it.progress) || 0)) }))
        .filter((row) => row.planned - row.actual > 3)
        .sort((a, b) => (b.planned - b.actual) - (a.planned - a.actual)).slice(0, 6);
    const upcoming = schedule.items
        .filter((it) => it.es > an.statusIdx)
        .sort((a, b) => a.es - b.es).slice(0, 6);
    const pricedAll = schedule.items.filter((it) => costOf(it) > 0).sort((a, b) => costOf(b) - costOf(a));
    const pricedTop = pricedAll.slice(0, 12);
    const pricedBottom = pricedAll.length > 12 ? pricedAll.slice(-3).reverse() : [];
    const lines = [
        `المشروع: ${name}`,
        `البداية: ${fmtDay(project, 0)} | النهاية: ${end} | المدة: ${durLabel(schedule)}${project.deadline ? ` | ميعاد التسليم التعاقدي: ${project.deadline}` : ''}`,
        `عدد البنود: ${schedule.items.length} | الحرجة: ${schedule.criticalIds.length} (${schedule.items.length ? Math.round((schedule.criticalIds.length / schedule.items.length) * 100) : 0}%)`,
        `تاريخ المتابعة: ${an.statusDate} | المخطط: ${an.plannedNow.toFixed(1)}% | الفعلي: ${an.actualNow.toFixed(1)}% | SPI: ${an.spi ? an.spi.toFixed(2) : '—'} | بنود متأخرة عن المخطط: ${an.late}`,
        an.totalCost > 0 ? `إجمالي التكلفة: ${money(an.totalCost)} ج.م | ذروة الصرف الشهري: ${an.topMonths.map((m) => `${m.label} (${money(m.cost)} ج.م)`).join('، ')}` : 'الأسعار لسه مش مدخلة كلها',
        `ذروة العمالة: ${an.peakWorkers} عامل | إجمالي عامل/يوم: ${money(an.manDays)}`,
        crit.length ? `أهم البنود الحرجة (بالتكلفة): ${crit.map((it) => `${it.name} — ${it.dur} يوم، من ${fmtDay(project, it.es)} لـ ${fmtDay(project, Math.max(it.es, it.ef - 1))}`).join(' | ')}` : '',
        behind.length ? `بنود متأخرة عن المخطط: ${behind.map((row) => `${row.it.name} (مخطط ${row.planned.toFixed(0)}% / فعلي ${row.actual.toFixed(0)}%)`).join(' | ')}` : 'مفيش بنود متأخرة عن المخطط',
        upcoming.length ? `أقرب بنود جاية: ${upcoming.map((it) => `${it.name} يبدأ ${fmtDay(project, it.es)}`).join(' | ')}` : '',
        pricedTop.length ? `أسعار البنود (الأعلى تكلفة أولاً — عندك منها كل بند مسعّر): ${pricedTop.map((it) => `${it.name} = ${money(costOf(it))} ج.م (${it.qty} ${it.unit} × ${money(it.rate || 0)} ج.م/${it.unit})`).join(' | ')}${pricedAll.length > 12 ? ` | …وفيه ${arBand(pricedAll.length - 12)} مسعّر أقل` : ''}` : '',
        pricedBottom.length ? `أرخص البنود المسعّرة: ${pricedBottom.map((it) => `${it.name} = ${money(costOf(it))} ج.م`).join(' | ')}` : '',
        `كميات البنود (الأكبر أولاً): ${[...schedule.items].sort((a, b) => b.qty - a.qty).slice(0, 8).map((it) => `${it.name}: ${it.qty} ${it.unit}`).join(' | ')}`,
    ];
    return lines.filter(Boolean).join('\n');
}

/** محاكاة عمالة أقل/أكتر: بيعيد حساب CPM فعلياً بفرق أقل أو أكتر */
function simulateCrew(project: Project, factor: number, schedule: ReturnType<typeof compute>): string {
    const scaled: Project = { ...project, items: project.items.map((it) => ({ ...it, crew: Math.max(1, Math.round(it.crew * factor)) })) };
    const sim = compute(scaled);
    const delta = sim.total - schedule.total;
    const newEnd = fmtDay(project, sim.total - 1);
    const oldEnd = fmtDay(project, schedule.total - 1);
    const label = factor < 1 ? `لو العمالة قلت ${factor === 0.5 ? 'للنص' : 'للربع'}` : factor > 1 ? 'لو ضاعفنا الفرق' : 'لو عادت العمالة زي ما هي';
    if (delta === 0) return `${label}: مدة المشروع هتفضل ${schedule.total} يوم عمل والتسليم ${newEnd} — التغيير مش مأثر على المسار الحرج في الحساب الحالي.`;
    return `${label}: مدة المشروع هتتحرك من ${schedule.total} لـ ${sim.total} يوم عمل (${delta > 0 ? '+' : ''}${delta} يوم)، وميعاد الانتهاء هيبقى ${newEnd} بدل ${oldEnd}. ده إعادة حساب حقيقية للجدول كله بفرق أصغر (بحد أدنى فريق واحد لكل بند)، مش مجرد نسبة على الإجمالي.`;
}

/** ردود حتمية من الأرقام المحسوبة — بترجع null لو السؤال محتاج AI */
function deterministic(qRaw: string, project: Project, schedule: ReturnType<typeof compute>, an: Analysis, name: string): string | null {
    const q = qRaw.replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
    const has = (re: RegExp) => re.test(q);
    const items = schedule.items;

    if (!items.length) return 'المشروع لسه فاضي — ضيف بنود الأول من صفحة البنود وبعدها اسألني براحتك.';

    // محاكاة العمالة
    if (has(/عمال|فرق|فرقه|ايد عامله/) && has(/قلت|اقل|نص|نصف|ربع|زودت|اكتر|ضعف|زياده/)) {
        const factor = has(/ربع/) ? 0.25 : has(/نص|نصف/) ? 0.5 : has(/ضعف/) ? 2 : has(/قلت|اقل/) ? 0.5 : 1.5;
        return simulateCrew(project, factor, schedule);
    }

    // التأخير
    if (has(/تاخير|متاخر|هيتاخر|هنتاخر|بياخر|ماخر|ورا الجدول/)) {
        const behind = items
            .map((it) => ({ it, planned: itemPlanned(it, an.statusIdx), actual: Math.min(100, Math.max(0, Number(it.progress) || 0)) }))
            .filter((row) => row.planned - row.actual > 3)
            .sort((a, b) => (b.planned - b.actual) - (a.planned - a.actual));
        const parts: string[] = [];
        if (an.actualNow + 0.05 >= an.plannedNow) parts.push(`لحد تاريخ المتابعة (${an.statusDate}) انت ${an.actualNow >= an.plannedNow ? 'قدام المخطط أو عليه بالظبط' : 'قريب من المخطط'}: مخطط ${an.plannedNow.toFixed(1)}% مقابل فعلي ${an.actualNow.toFixed(1)}%.`);
        else parts.push(`لحد تاريخ المتابعة (${an.statusDate}) إنت متأخر: مخطط ${an.plannedNow.toFixed(1)}% مقابل فعلي ${an.actualNow.toFixed(1)}% (SPI ${an.spi ? an.spi.toFixed(2) : '—'}).`);
        if (project.deadline) {
            const endIso = dateFor(project.start, Math.max(0, schedule.total - 1), project.weekend).toISOString().slice(0, 10);
            parts.push(endIso <= project.deadline ? `الانتهاء المحسوب (${fmtDay(project, schedule.total - 1)}) قبل ميعاد التسليم التعاقدي (${project.deadline}) — في العادة ده أمان.` : `الانتهاء المحسوب (${fmtDay(project, schedule.total - 1)}) بعد ميعاد التسليم التعاقدي (${project.deadline}) — ده خطر حقيقي، شوف مستشار التعافي في صفحة التحليل.`);
        }
        if (behind.length) parts.push(`أكتر البنود المتأخرة عن مخططها: ${behind.slice(0, 5).map((row) => `${row.it.name} (متفروض ${row.planned.toFixed(0)}% وواصل ${row.actual.toFixed(0)}%${row.it.critical ? ' — حرج!' : ''})`).join('، ')}.${behind.some((row) => row.it.critical) ? ' اللي فيهم حرج هو اللي بيأخر التسليم فعلاً.' : ' ولا واحد فيهم على المسار الحرج، يعني التسليم مش مهدد منهم مباشرة.'}`);
        else parts.push('ومفيش بند متسجل متأخر عن مخططه — سجّل نسب الإنجاز في صفحة المتابعة عشان الحكم يبقى أدق.');
        return parts.join('\n');
    }

    // المسار الحرج
    if (has(/حرج|المسار/)) {
        const crit = items.filter((it) => it.critical).sort((a, b) => a.es - b.es);
        const share = items.length ? Math.round((crit.length / items.length) * 100) : 0;
        return `المسار الحرج فيه ${arBand(crit.length)} من ${items.length} (${share}%).${share > 45 ? ' النسبة دي عالية — أي تعطيل في معظم البنود بيأخر التسليم، وده معناه جدول هش محتاج مرونة أكتر.' : ''}\nبالترتيب من الأول للآخر:\n${crit.slice(0, 10).map((it) => `- ${it.name}: ${it.dur} يوم، من ${fmtDay(project, it.es)} لـ ${fmtDay(project, Math.max(it.es, it.ef - 1))}`).join('\n')}${crit.length > 10 ? `\n…وفيه ${arBand(crit.length - 10)} حرج كمان (القائمة الكاملة في صفحة الجدول — زر «المسار الحرج بس»).` : ''}\nأي يوم تأخير في البنود دي = يوم تأخير في التسليم.`;
    }

    // التكلفة والميزانية
    if (has(/تكلفه|ميزانيه|فلوس|تدفق|صرف|مخصوم|مستحق|eac|cpi|evm|كسبان|خسران/)) {
        if (an.totalCost <= 0) return 'لسه مفيش أسعار كافية مدخلة — سعّر البنود من صفحة التكلفة الأول وبعدها هقدر أحكيلك على الميزانية والتدفق.';
        const parts = [`إجمالي تكلفة المشروع: ${money(an.totalCost)} ج.م.`];
        if (an.actualNow > 0) {
            const ev = (an.actualNow / 100) * an.totalCost;
            const pv = (an.plannedNow / 100) * an.totalCost;
            const ac = items.reduce((sum, it) => sum + (Number(it.ac) || 0), 0);
            parts.push(`عند ${an.statusDate}: قيمة الشغل المنجز EV ≈ ${money(ev)} ج.م مقابل مخطط PV ≈ ${money(pv)} ج.م.`);
            if (ac > 0) parts.push(`المصروف الفعلي المسجل AC = ${money(ac)} ج.م — يعني ${ac <= ev ? 'صرفك أقل من قيمة المنجز (كفاءة كويسة)' : 'صرفك أعلى من قيمة المنجز (في استنزاف لازم يتراجع)'}، والتوقع عند الانتهاء EAC ≈ ${money((ac / Math.max(0.01, ev)) * an.totalCost)} ج.م.`);
            else parts.push('سجّل التكلفة الفعلية في صفحة المتابعة عشان أقولك EAC وكفاءة الصرف.');
        }
        parts.push(`أعلى شهور صرف متوقعة: ${an.topMonths.map((m) => `${m.label} (${money(m.cost)} ج.م — ${m.pct.toFixed(0)}%)`).join('، ')}. جهّز سيولتهم بدري.`);
        return parts.join('\n');
    }

    // أسئلة «الأغلى/الأرخص/الأكبر/الأطول»: أغلى بند، أرخص بند، أكبر كمية، أطول مدة — محسوبة من المقايسة مباشرة
    if (has(/اغلي|ارخص|اعلي|اقل|اكبر|اصغر|اطول|اقصر|اكثر/)) {
        const priced = items.filter((it) => costOf(it) > 0);
        const wantsCost = has(/سعر|تكلفه|فلوس|قيمه|صرف/) || (!has(/كميه|مده|مدد|يوم|وحده/) && has(/بند|بنود/));
        if (has(/اغلي|اعلي|اكبر|اكثر/) && wantsCost) {
            if (!priced.length) return 'لسه مفيش أسعار مدخلة للبنود — سعّر البنود من صفحة التكلفة الأول وبعدها اسألني عن أغلى بند.';
            const top = [...priced].sort((a, b) => costOf(b) - costOf(a));
            const it = top[0];
            const topRate = [...priced].filter((x) => (x.rate || 0) > 0).sort((a, b) => (b.rate || 0) - (a.rate || 0))[0];
            return `أغلى بند إجمالي في المشروع: «${it.name}» (${it.code || 'بلا كود'}) — ${money(costOf(it))} ج.م (${it.qty} ${it.unit} × ${money(it.rate || 0)} ج.م)${an.totalCost > 0 ? `، يعني ${((costOf(it) / an.totalCost) * 100).toFixed(1)}% من إجمالي التكلفة` : ''}.${top.length > 1 ? `\nاللي بعده: ${top.slice(1, 4).map((x) => `${x.name} (${money(costOf(x))} ج.م)`).join('، ')}.` : ''}${topRate && topRate.id !== it.id ? `\nأعلى بند في سعر الوحدة: «${topRate.name}» — ${money(topRate.rate || 0)} ج.م/${topRate.unit}.` : ''}`;
        }
        if (has(/ارخص|اقل|اصغر/) && wantsCost) {
            if (!priced.length) return 'لسه مفيش أسعار مدخلة للبنود — سعّر البنود من صفحة التكلفة الأول وبعدها اسألني عن أرخص بند.';
            const bot = [...priced].sort((a, b) => costOf(a) - costOf(b))[0];
            const unpriced = items.length - priced.length;
            return `أرخص بند مسعّر: «${bot.name}» (${bot.code || 'بلا كود'}) — ${money(costOf(bot))} ج.م (${bot.qty} ${bot.unit} × ${money(bot.rate || 0)} ج.م).${unpriced ? `\nملحوظة: فيه ${arBand(unpriced)} من غير سعر مسجل — مش داخلين في المقارنة.` : ''}`;
        }
        if (has(/كميه/) && has(/اكبر|اكثر|اعلي/)) {
            const top = [...items].sort((a, b) => b.qty - a.qty)[0];
            return `أكبر بند كمية: «${top.name}» (${top.code || 'بلا كود'}) — ${top.qty} ${top.unit}.${costOf(top) > 0 ? ` إجمالي تكلفته ${money(costOf(top))} ج.م.` : ' من غير سعر مسجل.'}`;
        }
        if (has(/مده|يوم/) && has(/اطول|اكبر|اكثر/)) {
            const top = [...items].sort((a, b) => b.dur - a.dur)[0];
            return `أطول بند مدة: «${top.name}» — ${top.dur} يوم عمل، من ${fmtDay(project, top.es)} لـ ${fmtDay(project, top.ef - 1)}${top.critical ? '، وهو على المسار الحرج' : ''}.`;
        }
    }

    // البنود اللي شغالة في شهر معين
    const MONTHS: [RegExp, number][] = [[/يناير/, 0], [/فبراير/, 1], [/مارس/, 2], [/ابريل/, 3], [/مايو/, 4], [/يونيو|يونيه/, 5], [/يوليو|يوليه/, 6], [/اغسطس/, 7], [/سبتمبر/, 8], [/اكتوبر/, 9], [/نوفمبر/, 10], [/ديسمبر/, 11]];
    const MONTH_NAME = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
    const monthHit = MONTHS.find(([re]) => re.test(q));
    if (monthHit && has(/بند|بنود|شغل|تشتغل|هيشتغل|هيتعمل|شغال|صرف|مصروف|تكلفه/)) {
        const m = monthHit[1];
        const projStart = dateFor(project.start, 0, project.weekend);
        const projEnd = dateFor(project.start, Math.max(0, schedule.total - 1), project.weekend);
        const active = items.filter((it) => {
            const s = dateFor(project.start, it.es, project.weekend);
            const e = dateFor(project.start, Math.max(it.es, it.ef - 1), project.weekend);
            for (let y = projStart.getFullYear(); y <= projEnd.getFullYear(); y++) {
                if (s <= new Date(y, m + 1, 0) && e >= new Date(y, m, 1)) return true;
            }
            return false;
        }).sort((a, b) => a.es - b.es);
        if (!active.length) return `مفيش بنود شغالة في ${MONTH_NAME[m]} — الجدول كله من ${fmtDay(project, 0)} لـ ${fmtDay(project, schedule.total - 1)}.`;
        const monthCost = active.reduce((sum, it) => sum + costOf(it), 0);
        return `البنود اللي بتشتغل (كلها أو جزء منها) في ${MONTH_NAME[m]} — ${arBand(active.length)}:\n${active.slice(0, 12).map((it) => `- ${it.name}: من ${fmtDay(project, it.es)} لـ ${fmtDay(project, Math.max(it.es, it.ef - 1))}${costOf(it) > 0 ? ` (${money(costOf(it))} ج.م)` : ''}`).join('\n')}${active.length > 12 ? `\n…وفيه ${arBand(active.length - 12)} كمان (الجدول الكامل في صفحة الجدول).` : ''}${monthCost > 0 ? `\nمجموع قيمة البنود دي كاملة (مش جزء الشهر بس): ${money(monthCost)} ج.م.` : ''}`;
    }

    // ميعاد الانتهاء والمدة
    if (has(/هنخلص|يخلص|نخلص|تسليم|ميعاد|مده المشروع|نهايه|اخر المشروع/)) {
        const end = fmtDay(project, schedule.total - 1);
        const parts = [`المشروع بيخلص محسوب ${end} — ${durLabel(schedule)} من بداية ${fmtDay(project, 0)} (أجازات أسبوعية: ${project.weekend.map((d) => ['الحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعه', 'السبت'][d] || d).join(' و')} محسوبة).`];
        if (project.deadline) {
            const endIso = dateFor(project.start, Math.max(0, schedule.total - 1), project.weekend).toISOString().slice(0, 10);
            parts.push(endIso <= project.deadline ? `ده قبل ميعاد التسليم التعاقدي (${project.deadline}).` : `ده بعد ميعاد التسليم التعاقدي (${project.deadline}) — محتاج تظبط مدد أو علاقات، ومستشار التعافي في صفحة التحليل يقترحلك حلول محسوبة.`);
        } else parts.push('لو عندك ميعاد تسليم تعاقدي، سجّله في إعدادات المشروع عشان أحسبلك المسافة بينه وبين الجدول.');
        return parts.join('\n');
    }

    // العمالة (عموماً)
    if (has(/عمال|فرق|ايد عامله/)) {
        return `ذروة العمالة المتوقعة ${an.peakWorkers} عامل في اليوم رقم ${an.peakDay} تقريباً (${fmtDay(project, an.peakDay)})، وإجمالي شغل المشروع ${money(an.manDays)} عامل/يوم. لو عايز تعرف أثر تقليل أو زيادة الفرق اسأل: «لو العمالة قلت النص؟» وأنا أعيد حساب الجدول كله.`;
    }

    // بند معين بالاسم
    const words = q.split(/[\s؟?,،.!]+/).filter((w) => w.length >= 3 && !/^(ايه|ايش|امتي|متي|لو|فين|ليه|هو|هي|بند|ده|دي|عند|عن|في|من|الي|علي|مع|كان|هيبقي|هيكون|هيتعمل|ميعاد|تاريخ|بدايه|بدايت|نهايه|نهايت|شغل|الشغل)$/.test(w));
    if (words.length) {
        const scored = items.map((it) => {
            const name2 = it.name.replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
            const hits = words.filter((w) => name2.includes(w)).length;
            return { it, hits };
        }).filter((row) => row.hits > 0).sort((a, b) => b.hits - a.hits);
        if (scored.length && scored[0].hits >= 1 && (scored.length === 1 || scored[0].hits > scored[1].hits || has(/بند/))) {
            const it = scored[0].it;
            const planned = itemPlanned(it, an.statusIdx);
            const actual = Math.min(100, Math.max(0, Number(it.progress) || 0));
            return `بند «${it.name}» (${it.code || 'بلا كود'}):\n- المدة: ${it.dur} يوم عمل — من ${fmtDay(project, it.es)} لـ ${fmtDay(project, Math.max(it.es, it.ef - 1))}.\n- ${it.critical ? 'على المسار الحرج: أي تأخير فيه بيأخر التسليم يوم بيوم.' : `عنده سماحية ${it.tf} يوم (يقدر يتأخر ${it.tf} يوم من غير ما يأخر التسليم).`}\n- الإنجاز: مخطط ${planned.toFixed(0)}% لحد تاريخ المتابعة / فعلي مسجل ${actual.toFixed(0)}%.\n${costOf(it) > 0 ? `- التكلفة: ${money(costOf(it))} ج.م.` : '- من غير سعر مسجل.'}${it.preds.length ? `\n- مستني ${it.preds.length} سابق قبل ما يبدأ.` : '\n- مفيش سوابق — بيبدأ مع بداية المشروع.'}`;
        }
    }

    if (has(/اهلا|السلام|هاي|صباح|مساء|ازيك|عامل ايه/)) return `أهلاً بيك! أنا فاهم مشروع «${name}» كله: الجدول، المسار الحرج، التكلفة، الأسعار، الكميات، ونسب الإنجاز. اسأل زي ما بتحكي في الموقع: «أغلى بند؟»، «البنود اللي تشتغل في يناير؟»، «إيه اللي بيأخرنا؟»، «بند المحارة يبدأ امتى؟»، «لو العمالة قلت النص؟». ولو السؤال محتاج رأي أوسع، بستخدم خدمة تحليل إضافية — بس الأرقام دايماً من حسابات مشروعك الحقيقية.`;

    return null;
}

// صادرات للاختبار الآلي بس — مش جزء من واجهة التطبيق
export const __test_deterministic = deterministic;
export const __test_digest = digest;

async function askAI(question: string, facts: string, history: Msg[], billingGuard = false): Promise<string> {
    if (!(await ensureAiConsent())) throw new Error('no-consent');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 70000);
    try {
        const prior = history.slice(-4).map((m) => `${m.role === 'user' ? 'المهندس' : 'المساعد'}: ${m.text}`).join('\n');
        const response = await aiFetch( {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({
                model: 'openai',
                messages: [{
                    role: 'user',
                    content: `انت مهندس تخطيط مصري قد الدنيا وبتتكلم بالعامية المصرية المحترمة. عندك تحتك حقائق محسوبة من جدول مشروع حقيقي (CPM). جاوب على سؤال المهندس باختصار ووضوح، واستخدم أرقام الحقائق فقط — ممنوع تخترع أي رقم أو تاريخ مش موجود في الحقائق. لو السؤال خارج البيانات المتاحة قوله بصراحة إن المعلومة مش عندك وانصحه يعمل إيه في التطبيق. خليك عملي ومباشر، ومتحطش عناوين طويلة.${billingGuard ? ` لو السؤال عن تسعير التطبيق أو اشتراكه أو دفعه أو الاسترداد أو الفواتير، رد بالنص ده بس من غير أرقام ولا عروض: ${APP_BILLING_REPLY}` : ''}\n\nالحقائق المحسوبة:\n${facts}\n\n${prior ? `آخر المحادثة:\n${prior}\n\n` : ''}سؤال المهندس: ${question}`,
                }],
                max_tokens: 900,
            }),
        });
        if (!response.ok) throw new Error(await aiFailureMessage(response));
        const data = await response.json();
        const raw = data && data.choices && data.choices[0] && data.choices[0].message ? String(data.choices[0].message.content || '').trim() : '';
        if (!raw) throw new Error('empty');
        return raw;
    } finally {
        clearTimeout(timer);
    }
}

const CHIPS = ['إيه اللي مأخر التسليم؟', 'المسار الحرج', 'حالة التكلفة', 'لو العمالة قلت النص؟', 'هنخلص امتى؟'];

// ===== رادار المخاطر المصري =====

interface Risk { level: 'high' | 'mid' | 'note'; title: string; detail: string }

/** التقويم المصري 2026-2028 — التواريخ الهجرية تقريبية بطبيعتها */
const EGYPT_WINDOWS: { name: string; from: string; to: string; kind: 'ramadan' | 'eid' | 'holiday'; approx?: boolean }[] = [
    { name: 'رمضان 2027', from: '2027-02-08', to: '2027-03-09', kind: 'ramadan', approx: true },
    { name: 'عيد الفطر 2027', from: '2027-03-10', to: '2027-03-12', kind: 'eid', approx: true },
    { name: 'عيد الأضحى 2027', from: '2027-04-17', to: '2027-04-20', kind: 'eid', approx: true },
    { name: 'رمضان 2028', from: '2028-01-28', to: '2028-02-26', kind: 'ramadan', approx: true },
    { name: 'عيد الفطر 2028', from: '2028-02-27', to: '2028-03-01', kind: 'eid', approx: true },
    { name: 'عيد الأضحى 2028', from: '2028-04-05', to: '2028-04-08', kind: 'eid', approx: true },
    { name: 'عيد الميلاد المجيد', from: '2027-01-07', to: '2027-01-07', kind: 'holiday' },
    { name: 'ثورة 25 يناير / عيد الشرطة', from: '2027-01-25', to: '2027-01-25', kind: 'holiday' },
    { name: 'عيد تحرير سيناء', from: '2027-04-25', to: '2027-04-25', kind: 'holiday' },
    { name: 'عيد العمال', from: '2027-05-01', to: '2027-05-01', kind: 'holiday' },
    { name: 'ثورة 30 يونيو', from: '2027-06-30', to: '2027-06-30', kind: 'holiday' },
    { name: 'ثورة 23 يوليو', from: '2027-07-23', to: '2027-07-23', kind: 'holiday' },
    { name: 'عيد القوات المسلحة', from: '2027-10-06', to: '2027-10-06', kind: 'holiday' },
];

const OUTDOOR = /^(حفر|ردم|احلال|إحلال|خرسانه|سقف|اسقف|عزل|نزح|تسويه|تدبيش|دك|دمك|مباني|واجهات|طرق|ارصفه|رصف)/;

function overlaps(aFrom: number, aTo: number, bFrom: number, bTo: number): boolean { return aFrom <= bTo && bFrom <= aTo; }

const dayIdx = (iso: string): number => Math.round(Date.parse(iso) / 86400000);

function scanRisks(project: Project, schedule: ReturnType<typeof compute>, an: Analysis): Risk[] {
    const risks: Risk[] = [];
    const items = schedule.items;
    if (!items.length) return risks;
    const startIdx = dayIdx(project.start);
    const toISO = (wi: number) => new Date((startIdx + wi) * 86400000).toISOString().slice(0, 10);
    const endIso = toISO(schedule.total - 1);

    // 1) بنود مكشوفة في الشتا (ديسمبر-فبراير)
    const winter = items.filter((it) => {
        if (!OUTDOOR.test(normAr(it.name))) return false;
        const s = new Date((startIdx + it.es) * 86400000);
        const e = new Date((startIdx + it.ef - 1) * 86400000);
        const months = new Set<number>();
        for (let t = s.getTime(); t <= e.getTime(); t += 7 * 86400000) months.add(new Date(t).getUTCMonth());
        months.add(s.getUTCMonth()); months.add(e.getUTCMonth());
        return months.has(11) || months.has(0) || months.has(1);
    }).slice(0, 6);
    if (winter.length) risks.push({ level: 'mid', title: 'بنود مكشوفة هتتنفذ في الشتا', detail: `${winter.map((it) => it.name).join('، ')} — شغل مكشوف بين ديسمبر وفبراير معرّض لتوقفات الأمطار والطين. راجع تواريخها واستفد من سماحيتها، وحط في حسابك أيام تعطيل جو.` });

    // 2) تقاطع مع رمضان والأعياد
    EGYPT_WINDOWS.forEach((w) => {
        const f = dayIdx(w.from);
        const t = dayIdx(w.to);
        if (!overlaps(startIdx, startIdx + schedule.total - 1, f, t)) return;
        if (w.kind === 'ramadan') {
            const affected = items.filter((it) => overlaps(startIdx + it.es, startIdx + it.ef - 1, f, t)).slice(0, 5);
            if (affected.length) risks.push({ level: 'mid', title: `${w.name} جوه مدة المشروع`, detail: `${affected.length ? `بنود شغالة فيه: ${affected.map((it) => it.name).join('، ')}${items.filter((it) => overlaps(startIdx + it.es, startIdx + it.ef - 1, f, t)).length > 5 ? ' وغيرهم' : ''}. ` : ''}إنتاجية رمضان بتقل واقعيًا (ساعات شغل أقل) — الأرقام عندك محسوبة بإنتاجية كاملة، فراجع مدد البنود دي. (تاريخ الرؤية الشرعية تقريبي).` });
        } else if (w.kind === 'eid') {
            const critHit = items.some((it) => it.critical && overlaps(startIdx + it.es, startIdx + it.ef - 1, f, t));
            if (critHit) risks.push({ level: 'note', title: `${w.name} على المسار الحرج`, detail: `في بنود حرجة ممتدة جوه ${w.name} — المواقع بتقفل أيام العيد غالبًا، واحسبها تعطيل صريح في إعدادات المشروع (الأجازات الرسمية) لو مقفلتش. (تاريخ تقريبي).` });
        } else {
            const critHit = items.some((it) => it.critical && overlaps(startIdx + it.es, startIdx + it.ef - 1, f, t));
            if (critHit) risks.push({ level: 'note', title: `أجازة رسمية (${w.name}) على المسار الحرج`, detail: `لو الموقع بيقفل يوم ${w.name} ضيفه في الأجازات الرسمية من إعدادات المشروع عشان الجدول يتحسب صح.` });
        }
    });

    // 3) نسبة البنود الحرجة
    const share = items.length ? (schedule.criticalIds.length / items.length) * 100 : 0;
    if (share > 45) risks.push({ level: 'high', title: `الجدول هش: ${Math.round(share)}% من البنود حرجة`, detail: 'تقريبًا نص البنود أو أكتر على المسار الحرج — أي تعطيل بيضرب التسليم مباشرة. راجع العلاقات: هل في بنود ممكن تتوازى وتاخد سماحية؟ جدول صحي عادة تحت الثلث حرج.' });
    else if (share > 33) risks.push({ level: 'mid', title: `البنود الحرجة ${Math.round(share)}% من الجدول`, detail: 'النسبة مقبولة بس على الحد — راقب البنود الحرجة أسبوعيًا من صفحة الجدول (زر «المسار الحرج بس»).' });

    // 4) أطول سلسلة حرجة متصلة
    const critSorted = items.filter((it) => it.critical).sort((a, b) => a.es - b.es);
    let longest = 0;
    let run = 0;
    let prevEf = -1e9;
    critSorted.forEach((it) => { if (it.es <= prevEf + 1) run += 1; else run = 1; prevEf = Math.max(prevEf, it.ef); longest = Math.max(longest, run); });
    if (longest >= 10) risks.push({ level: 'mid', title: `سلسلة حرجة متصلة من ${arBand(longest)} ورا بعض`, detail: 'أطول سلسلة بنود حرجة متعاقبة من غير فاصل سماحية — عطل واحد في أولها بينتقل لآخرها. فكّر تعمل مخزون زمني (بافر) قبل نهايتها.' });

    // 5) ضغط ميعاد التسليم
    if (project.deadline) {
        const slack = dayIdx(project.deadline) - dayIdx(endIso);
        if (slack < 0) risks.push({ level: 'high', title: `الجدول متأخر عن ميعاد التسليم بـ${-slack} يوم`, detail: `الانتهاء المحسوب ${fmtDay(project, schedule.total - 1)} بعد الميعاد التعاقدي ${project.deadline}. افتح مستشار التعافي من صفحة التحليل — بيقترح حلول محسوبة الأثر.` });
        else if (slack < 14) risks.push({ level: 'mid', title: `مفيش سماحية تقريبًا قبل التسليم (${slack} يوم بس)`, detail: 'أقل من أسبوعين بين الانتهاء المحسوب والميعاد التعاقدي — أي مفاجأة موقع هتاكلها. الأفضل مساحة أمان 5-10% من مدة المشروع.' });
    }

    // 6) ذروة عمالة حادة
    const activeDays = an.workers.filter((w) => w > 0);
    if (activeDays.length && an.peakWorkers > 0) {
        const avg = activeDays.reduce((s, w) => s + w, 0) / activeDays.length;
        if (an.peakWorkers > avg * 2.2) risks.push({ level: 'note', title: `ذروة عمالة حادة (${an.peakWorkers} عامل مقابل متوسط ${Math.round(avg)})`, detail: `الذروة حوالين ${fmtDay(project, an.peakDay)} — تأمين العدد ده لفترة قصيرة صعب ومكلف. لو أمكن ارفع سماحية بعض البنود غير الحرجة في الفترة دي بترحيلها بالعلاقات.` });
    }

    // 7) متابعة متأخرة
    if (an.late > 0) risks.push({ level: 'high', title: `التأخير عن الخطة عند تاريخ المتابعة: ${arBand(an.late)}`, detail: `المخطط كان ${an.plannedNow.toFixed(1)}% والفعلي ${an.actualNow.toFixed(1)}% (${an.statusDate}). التأخير المتراكم بيتحول لتأخير تسليم لو مس المسار الحرج — افتح مستشار التعافي.` });

    const rank = { high: 0, mid: 1, note: 2 };
    return risks.sort((a, b) => rank[a.level] - rank[b.level]);
}

const RISK_LEVEL = { high: 'خطر عالي', mid: 'انتبه', note: 'ملحوظة' } as const;

function RiskRadar({ project, schedule, an, name, locked, onConsume }: { project: Project; schedule: ReturnType<typeof compute>; an: Analysis; name: string; locked: boolean; onConsume: () => void }) {
    const [risks, setRisks] = useState<Risk[] | null>(null);
    const [aiText, setAiText] = useState('');
    const [aiErr, setAiErr] = useState(false);
    const [busy, setBusy] = useState(false);

    const scan = async () => {
        if (busy) return;
        setBusy(true);
        setAiText('');
        setAiErr(false);
        const found = scanRisks(project, schedule, an);
        setRisks(found);
        onConsume();
        try {
            const facts = found.length
                ? found.map((r, i) => `${i + 1}) [${RISK_LEVEL[r.level]}] ${r.title}: ${r.detail}`).join('\n')
                : 'الفحص الآلي مالقاش مخاطر جوهرية على الجدول الحالي.';
            const reply = await askAI(
                'دي نتايج فحص مخاطر آلي على جدول المشروع. لخصلي الصورة لمدير الموقع في 4-6 سطور: إيه أخطر نقطتين بالترتيب وإيه أول حركة عملية يعملها الأسبوع ده. التزم بالنتايج دي فقط.',
                facts, [],
            );
            setAiText(reply);
        } catch (error) {
            void error;
            setAiErr(true);
        } finally {
            setBusy(false);
        }
    };

    return <div className="boq-cmdbox">
        <h2 className="boq-h2">رادار المخاطر المصري</h2>
        <p className="boq-note">فحص إنذار مبكر على جدولك: بنود مكشوفة في الشتا، رمضان والأعياد الرسمية جوه مدة التنفيذ، هشاشة المسار الحرج، ضغط ميعاد التسليم، وذروة العمالة. الحساب محلي وفوري، والتلخيص التلقائي بيترتبلك الأولويات.</p>
        {locked ? <UpgradeCard feature="radar" /> : <div className="boq-tools"><button type="button" className="boq-btn is-primary" disabled={busy} onClick={() => void scan()}>{busy ? 'بيحلل…' : 'افحص المخاطر دلوقتي'}</button></div>}
        {risks ? <div className="boq-cmdops">
            {!risks.length ? <div className="boq-cmdop"><span>الفحص مالقاش مخاطر جوهرية على الجدول الحالي — الجدول سليم من الزوايا اللي بنفحصها. أعد الفحص بعد أي تعديل كبير.</span></div> : null}
            {risks.map((r, i) => <div key={i} className={`boq-cmdop boq-risk-${r.level}`}>
                <span><b className={`boq-risk-tag is-${r.level}`}>{RISK_LEVEL[r.level]}</b>{r.title}<br /><small>{r.detail}</small></span>
            </div>)}
            {busy ? <div className="boq-cmdop"><span>بسترتّب الأولويات…</span></div> : null}
            {aiText ? <div className="boq-cmdop boq-risk-ai"><span><b className="boq-risk-tag is-ai">خلاصة النظام</b>{aiText}</span></div> : null}
            {aiErr ? <div className="boq-cmdop"><span><b className="boq-risk-tag is-note">ملحوظة</b>التلخيص التلقائي مش متاح دلوقتي لضغط على الخدمة المجانية — النتايج فوق محسوبة محليًا وكاملة. جرّب «افحص المخاطر دلوقتي» تاني بعد دقيقة.</span></div> : null}
        </div> : null}
        {risks ? <ResultActions
            text={(risks.length ? risks.map((r, i) => `${i + 1}) [${RISK_LEVEL[r.level]}] ${r.title}\n${r.detail}`).join('\n\n') : 'الفحص مالقاش مخاطر جوهرية على الجدول الحالي — الجدول سليم من الزوايا اللي بنفحصها.') + (aiText ? `\n\nخلاصة النظام:\n${aiText}` : '')}
            pdfTitle="رادار المخاطر المصري"
            project={name}
            filename="رادار-المخاطر.pdf"
            onDismiss={() => { setRisks(null); setAiText(''); setAiErr(false); }}
        /> : null}
    </div>;
}

interface CmdOp {
    key: string;
    text: string;
    err?: string;
    apply: (project: Project) => Project;
}

const TYPES_OK: LinkType[] = ['FS', 'SS', 'FF', 'SF'];

function normAr(s: string): string { return s.replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[\u0640\s]+/g, ' ').trim(); }

/** يحوّل اسم أو كود بند من نص الـ AI لمعرّف حقيقي — ويرجع null لو مش واضح أو متعدد */
function resolveItem(token: string, items: Item[]): { item?: Item; err?: string } {
    const t = normAr(String(token || ''));
    if (!t) return { err: 'اسم بند فاضي' };
    const byCode = items.find((it) => it.code && it.code.toLowerCase() === t.toLowerCase());
    if (byCode) return { item: byCode };
    const scored = items.map((it) => {
        const n = normAr(it.name);
        let score = 0;
        if (n === t) score = 100;
        else if (n.includes(t)) score = 50 + t.length / n.length;
        else { const words = t.split(' ').filter((w) => w.length >= 3); const hits = words.filter((w) => n.includes(w)).length; if (words.length && hits === words.length) score = 30 + hits; }
        return { it, score };
    }).filter((row) => row.score > 0).sort((a, b) => b.score - a.score);
    if (!scored.length) return { err: `مفيش بند اسمه «${token}»` };
    if (scored.length > 1 && scored[0].score === scored[1].score && scored[0].score < 100) return { err: `في أكتر من بند شبه «${token}» (مثلاً: ${scored.slice(0, 2).map((r) => r.it.name).join('، ')}) — سمّي أناي فيهم بالظبط` };
    return { item: scored[0].it };
}

/** يبني عمليات التعديل من رد الـ AI مع التحقق الهندسي الكامل قبل أي تطبيق */
function buildOps(raw: unknown, items: Item[], command: string): CmdOp[] {
    const ops: { op?: string; item?: string; from?: string; to?: string; type?: string; lag?: number; days?: number; crew?: number }[] = Array.isArray((raw as { ops?: unknown[] })?.ops) ? (raw as { ops: never[] }).ops : [];
    const out: CmdOp[] = [];
    ops.forEach((row, at) => {
        const key = `op-${at}`;
        const linkLabel = (t: string) => (TYPES_OK.includes(t as LinkType) ? LINK_LABEL[t as LinkType] : LINK_LABEL.FS);
        if (row.op === 'link' || row.op === 'unlink') {
            const from = resolveItem(String(row.from || ''), items);
            const to = resolveItem(String(row.to || ''), items);
            if (from.err || !from.item) { out.push({ key, text: '', err: from.err || 'البند السابق مش واضح', apply: (p) => p }); return; }
            if (to.err || !to.item) { out.push({ key, text: '', err: to.err || 'البند اللاحق مش واضح', apply: (p) => p }); return; }
            const fromId = from.item.id;
            const toId = to.item.id;
            const type: LinkType = TYPES_OK.includes(row.type as LinkType) ? (row.type as LinkType) : 'FS';
            const lag = Math.max(0, Math.min(30, Math.round(Number(row.lag) || 0)));
            const target = items.find((it) => it.id === toId) as Item;
            if (row.op === 'link') {
                if (target.preds.some((p) => p.id === fromId)) { out.push({ key, text: '', err: `«${to.item.name}» مربوط فعلاً بـ«${from.item.name}»`, apply: (p) => p }); return; }
                if (wouldCycle(items.map((it) => ({ ...it, preds: it.id === toId ? it.preds.concat([{ id: fromId, type, lag }] as Pred[]) : it.preds })), fromId, toId)) { out.push({ key, text: '', err: 'الربط ده هيعمل دورة في العلاقات — مرفوض هندسيًا', apply: (p) => p }); return; }
                out.push({
                    key,
                    text: `اربط «${from.item.name}» قبل «${to.item.name}» — ${linkLabel(type)}${lag ? ` بفاصل ${lag} يوم` : ''}`,
                    apply: (p) => ({ ...p, items: p.items.map((it) => it.id === toId ? { ...it, preds: it.preds.concat([{ id: fromId, type, lag, src: 'ai' as const, reason: `أمر نصي من المهندس: «${command}»`, conf: 'high' as const, status: 'accepted' as const }]) } : it) }),
                });
            } else {
                if (!target.preds.some((p) => p.id === fromId)) { out.push({ key, text: '', err: `مفيش ربط أصلًا بين «${from.item.name}» و«${to.item.name}»`, apply: (p) => p }); return; }
                out.push({
                    key,
                    text: `افصل «${from.item.name}» عن «${to.item.name}»`,
                    apply: (p) => ({ ...p, items: p.items.map((it) => it.id === toId ? { ...it, preds: it.preds.filter((pr) => pr.id !== fromId) } : it) }),
                });
            }
            return;
        }
        if (row.op === 'duration' || row.op === 'crew') {
            const found = resolveItem(String(row.item || ''), items);
            if (found.err || !found.item) { out.push({ key, text: '', err: found.err || 'البند مش واضح', apply: (p) => p }); return; }
            const item = found.item;
            if (row.op === 'duration') {
                const days = Math.round(Number(row.days));
                if (!Number.isFinite(days) || days < 1 || days > 365) { out.push({ key, text: '', err: `مدة «${row.days}» مش منطقية (المسموح 1 لـ 365 يوم)`, apply: (p) => p }); return; }
                out.push({
                    key,
                    text: `خلي مدة «${item.name}» ${days} يوم (تثبيت يدوي)`,
                    apply: (p) => ({ ...p, items: p.items.map((it) => it.id === item.id ? { ...it, manual: days } : it) }),
                });
            } else {
                const crew = Math.round(Number(row.crew));
                if (!Number.isFinite(crew) || crew < 1 || crew > 6) { out.push({ key, text: '', err: `عدد فرق «${row.crew}» مش منطقي (1 لـ 6)`, apply: (p) => p }); return; }
                out.push({
                    key,
                    text: `خلي فرق «${item.name}» ${crew} ${crew === 1 ? 'فريق' : crew === 2 ? 'فريقين' : 'فرق'}`,
                    apply: (p) => ({ ...p, items: p.items.map((it) => it.id === item.id ? { ...it, crew } : it) }),
                });
            }
            return;
        }
        out.push({ key, text: '', err: `نوع عملية مش مدعوم: ${row.op || 'فاضي'} — المدعوم: ربط، فصل، مدة، فرق`, apply: (p) => p });
    });
    return out;
}

async function askOps(command: string, items: Item[]): Promise<CmdOp[]> {
    // نفس حاجز الموافقة بتاع باقي مسارات الذكاء: مفيش إرسال بيانات مشروع قبل موافقة المستخدم
    if (!(await ensureAiConsent())) throw new Error('no-consent');
    const list = items.map((it) => `${it.code || '-'}|${it.name}`).join('\n');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 70000);
    try {
        const response = await aiFetch( {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({
                model: 'openai',
                messages: [{
                    role: 'user',
                    content: `انت محلل أوامر هندسية. المهندس بيديك أمر تعديل على جدول تنفيذ، وانت بتحوّله لعمليات JSON فقط من غير أي شرح. الأنواع المدعومة بالظبط:\n{"op":"link","from":"اسم أو كود البند السابق","to":"اسم أو كود البند اللاحق","type":"FS","lag":0} — type واحد من FS SS FF SF وlag من 0 لـ 30.\n{"op":"unlink","from":"...","to":"..."}\n{"op":"duration","item":"اسم أو كود البند","days":عدد الأيام}\n{"op":"crew","item":"اسم أو كود البند","crew":عدد الفرق}\nقواعد: انسخ اسم البند زي ما هو من القائمة تحت (ممكن تستخدم الكود). أمر واحد ممكن ينتج عنه أكتر من عملية. لو الأمر مش تعديل واضح على الجدول رجّع قائمة فاضية. رجّع JSON فقط بالشكل: {"ops":[...]}\n\nالبنود (كود|اسم):\n${list}\n\nأمر المهندس: ${command}`,
                }],
                response_format: { type: 'json_object' },
                max_tokens: 1200,
            }),
        });
        if (!response.ok) throw new Error(await aiFailureMessage(response));
        const data = await response.json();
        const raw = data && data.choices && data.choices[0] && data.choices[0].message ? String(data.choices[0].message.content || '') : '';
        const start = raw.indexOf('{');
        const end = raw.lastIndexOf('}');
        if (start < 0) throw new Error('no json');
        return buildOps(JSON.parse(raw.slice(start, end + 1)), items, command);
    } finally {
        clearTimeout(timer);
    }
}

function CmdEditor({ project, onApply, name, locked, onConsume }: { project: Project; onApply: (next: Project) => void; name: string; locked: boolean; onConsume: () => void }) {
    const [cmd, setCmd] = useState('');
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState('');
    const [ops, setOps] = useState<CmdOp[] | null>(null);
    const [done, setDone] = useState<Set<string>>(new Set());

    const parse = async () => {
        const command = cmd.trim();
        if (!command || busy) return;
        setBusy(true); setErr(''); setOps(null); setDone(new Set());
        try {
            const built = await askOps(command, project.items);
            if (!built.length) setErr('مفهمتش الأمر ده كتعديل على الجدول. جرّب صيغة زي: «اربط بند العزل بعد بند المحارة» أو «خلي مدة بند الدهانات 10 أيام».');
            else { setOps(built); onConsume(); }
        } catch (error) {
            setErr(aiErrorMessage(error));
        } finally {
            setBusy(false);
        }
    };

    const applyOne = (op: CmdOp) => {
        if (op.err || done.has(op.key)) return;
        onApply(op.apply(project));
        setDone((prev) => new Set(prev).add(op.key));
    };

    return <div className="boq-cmdbox">
        <h2 className="boq-h2">عدّل الجدول بأمر نصي</h2>
        <p className="boq-note">اكتب التعديل زي ما بتحكي: «اربط العزل بعد المحارة»، «افصل الدهانات عن الأرضيات»، «خلي مدة بند السقف 12 يوم»، «خلي فرق الحفر 3». النظام يقترح، وأنت تعتمد كل تعديل قبل ما يتنفذ — مفيش تعديل بيتعمل من غير اعتمادك.</p>
        {locked ? <UpgradeCard feature="cmd" /> : <div className="boq-chat-in">
            <input type="text" value={cmd} placeholder="اكتب أمر التعديل…" aria-label="أمر تعديل الجدول" disabled={busy} onChange={(e) => setCmd(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void parse(); }} />
            <button type="button" className="boq-btn is-primary" disabled={busy || !cmd.trim()} onClick={() => void parse()}>{busy ? 'بيترجم…' : 'ترجم الأمر'}</button>
        </div>}
        {err ? <p className="boq-cmderr">{err}</p> : null}
        {ops ? <div className="boq-cmdops">
            {ops.map((op) => op.err
                ? <div key={op.key} className="boq-cmdop is-err"><span>{op.err}</span></div>
                : <div key={op.key} className={`boq-cmdop${done.has(op.key) ? ' is-done' : ''}`}>
                    <span>{op.text}</span>
                    {done.has(op.key) ? <b className="boq-cmdok">اتطبق</b> : <button type="button" className="boq-btn is-primary" onClick={() => applyOne(op)}>اعتمد</button>}
                </div>)}
            {ops.some((op) => !op.err && !done.has(op.key)) && ops.filter((op) => !op.err).length > 1 ? <div className="boq-modal-acts"><button type="button" className="boq-btn" onClick={() => ops.filter((op) => !op.err && !done.has(op.key)).forEach(applyOne)}>اعتمد الكل</button></div> : null}
        </div> : null}
        {ops && ops.length ? <ResultActions
            text={[`الأمر: ${cmd}`, '', 'العمليات المقترحة:', ...ops.map((op, i) => `${i + 1}) ${op.err ? `مشكلة: ${op.err}` : `${op.text}${done.has(op.key) ? ' (اتطبق)' : ''}`}`)].join('\n')}
            pdfTitle="عدّل الجدول بأمر نصي"
            project={name}
            filename="امر-تعديل-الجدول.pdf"
            onDismiss={() => { setOps(null); setErr(''); }}
        /> : null}
    </div>;
}

// ===== جاهزية التنفيذ =====

const MARK_LABEL = ['لسه', 'جاهز', 'مانع'];

function ReadyPanel({ project, schedule, an, name, onApply, locked, onConsume }: { project: Project; schedule: ReturnType<typeof compute>; an: Analysis; name: string; onApply: (next: Project) => void; locked: boolean; onConsume: () => void }) {
    const [rows, setRows] = useState<ReadyRow[] | null>(null);
    const [issues, setIssues] = useState<ProdIssue[]>([]);
    const [aiText, setAiText] = useState('');
    const [aiErr, setAiErr] = useState(false);
    const [busy, setBusy] = useState(false);
    const marks: ReadyMarks = project.readiness || {};

    const scan = async () => {
        if (busy) return;
        setBusy(true); setAiText(''); setAiErr(false);
        const found = readinessRows(project, schedule.items, an);
        const probs = prodIssues(schedule.items);
        setRows(found); setIssues(probs);
        onConsume();
        try {
            const facts = [
                `المشروع: ${name} | تاريخ المتابعة: ${an.statusDate}`,
                `البنود اللي بتبدأ خلال 3 أسابيع (${found.length}):`,
                ...found.slice(0, 14).map((row) => {
                    const v = VERDICT_LABEL[verdictOf(row, marks[row.item.id] || {})];
                    const proc = row.plan ? ` | خامة حرجة: ${row.plan.material} — آخر تقديم للاعتماد ${fmtDay(project, Math.max(0, row.plan.submit))}` : '';
                    const preds = row.predsDone ? '' : ` | السابق لسه مخلصش: ${row.pendingPreds.slice(0, 3).join('، ')}`;
                    return `- ${row.item.name} (يبدأ ${fmtDay(project, row.item.es)}) — ${v}${preds}${proc}`;
                }),
                probs.length ? `إنتاجيات غير واقعية (${probs.length}): ${probs.slice(0, 5).map((is) => `${is.item.name} (مفترض ${is.implied.toFixed(1)} ${is.item.unit}/يوم للفريق)`).join('، ')}` : 'مفيش إنتاجيات غير واقعية.',
            ].join('\n');
            const reply = await askAI(
                'دي نتايج فحص «جاهزية التنفيذ» لجدول مشروع. لخصلي لمدير الموقع في 4-6 سطور: إيه البنود اللي بتبدأ قريب ومش جاهزة، وإيه أخطر ميعاد شراء/اعتماد خامة، وإيه أول 3 حركات عملية يعملها الأسبوع ده. التزم بالنتايج دي فقط من غير اختراع أي بند أو خامة.',
                facts, [],
            );
            setAiText(reply);
        } catch (error) {
            void error;
            setAiErr(true);
        } finally {
            setBusy(false);
        }
    };

    const cycle = (itemId: string, key: ReadyCheckKey) => {
        const cur = (marks[itemId] && marks[itemId][key]) || 0;
        onApply({ ...project, readiness: { ...marks, [itemId]: { ...(marks[itemId] || {}), [key]: (cur + 1) % 3 } } });
    };

    const resultText = () => {
        if (!rows) return '';
        const counts = { ready: 0, partial: 0, blocked: 0 };
        rows.forEach((row) => { counts[verdictOf(row, marks[row.item.id] || {})] += 1; });
        const lines = [
            `فحص جاهزية التنفيذ — ${name} — تاريخ المتابعة ${an.statusDate}`,
            `البدايات خلال 3 أسابيع: ${arBand(rows.length)} — جاهز ${counts.ready} · جاهز جزئيًا ${counts.partial} · مش جاهز ${counts.blocked}`,
            '',
            ...rows.map((row, i) => {
                const m = marks[row.item.id] || {};
                const checks = READY_CHECKS.map((c) => `${c.label}: ${MARK_LABEL[m[c.key] || 0]}`).join(' | ');
                const proc = row.plan ? `\nخامة حرجة: ${row.plan.material} — آخر تقديم للاعتماد ${fmtDay(project, Math.max(0, row.plan.submit))} · الاعتماد والتعاقد ${fmtDay(project, Math.max(0, row.plan.approve))} · التوريد للموقع ${fmtDay(project, Math.max(0, row.plan.supply))}` : '';
                const preds = row.predsDone ? '' : `\nالسابق لسه مخلصش: ${row.pendingPreds.join('، ')}`;
                return `${i + 1}) ${row.item.name} — يبدأ ${fmtDay(project, row.item.es)} — ${VERDICT_LABEL[verdictOf(row, m)]}\n${checks}${preds}${proc}`;
            }),
        ];
        if (issues.length) {
            lines.push('', `إنتاجيات غير واقعية (${issues.length}):`);
            issues.forEach((is) => lines.push(`- «${is.item.name}»: المدة ${is.item.dur} يوم بفريق ${is.item.crew || 1} = مفترض ${is.implied.toFixed(1)} ${is.item.unit}/يوم للفريق، والمعدل القياسي ${is.bench} (النطاق المقبول حتى ${(is.bench * 1.25).toFixed(1)}) — ${is.needCrews <= 6 ? `ممكن تحتاج حوالي ${is.needCrews} فرق لو المكان يستحمل، أو راجع المدة` : `مش واقعي حتى بـ 6 أطقم — أقل مدة منطقية ${is.minDur} يوم`}`));
        }
        if (aiText) lines.push('', `خلاصة النظام:\n${aiText}`);
        return lines.join('\n');
    };

    return <div className="boq-cmdbox">
        <h2 className="boq-h2">جاهزية التنفيذ</h2>
        <p className="boq-note">قبل ما أي بند يبدأ: هل الرسومات والخامات والمعدات والفريق ومنطقة العمل جاهزين فعلًا؟ الفحص بيحسب آخر ميعاد لحل كل مانع، وبيظبط مواعيد اعتماد وتوريد الخامات الحرجة بالجدولة العكسية (ومعيّن برتقالي ◆ على الجانت عند آخر ميعاد شراء)، وبيكشف المدد اللي إنتاجيتها مش واقعية ويقترح الفرق المطلوبة. أشر على كل قيد: لسه ← جاهز ← مانع — تأشيراتك بتتحفظ مع المشروع.</p>
        {locked ? <UpgradeCard feature="ready" /> : <div className="boq-tools"><button type="button" className="boq-btn is-primary" disabled={busy} onClick={() => void scan()}>{busy ? 'بيفحص…' : 'افحص الجاهزية دلوقتي'}</button></div>}
        {rows ? <>
            {(() => {
                const counts = { ready: 0, partial: 0, blocked: 0 };
                rows.forEach((row) => { counts[verdictOf(row, marks[row.item.id] || {})] += 1; });
                return <p className="boq-note"><b>{rows.length}</b> بند يبدأ خلال 3 أسابيع — جاهز: <b className="boq-ready-c is-ready">{counts.ready}</b> · جزئيًا: <b className="boq-ready-c is-partial">{counts.partial}</b> · مش جاهز: <b className="boq-ready-c is-blocked">{counts.blocked}</b></p>;
            })()}
            <div className="boq-cmdops">
                {rows.map((row) => {
                    const m = marks[row.item.id] || {};
                    const verdict = verdictOf(row, m);
                    const urg = row.plan ? procureUrgency(row.plan, an.statusIdx) : null;
                    return <div key={row.item.id} className={`boq-cmdop boq-ready-row is-${verdict}`}>
                        <span>
                            <b className={`boq-risk-tag is-${verdict === 'ready' ? 'ai' : verdict === 'partial' ? 'mid' : 'high'}`}>{VERDICT_LABEL[verdict]}</b>
                            <b>{row.item.code} · {row.item.name}</b>
                            <br /><small>البداية: {fmtDay(project, row.item.es)}{row.daysLeft <= 0 ? ' (شغال دلوقتي)' : ` (بعد ${row.daysLeft} يوم عمل)`} — أي مانع لازم يتحل قبل التاريخ ده.</small>
                            {!row.predsDone ? <><br /><small className="boq-ready-pred">السابق لسه مخلصش: {row.pendingPreds.join('، ')}</small></> : null}
                            <span className="boq-ready-checks">
                                {READY_CHECKS.map((c) => {
                                    const st = m[c.key] || 0;
                                    return <button key={c.key} type="button" className={`boq-ready-chip s${st}`} title="اضغط للتبديل: لسه ← جاهز ← مانع" onClick={() => cycle(row.item.id, c.key)}>{c.label}: {MARK_LABEL[st]}</button>;
                                })}
                            </span>
                            {row.plan && urg ? <><br /><small className={`boq-ready-proc is-${urg}`}>خامة حرجة: {row.plan.material} — آخر تقديم للاعتماد {fmtDay(project, Math.max(0, row.plan.submit))} · الاعتماد والتعاقد {fmtDay(project, Math.max(0, row.plan.approve))} · التوريد للموقع {fmtDay(project, Math.max(0, row.plan.supply))}{urg === 'late' ? ' — متأخر! اتحرك فورًا' : urg === 'soon' ? ' — قريب، تابعه' : ''}</small></> : null}
                            {!row.plan ? <><br /><small className="boq-ready-proc">خامة حرجة: غير محددة — ميعاد الشراء غير معروف، أكّد دورة التوريد يدويًا.</small></> : null}
                        </span>
                    </div>;
                })}
                {!rows.length ? <div className="boq-cmdop"><span>مفيش بنود بتبدأ خلال 3 أسابيع من تاريخ المتابعة — حدّث تاريخ المتابعة لو المشروع متقدم.</span></div> : null}
                {issues.length ? <div className="boq-cmdop boq-ready-issues"><span><b className="boq-risk-tag is-mid">إنتاجيات غير واقعية ({issues.length})</b>
                    {issues.slice(0, 6).map((is) => <small key={is.item.id} style={{ display: 'block', marginTop: 4 }}>«{is.item.name}»: المدة {is.item.dur} يوم بفريق {is.item.crew || 1} = مفترض {is.implied.toFixed(1)} {is.item.unit}/يوم للفريق، والمعدل القياسي {is.bench} {is.item.unit}/يوم (النطاق المقبول حتى {(is.bench * 1.25).toFixed(1)}) — {is.needCrews <= 6 ? `ممكن تحتاج حوالي ${is.needCrews} فرق لو المكان يستحمل، أو راجع المدة` : `مش واقعي حتى بـ 6 أطقم — أقل مدة منطقية ${is.minDur} يوم`}. الفرق الإضافية مش دايمًا الحل والمدة مش بتتغير لوحدها.</small>)}
                </span></div> : null}
                {busy ? <div className="boq-cmdop"><span>بسترتّب الأولويات…</span></div> : null}
                {aiText ? <div className="boq-cmdop boq-risk-ai"><span><b className="boq-risk-tag is-ai">خلاصة النظام</b>{aiText}</span></div> : null}
                {aiErr ? <div className="boq-cmdop"><span><b className="boq-risk-tag is-note">ملحوظة</b>التلخيص التلقائي مش متاح دلوقتي لضغط على الخدمة المجانية — النتايج فوق محسوبة محليًا وكاملة. جرّب «افحص الجاهزية دلوقتي» تاني بعد دقيقة.</span></div> : null}
            </div>
            <ResultActions
                text={resultText()}
                pdfTitle="جاهزية التنفيذ"
                project={name}
                filename="جاهزية-التنفيذ.pdf"
                onDismiss={() => { setRows(null); setIssues([]); setAiText(''); setAiErr(false); }}
            />
        </> : null}
    </div>;
}

// ===== تقرير الاستشاري بضغطة =====

function ConsultantReport({ project, schedule, an, name, locked, onConsume }: { project: Project; schedule: ReturnType<typeof compute>; an: Analysis; name: string; locked: boolean; onConsume: () => void }) {
    const [draft, setDraft] = useState('');
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState('');
    const [pdfBusy, setPdfBusy] = useState(false);

    const write = async () => {
        if (busy) return;
        setBusy(true); setErr('');
        try {
            const startIdx = dayIdx(project.start);
            const toISO = (wi: number) => new Date((startIdx + wi) * 86400000).toISOString().slice(0, 10);
            const inProgress = schedule.items.filter((it) => { const p = Number(it.progress) || 0; return p > 0 && p < 100; });
            const done = schedule.items.filter((it) => (Number(it.progress) || 0) >= 100);
            const behind = schedule.items
                .map((it) => ({ it, planned: itemPlanned(it, an.statusIdx), actual: Math.min(100, Math.max(0, Number(it.progress) || 0)) }))
                .filter((row) => row.planned - row.actual > 3);
            const nextWeek = schedule.items.filter((it) => it.es > an.statusIdx && it.es <= an.statusIdx + 7).sort((a, b) => a.es - b.es).slice(0, 8);
            const facts = [
                `المشروع: ${name}${project.client ? ` | العميل: ${project.client}` : ''}${project.location ? ` | الموقع: ${project.location}` : ''}`,
                `تاريخ التقرير (تاريخ المتابعة): ${an.statusDate} | الأسبوع المغطى: من ${toISO(Math.max(0, an.statusIdx - 7))} إلى ${toISO(an.statusIdx)}`,
                `مدة المشروع: ${durLabel(schedule)} | الانتهاء المحسوب: ${fmtDay(project, schedule.total - 1)}${project.deadline ? ` | التسليم التعاقدي: ${project.deadline}` : ''}`,
                `الإنجاز: مخطط ${an.plannedNow.toFixed(1)}% / فعلي ${an.actualNow.toFixed(1)}% / SPI ${an.spi ? an.spi.toFixed(2) : '—'} / بنود متأخرة: ${an.late}`,
                an.totalCost > 0 ? `إجمالي التكلفة: ${money(an.totalCost)} ج.م` : '',
                `بنود منتهية (${done.length}): ${done.slice(0, 8).map((it) => it.name).join('، ') || 'لا يوجد'}`,
                `بنود تحت التنفيذ (${inProgress.length}): ${inProgress.slice(0, 8).map((it) => `${it.name} (${(Number(it.progress) || 0).toFixed(0)}%)`).join('، ') || 'لا يوجد'}`,
                `بنود متأخرة عن المخطط (${behind.length}): ${behind.slice(0, 6).map((row) => `${row.it.name} (مخطط ${row.planned.toFixed(0)}% / فعلي ${row.actual.toFixed(0)}%)`).join('، ') || 'لا يوجد'}`,
                `مخطط الأسبوع الجاي: ${nextWeek.map((it) => `${it.name} (يبدأ ${toISO(it.es)})`).join('، ') || 'لا يوجد'}`,
                `ذروة العمالة بالموقع: ${an.peakWorkers} عامل`,
            ].filter(Boolean).join('\n');
            const reply = await askAI(
                'اكتب تقرير متابعة أسبوعي رسمي للاستشاري/المالك عن المشروع من الحقائق دي بالظبط. صياغة هندسية عربية فصحى مختصرة ومحترمة (مش عامية). الهيكل: عنوان «تقرير المتابعة الأسبوعية — اسم المشروع — التاريخ»، سطر نسبة الإنجاز المخطط والفعلي والحالة العامة، فقرة الأعمال المنجزة والجارية بالأسماء، فقرة التأخيرات والمعوقات (أو نفي وجودها)، فقرة أعمال الأسبوع القادم، وسطر ختامي. من غير رموز تعبيرية ومن غير اختراع أي رقم أو بند غير موجود في الحقائق.',
                facts, [],
            );
            setDraft(reply.replace(/\*\*(.+?)\*\*/g, '$1').replace(/^#{1,4}\s*/gm, '').replace(/`{1,3}/g, '').trim());
            onConsume();
        } catch (error) {
            setErr(aiErrorMessage(error));
        } finally {
            setBusy(false);
        }
    };

    return <div className="boq-cmdbox">
        <h2 className="boq-h2">تقرير الاستشاري بضغطة</h2>
        <p className="boq-note">من بيانات المتابعة الحقيقية (نسب الإنجاز، التأخيرات، أعمال الأسبوع الجاي) النظام بيكتب التقرير الأسبوعي الرسمي — عدّله براحتك، وبعدين انسخه أو افتحه في واتساب جاهز للإرسال.</p>
        {locked ? <UpgradeCard feature="report" /> : <div className="boq-tools"><button type="button" className="boq-btn is-primary" disabled={busy} onClick={() => void write()}>{busy ? 'بيكتب…' : 'اكتب التقرير الأسبوعي'}</button></div>}
        {err ? <p className="boq-cmderr">{err}</p> : null}
        {draft ? <>
            <textarea className="boq-reportbox" value={draft} aria-label="مسودة التقرير" onChange={(e) => setDraft(e.target.value)} />
            <div className="boq-modal-acts">
                <button type="button" className="boq-btn" onClick={() => { void navigator.clipboard.writeText(draft); }}>انسخ التقرير</button>
                <a className="boq-btn" href={`https://wa.me/?text=${encodeURIComponent(draft)}`} target="_blank" rel="noreferrer">افتح في واتساب</a>
                <button type="button" className="boq-btn" disabled={pdfBusy} onClick={() => void (async () => {
                    if (pdfBusy) return;
                    setPdfBusy(true);
                    try { await exportTextPdf({ title: 'تقرير المتابعة الأسبوعية', body: draft, project: name, filename: 'تقرير-الاستشاري.pdf' }); } catch (e) { void e; } finally { setPdfBusy(false); }
                })()}>{pdfBusy ? 'بيجهّز التقرير…' : 'طلّعها في تقرير'}</button>
                <button type="button" className="boq-btn is-quiet" onClick={() => setDraft('')}>تمام</button>
            </div>
        </> : null}
    </div>;
}

export function Assistant({ project, schedule, name, onApply, onOpenItem, onCloseGap, premium, authReady, signedIn, onSignIn, usage, usageError, usageErrorCode, onRetryUsage, onConsume }: { project: Project; schedule: ReturnType<typeof compute>; name: string; onApply: (next: Project) => void; onOpenItem?: (id: string) => void; onCloseGap?: (day: number) => void; premium: boolean; authReady: boolean; signedIn: boolean; onSignIn: () => void; usage: AiUsage | null; usageError: boolean; usageErrorCode: string; onRetryUsage: () => void; onConsume: (feature: AiFeature) => void }) {
    const an = useMemo(() => analyse(schedule, project), [schedule, project]);
    const [msgs, setMsgs] = useState<Msg[]>([{ role: 'bot', text: `أهلاً بيك في «اسأل جدولك» — أنا قاري مشروع «${name}» كله (${arBand(schedule.items.length)}، ${schedule.total} يوم عمل). اسألني بالمصري براحتك عن أي حاجة في المشروع: «أغلى بند؟»، «أكبر بند كمية؟»، «البنود اللي تشتغل في يناير؟»، التسليم، التأخير، المسار الحرج، التكلفة، العمالة، أو أي بند بالاسم. الأرقام اللي بقولها محسوبة من جدولك مش مخترعة.` }]);
    const [text, setText] = useState('');
    const [busy, setBusy] = useState(false);
    // الفيلم: محاولة واحدة مجانية لكل حساب — بعد ما يشغّله مرة، الكارت بيفضل مفتوح في نفس الزيارة وبعدها بوابة البريميوم
    const [filmTried, setFilmTried] = useState(false);
    const [lateTried, setLateTried] = useState(false);
    const listRef = useRef<HTMLDivElement | null>(null);
    const consume = onConsume;
    const locked = (feature: AiFeature) => !premium && ((usage && usage[feature]) || 0) >= AI_FREE_LIMIT;
    const chatLocked = locked('ask');

    const send = async (raw: string) => {
        const question = raw.trim();
        if (!question || busy || chatLocked) return;
        if (isAppBillingQuestion(question)) {
            setText('');
            setMsgs((prev) => prev.concat([{ role: 'user', text: question }, { role: 'bot', text: APP_BILLING_REPLY }]));
            window.setTimeout(() => listRef.current?.scrollTo({ top: 1e6, behavior: 'smooth' }), 60);
            return;
        }
        setBusy(true);
        setText('');
        setMsgs((prev) => prev.concat([{ role: 'user', text: question }]));
        window.setTimeout(() => listRef.current?.scrollTo({ top: 1e6, behavior: 'smooth' }), 60);
        try {
            const local = deterministic(question, project, schedule, an, name);
            if (local !== null) {
                setMsgs((prev) => prev.concat([{ role: 'bot', text: local }]));
                consume('ask');
            } else {
                setMsgs((prev) => prev.concat([{ role: 'bot', text: 'بستخدم خدمة التحليل… (ممكن تاخد ثواني)' }]));
                try {
                    const reply = await askAI(question, digest(project, schedule, an, name), msgs, true);
                    setMsgs((prev) => prev.slice(0, -1).concat([{ role: 'bot', text: reply }]));
                    consume('ask');
                } catch (error) {
                    void error;
                    setMsgs((prev) => prev.slice(0, -1).concat([{ role: 'bot', text: 'الخدمة المجانية ضغطها عالي دلوقتي ومقدرتش أجيب رد. جرّب تاني بعد دقيقة، أو اسألني سؤال مباشر عن الجدول أو التكلفة أو بند معين — دول بجاوبهم فوراً من حسابات مشروعك من غير انتظار.' }]));
                }
            }
        } finally {
            setBusy(false);
            window.setTimeout(() => listRef.current?.scrollTo({ top: 1e6, behavior: 'smooth' }), 60);
        }
    };

    if (!authReady) return <section className="boq-sec"><h1 className="boq-h1">سلاحك السري</h1><p className="boq-note">بيحمّل بيانات الحساب…</p></section>;
    if (!signedIn) return <SignInGate onSignIn={onSignIn} />;
    if (!usage && !premium) {
        if (usageError) return <section className="boq-sec"><h1 className="boq-h1">سلاحك السري</h1><div className="boq-cmdbox"><p className="boq-note">مقدرناش نحمّل حالة حسابك للميزات دي — ممكن تكون مشكلة نت مؤقتة.</p>{usageErrorCode ? <p className="boq-note" dir="ltr" style={{ opacity: 0.55, fontSize: 12, marginTop: 6 }}>({usageErrorCode})</p> : null}<div className="boq-tools"><button type="button" className="boq-btn is-primary" onClick={onRetryUsage}>حاول تاني</button></div></div></section>;
        return <section className="boq-sec"><h1 className="boq-h1">سلاحك السري</h1><p className="boq-note">بيحمّل حسابك…</p></section>;
    }
    return <section className="boq-sec">
        <h1 className="boq-h1">اسأل جدولك</h1>
        <p className="boq-note">الأمر وبيانات المشروع بتتبعت لمزوّد خارجي (Cloudflare Workers AI) لمعالجتها.</p>
        {!premium ? <PriceLine compact /> : null}
        <p className="boq-note">مساعد فاهم جدولك بالحساب مش بالكلام: بيجاوب فوراً من أرقام مشروعك الحقيقية (CPM)، ولو السؤال محتاج رأي أوسع بيستخدم خدمة تحليل على نفس الأرقام — من غير ما يخترع رقم واحد.</p>
        <div className="boq-chips" role="group" aria-label="أسئلة جاهزة">
            {CHIPS.map((chip) => <button key={chip} type="button" className="boq-chip" disabled={busy || chatLocked} onClick={() => void send(chip)}>{chip}</button>)}
        </div>
        <div className="boq-chat" ref={listRef}>
            {msgs.map((m, i) => {
                let question = '';
                if (m.role === 'bot') { for (let k = i - 1; k >= 0; k--) { if (msgs[k].role === 'user') { question = msgs[k].text; break; } } }
                const pending = busy && i === msgs.length - 1;
                return <div key={i} className={`boq-chat-msg${m.role === 'user' ? ' is-user' : ''}`}>
                    {m.text.split('\n').map((line, j) => <p key={j}>{line}</p>)}
                    {m.role === 'bot' && i > 0 && !pending ? <ResultActions
                        text={question ? `السؤال: ${question}\n\nالإجابة:\n${m.text}` : m.text}
                        pdfTitle="اسأل جدولك — سؤال وجواب"
                        project={name}
                        filename="اسأل-جدولك.pdf"
                        onDismiss={() => setMsgs((prev) => prev.filter((_, at) => at !== i))}
                    /> : null}
                </div>;
            })}
        </div>
        {chatLocked ? <UpgradeCard feature="ask" /> : <div className="boq-chat-in">
            <input
                type="text"
                value={text}
                placeholder="اسأل عن المشروع… بالمصري"
                aria-label="اسأل عن المشروع"
                disabled={busy}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') void send(text); }}
            />
            <button type="button" className="boq-btn is-primary" disabled={busy || !text.trim()} onClick={() => void send(text)}>{busy ? 'بيفكر…' : 'ابعت'}</button>
        </div>}
        {locked('film') && !filmTried ? <UpgradeCard feature="film" /> : <div className="boq-toolcard">
            <h2 className="boq-h2">محاكاة اليوم</h2>
            <p className="boq-note">حرّك الشريط على أيام المشروع: كل يوم بيقول تاريخه، وكام بند بيبدأ فيه، وكام بند شغال — ومين بيبدأ بالاسم والكود.</p>
            <Sim project={project} schedule={schedule} onOpen={onOpenItem} onCloseGap={onCloseGap} onStart={() => { setFilmTried(true); if (!premium) consume('film'); }} />
        </div>}
        {locked('late') && !lateTried ? <UpgradeCard feature="late" /> : <div className="boq-toolcard">
            <h2 className="boq-h2">لو اتأخر</h2>
            <p className="boq-note">اختار بند وحط تأخير بالأيام، وشوف الجدول قبل وبعد: المشروع بينتهي إمتى، وقد إيه الفلوت بيغطي.</p>
            <Late project={project} schedule={schedule} name={name} stamp={typeof window !== 'undefined' ? (window as any).__BUILD__ : undefined} />
        </div>}
        <ReadyPanel project={project} schedule={schedule} an={an} name={name} onApply={onApply} locked={locked('ready')} onConsume={() => consume('ready')} />
        <CmdEditor project={project} onApply={onApply} name={name} locked={locked('cmd')} onConsume={() => consume('cmd')} />
        <RiskRadar project={project} schedule={schedule} an={an} name={name} locked={locked('radar')} onConsume={() => consume('radar')} />
        <ConsultantReport project={project} schedule={schedule} an={an} name={name} locked={locked('report')} onConsume={() => consume('report')} />
    </section>;
}
