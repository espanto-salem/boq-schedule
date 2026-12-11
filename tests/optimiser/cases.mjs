/**
 * اختبارات المحرّك — حالات صغيرة محسوبة بالإيد + ثوابت لازم تتحقق
 * Hand-checked small cases, invariants, and determinism.
 *
 * Run: npx esbuild tests/optimiser/cases.mjs --bundle --platform=node --format=esm --outfile=/tmp/opt-cases.mjs && node /tmp/opt-cases.mjs
 */
import { optimise, whoStartsOn, startsByDay, planForTarget, planFromProject, crewPlanCsv, poolFromProject, defaultRates, defaultCrewSizes, RATE_DEFAULT } from '../../src/optimiser/index.ts';
import { serialSGS, usageByDay } from '../../src/optimiser/sgs.ts';
import { compile, prng } from '../../src/optimiser/model.ts';

let fails = 0;
const ok = (cond, label, extra) => {
    if (cond) console.log(`PASS  ${label}`);
    else { fails += 1; console.log(`FAIL  ${label}${extra === undefined ? '' : ` — ${JSON.stringify(extra)}`}`); }
};
const eq = (a, b, label) => ok(a === b, `${label} (${a} === ${b})`, { got: a, want: b });

const item = (id, trade, dur, preds = [], extra = {}) => ({ id, trade, crew: 1, dur, preds, ...extra });
const pool = (crews, extra = {}) => ({ crews, ...extra });

// ---------------------------------------------------------------- ١) طقم واحد، بندان متوازيان
{
    const plan = { items: [item('a', 'civil', 3), item('b', 'civil', 4)] };
    const r = optimise(plan, pool({ civil: 1 }));
    eq(r.constrained.finish, 7, 'طقم واحد وبندان متوازيان لازم يتسلسلوا (3+4)');
    const starts = r.constrained.rows.map((x) => x.start).sort((x, y) => x - y);
    eq(starts.join(','), '0,3', 'البند الأول يبدأ 0 والتاني 3');
    const r2 = optimise(plan, pool({ civil: 2 }));
    eq(r2.constrained.finish, 4, 'بطقمين نفس البندين يشتغلوا مع بعض (4)');
}

// ---------------------------------------------------------------- ٢) سلسلة
{
    const plan = { items: [item('a', 'civil', 2), item('b', 'civil', 3, [{ id: 'a', type: 'FS', lag: 0 }]), item('c', 'civil', 4, [{ id: 'b', type: 'FS', lag: 0 }])] };
    const r = optimise(plan, pool({ civil: 1 }));
    eq(r.constrained.finish, 9, 'السلسلة 2+3+4 = 9');
    eq(r.constrained.rows.map((x) => x.start).sort((x, y) => x - y).join(','), '0,2,5', 'بدايات السلسلة 0 و2 و5');
    const noCrash = optimise(plan, pool({ civil: 1 }), { overtimeSteps: [] });
    eq(noCrash.frontier.length, 1, 'سلسلة بدون خيارات تكسير = نقطة واحدة');
    const wide = optimise(plan, pool({ civil: 3 }), { overtimeSteps: [] });
    eq(wide.constrained.finish, 9, 'نفس السلسلة بتلات أطقم لسه 9 — الأطقم الزيادة مش بتقصّر سلسلة');
    const ot = optimise(plan, pool({ civil: 1 }));
    ok(ot.frontier.length > 1, 'الوقت الإضافي لوحده بيقصّر السلسلة (نقطة تانية على المنحنى)');
}

