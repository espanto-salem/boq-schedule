// REL-INTEGRITY: العلاقات لازم تبقى مترابطة في كل الشاشات بنفس المعنى.
// 1) كل علاقة شغّالة (مش suggested) بتشاور على بند حقيقي، ومفيش علاقة لبند وهمي __* مخزّنة.
// 2) بند سابقُه الوحيد مقترح معلّق (suggested) يتحسب «مش مربوط» في عدّاد القرارات —
//    لأنه مش داخل حساب الجدول، فمينفعش يبان مربوط.
// 3) بند هيتوصّل برابط مستنتج من ترتيب القسم ما يتحسبش مانع (الجانت شايفه مربوط).
// 4) تسميات الحالات صادقة: proposed شغّالة، suggested مش شغّالة.
// 5) الديمو: كل علاقة شغّالة محلولة، وعدد المحسوب = البنود + معالم مولّدة بس.
import { SAMPLE, compute, pendingDecisions, unlinkedItems, isActiveLink, autoSequence, linkStatus, linkStatusLabel, csvFor, parseBOQ } from '../src/boq.ts';
import { breakCycles, linkProjectEnds, autoAcceptRels, refineLinks, orphanReport, enforceLogic } from '../src/logic.ts';
import { mergeProjects } from '../src/merge.ts';
import { exportMspdi, exportXer } from '../src/interop.ts';

let defects = 0;
const bad = (msg) => { defects += 1; console.log('DEFECT', msg); };
const item = (id, sec, preds, extra = {}) => ({ id, code: id.toUpperCase(), name: extra.name || id, trade: 'civil', unit: 'عدد', qty: 1, crew: 1, prod: 1, stage: 1, manual: 1, manualSet: true, pin: 0, sec, preds, ...extra });
const proj = (items) => ({ start: '2026-12-06', weekend: [5, 6], items, whatIf: null });

// 2+3: عدّاد القرارات
{
    const p = { items: [
        item('a', 'قسم', []),
        item('b', 'قسم', [{ id: 'a', type: 'FS', lag: 0, status: 'suggested' }]),
        item('c', '', [{ id: 'a', type: 'FS', lag: 0, status: 'suggested' }]),
        item('d', '', [{ id: 'a', type: 'FS', lag: 0, status: 'accepted' }]),
    ] };
    const pend = pendingDecisions(p);
    // a جذر وحيد بلا قسم = مانع، b هيتوصّل مستنتج من القسم = مش مانع، c سابقُه معلّق بس = مانع، d مربوط
    if (pend.blocking !== 2) bad(`pendingDecisions blocking=${pend.blocking} expected 2 (a root + c suggested-only)`);
    if (pend.suggested !== 2) bad(`pendingDecisions suggested=${pend.suggested} expected 2`);
}
// 4: صدق التسميات
if (linkStatus({ status: 'suggested' }) === linkStatus({ status: 'proposed' })) bad('suggested and proposed share one status');
if (!/مش شغّالة/.test(linkStatusLabel({ status: 'suggested' }))) bad('suggested label does not say inactive');
if (!/شغّالة/.test(linkStatusLabel({ status: 'proposed' })) || /مش شغّالة/.test(linkStatusLabel({ status: 'proposed' }))) bad('proposed label does not say active');
// 1+5: الديمو
{
    const ids = new Set(SAMPLE.items.map((i) => i.id));
    for (const it of SAMPLE.items) for (const pr of it.preds || []) {
        if (String(pr.id).startsWith('__')) bad(`stored generated-marker pred on ${it.id}`);
        if (pr.status !== 'suggested' && !ids.has(pr.id)) bad(`dangling active pred ${it.id} -> ${pr.id}`);
        if (pr.id === it.id) bad(`self pred on ${it.id}`);
    }
    const sched = compute(SAMPLE);
    const markers = sched.items.filter((i) => String(i.id).startsWith('__')).length;
    if (sched.items.length - markers !== SAMPLE.items.length) bad(`computed ${sched.items.length} - markers ${markers} != items ${SAMPLE.items.length}`);
    // كل بند حقيقي عنده سابق شغّال أو معلّم بداية أو أول قسمه (هيتوصّل/جذر)
    const pend = pendingDecisions(SAMPLE);
    console.log(`demo: items=${SAMPLE.items.length} computed=${sched.items.length} markers=${markers} pending=${JSON.stringify(pend)}`);
}

