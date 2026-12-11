// مستشار التعافي: يحسب أثر المشكلة بإعادة حساب CPM كاملة، ويقترح حلول مرتبة، كل حل أثره محسوب فعلياً.
import { compute, dateFor, durationOf, fmtFull, workIndexFor, type Item, type Pred, type Project, type Schedule, type Trade } from './boq';
import { analyse, costOf, workersOf, crewSizeOf } from './analysis';

export type Problem =
    | { kind: 'delay'; id: string; days: number; note: string; mode?: 'start' | 'slow' }
    | { kind: 'labor'; trade: Trade | 'all'; pct: number; note: string };

export interface Assumptions { wage: number; overhead: number }

export interface Change { id: string; text: string }
export interface Solution {
    key: string;
    title: string;
    summary: string;
    project: Project;
    total: number;
    recovered: number;
    delayLeft: number;
    extraCost: number;
    net: number;
    peak: number;
    risk: 'منخفضة' | 'متوسطة' | 'عالية';
    riskNote: string;
    changes: Change[];
    assumptions: string;
    why: string;
    early: number;
}
export interface Analysis2 {
    baseTotal: number;
    problemTotal: number;
    delay: number;
    problemProject: Project;
    problemSchedule: Schedule;
    deadlineIdx: number | null;
    solutions: Solution[];
    peakBase: number;
    cause: string;
}

const WHY: Record<string, string> = {
    crews: 'المسار الحرج هو اللي بيحدد النهاية، فتقصير مدة بنوده بأطقم زيادة بيقدّم النهاية يوم بيوم، والبنود غير الحرجة مش بتفرق.',
    reorder: 'نفس تقصير المسار الحرج، بس بنأجّل بنود عندها سماحية (مش على المسار الحرج) لأيام ذروة العمالة، فالنهاية ما بتتأثرش والذروة بتنزل.',
    overlap: 'بدل ما اللاحق يستنى السابق يخلص، بيبدأ بعد جزء منه، فالمدة بتتقلص من غير عمالة زيادة. الثمن هو مخاطرة إعادة الشغل.',
    overtime: 'ساعتين زيادة في اليوم بتزوّد ناتج الطقم الحالي حوالي 20% على بنود المسار الحرج بس.',
    shift: 'وردية تانية بتزوّد الناتج اليومي على بنود المسار الحرج أكتر بكتير، بس بتكلف علاوة ليلية وإشراف.',
};
const done = (item: Item) => (item.progress || 0) >= 100;
const clone = (project: Project): Project => ({ ...project, items: project.items.map((item) => ({ ...item, preds: item.preds.map((p) => ({ ...p })) })) });
const totalOf = (project: Project) => compute(project).total;

export function applyProblem(project: Project, problem: Problem): Project {
    const next = clone({ ...project, whatIf: null });
    const baseEs = new Map(compute(next).items.map((c) => [c.id, c.es] as [string, number]));
    next.items = next.items.map((item) => {
        if (problem.kind === 'delay') {
            if (item.id !== problem.id) return item;
            if (problem.mode === 'slow') return { ...item, manual: durationOf(item) + Math.round(problem.days) };
            return { ...item, pin: Math.max(item.pin || 0, (baseEs.get(item.id) || 0) + Math.round(problem.days)) };
        }
        if (done(item) || (problem.trade !== 'all' && item.trade !== problem.trade)) return item;
        const f = Math.max(0.1, 1 - problem.pct / 100);
        if (item.manual > 0) return { ...item, manual: Math.ceil(item.manual / f) };
        return { ...item, prod: item.prod * f, prodSrc: 'user' as const };
    });
    return next;
}

function bump(item: Item, add: number): Item {
    if (item.manual > 0) return { ...item, manual: Math.max(1, Math.ceil((item.manual * item.crew) / (item.crew + add))), crew: item.crew + add };
    const workers = item.workers && item.workers > 0 ? Math.ceil((item.workers * (item.crew + add)) / item.crew) : item.workers;
    return { ...item, crew: item.crew + add, workers };
}
function speed(item: Item, f: number): Item {
    if (item.manual > 0) return { ...item, manual: Math.max(1, Math.ceil(item.manual / f)) };
    return { ...item, prod: item.prod * f, prodSrc: 'user' as const };
}
const nm = (item: Item) => `${item.code ? item.code + ' · ' : ''}${item.name}`;

