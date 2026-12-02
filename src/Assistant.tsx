import React, { useMemo, useRef, useState } from 'react';
import { compute, dateFor, fmtFull, wouldCycle, LINK_LABEL, type Computed, type Item, type LinkType, type Pred, type Project } from './boq';
import { analyse, costOf, itemPlanned, money, type Analysis } from './analysis';

export const AI_TAB_LABEL = 'سلاحك السري';
const ENDPOINT = 'https://text.pollinations.ai/openai';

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
    const lines = [
        `المشروع: ${name}`,
        `البداية: ${fmtDay(project, 0)} | النهاية: ${end} | المدة: ${schedule.total} يوم عمل${project.deadline ? ` | ميعاد التسليم التعاقدي: ${project.deadline}` : ''}`,
        `عدد البنود: ${schedule.items.length} | الحرجة: ${schedule.criticalIds.length} (${schedule.items.length ? Math.round((schedule.criticalIds.length / schedule.items.length) * 100) : 0}%)`,
        `تاريخ المتابعة: ${an.statusDate} | المخطط: ${an.plannedNow.toFixed(1)}% | الفعلي: ${an.actualNow.toFixed(1)}% | SPI: ${an.spi ? an.spi.toFixed(2) : '—'} | بنود متأخرة عن المخطط: ${an.late}`,
        an.totalCost > 0 ? `إجمالي التكلفة: ${money(an.totalCost)} ج.م | ذروة الصرف الشهري: ${an.topMonths.map((m) => `${m.label} (${money(m.cost)} ج.م)`).join('، ')}` : 'الأسعار لسه مش مدخلة كلها',
        `ذروة العمالة: ${an.peakWorkers} عامل | إجمالي عامل/يوم: ${money(an.manDays)}`,
        crit.length ? `أهم البنود الحرجة (بالتكلفة): ${crit.map((it) => `${it.name} — ${it.dur} يوم، من ${fmtDay(project, it.es)} لـ ${fmtDay(project, it.ef - 1)}`).join(' | ')}` : '',
        behind.length ? `بنود متأخرة عن المخطط: ${behind.map((row) => `${row.it.name} (مخطط ${row.planned.toFixed(0)}% / فعلي ${row.actual.toFixed(0)}%)`).join(' | ')}` : 'مفيش بنود متأخرة عن المخطط',
        upcoming.length ? `أقرب بنود جاية: ${upcoming.map((it) => `${it.name} يبدأ ${fmtDay(project, it.es)}`).join(' | ')}` : '',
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
        else parts.push(`لحد تاريخ المتابعة (${an.statusDate}) انت متأخر: مخطط ${an.plannedNow.toFixed(1)}% مقابل فعلي ${an.actualNow.toFixed(1)}% (SPI ${an.spi ? an.spi.toFixed(2) : '—'}).`);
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
        return `المسار الحرج فيه ${crit.length} بند من ${items.length} (${share}%).${share > 45 ? ' النسبة دي عالية — أي تعطيل في معظم البنود بيأخر التسليم، وده معناه جدول هش محتاج مرونة أكتر.' : ''}\nبالترتيب من الأول للآخر:\n${crit.slice(0, 10).map((it) => `- ${it.name}: ${it.dur} يوم، من ${fmtDay(project, it.es)} لـ ${fmtDay(project, it.ef - 1)}`).join('\n')}${crit.length > 10 ? `\n…وفيه ${crit.length - 10} بند حرج كمان (القائمة الكاملة في صفحة الجدول — زر «المسار الحرج بس»).` : ''}\nأي يوم تأخير في البنود دي = يوم تأخير في التسليم.`;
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

    // ميعاد الانتهاء والمدة
    if (has(/هنخلص|يخلص|نخلص|تسليم|ميعاد|مده المشروع|نهايه|اخر المشروع/)) {
        const end = fmtDay(project, schedule.total - 1);
        const parts = [`المشروع بيخلص محسوب ${end} — ${schedule.total} يوم عمل من بداية ${fmtDay(project, 0)} (أجازات أسبوعية: ${project.weekend.map((d) => ['الحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعه', 'السبت'][d] || d).join(' و')} محسوبة).`];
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
            return `بند «${it.name}» (${it.code || 'بلا كود'}):\n- المدة: ${it.dur} يوم عمل — من ${fmtDay(project, it.es)} لـ ${fmtDay(project, it.ef - 1)}.\n- ${it.critical ? 'على المسار الحرج: أي تأخير فيه بيأخر التسليم يوم بيوم.' : `عنده سماحية ${it.tf} يوم (يقدر يتأخر ${it.tf} يوم من غير ما يأخر التسليم).`}\n- الإنجاز: مخطط ${planned.toFixed(0)}% لحد تاريخ المتابعة / فعلي مسجل ${actual.toFixed(0)}%.\n${costOf(it) > 0 ? `- التكلفة: ${money(costOf(it))} ج.م.` : '- من غير سعر مسجل.'}${it.preds.length ? `\n- مستني ${it.preds.length} سابق قبل ما يبدأ.` : '\n- مفيش سوابق — بيبدأ مع بداية المشروع.'}`;
        }
    }

    if (has(/اهلا|السلام|هاي|صباح|مساء|ازيك|عامل ايه/)) return `أهلاً بيك! أنا فاهم مشروع «${name}» كله: الجدول، المسار الحرج، التكلفة، ونسب الإنجاز. اسأل زي ما بتحكي في الموقع: «إيه اللي بيأخرنا؟»، «بند المحارة يبدأ امتى؟»، «لو العمالة قلت النص؟». ولو السؤال محتاج رأي أوسع، بشاور النموذج الذكي — بس الأرقام دايماً من حسابات مشروعك الحقيقية.`;

    return null;
}