// 6) rejected مش شغّالة في CPM ولا العدّادات ولا التصدير، وproposed شغّالة
{
    const mk = (status) => proj([
        item('a', '', [], { manual: 5 }),
        item('b', '', [{ id: 'a', type: 'FS', lag: 0, status }], { manual: 2, stage: 2 }),
    ]);
    const es = (status) => compute(mk(status)).items.find((x) => x.id === 'b').es;
    if (es('accepted') !== 5 || es('proposed') !== 5) bad('accepted/proposed link does not drive CPM');
    if (es('suggested') !== 0 || es('rejected') !== 0) bad('suggested/rejected link drives CPM');
    if (isActiveLink({ status: 'rejected' }) || !/مش شغّالة/.test(linkStatusLabel({ status: 'rejected' }))) bad('rejected label/activity wrong');
    if (!unlinkedItems(mk('rejected')).some((x) => x.id === 'b')) bad('rejected-only item not unlinked');
    const xml = exportMspdi(mk('rejected'), 'gate');
    if ((xml.match(/<PredecessorLink>/g) || []).length !== 0) bad('rejected link exported to MSPDI');
    const xer = exportXer(mk('suggested'), 'gate');
    if (xer.split('\n').some((l) => l.startsWith('%R') && l.includes('PR_'))) bad('suggested link exported to XER');
}
// 7) حلقة وهمية من suggested ما تقطعش رابط معتمد
{
    const p = proj([
        item('x', '', [{ id: 'y', type: 'FS', lag: 0, status: 'accepted', src: 'user' }], { stage: 1 }),
        item('y', '', [{ id: 'x', type: 'FS', lag: 0, status: 'suggested', src: 'kb' }], { stage: 2 }),
    ]);
    const out = breakCycles(p);
    if (!out.items.find((i) => i.id === 'x').preds.some((q) => q.id === 'y' && q.status === 'accepted')) bad('breakCycles cut accepted link for suggested cycle');
    if (compute(p).cycle) bad('compute reports cycle from suggested link');
}
// 8) نهايات المشروع: suggested-only يتوصل، والمعالم الموجودة تتحدّث لبند سايب جديد
{
    const sug = linkProjectEnds(proj([
        item('a', '', []),
        item('b', '', [{ id: 'a', type: 'FS', lag: 0, status: 'suggested' }], { stage: 2 }),
    ]));
    if (!sug.items.find((i) => i.id === 'b').preds.some((q) => q.id === '__start' && isActiveLink(q))) bad('suggested-only item not linked to project start');
    const first = linkProjectEnds(proj([item('a', '', []), item('b', '', [{ id: 'a', type: 'FS', lag: 0 }], { stage: 2 })]));
    const again = linkProjectEnds({ ...first, items: [...first.items, item('c', '', [], { stage: 9 })] });
    if (!again.items.find((i) => i.id === 'c').preds.some((q) => q.id === '__start')) bad('existing __start not updated for new loose item');
    if (!again.items.find((i) => i.id === '__finish').preds.some((q) => q.id === 'c')) bad('existing __finish not updated for new loose item');
}
// 9) الاعتماد الآلي ما يصحّيش rejected، والتسلسل التلقائي ما يمسحش قرار المهندس
{
    const acc = autoAcceptRels(proj([item('a', '', []), item('b', '', [
        { id: 'a', type: 'FS', lag: 0, status: 'suggested' },
        { id: 'a', type: 'SS', lag: 0, status: 'rejected' },
    ], { stage: 2 })]));
    const preds = acc.project.items[1].preds;
    if (preds.find((q) => q.type === 'SS').status !== 'rejected') bad('autoAccept resurrected rejected link');
    const seq = autoSequence(proj([
        item('a', '', [], { name: 'حفر الأساسات', stage: 1 }),
        item('b', '', [{ id: 'a', type: 'SS', lag: 9, src: 'user', status: 'accepted', reason: 'قرار المهندس' }], { name: 'خرسانة عادية للقواعد', stage: 2 }),
    ]));
    if (!seq.items.find((i) => i.id === 'b').preds.some((q) => q.id === 'a' && q.type === 'SS' && q.lag === 9 && q.src === 'user')) bad('autoSequence wiped user link');
}
// 10) هوية العلاقة = سابق+نوع: SS+FF يفضلوا، والشغّالة تكسب المعلّقة لنفس الهوية
{
    const dual = refineLinks(proj([item('a', '', []), item('b', '', [
        { id: 'a', type: 'SS', lag: 2, status: 'accepted' },
        { id: 'a', type: 'FF', lag: 0, status: 'accepted' },
    ], { stage: 2 })]));
    if (dual.items[1].preds.length !== 2) bad('dedupe dropped dual SS+FF links');
    const sugFirst = refineLinks(proj([item('a', '', []), item('b', '', [
        { id: 'a', type: 'FS', lag: 0, status: 'suggested' },
        { id: 'a', type: 'FS', lag: 3, status: 'accepted', src: 'user' },
    ], { stage: 2 })]));
    const kept = sugFirst.items[1].preds.filter((q) => q.id === 'a' && q.type === 'FS');
    if (kept.length !== 1 || kept[0].status !== 'accepted' || kept[0].lag !== 3) bad('dedupe kept suggested over accepted');
}
// 11) صف التعديل السعري ما يلوّثش السماحية الحرة، واليتيم بسابق معلّق يظهر
{
    const p = proj([
        item('a', '', [], { manual: 5 }),
        item('adj', '', [{ id: 'a', type: 'FS', lag: 0 }], { name: 'علاوة على البند السابق', manual: 1 }),
        item('d', '', [], { name: 'بند طويل', manual: 20 }),
        item('b', '', [{ id: 'a', type: 'FS', lag: 0 }, { id: 'd', type: 'FS', lag: 0 }], { manual: 2, stage: 2 }),
    ]);
    const withAdj = compute(p).items.find((x) => x.id === 'a');
    const withoutAdj = compute(proj(p.items.filter((x) => x.id !== 'adj'))).items.find((x) => x.id === 'a');
    if (withAdj.ff !== withoutAdj.ff) bad(`adjustment successor polluted free float ${withAdj.ff} != ${withoutAdj.ff}`);
    const orphan = orphanReport(proj([
        item('a', '', [], { stage: 1 }),
        item('b', '', [{ id: 'a', type: 'FS', lag: 0, status: 'suggested' }], { stage: 3 }),
    ]));
    if (!orphan.noPred.some((x) => x.id === 'b')) bad('orphanReport hides suggested-only item');
}