// ---------------------------------------------------------------- ٣) أنواع العلاقات زي الجدولة الحالية
{
    const run = (type, lag) => {
        const plan = { items: [item('a', 'civil', 5), item('b', 'civil', 3, [{ id: 'a', type, lag }])] };
        return optimise(plan, pool({ civil: 4 })).constrained;
    };
    eq(run('SS', 2).rows.find((x) => x.id === 'b').start, 2, 'SS +2: اللاحق يبدأ عند 2');
    eq(run('SS', 2).finish, 5, 'SS +2: النهاية 5');
    eq(run('FF', 1).rows.find((x) => x.id === 'b').start, 3, 'FF +1: اللاحق يبدأ عند 3');
    eq(run('FF', 1).finish, 6, 'FF +1: النهاية 6');
    eq(run('SF', 2).rows.find((x) => x.id === 'b').start, 0, 'SF +2: اللاحق يبدأ عند 0');
    eq(run('FS', -1).rows.find((x) => x.id === 'b').start, 4, 'FS −1: اللاحق يبدأ عند 4');
    eq(run('FS', -1).finish, 7, 'FS −1: النهاية 7');
}

// ---------------------------------------------------------------- ٤) التكسير يقصّر المسار الحرج وبس
{
    // A: 40 وحدة × إنتاجية 10 لكل طقم-يوم = 4 أيام بطقم واحد، ويومين بطقمين
    const plan = {
        items: [
            { id: 'a', trade: 'civil', crew: 1, dur: 4, qty: 40, prod: 10, preds: [] },
            { id: 'b', trade: 'civil', crew: 1, dur: 4, preds: [{ id: 'a', type: 'FS', lag: 0 }] },
            { id: 'c', trade: 'arch', crew: 1, dur: 2, preds: [] },
        ],
    };
    const r = optimise(plan, pool({ civil: 2, arch: 1 }), { overtimeSteps: [] });
    eq(r.baseFinish, 8, 'قبل التكسير: 8 أيام');
    const last = r.frontier[r.frontier.length - 1];
    eq(last.finish, 6, 'بعد التكسير: 6 أيام');
    const crashed = last.crashed.map((x) => x.id).sort().join(',');
    eq(crashed, 'a', 'البند اللي اتكسّر هو A بس');
    eq(last.crashed[0].extraCrews, 1, 'A خد طقم زيادة واحد');
    const b = last.rows.find((x) => x.id === 'b');
    eq(b.dur, 4, 'B مدته ما اتغيرتش');
    eq(b.start, 2, 'B بدأ بعد ما A خلص (2)');
    const c = last.rows.find((x) => x.id === 'c');
    eq(c.start, 0, 'C (مجموعة تانية) ما اتأثرش');
    ok(last.workCost > r.constrained.workCost, 'التكسير كلّف أكتر');
}

// ---------------------------------------------------------------- ٥) الوقت الإضافي
{
    const plan = { items: [item('a', 'civil', 10)] };
    const c = compile(plan, pool({ civil: 1 }, { overtimePremiumPct: 40 }), { overtimeSteps: [0.15, 0.3] });
    const durs = c.options[0].map((o) => o.dur).join(',');
    eq(durs, '10,9,7', 'خيارات المدة: عادي 10، وقت إضافي 15% = 9، 30% = 7');
    const costs = c.options[0].map((o) => Math.round(10 * o.factor * 100) / 100).join(',');
    eq(costs, '10,10.6,11.2', 'الشغل نفسه بيفضل 10 طقم-يوم، والعلاوة بتزوّد التكلفة');
}

// ---------------------------------------------------------------- ٦) السقف بيشتغل صح
{
    const plan = { items: [item('a', 'civil', 5), item('b', 'civil', 5), item('c', 'civil', 5)] };
    const r = optimise(plan, pool({ civil: 2 }));
    eq(r.constrained.finish, 10, 'تلات بنود 5 أيام بطقمين = 10');
    const u = usageByDay(compile(plan, pool({ civil: 2 })), { start: r.constrained.rows.map((x) => x.start), finish: r.constrained.rows.map((x) => x.finish) }, r.constrained.rows.map((x) => x.dur));
    eq(Math.max(...u.crews[0]), 2, 'أقصى استهلاك = 2 طقم');
}

// ---------------------------------------------------------------- ٧) أقل بداية مفروضة
{
    const plan = { items: [{ id: 'a', trade: 'civil', crew: 1, dur: 3, preds: [], minStart: 7 }] };
    const r = optimise(plan, pool({ civil: 1 }));
    eq(r.constrained.rows[0].start, 7, 'البند المثبّت على يوم 7 يبدأ 7');
    eq(r.constrained.finish, 10, 'والنهاية 10');
}