async function askAI(question: string, facts: string, history: Msg[]): Promise<string> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 70000);
    try {
        const prior = history.slice(-4).map((m) => `${m.role === 'user' ? 'المهندس' : 'المساعد'}: ${m.text}`).join('\n');
        const response = await fetch(ENDPOINT, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({
                model: 'openai',
                messages: [{
                    role: 'user',
                    content: `انت مهندس تخطيط مصري قد الدنيا وبتتكلم بالعامية المصرية المحترمة. عندك تحتك حقائق محسوبة من جدول مشروع حقيقي (CPM). جاوب على سؤال المهندس باختصار ووضوح، واستخدم أرقام الحقائق فقط — ممنوع تخترع أي رقم أو تاريخ مش موجود في الحقائق. لو السؤال خارج البيانات المتاحة قوله بصراحة إن المعلومة مش عندك وانصحه يعمل إيه في التطبيق. خليك عملي ومباشر، ومتحطش عناوين طويلة.\n\nالحقائق المحسوبة:\n${facts}\n\n${prior ? `آخر المحادثة:\n${prior}\n\n` : ''}سؤال المهندس: ${question}`,
                }],
                max_tokens: 900,
            }),
        });
        if (!response.ok) throw new Error(`http ${response.status}`);
        const data = await response.json();
        const raw = data && data.choices && data.choices[0] && data.choices[0].message ? String(data.choices[0].message.content || '').trim() : '';
        if (!raw) throw new Error('empty');
        return raw;
    } finally {
        clearTimeout(timer);
    }
}