// 12) دفعة 2: enforceLogic ما يمسحش رابط مهندس مخالف، يعلّمه override
{
    const p = proj([
        item('a', '', [], { name: 'دهانات بلاستيك', stage: 11 }),
        item('b', '', [{ id: 'a', type: 'FS', lag: 0, src: 'user', status: 'accepted' }], { name: 'محارة داخلية', stage: 9 }),
    ]);
    const out = enforceLogic(p).project;
    const kept = out.items.find((i) => i.id === 'b').preds.find((q) => q.id === 'a');
    if (!kept) bad('enforceLogic deleted engineer link');
    else if (!kept.override) bad('enforceLogic did not flag engineer override');
}
// 13) الاعتماد الآلي ما يعتمدش suggested
{
    const acc = autoAcceptRels(proj([item('a', '', []), item('b', '', [
        { id: 'a', type: 'FS', lag: 0, status: 'suggested', src: 'kb' },
        { id: 'a', type: 'SS', lag: 0, status: 'proposed', src: 'rules' },
    ], { stage: 2 })]));
    const preds = acc.project.items[1].preds;
    if (preds.find((q) => q.type === 'FS').status !== 'suggested') bad('autoAccept approved suggested link');
    if (preds.find((q) => q.type === 'SS').status !== 'accepted') bad('autoAccept did not approve proposed link');
}
// 14) مستنتج مرفوض ما يرجعش، ومش بيتصدر
{
    const p = proj([
        item('a', 'قسم', [], { code: 'A-1' }),
        item('b', 'قسم', [], { code: 'B-1', stage: 2, inferredRejected: ['a'] }),
    ]);
    const sch = compute(p);
    if (sch.inferredLinkIds.includes('b')) bad('rejected inferred link re-inferred');
    if (!unlinkedItems(p).some((x) => x.id === 'b')) bad('rejected-inferred item not counted unlinked');
    const p2 = proj([item('a', 'قسم', [], { code: 'A-1' }), item('b', 'قسم', [], { code: 'B-1', stage: 2 })]);
    const xml = exportMspdi(p2, 'gate');
    if ((xml.match(/<PredecessorLink>/g) || []).length !== 0) bad('unpinned inferred link exported');
}
// 15) CSV نوع وفارق من الرابط
{
    const p = proj([item('a', '', [], { code: 'A-1', manual: 5 }), item('b', '', [{ id: 'a', type: 'SS', lag: 3, status: 'accepted' }], { code: 'B-1', stage: 2 })]);
    const csv = csvFor(compute(p), p);
    if (!csv.includes('SS+3')) bad('csv lost link type/lag');
    if (csv.includes('undefined')) bad('csv contains undefined');
}
// 16) دمج سحابي: شاهد حذف + دمج روابط
{
    const base = proj([item('a', '', []), item('b', '', [], { stage: 2 }), item('c', '', [], { stage: 3 })]);
    const mine = { ...base, deletedIds: ['c'], items: [base.items[0], { ...base.items[1], preds: [{ id: 'a', type: 'FS', lag: 0, status: 'accepted' }] }] };
    const theirs = { ...base, items: [base.items[0], { ...base.items[1], name: 'b2', preds: [{ id: 'a', type: 'SS', lag: 2, status: 'accepted' }] }, base.items[2]] };
    const merged = mergeProjects(mine, theirs, base).project;
    if (merged.items.some((i) => i.id === 'c')) bad('deleted item resurrected in merge');
    const bPreds = merged.items.find((i) => i.id === 'b').preds;
    if (!(bPreds.some((q) => q.type === 'FS') && bPreds.some((q) => q.type === 'SS'))) bad('link-level merge lost a link');
}
// 17) عمود سوابق في الاستيراد النصي/إكسل
{
    const parsed = parseBOQ('حفر\t100\tم3\t#code=A-1\nخرسانة\t50\tم3\t#code=B-1\t#preds=A-1 FS+2');
    const b = parsed.items.find((i) => i.code === 'B-1');
    const a = parsed.items.find((i) => i.code === 'A-1');
    if (!b || !a || !b.preds.some((q) => q.id === a.id && q.type === 'FS' && q.lag === 2)) bad('predecessors column not imported');
}
// 18) دورة صريحة في الحساب
{
    const p = proj([
        item('a', '', [{ id: 'b', type: 'FS', lag: 0, status: 'accepted' }]),
        item('b', '', [{ id: 'a', type: 'FS', lag: 0, status: 'accepted' }], { stage: 2 }),
    ]);
    const sch = compute(p);
    if (!sch.cycle || sch.cycleIds.length !== 2) bad('cycle not explicit in compute');
}
// 19) عدّاد يتيم موحد مع unlinkedItems
{
    const p = proj([
        item('a', 'قسم', [], { name: 'حفر الأساسات', stage: 1 }),
        item('b', 'قسم', [], { name: 'خرسانة عادية', stage: 2 }),
        item('c', '', [], { name: 'دهانات', stage: 11 }),
    ]);
    const orph = orphanReport(p).noPred.map((i) => i.id);
    if (orph.includes('b')) bad('orphanReport counts section-inferred item');
    if (!orph.includes('c')) bad('orphanReport misses unlinked item');
}

console.log(`REL-INTEGRITY defects: ${defects}`);
process.exit(defects ? 1 : 0);