// ---------------------------------------------------------------- ٨) الحلقة المقفولة ما تكسرش الحساب
{
    const plan = {
        items: [
            item('a', 'civil', 2, [{ id: 'b', type: 'FS', lag: 0 }]),
            item('b', 'civil', 3, [{ id: 'a', type: 'FS', lag: 0 }]),
            item('c', 'civil', 1, []),
        ],
    };
    const r = optimise(plan, pool({ civil: 1 }));
    ok(r.feasible, 'الخطة بقت ممكنة بعد فك الحلقة');
    ok(r.notes.some((n) => n.includes('حلقة')), 'التقرير بيقول إن فيه حلقة اتشالت');
    eq(r.constrained.finish, 6, 'المدة 2+3+1 = 6');
}

// ---------------------------------------------------------------- ٩) مجموعة أطقم ناقصة
{
    const plan = { items: [item('a', 'electrical', 3)] };
    const r = optimise(plan, { crews: { civil: 2 }, labels: { electrical: 'كهرباء' } });
    ok(!r.feasible, 'مفيش أطقم كهرباء = مفيش خطة');
    ok(r.notes.some((n) => n.includes('كهرباء')), 'التقرير بيسمّي المجموعة الناقصة');
}

// ---------------------------------------------------------------- ١٠) الثبات: نفس المدخلات = نفس المخرجات
{
    const mk = (seed) => {
        const rand = prng(seed);
        const items = [];
        for (let i = 0; i < 40; i += 1) {
            const preds = [];
            if (i > 3 && rand() > 0.3) preds.push({ id: `i${Math.floor(rand() * (i - 1))}`, type: 'FS', lag: 0 });
            items.push({ id: `i${i}`, trade: ['civil', 'arch', 'plumbing'][Math.floor(rand() * 3)], crew: 1 + Math.floor(rand() * 2), dur: 1 + Math.floor(rand() * 8), qty: 0, prod: 0, preds });
        }
        return { items };
    };
    const plan = mk(7);
    const p = pool({ civil: 3, arch: 2, plumbing: 2 });
    const a = JSON.stringify(optimise(plan, p).frontier.map((x) => [x.finish, Math.round(x.workCost * 1000), x.crashed.length]));
    const b = JSON.stringify(optimise(plan, p).frontier.map((x) => [x.finish, Math.round(x.workCost * 1000), x.crashed.length]));
    eq(a, b, 'نفس الخطة ونفس الأطقم = نفس المنحنى في كل تشغيل');
}

// ---------------------------------------------------------------- ١١) ثوابت على خطط عشوائية
{
    let violations = 0;
    let badLinks = 0;
    for (let seed = 1; seed <= 12; seed += 1) {
        const rand = prng(seed * 97);
        const items = [];
        const trades = ['civil', 'arch', 'plumbing'];
        for (let i = 0; i < 30; i += 1) {
            const preds = [];
            if (i > 2 && rand() > 0.25) preds.push({ id: `i${Math.floor(rand() * (i - 1))}`, type: rand() > 0.85 ? 'SS' : 'FS', lag: rand() > 0.9 ? 1 : 0 });
            items.push({ id: `i${i}`, trade: trades[Math.floor(rand() * 3)], crew: 1 + Math.floor(rand() * 2), dur: 1 + Math.floor(rand() * 6), qty: 0, prod: 0, preds });
        }
        const p = pool({ civil: 2, arch: 2, plumbing: 2 });
        const plan = { items };
        const c = compile(plan, p);
        const r = optimise(plan, p);
        if (!r.feasible) { violations += 1; continue; }
        const byId = new Map(r.constrained.rows.map((x) => [x.id, x]));
        for (const row of r.constrained.rows) {
            const src = items.find((x) => x.id === row.id);
            for (const link of src.preds) {
                const p2 = byId.get(link.id);
                if (!p2) continue;
                const need = link.type === 'FS' ? p2.finish + link.lag : p2.start + link.lag;
                if (row.start < need) badLinks += 1;
            }
        }
        const dur = r.constrained.rows.map((x) => x.dur);
        const u = usageByDay(c, { start: r.constrained.rows.map((x) => x.start), finish: r.constrained.rows.map((x) => x.finish) }, dur);
        u.crews.forEach((list, tr) => {
            const cap = c.cap[tr];
            if (Number.isFinite(cap) && Math.max(...list) > cap) violations += 1;
        });
        // المنحنى لازم يكون مرتب: كل نقطة أسرع بتكلّف أكتر أو زيها
        for (let k = 1; k < r.frontier.length; k += 1) {
            if (r.frontier[k].finish > r.frontier[k - 1].finish) violations += 1;
            if (r.frontier[k].workCost < r.frontier[k - 1].workCost - 1e-6) violations += 1;
            // الحد الأدنى المضمون لازم يفضل تحت التكلفة الفعلية دايماً
            if (r.frontier[k].workCost < r.frontier[k].lowerBoundCost - 1e-6) violations += 1;
            if (r.frontier[k].gap < -1e-6) violations += 1;
        }
    }
    eq(violations, 0, 'مفيش يوم تعدّى سقف الأطقم، والمنحنى مرتب، والحد الأدنى تحت التكلفة دايماً');
    eq(badLinks, 0, 'كل العلاقات محترمة في كل نقطة');
}