function finish(project: Project, total: number) { return fmtFull(dateFor(project.start, Math.max(0, total - 1), project.weekend)); }
export { finish as finishDate };

export function analyseRecovery(project: Project, problem: Problem, ass: Assumptions): Analysis2 {
    const base = compute({ ...project, whatIf: null });
    const pp = applyProblem(project, problem);
    const ps = compute(pp);
    const delay = Math.max(0, ps.total - base.total);
    const peakBase = analyse(ps, pp).peakWorkers;
    let deadlineIdx: number | null = null;
    if (project.deadline) deadlineIdx = workIndexFor(project.start, project.deadline, project.weekend) + 1;
    const solutions: Solution[] = [];
    const cause = problem.note.trim();
    if (delay <= 0) return { baseTotal: base.total, problemTotal: ps.total, delay, problemProject: pp, problemSchedule: ps, deadlineIdx, solutions, peakBase, cause };

    const mk = (key: string, title: string, summary: string, proj0: Project, changes: Change[], extra: number, extraMap: Map<string, number>, risk: Solution['risk'], riskNote: string, assumptions: string): Solution | null => {
        const proj = clone(proj0);
        extraMap.forEach((v, id) => { const it = proj.items.find((x) => x.id === id); if (it) it.extraCost = Math.round((it.extraCost || 0) + v); });
        const sc = compute(proj);
        if (sc.cycle) return null;
        const recovered = Math.max(0, ps.total - sc.total);
        if (recovered <= 0 && key !== 'reorder') return null;
        const delayLeft = Math.max(0, sc.total - base.total);
        return { key, title, summary, project: proj, total: sc.total, recovered, delayLeft, extraCost: Math.round(extra), net: Math.round(extra + delayLeft * ass.overhead - delay * ass.overhead), peak: analyse(sc, proj).peakWorkers, risk, riskNote, changes, assumptions, why: WHY[key] || '', early: Math.max(0, base.total - sc.total) };
    };

    // 1) أطقم إضافية على المسار الحرج بس
    const crewsProj = clone(pp);
    const added = new Map<string, number>();
    let emapOf = new Map<string, number>();
    let stall = 0;
    let best = ps.total;
    for (let n = 0; n < 40 && best > base.total; n++) {
        const sc = compute(crewsProj);
        const cands = sc.items.filter((c) => c.critical && !done(c) && c.dur >= 2 && (added.get(c.id) || 0) < 3 && c.crew + (added.get(c.id) || 0) < 8).sort((a, b) => b.dur - a.dur);
        if (!cands.length) break;
        let pick = cands[0]; let pickT = -1;
        const rank = (t: number) => (t <= base.total ? 1000 - (base.total - t) : -t);
        cands.slice(0, 10).forEach((c) => {
            const trial = clone(crewsProj);
            const ti = trial.items.findIndex((x) => x.id === c.id);
            trial.items[ti] = bump(trial.items[ti], 1);
            const t = totalOf(trial);
            if (pickT === -1 || rank(t) > rank(pickT)) { pick = c; pickT = t; }
        });
        const idx = crewsProj.items.findIndex((x) => x.id === pick.id);
        crewsProj.items[idx] = bump(crewsProj.items[idx], 1);
        added.set(pick.id, (added.get(pick.id) || 0) + 1);
        const t = totalOf(crewsProj);
        stall = t < best ? 0 : stall + 1;
        best = Math.min(best, t);
        if (stall >= 6) break;
    }
    if (added.size && best <= base.total) {
        Array.from(added.keys()).reverse().forEach((id) => {
            const orig = pp.items.find((x) => x.id === id) as Item;
            while ((added.get(id) || 0) > 0) {
                const i = crewsProj.items.findIndex((x) => x.id === id);
                const cur = crewsProj.items[i];
                const k = (added.get(id) as number) - 1;
                crewsProj.items[i] = k > 0 ? bump(orig, k) : { ...orig };
                if (totalOf(crewsProj) <= base.total) { added.set(id, k); } else { crewsProj.items[i] = cur; break; }
            }
            if (!added.get(id)) added.delete(id);
        });
    }
    if (added.size) {
        let extra = 0; const ch: Change[] = []; const emap = new Map<string, number>();
        added.forEach((k, id) => {
            const before = pp.items.find((x) => x.id === id) as Item; const after = crewsProj.items.find((x) => x.id === id) as Item;
            const d0 = durationOf(before); const d1 = durationOf(after);
            const e1 = 0.15 * workersOf(before) * d0 * ass.wage + k * crewSizeOf(before.trade) * d1 * ass.wage * 0.05;
            extra += e1; emap.set(id, e1);
            ch.push({ id, text: `${nm(after)}: ${before.crew} → ${after.crew} طقم (المدة ${d0} → ${d1} يوم)` });
        });
        const s = mk('crews', 'أطقم إضافية على المسار الحرج', 'نزوّد الأطقم على بنود المسار الحرج بس، بند ورا بند، لحد ما التأخير يتعوّض أو نوصل لأقصى حد معقول.', crewsProj, ch, extra, emap, added.size > 4 ? 'متوسطة' : 'منخفضة', 'زحمة موقع وحاجة لإشراف أكتر، والمواد لازم توصل بنفس الإيقاع.', `الأجر اليومي ${ass.wage} ج.م، وكفاءة أقل 15% في أيام العمل بتاعة البند، وتحميل إشراف 5%.`);
        if (s) solutions.push(s);
        emapOf = emap;
        // 3) نفس الحل مع تفريغ العمالة من البنود غير الحرجة
        const lev = clone(crewsProj);
        const target = Math.max(peakBase, 1);
        const moved: Change[] = [];
        const startPeak = analyse(compute(lev), lev).peakWorkers;
        for (let n = 0; n < 25; n++) {
            const sc = compute(lev); const a = analyse(sc, lev);
            if (a.peakWorkers <= target) break;
            const cand = sc.items.filter((c) => !c.critical && c.tf >= 2 && !done(c) && c.es <= a.peakDay && c.ef > a.peakDay && !(c.progress && c.progress > 0)).sort((x, y) => y.tf - x.tf)[0];
            if (!cand) break;
            const idx = lev.items.findIndex((x) => x.id === cand.id);
            const shift = Math.min(cand.tf, Math.max(1, a.peakDay + 1 - cand.es));
            const old = lev.items[idx];
            lev.items[idx] = { ...old, pin: cand.es + shift };
            if (totalOf(lev) > best) { lev.items[idx] = old; break; }
            moved.push({ id: cand.id, text: `${nm(cand)}: تأجيل البداية ${shift} يوم (جوه السماحية ${cand.tf} يوم)` });
        }
        const peakEnd = analyse(compute(lev), lev).peakWorkers;
        if (moved.length && peakEnd < startPeak) {
            const s3 = mk('reorder', 'ترتيب البنود غير الحرجة لتفريغ العمالة', `نفس الأطقم الإضافية، بس بنأجّل بنود عندها سماحية عشان ذروة العمالة تنزل من ${startPeak} لـ ${peakEnd} عامل، من غير ما نأخّر النهاية.`, lev, (s ? s.changes : []).concat(moved), s ? s.extraCost : 0, s ? emapOf : new Map<string, number>(), 'منخفضة', 'البنود المؤجلة بتستهلك سماحيتها، فأي تأخير إضافي فيها هيبقى على المسار الحرج.', s ? s.assumptions : '');
            if (s3) solutions.push(s3);
        }
    }

    // 2) تداخل البنود الحرجة (SS مع فارق)
    const ov = clone(pp);
    const ovCh: Change[] = [];
    let ovBest = ps.total;
    const critNow = compute(ov);
    const links: { to: string; from: string; pd: number }[] = [];
    critNow.items.forEach((c) => c.preds.forEach((p) => {
        const pr = critNow.items.find((x) => x.id === p.id);
        if (pr && c.critical && pr.critical && p.type === 'FS' && p.lag === 0 && pr.dur >= 4 && !(c.progress && c.progress > 0) && !done(pr)) links.push({ to: c.id, from: pr.id, pd: pr.dur });
    }));
    links.sort((a, b) => b.pd - a.pd);
    let maxRisk = 0;
    for (const l of links) {
        if (ovBest <= base.total || ovCh.length >= 6) break;
        const ti = ov.items.findIndex((x) => x.id === l.to);
        const succ = ov.items[ti]; const pred = ov.items.find((x) => x.id === l.from) as Item;
        const sd = durationOf(succ);
        const lag = Math.max(Math.ceil(l.pd * 0.5), l.pd - sd + 1);
        if (lag >= l.pd) continue;
        const old = succ.preds;
        ov.items[ti] = { ...succ, preds: old.map((p: Pred) => (p.id === l.from ? { id: l.from, type: 'SS', lag } : p)) };
        const t = totalOf(ov);
        if (t < ovBest) {
            ovBest = t;
            const pct = Math.round(((l.pd - lag) / l.pd) * 100);
            maxRisk = Math.max(maxRisk, pct);
            ovCh.push({ id: l.to, text: `${nm(succ)} يبدأ بعد ${lag} يوم من بداية ${nm(pred)} (تداخل ${pct}%)` });
        } else ov.items[ti] = { ...succ, preds: old };
    }
    if (ovCh.length && ovBest <= base.total) {
        for (let k = ovCh.length - 1; k >= 0; k--) {
            const ci = ov.items.findIndex((x) => x.id === ovCh[k].id);
            const cur = ov.items[ci];
            const orig = pp.items.find((x) => x.id === ovCh[k].id) as Item;
            ov.items[ci] = { ...cur, preds: orig.preds.map((p) => ({ ...p })) };
            if (totalOf(ov) <= base.total) { ovCh.splice(k, 1); } else ov.items[ci] = cur;
        }
    }
    if (ovCh.length) {
        const s = mk('overlap', 'تداخل البنود الحرجة (بداية مع بداية)', 'نخلي البند اللاحق يبدأ قبل ما السابق يخلص، من غير ما يخلص قبله.', ov, ovCh, 0, new Map<string, number>(), maxRisk > 40 ? 'عالية' : 'متوسطة', 'خطر إعادة شغل لو السابق اتغير، ولازم تنسيق ومساحة شغل للفريقين. اتأكد منه هندسياً قبل التطبيق.', 'مفيش تكلفة مباشرة، والمخاطرة هي إعادة الشغل.');
        if (s) solutions.push(s);
    }

    // 4) ساعات إضافية، 5) وردية ثانية: على بنود المسار الحرج
    const speedUp = (key: string, title: string, summary: string, f: number, costF: number, risk: Solution['risk'], riskNote: string, ass2: string) => {
        const proj = clone(pp);
        const ch: Change[] = [];
        let extra = 0;
        const done2 = new Set<string>();
        for (let n = 0; n < 40; n++) {
            const sc = compute(proj);
            if (sc.total <= base.total) break;
            const c = sc.items.filter((x) => x.critical && !done(x) && !done2.has(x.id) && x.dur >= 2).sort((a, b) => b.dur - a.dur)[0];
            if (!c) break;
            const i = proj.items.findIndex((x) => x.id === c.id);
            done2.add(c.id);
            proj.items[i] = speed(proj.items[i], f);
        }
        if (compute(proj).total <= base.total) {
            Array.from(done2).reverse().forEach((id) => {
                const i = proj.items.findIndex((x) => x.id === id);
                const cur = proj.items[i];
                proj.items[i] = pp.items.find((x) => x.id === id) as Item;
                if (compute(proj).total <= base.total) done2.delete(id); else proj.items[i] = cur;
            });
        }
        const emap = new Map<string, number>();
        done2.forEach((id) => {
            const before = pp.items.find((x) => x.id === id) as Item; const after = proj.items.find((x) => x.id === id) as Item;
            const d1 = durationOf(after);
            const e1 = workersOf(before) * d1 * ass.wage * costF;
            extra += e1; emap.set(id, e1);
            ch.push({ id, text: `${nm(after)}: المدة ${durationOf(before)} → ${d1} يوم` });
        });
        const s = mk(key, title, summary, proj, ch, extra, emap, risk, riskNote, ass2);
        if (s) solutions.push(s);
    };
    speedUp('overtime', 'ساعات إضافية (10 ساعات في اليوم)', 'نزوّد ساعتين في اليوم على بنود المسار الحرج: ناتج أعلى بحوالي 20%.', 1.2, 0.375, 'متوسطة', 'إرهاق العمال بيقلل الجودة والسلامة لو اتمد أكتر من أسابيع قليلة.', `ساعتين إضافية بأجر مرة ونص (+37.5% من اليومية) على عمالة البند، والأجر ${ass.wage} ج.م.`);
    speedUp('shift', 'وردية ثانية على المسار الحرج', 'وردية تانية بنفس الطقم على بنود المسار الحرج: ناتج أعلى بحوالي 70% (مش 100% بسبب التسليم بين الورديتين).', 1.7, 0.45, 'عالية', 'محتاج إنارة وإشراف ليلي، وبعض الشغل (زي الصب) مش مناسب ليلاً أو في الأحياء السكنية.', `عمالة الوردية التانية بعلاوة 25% عن اليومية، وإشراف إضافي 20%، والأجر ${ass.wage} ج.م.`);

    // الترتيب: اللي بيعوّض كل التأخير الأول وبأقل تكلفة صافية، وبعدهم الجزئي
    const tier = (r: Solution['risk']) => (r === 'منخفضة' ? 0 : r === 'متوسطة' ? 1 : 2);
    solutions.sort((a, b) => (a.delayLeft === 0 ? 0 : 1) - (b.delayLeft === 0 ? 0 : 1) || (a.delayLeft === 0 ? tier(a.risk) - tier(b.risk) : 0) || (a.delayLeft === 0 ? a.net - b.net : b.recovered - a.recovered || a.net - b.net));
    return { baseTotal: base.total, problemTotal: ps.total, delay, problemProject: pp, problemSchedule: ps, deadlineIdx, solutions, peakBase, cause };
}