const CHIPS = ['إيه اللي مأخر التسليم؟', 'المسار الحرج', 'حالة التكلفة', 'لو العمالة قلت النص؟', 'هنخلص امتى؟'];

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
    const list = items.map((it) => `${it.code || '-'}|${it.name}`).join('\n');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 70000);
    try {
        const response = await fetch(ENDPOINT, {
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
        if (!response.ok) throw new Error(`http ${response.status}`);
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

function CmdEditor({ project, onApply }: { project: Project; onApply: (next: Project) => void }) {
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
            else setOps(built);
        } catch (error) {
            void error;
            setErr('الخدمة المجانية ضغطها عالي دلوقتي — استنى دقيقة وجرّب تاني.');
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
        <p className="boq-note">اكتب التعديل زي ما بتحكي: «اربط العزل بعد المحارة»، «افصل الدهانات عن الأرضيات»، «خلي مدة بند السقف 12 يوم»، «خلي فرق الحفر 3». الذكاء الاصطناعي يقترح، وأنت تعتمد كل تعديل قبل ما يتنفذ — مفيش تعديل بيتعمل من غير اعتمادك.</p>
        <div className="boq-chat-in">
            <input type="text" value={cmd} placeholder="اكتب أمر التعديل…" aria-label="أمر تعديل الجدول" disabled={busy} onChange={(e) => setCmd(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void parse(); }} />
            <button type="button" className="boq-btn is-primary" disabled={busy || !cmd.trim()} onClick={() => void parse()}>{busy ? 'بيترجم…' : 'ترجم الأمر'}</button>
        </div>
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
    </div>;
}

export function Assistant({ project, schedule, name, onApply }: { project: Project; schedule: ReturnType<typeof compute>; name: string; onApply: (next: Project) => void }) {
    const an = useMemo(() => analyse(schedule, project), [schedule, project]);
    const [msgs, setMsgs] = useState<Msg[]>([{ role: 'bot', text: `أهلاً بيك في «اسأل جدولك» — أنا قاري مشروع «${name}» كله (${schedule.items.length} بند، ${schedule.total} يوم عمل). اسألني بالمصري براحتك عن التسليم، التأخير، المسار الحرج، التكلفة، العمالة، أو أي بند بالاسم. الأرقام اللي بقولها محسوبة من جدولك مش مخترعة.` }]);
    const [text, setText] = useState('');
    const [busy, setBusy] = useState(false);
    const listRef = useRef<HTMLDivElement | null>(null);

    const send = async (raw: string) => {
        const question = raw.trim();
        if (!question || busy) return;
        setBusy(true);
        setText('');
        setMsgs((prev) => prev.concat([{ role: 'user', text: question }]));
        window.setTimeout(() => listRef.current?.scrollTo({ top: 1e6, behavior: 'smooth' }), 60);
        try {
            const local = deterministic(question, project, schedule, an, name);
            if (local !== null) {
                setMsgs((prev) => prev.concat([{ role: 'bot', text: local }]));
            } else {
                setMsgs((prev) => prev.concat([{ role: 'bot', text: 'بشاور النموذج الذكي… (الخدمة المجانية ممكن تاخد ثواني)' }]));
                try {
                    const reply = await askAI(question, digest(project, schedule, an, name), msgs);
                    setMsgs((prev) => prev.slice(0, -1).concat([{ role: 'bot', text: reply }]));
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

    return <section className="boq-sec">
        <h1 className="boq-h1">اسأل جدولك</h1>
        <p className="boq-note">مساعد ذكي فاهم جدولك بالحساب مش بالكلام: بيجاوب فوراً من أرقام مشروعك الحقيقية (CPM)، ولو السؤال محتاج رأي أوسع بيشاور النموذج الذكي على نفس الأرقام — من غير ما يخترع رقم واحد.</p>
        <div className="boq-chips" role="group" aria-label="أسئلة جاهزة">
            {CHIPS.map((chip) => <button key={chip} type="button" className="boq-chip" disabled={busy} onClick={() => void send(chip)}>{chip}</button>)}
        </div>
        <div className="boq-chat" ref={listRef}>
            {msgs.map((m, i) => <div key={i} className={`boq-chat-msg${m.role === 'user' ? ' is-user' : ''}`}>{m.text.split('\n').map((line, j) => <p key={j}>{line}</p>)}</div>)}
        </div>
        <div className="boq-chat-in">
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
        </div>
        <CmdEditor project={project} onApply={onApply} />
    </section>;
}