// ---------------------------------------------------------------- ١١ب) بند محتاج أطقم أكتر من المتاح
{
    const plan = { items: [{ id: 'a', trade: 'civil', crew: 3, dur: 4, preds: [] }] };
    const r = optimise(plan, pool({ civil: 2 }));
    ok(!r.feasible, 'بند محتاج 3 أطقم وسقف المجموعة 2 = مفيش خطة');
    ok(r.notes.some((n) => n.includes('أكتر من المتاح')), 'التقرير بيشرح السبب');
}

// ---------------------------------------------------------------- ١٢) شاشة اليوم
{
    const plan = { items: [item('a', 'civil', 3), item('b', 'civil', 3), item('c', 'arch', 2)] };
    const r = optimise(plan, pool({ civil: 1, arch: 1 }));
    const day0 = whoStartsOn(r.constrained, 0).map((x) => x.id).sort().join(',');
    eq(day0, 'a,c', 'يوم 0: بند مدني وبند معماري');
    const map = startsByDay(r.constrained);
    eq((map[3] || []).map((x) => x.id).join(','), 'b', 'يوم 3: البند التاني بيبدأ');
}

// ---------------------------------------------------------------- ١٣) أطقم غير محدودة = المسار الحرج العادي
{
    const rand = prng(31);
    const items = [];
    for (let i = 0; i < 25; i += 1) {
        const preds = [];
        if (i > 2 && rand() > 0.4) preds.push({ id: `i${Math.floor(rand() * (i - 1))}`, type: 'FS', lag: 0 });
        items.push({ id: `i${i}`, trade: 'civil', crew: 1 + Math.floor(rand() * 3), dur: 1 + Math.floor(rand() * 5), qty: 0, prod: 0, preds });
    }
    const plan = { items };
    const wide = optimise(plan, pool({ civil: 9999 }), { overtimeSteps: [], searchSteps: 200 });
    eq(wide.constrained.finish, wide.baseFinish, 'أطقم غير محدودة: الجدول المقيَّد = المسار الحرج (176 في خطته)');
}