export function describeProblem(project: Project, problem: Problem): string {
    if (problem.kind === 'delay') { const it = project.items.find((x) => x.id === problem.id); return problem.mode === 'slow' ? `بطء في «${it ? it.name : '؟'}» (المدة زادت ${problem.days} يوم)` : `تأخر بداية «${it ? it.name : '؟'}» ${problem.days} يوم`; }
    const label: Record<string, string> = { all: 'كل التخصصات', civil: 'الأعمال المدنية', arch: 'الأعمال المعمارية', plumbing: 'الأعمال الصحية', electrical: 'الأعمال الكهربائية', mech: 'أعمال الميكانيكا والغاز' };
    return `نقص في العمالة (${problem.pct}% من الإنتاجية) في ${label[problem.trade]}`;
}

export function messageFor(audience: 'contractor' | 'client', project: Project, problem: Problem, a: Analysis2, s: Solution | null, ass: Assumptions): string {
    const proj = project.name || 'مشروعكم';
    const probTxt = describeProblem(project, problem) + (a.cause ? ` (${a.cause.trim()})` : '');
    const newEnd = finish(project, a.problemTotal);
    const oldEnd = finish(project, a.baseTotal);
    const lines: string[] = [];
    if (audience === 'client') {
        lines.push(`السادة / ${project.client || 'العميل'} المحترمين،`, `تحية طيبة، بخصوص ${project.name ? 'مشروع ' : ''}${proj}:`);
        lines.push(`حصل ${probTxt}. حسابات الجدول الزمني (CPM) بتقول إن ده ${a.delay > 0 ? `بيأخّر الانتهاء ${a.delay} يوم عمل، من ${oldEnd} إلى ${newEnd}` : 'ما بيأثرش على ميعاد الانتهاء'}.`);
        if (s) lines.push(`خطة التعافي المقترحة: ${s.title}. بعدها الانتهاء المتوقع ${finish(project, s.total)}${s.delayLeft > 0 ? ` (تأخير متبقي ${s.delayLeft} يوم)` : ' (بدون تأخير عن الجدول الأصلي)'}${s.extraCost > 0 ? `، والتكلفة الإضافية التقديرية ${Math.round(s.extraCost).toLocaleString('en-US')} ج.م` : ''}.`);
        if (a.delay > 0) lines.push('محتاجين موافقتكم على الخطة دي، أو أي ملاحظات عليها، علشان نبدأ التنفيذ فوراً.');
    } else {
        lines.push('السادة المقاول المحترمين،', `بخصوص ${project.name ? 'مشروع ' : ''}${proj}:`);
        lines.push(`${probTxt}. حسابات الجدول (CPM) بتقول إن الانتهاء ${a.delay > 0 ? `اتأخر ${a.delay} يوم عمل (من ${oldEnd} إلى ${newEnd})` : 'مش هيتأثر'}.`);
        if (s) {
            lines.push(`مطلوب تنفيذ التالي (${s.title}):`);
            s.changes.slice(0, 6).forEach((c) => lines.push(`- ${c.text}`));
            lines.push(`الانتهاء المطلوب بعد التعافي: ${finish(project, s.total)}.`);
        }
        if (a.delay > 0) lines.push('برجاء تأكيد قدرتكم على التنفيذ وإرسال خطة العمالة والمعدات خلال 48 ساعة.');
    }
    lines.push('', 'شكراً لتعاونكم.');
    void ass;
    return lines.join('\n');
}