// ---------------------------------------------------------------- ١٤) كل نقاط المنحنى محترمة للعلاقات
{
    const rand = prng(5);
    const items = [];
    for (let i = 0; i < 28; i += 1) {
        const preds = [];
        if (i > 2 && rand() > 0.3) preds.push({ id: `i${Math.floor(rand() * (i - 1))}`, type: 'FS', lag: 0 });
        items.push({ id: `i${i}`, trade: ['civil', 'arch'][Math.floor(rand() * 2)], crew: 1 + Math.floor(rand() * 2), dur: 1 + Math.floor(rand() * 7), qty: 0, prod: 0, preds });
    }
    const p = pool({ civil: 2, arch: 2 }, { overtimeSteps: [0.2, 0.4] });
    const r = optimise({ items }, p);
    let bad = 0;
    for (const point of r.frontier) {
        const byId = new Map(point.rows.map((x) => [x.id, x]));
        for (const row of point.rows) {
            const src = items.find((x) => x.id === row.id);
            for (const link of src.preds) {
                const pre = byId.get(link.id);
                if (pre && row.start < pre.finish + link.lag) bad += 1;
            }
        }
    }
    eq(bad, 0, 'كل نقطة على المنحنى بتحترم كل العلاقات');
    ok(r.frontier.length > 1, 'الوقت الإضافي بيدي نقاط على المنحنى');
}

// ---------------------------------------------------------------- ١٥) الحكم: الأطقم مش هي القيد
{
    const plan = { items: [item('a', 'civil', 3), item('b', 'civil', 4), item('c', 'arch', 2)] };
    const r = optimise(plan, pool({ civil: 5, arch: 5 }), { overtimeSteps: [] });
    eq(r.verdict.headline, 'logic-bound', 'أطقم كفاية: الحكم إن المكسب في الوقت/التكلفة مش في الأطقم');
    eq(r.verdict.crewDaysLost, 0, 'مفيش أيام ضايعة بسبب الأطقم');
    ok(r.verdict.lines[0].includes('نفس اللي عندك'), 'الجملة اللي الشاشة بتفتح بيها واضحة');
}

// ---------------------------------------------------------------- ١٦) الحكم: الأطقم هي القيد
{
    const plan = { items: [item('a', 'civil', 5), item('b', 'civil', 5), item('c', 'civil', 5)] };
    const r = optimise(plan, pool({ civil: 1 }), { overtimeSteps: [] });
    eq(r.verdict.headline, 'crew-bound', 'طقم واحد وتلات بنود: الأطقم هي القيد');
    eq(r.verdict.crewDaysLost, 10, 'الفرق بين 15 يوم مقيَّد و5 يوم مسار حرج');
    ok(r.verdict.lines[0].includes('أطقمك هي اللي بتحكم'), 'الجملة بتقول السبب');
}

// ---------------------------------------------------------------- ١٧) الفلوس وأيام الأطقم جانب بعض
{
    const plan = { items: [{ id: 'a', trade: 'civil', crew: 2, dur: 6, qty: 60, prod: 5, preds: [] }, item('b', 'arch', 4)] };
    const noRates = optimise(plan, pool({ civil: 2, arch: 1 }));
    eq(noRates.frontier[0].money, null, 'من غير أسعار: مفيش رقم فلوس (بس أيام أطقم موجودة)');
    eq(noRates.frontier[0].crewDays, 12 + 4, 'أيام الأطقم = مجموع (أطقم × مدة)');
    const withRates = optimise(plan, pool({ civil: 2, arch: 1 }, { costPerCrewDay: { civil: 1000, arch: 500 } }));
    eq(withRates.frontier[0].money, 2 * 6 * 1000 + 4 * 500, 'الفلوس = طقم-يوم × سعر المجموعة');
    const last = withRates.frontier[withRates.frontier.length - 1];
    ok(last.money !== null && last.extraMoney !== null && last.extraMoney > 0, 'النقطة الأسرع بتورّي زيادة بالفلوس');
    ok(last.crewDays > 0, 'أيام الأطقم الحقيقية موجودة على كل نقطة');
    ok(last.workCost > withRates.frontier[0].workCost, 'تكلفة الشغل بتزيد مع التكسير');
    // الوقت الإضافي بيقلّل أيام وجود الطقم (بيخلص أسرع)، بس بيكلّف أكتر — مش عكس
    ok(last.crewDays <= withRates.frontier[0].crewDays, 'وقت إضافي: الطقم بيقعد أيام أقل على الموقع');
}

// ---------------------------------------------------------------- ١٨) تصدير خطة الأطقم
{
    const project = { start: '2026-12-06', weekend: [5, 6], items: [{ id: 'a', code: '1', trade: 'civil', name: 'حفر', crew: 1, qty: 10, prod: 5, dur: 0, manual: 2, manualSet: true, stage: 1, unit: 'م3', pin: 0, preds: [] }] };
    const r = optimise(planFromProject(project), pool({ civil: 1 }));
    const csv = crewPlanCsv(r.constrained, project, { civil: 'أعمال مدنية' });
    const lines = csv.trim().split('\n');
    eq(lines.length, 2, 'سطر عناوين + سطر لكل بند');
    eq(lines[0].split(',').length, 9, '٩ أعمدة (فيهم العمالة)');
    ok(lines[1].includes('حفر') && lines[1].includes('أعمال مدنية'), 'البند ومجموعته في السطر');
    ok(!/[,]"[=+\-@]/.test(csv), 'مفيش خلية تبدأ بصيغة (حماية إكسل)');
}

// ---------------------------------------------------------------- ١٩) أقل خطة لتاريخ مطلوب
{
    const plan = { items: [{ id: 'a', trade: 'civil', crew: 1, dur: 10, qty: 100, prod: 10, preds: [] }] };
    const r = optimise(plan, pool({ civil: 2 }, { overtimeSteps: [0.2, 0.4] }));
    const target = planForTarget(r.frontier, 8);
    ok(target !== null && target.finish <= 8, 'الخطة المختارة بتوصل للتاريخ المطلوب');
    const cheapest = r.frontier.filter((p) => p.finish <= 8).reduce((a, b) => (a.workCost <= b.workCost ? a : b));
    eq(target && target.finish, cheapest.finish, 'وهي الأرخص بين اللي بيوصلوا');
}

// ---------------------------------------------------------------- ٢٠) عمال الطقم لكل تخصص
{
    const project = { start: '2026-12-06', weekend: [5, 6], items: [
        { id: 'a', code: '1', trade: 'civil', name: 'حفر', crew: 2, qty: 10, prod: 5, dur: 0, manual: 2, manualSet: true, stage: 1, unit: 'م3', pin: 0, preds: [] },
        { id: 'b', code: '2', trade: 'arch', name: 'دهان', crew: 2, qty: 10, prod: 5, dur: 0, manual: 2, manualSet: true, stage: 1, unit: 'م2', pin: 0, preds: [] },
    ] };
    const pool = poolFromProject(project);
    eq(JSON.stringify(pool.workersPerCrew), JSON.stringify({ civil: 4, arch: 2, plumbing: 2, electrical: 2, mech: 2 }), 'حجم الطقم لكل تخصص: مدني ٤ والباقي ٢');
    eq(pool.costPerCrewDay.civil, 4500, 'سعر يوم الطقم المدني ٤٥٠٠');
    eq(pool.costPerCrewDay.arch, 1900, 'سعر يوم طقم التشطيبات ١٩٠٠');
    const r = optimise(planFromProject(project), pool);
    const byId = new Map(r.constrained.rows.map((x) => [x.id, x]));
    eq(byId.get('a').workers, 8, 'البند المدني: ٢ طقم × ٤ = ٨ عمال');
    eq(byId.get('b').workers, 4, 'بند التشطيبات: ٢ طقم × ٢ = ٤ عمال');
    eq(r.constrained.money, 2 * 2 * 4500 + 2 * 2 * 1900, 'تكلفة الخطة = مجموع (طقم × يوم × سعر التخصص)');
    const csv = crewPlanCsv(r.constrained, project, { civil: 'أعمال مدنية', arch: 'أعمال معمارية' });
    const rowsCsv = csv.trim().split('\n').map((l) => l.split(',').map((c) => c.replace(/^"|"$/g, '')));
    const wIdx = rowsCsv[0].findIndex((h) => h.includes('العمالة'));
    const civilRow = rowsCsv.find((row) => row[2].includes('مدنية'));
    eq(Number(civilRow[wIdx]), 8, 'عمود العمالة في التصدير = أطقم × حجم الطقم');
}

console.log(`\n${fails === 0 ? 'ALL PASS' : `${fails} FAILED`}`);
process.exit(fails === 0 ? 0 : 1);
