declare const __BUILD__: string;
import { crossSectionProposals, kbProposals, primeKb, sequenceWithKbAdded } from './linkkb';
import { packLib, unpackLib } from './pack';
import { hashFp, readSchedCache, writeSchedCache } from './schedcache';
import { Recognition } from './Recognition';
import { loadLearned } from './learn';
import { durText, itemDurLabel, arBand, arRel, arProj, arVal, arRow, arNoun, itemStart, itemFinish, itemLateStart, itemLateFinish, arDay, durSplit, durNote, pendingDecisions } from './boq';
import { applyCalDates, calView, applyView } from './calplan';
import { humanCode } from './human';
const Dashboard = lazy(() => import('./Dashboard'));
const Home = lazy(() => import('./Home'));
import Search from './Search';
import Deadline from './Deadline';
import { Advisor } from './Advisor';
import { enforceLogic, noSuccessor, elementOf, kindOf, applyCuring, DEFAULT_CURING, orphanReport, strictStage, auditLinks, finalizeFreshProject, relationDefects, type LinkIssue } from './logic';
import { EG_HOLIDAYS, HOLIDAY_COVERAGE, activeHolidayEntries, defaultPack, effectiveHolidays, packIsOn } from './egHolidays';
import React, { Suspense, lazy, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
// M-1: شاشة «سلاحك السري» هي الأثقل ومش أول شاشة — بتتحمّل عند الطلب
const Assistant = lazy(() => import('./Assistant').then((m) => ({ default: m.Assistant })));
import { aiAuditRelations, aiEstimateAll, aiEstimatePrices, aiFixLinks } from './ai';
import { readXlsxSheets, autoImport, validateImport, SUPPORTED_COLS } from './xlsx';
import { ABSURD_DAYS_PER_ITEM, scheduleQuality, approvalState } from './quality';
import { sessionLostNotice } from './authmsg';
import { clearVersions, loadVersions, orphanVersionIds, pushVersion, restoreVersion, sweepVersions, versionBytes, versionPlan, versionsKey, writeVersions } from './versions';
import { mergeProjects } from './merge';
import { applyWeekend } from './weekend';
import { fileBase } from './filename';
import { compareBaseline, freezeBaseline } from './baseline';
import type { SheetData } from './xlsx';
import { ImportMapDialog } from './ImportMap';
import { Callout, Caption, Closing, CopyButton, Group, Paragraph, useLocalState, useSessionState, DNum, AiBar, markDeleted, unmarkDeleted, DELETED_KEY } from './ui';
import { RelEditor } from './RelEditor';
import { createPortal } from 'react-dom';
import { exportPdf, exportXlsx, preloadExportChunks, PrintPages, SECTIONS, type SectionId } from './exporter';
import { exportScreenPdf } from './screenpdf';
import { isChunkError, newerVersionLive, dynImport } from './dynload';
import {
    autoSequence, setHolidays, linkOrphans, rulesEstimate, compute, csvFor, dateFor, DEFAULT_PROD_BY_UNIT, durationOf, emptyProject, fmtFull, fmtShort, fmtISO, fmtDate, fmtMonth, guessStage, guessTrade, RULES_VERSION,
    jsonFor, proposeGapClosure, automaticLinkNote, linkStatusLabel, linkSourceLabel, isAdjustmentName, LINK_LABEL, NORMS, parseBOQ, SAMPLE, DEMO_SEED, TRADE_LABEL, TRADE_ORDER, TRADE_SHORT, TERM_TIP, UNITS, weekendLabel, workIndexFor, wouldCycle, findCyclePath, reachesPred, linkTargets, uniqueCodes, normFor,
    type Computed, type Item, type LinkType, type Pred, type Project,
} from './boq';
import { analyse, costOf, itemPlanned, itemStatus, money, todayISO, tsvFor, workersOf, crewSizeOf, splitOf, splitTotals } from './analysis';
import { BarChart, SCurve, type Tick } from './Charts';
import { applyLib, findEntry, libKey, upsertEntry, withGlobal, type LibEntry as ProdEntry } from './prodlib';
import { GLOBAL_PROD } from './globalseed';
import type { Remote, Role, User } from './cloud';
import { ADMIN_UID } from './cloudids';
const AdminPanel = lazy(() => import('./AdminPanel').then((m) => ({ default: m.AdminPanel })));
import { applySectionMerge, cleanProjectName, exportMspdi, exportXer, importProjectFile, sectionMergePlan, validateExport, xerBytes, xerTextFromBytes } from './interop';
import { saneRate, saneProd, illogicalLink, prodBounds, suggestProd, suggestRate, suggestCrew } from './sanity';
import { Gantt } from './Gantt';
import { GanttMobile } from './GanttMobile';
import { KbPanel } from './KbPanel';
import { SectorTemplates } from './SectorTemplates';
import { projectFromTemplate, type TemplateLike } from './templateApply';
import { ReviewPanel } from './Review';
import { AI_NO_CONSENT_MSG, aiConsent, ensureAiConsent, setAiConsent } from './ai';
import { ask as askModal, registerAskHost } from './ask';
import { CapacityPanel, CashTerms, EvmPanel, DelayLog, SugBtn } from './Extras';
import { Optimiser } from './Optimiser';
import { Network } from './Network';
import { DepsEditor } from './Deps';
import { LinkPanel } from './LinkPanel';
import { Proposals } from './Proposals';
import { PRICE_MONTHLY_TXT, PRICE_YEARLY_TXT, PRICE_SAVE, TRIAL_TXT, waUrl, waPlanUrl, PLAN_BTN, PLAN_TXT, PLAN_LABEL, premiumDoc, premiumDaysLeft, premiumActive } from './pricing';
import { trialState, trialLeftTxt, type TrialState } from './trial';
import { shortLabelOf } from './shortlabel';
import logoFull from './assets/logo-full-light.svg';
import logoFullDark from './assets/logo-full-dark.svg';
import lpGantt from './assets/lp-gantt.webp';
import lpTrack from './assets/lp-track.webp';
import lpCost from './assets/lp-cost.webp';
import lpMGantt from './assets/lp-m-gantt.webp';
import lpMCost from './assets/lp-m-cost.webp';
import lpMTrack from './assets/lp-m-track.webp';
import logoIcon from './assets/logo-mark-light.svg';
import logoIconDark from './assets/logo-mark-dark.svg';
import type { AiFeature, AiUsage } from './Assistant';
import { AI_TAB_LABEL } from './labels';
import { ColDrag, ItemPick } from './ui';
import { PriceSuggest, PriceDbPanel, BulkPricing, loadDb, saveDb, mergeIntoDb, dbEmpty } from './PriceDb';

// أيقونات حالات الحفظ: جهاز = محلي بس، سحابة عليها صح = متزامن، وسبينر أثناء الحفظ
const IcoDevice = () => (<svg className="boq-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="7" y="2" width="10" height="20" rx="2" /><line x1="11" y1="18" x2="13" y2="18" /></svg>);
const IcoCloud = () => (<svg className="boq-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z" /><polyline points="9 14.5 11.5 17 15.5 12.5" /></svg>);
const Spin = () => <span className="boq-spin" aria-hidden="true" />;
// أيقونات القائمة الجانبية وشريط التبويب: SVG موحّد بدل الرموز النصية
// أسماء قيود بريمافيرا بالعربي زي ما بتظهر في تفاصيل البند
const CSTR_AR: Record<string, string> = {
    CS_MSO: 'يبدأ في', CS_MSOA: 'يبدأ في موعد لا يسبقه', CS_MSOB: 'يبدأ في موعد لا يسبقه',
    CS_MFO: 'ينتهي في', CS_MEOB: 'ينتهي في موعد أقصاه', CS_SNLT: 'يبدأ في موعد أقصاه',
    CS_FNLT: 'ينتهي في موعد أقصاه', CS_ALAP: 'أبعد وقت ممكن', CS_MANDSTART: 'بداية إلزامية',
};
const CSTR_SOFT = /^CS_(SNLT|FNLT)$/;

const NAV_PATHS: Record<string, React.ReactNode> = {
    home: <><path d="M3 10.6 12 3l9 7.6" /><path d="M5.5 9.6V21h13V9.6" /><path d="M9.6 21v-6h4.8v6" /></>,
    items: <><line x1="8" y1="6" x2="21" y2="6" /><line x1="8" y1="12" x2="21" y2="12" /><line x1="8" y1="18" x2="21" y2="18" /><line x1="3" y1="6" x2="3.01" y2="6" /><line x1="3" y1="12" x2="3.01" y2="12" /><line x1="3" y1="18" x2="3.01" y2="18" /></>,
    cost: <><circle cx="12" cy="12" r="9" /><path d="M14.8 9.2c-.5-.9-1.5-1.4-2.8-1.4-1.7 0-3 .9-3 2.4 0 3.1 6 1.7 6 4.5 0 1.5-1.3 2.5-3 2.5-1.3 0-2.3-.5-2.8-1.4M12 6v1.8M12 16.2V18" /></>,
    prod: <><polyline points="22 7 13.5 15.5 8.5 10.5 2 17" /><polyline points="16 7 22 7 22 13" /></>,
    schedule: <><rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /></>,
    progress: <><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" /></>,
    analysis: <><line x1="12" y1="20" x2="12" y2="10" /><line x1="18" y1="20" x2="18" y2="4" /><line x1="6" y1="20" x2="6" y2="16" /></>,
    ai: <><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z" /><path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9z" /></>,
    settings: <><line x1="4" y1="6" x2="20" y2="6" /><circle cx="9" cy="6" r="2" /><line x1="4" y1="12" x2="20" y2="12" /><circle cx="15" cy="12" r="2" /><line x1="4" y1="18" x2="20" y2="18" /><circle cx="7" cy="18" r="2" /></>,
    admin: <><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /></>,
};
const NavIco = ({ k }: { k: string }) => (<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ width: 18, height: 18, display: 'block' }}>{NAV_PATHS[k] || NAV_PATHS.items}</svg>);
const IcoDownload = () => (<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ width: 16, height: 16, display: 'block' }}><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></svg>);

// 4 مظاهر بأسماء مختلفة فعلًا (كان في 7 وفيهم تكرار: فاتح/فاتح عصري، غامق/داكن احترافي)
const THEMES: { id: string; label: string }[] = [
    { id: 'midnight', label: 'ليلي' }, { id: 'light', label: 'فاتح' }, { id: 'dark', label: 'داكن' }, { id: 'blue', label: 'أزرق' }, { id: 'earth', label: 'ترابي' },
];
// مظاهر قديمة اتشالت: بنحوّلها لأقرب مظهر موجود عشان اللي محفوظ عنده واحد منهم ما يتلخبطش
const THEME_ALIAS: Record<string, string> = { onyx: 'dark', dark2: 'dark', nord: 'light', eng: 'blue' };
// آخر مظهر فاتح (فاتح/أزرق/ترابي) عشان زرار الهيدر يرجّعك له بدل ما يرميك على «فاتح»
let lastLightTheme = 'light';

function parseISO(value: string): Date {
    const parts = value.split('-').map(Number);
    return new Date(Date.UTC(parts[0] || 2026, (parts[1] || 1) - 1, parts[2] || 1));
}

function uid(): string {
    return `i${Math.random().toString(36).slice(2, 7)}`;
}

export function parseNum(value: string): number | null {
    const t = String(value).replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x660)).replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x6F0)).replace(/\u066B/g, '.').replace(/\u066C/g, '').replace(/,/g, '.').trim();
    if (!/^-?\d*\.?\d+$/.test(t)) return null;
    return Number(t);
}
function num(value: string): number {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
}

function withLinks(project: Project, itemId: string): Project {
    const target = project.items.find((item) => item.id === itemId);
    if (!target) return project;
    const stages = Array.from(new Set(project.items.map((item) => item.stage))).sort((a, b) => a - b);
    const position = stages.indexOf(target.stage);
    const earlier = position > 0 ? stages[position - 1] : null;
    const preds = earlier === null
        ? []
        : project.items
            .filter((item) => item.stage === earlier && item.id !== itemId)
            .map((item) => ({ id: item.id, type: 'FS' as LinkType, lag: 0 }));
    return { ...project, items: project.items.map((item) => (item.id === itemId ? { ...item, preds } : item)) };
}

function normalize(project: Project | null, onClamp?: (notes: string[]) => void, enforce = false): Project | null {
    if (!project || !Array.isArray(project.items)) return null;
    const notes: string[] = [];
    // قرار: التطبيق بيقترح والمستخدم بيقرر — قيمة محفوظة ممنوع تتغير بصمت.
    // خارج المدى => بتتسجل في sanityFlags وتفضل زي ما هي؛ التصحيح بيحصل بزر صريح (enforce=true).
    const flags: { label: string; value: number; lo: number; hi: number; used?: number }[] = [];
    const clampN = (raw: unknown, lo: number, hi: number, fb: number, label = ''): number => {
        const said0 = Number(raw);
        const orig = said0 || fb;
        if (!enforce) {
            if (Number.isFinite(said0) && (said0 < lo || said0 > hi || said0 !== orig)) flags.push({ label: label || 'قيمة', value: said0, lo, hi, ...(said0 !== orig ? { used: orig } : {}) });
            return orig;
        }
        const n = Math.min(hi, Math.max(lo, orig));
        const said = raw === undefined || raw === null || raw === '' ? String(n) : String(raw);
        if (n !== orig || String(n) !== said) notes.push(`${label || 'قيمة'}: «${said}» ← ${n}`);
        return n;
    };
    const out = {
        // المرجع بيتخزن زي ما هو (من غير تعشيش) — normalize بيرجع يبني المشروع من قائمة حقول ثابتة
        baseRef: project.baseRef && project.baseRef.base && Array.isArray(project.baseRef.base.items)
            ? { key: project.baseRef.key ?? null, base: { ...project.baseRef.base, baseRef: null } }
            : undefined,
        start: /^\d{4}-\d{2}-\d{2}$/.test(project.start || '') ? project.start : SAMPLE.start,
        weekend: Array.isArray(project.weekend) ? project.weekend : [5, 6],
        whatIf: project.whatIf || null,
        // بنحتفظ بأي بصمة ديمو قديمة عشان نعرف نرقّيها؛ مش بنرميها لو مختلفة عن الحالية
        demoSeed: typeof project.demoSeed === 'string' && project.demoSeed ? project.demoSeed : undefined,
        rulesV: clampN(project.rulesV, 0, 999, 0),
        holidays: Array.isArray(project.holidays) ? project.holidays : [],
        // تقاويم المشروع المستوردة من بريمافيرا: normalize كان بيرميها فالحساب كان بيرجع لتقويم واحد
        calendars: Array.isArray(project.calendars) && project.calendars.length
            ? project.calendars.map((c) => ({ id: String(c.id || ''), name: c.name || '', weekend: Array.isArray(c.weekend) ? c.weekend : [], holidays: Array.isArray(c.holidays) ? c.holidays : [], hoursPerDay: Number(c.hoursPerDay) || 8, ...(c.hrs && typeof c.hrs === 'object' ? { hrs: c.hrs } : {}) }))
            : undefined,
        ...(project.lagCal === 'pred' || project.lagCal === '24h' ? { lagCal: project.lagCal } : {}),
        holidayPack: project.holidayPack && typeof project.holidayPack === 'object' ? { on: !!project.holidayPack.on, off: Array.isArray(project.holidayPack.off) ? project.holidayPack.off : [], opt: Array.isArray(project.holidayPack.opt) ? project.holidayPack.opt : [] } : undefined,
        statusDate: project.statusDate || '',
        crewRates: project.crewRates && typeof project.crewRates === 'object' ? Object.fromEntries(Object.entries(project.crewRates).filter(([, v]) => typeof v === 'number' && Number.isFinite(v) && v >= 0).map(([k, v]) => [k, Math.round(Number(v))])) : undefined,
        crewSizes: project.crewSizes && typeof project.crewSizes === 'object' ? Object.fromEntries(Object.entries(project.crewSizes).filter(([, v]) => typeof v === 'number' && Number.isFinite(v) && v >= 1).map(([k, v]) => [k, Math.min(50, Math.round(Number(v)))])) : undefined,
        deadline: project.deadline || '',
        client: project.client || '',
        location: project.location || '',
        ratesDate: project.ratesDate || '',
        name: project.name,
        capacity: clampN(project.capacity, 0, 10000, 0),
        curing: project.curing === undefined || project.curing === null ? undefined : clampN(project.curing, 0, 365, 0),
        cash: project.cash ? { advance: clampN(project.cash.advance, 0, 100, 0), retention: clampN(project.cash.retention, 0, 100, 0), tax: clampN(project.cash.tax, 0, 100, 0), payDays: clampN(project.cash.payDays, 0, 365, 30), ...(Array.isArray(project.cash.set) ? { set: project.cash.set.filter((k) => typeof k === 'string') } : {}) } : project.cash,
        delays: Array.isArray(project.delays) ? project.delays.map((d) => ({ ...d, days: clampN(d.days, 0, 3650, 0) })) : project.delays,
        // حقول ملك المستخدم: normalize كان بيبني المشروع من قايمة حقول ثابتة ويرمي دي،
        // فكان أي تحميل أو فتح من السحابة بيمسح خط الأساس وسجل الاعتماد وجاهزية التنفيذ وسجل التغييرات
        feedback: Array.isArray(project.feedback) ? project.feedback : undefined,
        baselinePlan: project.baselinePlan && typeof project.baselinePlan === 'object' && project.baselinePlan.items && typeof project.baselinePlan.items === 'object' ? project.baselinePlan : undefined,
        log: Array.isArray(project.log) ? project.log : undefined,
        approval: project.approval && typeof project.approval === 'object' && typeof project.approval.at === 'string' ? { at: project.approval.at, score: clampN(project.approval.score, 0, 100, 0), by: String(project.approval.by || '').slice(0, 80), ...(project.approval.reason ? { reason: String(project.approval.reason).slice(0, 400) } : {}), ...(project.approval.delayPlan ? { delayPlan: String(project.approval.delayPlan).slice(0, 400) } : {}) } : undefined,
        importedAsIs: project.importedAsIs === true ? true : undefined,
        readiness: project.readiness && typeof project.readiness === 'object' ? project.readiness : undefined,
        auditStamp: typeof project.auditStamp === 'string' ? project.auditStamp : undefined,
        items: project.items.map((raw, rawIdx) => {
            // ملفات قديمة من غير أطقم/إنتاجية: ما نملاش بقيم افتراضية تنفّخ المدد
            const item: Item = { ...raw };
            if (typeof item.id !== 'string' || !item.id) item.id = `fix${rawIdx}`;
            if (typeof item.name !== 'string' || !item.name.trim()) item.name = `بند من غير اسم ${rawIdx + 1}`;
            const legacy = raw as unknown as Record<string, unknown>;
            if (!(Number(item.prod) > 0) || !(Number(item.crew) > 0)) {
                const stored = Number(legacy.dur ?? legacy.days ?? legacy.duration);
                const norm = normFor(String(item.name || ""));
                if (!(item.manual > 0) && Number.isFinite(stored) && stored > 0) item.manual = Math.round(stored);
                else if (norm) { item.prod = Number(item.prod) > 0 ? item.prod : norm.prod; item.crew = Number(item.crew) > 0 ? item.crew : norm.crew; }
                else if (!(item.manual > 0) && Number(item.qty) > 0) { item.crew = Number(item.crew) > 0 ? item.crew : 1; item.prod = Math.max(Number(item.qty) / 10, 0.0001); }
            }
            return item;
        }).map((item) => ({
            ...item,
            code: item.code || '',
            pin: clampN(item.pin, 0, 20000, 0, `بداية مثبتة «${String(item.name || '').slice(0, 24)}»`),
            manual: clampN(item.manual, 0, 3650, 0, `مدة يدوية «${String(item.name || '').slice(0, 24)}»`),
            qty: clampN(item.qty, 0, 1e7, 0, `كمية «${String(item.name || '').slice(0, 24)}»`),
            rate: clampN(item.rate, 0, 1e9, 0, `سعر «${String(item.name || '').slice(0, 24)}»`),
            crew: clampN(item.crew, 1, 500, 1, `طقم «${String(item.name || '').slice(0, 24)}»`),
            prod: clampN(item.prod, 0.0001, 1e6, 20, `إنتاجية «${String(item.name || '').slice(0, 24)}»`),
            preds: Array.isArray(item.preds) ? item.preds.map((q) => ({ ...q, lag: clampN(q.lag, -3650, 3650, 0, `تأخير علاقة «${String(item.name || '').slice(0, 24)}»`) })) : [],
        })),
        ...(flags.length ? { sanityFlags: flags } : {}),
    };
    // معرفات مكررة (ملف تالف) بتكسر الروابط والجداول — بنفردها بصمت
    {
        const seen = new Set<string>();
        out.items = out.items.map((item, i) => {
            if (!seen.has(item.id)) { seen.add(item.id); return item; }
            let nid = `${item.id}-${i}`;
            while (seen.has(nid)) nid += 'x';
            seen.add(nid);
            notes.push(`بند «${String(item.name || '').slice(0, 24)}» كان له نفس معرف بند تاني فاتميّز`);
            return { ...item, id: nid };
        });
    }
    // روابط سابقة مستحيلة (لبند مش موجود أو للبند نفسه) بتتشال — وبنقول ده صريح
    const ids = new Set(out.items.map((item) => item.id));
    out.items = out.items.map((item) => {
        const kept = (item.preds || []).filter((q) => {
            if (q.id === item.id) { notes.push(`رابط «${String(item.name || '').slice(0, 24)}» كان بيربط البند بنفسه فاتشال`); return false; }
            if (!ids.has(q.id)) { notes.push(`رابط «${String(item.name || '').slice(0, 24)}» كان لبند مش موجود فاتشال`); return false; }
            return true;
        });
        return kept.length === (item.preds || []).length ? item : { ...item, preds: kept };
    });
    if ((notes.length || flags.length) && onClamp) onClamp(notes);
    return out;
}

function NumberField(props: { label: string; value: number; onChange: (value: number) => void; step?: number; hint?: string; max?: number; badge?: { text: string; est: boolean; tip?: string }; suggest?: () => { value: number; basis: string; conf?: string; range?: string } | null }) {
    const [sg, setSg] = useState<{ value: number; basis: string } | null | 'none'>(null);
    return <label className="boq-field">
        <span>{props.label}{props.badge ? <i className={`boq-badge${props.badge.est ? ' is-est' : ''}`} title={props.badge.tip}>{props.badge.text}</i> : null}{props.suggest ? <button type="button" className="boq-ai" onClick={(e) => { e.preventDefault(); setSg(props.suggest!() || 'none'); }}>اقتراح تلقائي</button> : null}</span>
        <DNum inputMode="decimal" step={props.step || 1} min={0} max={props.max} value={props.value} onCommit={props.onChange} />
        {props.hint ? <em>{props.hint}</em> : null}
        {sg === 'none' ? <em className="boq-sug">مفيش أساس كافي لاقتراح قيمة هنا.</em> : sg ? <em className="boq-sug">المقترح: <b>{sg.value}</b>. الأساس: {sg.basis}.{sg.range ? ` النطاق المقبول: ${sg.range}.` : ''}{sg.conf ? ` الثقة: ${sg.conf}.` : ''} <button type="button" className="boq-linkbtn" onClick={(e) => { e.preventDefault(); props.onChange(sg.value); setSg(null); }}>طبّق</button> <button type="button" className="boq-linkbtn" onClick={(e) => { e.preventDefault(); setSg(null); }}>تجاهل</button></em> : null}
    </label>;
}

function isoToDmy(iso: string): string { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); return m ? `${m[3]}/${m[2]}/${m[1]}` : ''; }
function dmyToIso(text: string): string | null {
    const m = /^\s*(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})\s*$/.exec(text);
    if (!m) return null;
    const d = Number(m[1]); const mo = Number(m[2]); const y = Number(m[3]);
    const dt = new Date(Date.UTC(y, mo - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d || y < 2000 || y > 2100) return null;
    return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}
const AR_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const AR_DOW = ['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س'];
function CalPop(props: { value: string; min?: string; onPick: (iso: string) => void; onClose: () => void }) {
    const base = props.value ? new Date(props.value + 'T00:00:00Z') : new Date();
    const [ym, setYm] = useState({ y: base.getUTCFullYear(), m: base.getUTCMonth() });
    const shift = (n: number) => { const d = new Date(Date.UTC(ym.y, ym.m + n, 1)); setYm({ y: d.getUTCFullYear(), m: d.getUTCMonth() }); };
    const firstDow = new Date(Date.UTC(ym.y, ym.m, 1)).getUTCDay();
    const days = new Date(Date.UTC(ym.y, ym.m + 1, 0)).getUTCDate();
    const cells: (number | null)[] = [];
    for (let i = 0; i < firstDow; i++) cells.push(null);
    for (let d = 1; d <= days; d++) cells.push(d);
    const isoOf = (d: number) => `${ym.y}-${String(ym.m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    return <span className="boq-cal-pop" role="dialog" aria-label="تقويم اختيار التاريخ">
        <span className="boq-cal-head">
            <button type="button" aria-label="الشهر السابق" onClick={() => shift(-1)}>‹</button>
            <b>{AR_MONTHS[ym.m]} {ym.y}</b>
            <button type="button" aria-label="الشهر التالي" onClick={() => shift(1)}>›</button>
        </span>
        <span className="boq-cal-grid">
            {AR_DOW.map((d) => <i key={d}>{d}</i>)}
            {cells.map((d, i) => d === null
                ? <span key={`e${i}`} />
                : <button key={d} type="button" className={`boq-cal-day${props.value === isoOf(d) ? ' is-on' : ''}${props.min && isoOf(d) < props.min ? ' is-off' : ''}`} disabled={!!props.min && isoOf(d) < props.min} onClick={() => { props.onPick(isoOf(d)); props.onClose(); }}>{d}</button>)}
        </span>
        <span className="boq-cal-foot">
            <button type="button" className="boq-linkbtn" onClick={() => { const t = new Date(); const iso = `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}-${String(t.getUTCDate()).padStart(2, '0')}`; props.onPick(iso); props.onClose(); }}>اليوم</button>
            <button type="button" className="boq-linkbtn" onClick={props.onClose}>إلغاء</button>
        </span>
    </span>;
}
export function DateField(props: { value: string; onChange: (iso: string) => void; min?: string; label: string }) {
    const [text, setText] = useState(isoToDmy(props.value));
    const [bad, setBad] = useState(false);
    const [open, setOpen] = useState(false);
    useEffect(() => { setText(isoToDmy(props.value)); setBad(false); }, [props.value]);
    const commit = (t: string) => { if (!t.trim()) { setBad(false); props.onChange(''); return; } const iso = dmyToIso(t); if (iso) { setBad(false); props.onChange(iso); } else setBad(true); };
    return <span className="boq-datef">
        <input type="text" inputMode="numeric" dir="ltr" className={bad ? 'is-bad' : ''} placeholder="15/03/2027" value={text} aria-label={props.label} onChange={(e) => { setText(e.target.value); const iso = dmyToIso(e.target.value); if (iso) { setBad(false); props.onChange(iso); } }} onBlur={(e) => commit(e.target.value)} />
        <button type="button" className="boq-cal-btn" aria-label={props.label + ' — فتح التقويم'} aria-expanded={open} onClick={() => setOpen(!open)}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /></svg>
        </button>
        {open ? <><span className="boq-cal-back" onClick={() => setOpen(false)} /><CalPop value={props.value} min={props.min} onPick={(iso) => props.onChange(iso)} onClose={() => setOpen(false)} /></> : null}
        {bad ? <small className="boq-bad">التاريخ غلط. اكتبه بالشكل يوم/شهر/سنة، مثلاً 15/03/2027.</small> : null}
    </span>;
}

const KPI_ICO: Record<string, React.ReactNode> = {
    dur: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    end: <><path d="M4 21V4" /><path d="M4 4h13l-2 4 2 4H4" /></>,
    crit: <><path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" /></>,
    cost: <><circle cx="12" cy="12" r="9" /><path d="M14.8 9.2c-.5-.9-1.5-1.4-2.8-1.4-1.7 0-3 .9-3 2.4 0 3.1 6 1.7 6 4.5 0 1.5-1.3 2.5-3 2.5-1.3 0-2.3-.5-2.8-1.4M12 6v1.8M12 16.2V18" /></>,
};

function Kpi(props: { label: string; value: string; note: string; tone?: 'critical' | 'plain'; main?: boolean; icon?: string; action?: React.ReactNode; flag?: string }) {
    const vref = useRef<HTMLElement | null>(null);
    // الرقم لازم يظهر كامل: لو أعرض من الكارت، نصغّر الخط لحد ما يتساع (مش بنقص أرقام أبدًا)
    useLayoutEffect(() => {
        const el = vref.current; if (!el) return;
        const fit = () => {
            el.style.fontSize = ''; el.style.whiteSpace = 'nowrap';
            const box = el.parentElement ? el.parentElement.clientWidth : el.clientWidth;
            let size = parseFloat(getComputedStyle(el).fontSize) || 22; let guard = 0;
            while (el.scrollWidth > box + 0.5 && size > 11 && guard++ < 30) { size -= 1; el.style.fontSize = `${size}px`; }
        };
        fit();
        const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(fit) : null;
        if (ro && el.parentElement) ro.observe(el.parentElement);
        return () => { if (ro) ro.disconnect(); };
    }, [props.value]);
    return <div className={`boq-kpi${props.tone === 'critical' ? ' is-critical' : ''}${props.main ? ' is-main' : ''}`}>
        {props.icon ? <span className="boq-kpi-ico" aria-hidden><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{KPI_ICO[props.icon]}</svg></span> : null}
        <div className="boq-kpi-body">
            <span className="boq-kpi-label">{props.label}</span>
            <strong className="boq-kpi-value" ref={vref}>{props.value}{props.flag ? <i className="boq-kpi-flag">{props.flag}</i> : null}</strong>
            <span className="boq-kpi-note">{props.note}</span>{props.action ? <span className="boq-kpi-act">{props.action}</span> : null}
        </div>
    </div>;
}

function Editor(props: {
    planned?: number | null;
    item: Computed;
    project: Project;
    baseline: Computed | undefined;
    onChange: (next: Item) => void;
    onStage: (stage: number) => void;
    onClose: () => void;
    onDelete: () => void;
    onWhatIf: (days: number | null) => void;
    onUnpin: () => void;
    onPinHere: () => void;
}) {
    const { item, project } = props;
    const [confirming, setConfirming] = useState(false);
    // أثر تطبيق قيمة القاعدة: بنحسبه قبل التطبيق ونعرضه للمستخدم — مفيش كتابة على المشروع من غير ضغطته
    const [driftImpact, setDriftImpact] = useState<{ total: number; cal: number; end: string; dTotal: number; dCal: number; dEnd: string } | null>(null);
    const [delay, setDelay] = useState(project.whatIf && project.whatIf.id === item.id ? project.whatIf.days : 5);
    const others = project.items.filter((other) => other.id !== item.id);
    const preds = (item.preds || []).filter((pred) => project.items.some((other) => other.id === pred.id));
    // اللواحق: بنود بتعتمد على البند ده — لو اتمسح بيرجعوا لبداية المشروع، فلازم تنبيه قبل المسح
    const succ = project.items.filter((other) => other.id !== item.id && (other.preds || []).some((pred) => pred.id === item.id));
    const set = (patch: Partial<Item>) => {
        const p2: Partial<Item> = { ...patch };
        if (p2.qty !== undefined) p2.qty = Math.min(1e7, Math.max(0, p2.qty));
        if (p2.crew !== undefined) p2.crew = Math.min(500, Math.max(1, Math.round(p2.crew) || 1));
        if (p2.prod !== undefined) p2.prod = Math.min(1e6, Math.max(0.0001, p2.prod));
        if (p2.manual !== undefined) p2.manual = Math.min(3650, Math.max(0, Math.round(p2.manual)));
        props.onChange({ ...item, ...p2 });
    };
    const computed = durationOf(item);
    const active = project.whatIf && project.whatIf.id === item.id ? project.whatIf : null;
    // القراءة والتعديل حاجتين منفصلتين: البند بيفتح على عرض مقروء، والتعديل ورا زرار «تعديل البند»
    const [editing, setEditing] = useState(false);
    if (!editing) return <div className="boq-editor is-read">
        <div className="boq-editor-head">
            <strong>{item.code ? `${item.code} · ` : ''}{item.name}</strong>
            <button type="button" className="boq-x" onClick={props.onClose} aria-label="إغلاق">×</button>
        </div>
        <div className="boq-readgrid">
            <span>الرمز</span><b>{item.code || '—'}</b>
            <span>النشاط</span><b>{item.trade || '—'}</b>
            <span>الكمية</span><b>{`${item.qty} ${item.unit || ''}`.trim() || '—'}</b>
            <span>المدة</span><b>{itemDurLabel(item, project)}</b>
            <span>من</span><b><bdi dir="ltr">{fmtDate(itemStart(project, item))}</bdi></b>
            <span>إلى</span><b><bdi dir="ltr">{fmtDate(itemFinish(project, item))}</bdi></b>
            <span>المرحلة</span><b>{String(item.stage)}</b>
            {item.rate > 0 ? <><span>سعر الوحدة</span><b>{money(item.rate)}</b></> : null}
        </div>
        <div className="boq-tools">
            <button type="button" className="boq-btn" onClick={() => setEditing(true)}>تعديل البند</button>
        </div>
    </div>;

    return <div className="boq-editor">
        <div className="boq-editor-head">
            <strong>{item.code ? `${item.code} · ` : ''}{item.name}</strong>
            <button type="button" className="boq-x" onClick={props.onClose} aria-label="إغلاق">×</button>
        </div>

        <div className="boq-pair">
            <label className="boq-field">
                <span>الرمز</span>
                <input type="text" value={item.code} onChange={(event) => set({ code: event.target.value })} />
            </label>
            <label className="boq-field">
                <span>اسم البند</span>
                <input type="text" value={item.name} onChange={(event) => set({ name: event.target.value })} />
            </label>
        </div>

        <div className="boq-field">
            <span>النشاط</span>
            <div className="boq-pills">
                {TRADE_ORDER.map((trade) => <button
                    key={trade}
                    type="button"
                    className={`boq-pill${item.trade === trade ? ' is-on' : ''}`}
                    onClick={() => set({ trade })}
                >{TRADE_LABEL[trade]}</button>)}
            </div>
        </div>

        <div className="boq-pair">
            <label className="boq-field">
                <span>الوحدة</span>
                <select value={item.unit} onChange={(event) => set({ unit: event.target.value })}>
                    {UNITS.map((unit) => <option key={unit} value={unit}>{unit}</option>)}
                </select>
            </label>
            <NumberField label="الكمية" value={item.qty} onChange={(qty) => set({ qty })} />
            <NumberField label="عدد الأطقم" value={item.crew} onChange={(crew) => set({ crew })} hint="كل طقم شغّال"  suggest={() => suggestCrew(item)}  max={500} />
            <NumberField label="الإنتاجية" value={item.prod} onChange={(prod) => set({ prod })} step={0.5} hint={`${item.unit} في اليوم للطقم`}  suggest={() => suggestProd(item)} />
            <NumberField label="المرحلة" value={item.stage} onChange={(stage) => props.onStage(Math.max(1, Math.round(stage)))} hint="1 = أول بند" />
            <NumberField label="مدة يدوية" value={item.manual} onChange={(manual) => set({ manual })} hint="0 = تلقائي"  max={3650} />
            <NumberField label="سعر الوحدة (ج.م)" value={item.rate || 0} onChange={(rate) => set({ rate: Math.max(0, rate) })} hint="للتكلفة والتدفق النقدي"  suggest={() => suggestRate(item)} />
            <PriceSuggest item={item} onApply={(rate, src, meta) => set({ rate: Math.max(0, rate), rateSrc: src === 'file' ? 'file' : src, libRef: src === 'db' && meta ? meta : undefined })} />
            <NumberField label="عمالة يومياً" value={item.workers || 0} badge={item.workers > 0 ? { text: 'محددة', est: false, tip: 'العدد اللي كتبته أنت هو المستخدم في العمالة والتكلفة' } : { text: 'تقدير', est: true, tip: `تقدير النظام: عدد الأطقم (${item.crew || 1}) × ${crewSizeOf(item.trade)} عمال للطقم — اكتب رقم لو عندك عدد مختلف` }} onChange={(workers) => set({ workers: Math.max(0, Math.round(workers)) })} hint={item.workers > 0 ? 'محددة: العدد اللي كتبته هو المستخدم' : `تقدير: الأطقم (${item.crew || 1}) × ${crewSizeOf(item.trade)} = ${workersOf(item)} عامل — اكتب رقم لو مختلف`}  suggest={() => ({ value: Math.max(1, item.crew || 1) * crewSizeOf(item.trade), basis: `عدد الأطقم (${item.crew || 1}) × ${crewSizeOf(item.trade)} عمال للطقم` })} />
            <NumberField label="معدات" value={item.equip || 0} onChange={(equip) => set({ equip: Math.max(0, Math.round(equip)) })} hint="عدد المعدات اليومي" />
            <div className="boq-formula">المدة = الكمية ÷ (الإنتاجية × الأطقم) = {item.qty} ÷ ({item.prod} × {item.crew}) = <b>{arDay(computed)}</b>{item.manual > 0 ? ' (مدة يدوية بتغلب على الحساب)' : ''}. المصدر: {item.prodSrc === 'lib' ? 'مكتبتك' : item.prodSrc === 'user' ? 'تعديلك' : item.prodSrc === 'est' ? 'تقدير مبدئي' : item.prodSrc === 'file' ? 'أيام الملف (مشتقة)' : 'قواعد هندسية'}.</div>
            {(() => {
                // البند اللي إنتاجيته من القاعدة: لو القاعدة اتغيّرت بعده، بنقول للمستخدم بالرقم وبنستنى ضغطته
                if (item.prodSrc !== 'lib') return null;
                const entry = findEntry(GLOBAL_PROD, item.name, item.unit);
                if (!entry) return null;
                const prodDiff = Math.abs((entry.prod || 0) - (item.prod || 0)) > 1e-9;
                const crewDiff = Math.abs((entry.crew || 0) - (item.crew || 0)) > 1e-9;
                if (!prodDiff && !crewDiff) return null;
                const applyIt = () => set({ prod: entry.prod, crew: entry.crew });
                const showImpact = () => {
                    try {
                        const base = compute(project);
                        const next = compute({ ...project, items: project.items.map((x) => (x.id === item.id ? { ...x, prod: entry.prod, crew: entry.crew } : x)) });
                        const endOf = (sch: { total: number }) => fmtDate(dateFor(project.start, Math.max(0, sch.total - 1), project.weekend));
                        setDriftImpact({ total: base.total, cal: base.calTotal || base.total, end: endOf(base), dTotal: next.total, dCal: next.calTotal || next.total, dEnd: endOf(next) });
                    } catch (e) { void e; }
                };
                return <div className="boq-libdrift" role="status">
                    <span>قيمة القاعدة اتغيّرت: الإنتاجية {item.prod} → <b>{entry.prod}</b>{crewDiff ? ` · الطاقم ${item.crew} → ${entry.crew}` : ''}. البند ده متحفظ بقيمته القديمة.</span>
                    {driftImpact ? <>
                        <span className="boq-libdrift-impact">لو طبّقتها: تاريخ النهاية <bdi dir="ltr">{driftImpact.end}</bdi> → <b><bdi dir="ltr">{driftImpact.dEnd}</bdi></b> · المدة {driftImpact.total} → <b>{driftImpact.dTotal}</b> يوم عمل{driftImpact.cal !== driftImpact.total || driftImpact.dCal !== driftImpact.dTotal ? ` (${driftImpact.cal} → ${driftImpact.dCal} تقويمي)` : ''}</span>
                        <button type="button" className="boq-btn is-primary" onClick={applyIt}>طبّقها</button>
                        <button type="button" className="boq-btn is-quiet" onClick={() => setDriftImpact(null)}>سيبها زي ما هي</button>
                    </> : <button type="button" className="boq-btn is-primary" onClick={showImpact}>شوف الأثر قبل التطبيق</button>}
                </div>;
            })()}
            <div className="boq-formula">سعر الوحدة: {item.rate > 0 ? <><b>{money(item.rate)}</b> — المصدر: {item.rateSrc === 'file' ? 'من الملف' : item.rateSrc === 'manual' ? 'تعديل يدوي' : item.rateSrc === 'ai' ? 'تقدير السوق (راجعه قبل ما تعتمد)' : item.rateSrc === 'db' ? `${dbEmpty() ? 'قاعدة الأسعار (مش محمّلة على الجهاز ده)' : 'من قاعدة أسعارك'}${item.libRef ? ` — ${item.libRef.sec}${item.libRef.ref ? ` — ${item.libRef.ref}` : ''}${item.libRef.date ? ` — ${item.libRef.date}` : ''}` : ''}` : 'إدخالك أنت'}</> : 'مفيش سعر للبند ده لسه'}.</div>
            <details className="boq-details"><summary>تقسيم التكلفة: مواد / عمالة / معدات {splitOf(item).est ? <i className="boq-badge is-est" title="نسب استرشادية حسب التخصص — عدّلها">تقدير</i> : null}</summary>
                {(() => {
                    const sp = splitOf(item);
                    const put = (k: 'm' | 'l' | 'e', v: number) => {
                        const val = Math.max(0, Math.min(100, Math.round(v)));
                        const others = (['m', 'l', 'e'] as const).filter((x) => x !== k);
                        const rest = 100 - val;
                        const sum = sp[others[0]] + sp[others[1]];
                        const a = sum > 0 ? Math.round((rest * sp[others[0]]) / sum) : Math.round(rest / 2);
                        set({ split: { ...sp, [k]: val, [others[0]]: a, [others[1]]: rest - a } });
                    };
                    return <div>
                        <NumberField label="مواد %" value={sp.m} onChange={(v) => put('m', v)} hint="نسبة من تكلفة البند" max={100} />
                        <NumberField label="عمالة %" value={sp.l} onChange={(v) => put('l', v)} hint="نسبة من تكلفة البند" max={100} />
                        <NumberField label="معدات %" value={sp.e} onChange={(v) => put('e', v)} hint="نسبة من تكلفة البند" max={100} />
                        <p className="boq-muted">التقسيم بيوصّف تكلفة البند اللي هي {money(costOf(item))} ج.م — مش بيغيّرها. النسب الحالية {sp.est ? 'استرشادية حسب التخصص (تقدير)' : 'اللي كتبتها'}.</p>
                    </div>;
                })()}
            </details>
            <NumberField label="نسبة الإنجاز %" value={item.progress || 0} onChange={(progress) => set({ progress: Math.max(0, Math.min(100, progress)) })} hint="للمتابعة" max={100} />
        </div>

        <div className="boq-field">
            <span>اللاحقين (البنود اللي بتستنى البند ده) والتكلفة والموارد</span>
            {(() => {
                const succ = project.items.filter((other) => (other.preds || []).some((p) => p.id === item.id));
                const cost = costOf(item);
                return <>
                    <p className="boq-note">{succ.length ? `اللاحقين (${succ.length}): ${succ.slice(0, 5).map((o) => o.name).join('، ')}${succ.length > 5 ? ' وغيرهم' : ''}.` : 'مفيش بنود بعد البند ده.'}</p>
                    <p className="boq-note">التكلفة: {cost > 0 ? `${money(cost)} ج.م` : 'مش مسعر'} · العمالة: {workersOf(item)} عامل يوميًا · المعدات: {item.equip || 0} · السماحية الكلية: {arDay(item.tf)} · الحرة: {arDay(item.ff)} · الإنجاز: {item.progress || 0}%</p>
                </>;
            })()}
        </div>

        {(() => {
            const pb = prodBounds(item.name, item.unit);
            if (!pb || item.prodOk || (item.prod >= pb[0] && item.prod <= pb[1])) return null;
            return <div className="boq-warn" role="alert" style={{ color: '#b42318', background: '#fef3f2', border: '1px solid #fda29b', borderRadius: 8, padding: '8px 12px', margin: '8px 0' }}>
                الإنتاجية {item.prod} {item.unit}/يوم خارج المعدل المعتاد في مصر ({pb[0]} إلى {pb[1]}). راجعها أو أكّد إنك متأكد منها.
                <button type="button" className="boq-linkbtn" onClick={() => set({ prodOk: true })}>أنا متأكد من القيمة</button>
            </div>;
        })()}
        <p className="boq-calc">
            المدة = {item.qty} {item.unit} ÷ ({item.prod} × {item.crew} طقم) = <b>{arDay(computed)} عمل</b>
            {item.manual > 0 ? ' — المدة اليدوية هي المستخدمة' : ''}
        </p>
        {item.pin > 0
            ? <p className="boq-calc">
                البند مثبّت على يوم {item.pin + 1} من بداية المشروع.
                <button type="button" className="boq-linkbtn" onClick={props.onUnpin}>شيل التثبيت</button>
            </p>
            : <p className="boq-calc">
                <button type="button" className="boq-linkbtn" onClick={props.onPinHere}>ثبّت البند على يوم {Math.max(0, Math.round(item.es || 0)) + 1}</button>
                <span className="boq-muted"> — التثبيت بيمنع الجدول يحرّكه من اليوم ده.</span>
            </p>}
        {item.cstr && <p className="boq-calc">
            قيد من الملف: <b>{CSTR_AR[(item.cstrType || '').toUpperCase()] || 'قيد تاريخ'}</b> · {fmtFull(parseISO(item.cstr))}
            {CSTR_SOFT.test((item.cstrType || '').toUpperCase()) ? ' — قيد مرن: بيحرّك التواريخ المتأخرة والفلوت بس، مش التواريخ المبكرة.' : ''}
            {(item.cstrType || '').toUpperCase() === 'CS_ALAP' ? ' — بيتحفظ وبيتصدّر، ومش بيغيّر الجدولة.' : ''}
        </p>}

        <DepsEditor item={item} project={project} onChange={props.onChange} />

        <div className="boq-whatif">
            <span className="boq-preds-label">محاكاة تأخير (What-If)</span>
            <div className="boq-addlink">
                <NumberField label="تأخير بالأيام" value={delay} onChange={setDelay} />
                <button type="button" className="boq-btn" onClick={() => props.onWhatIf(Math.max(1, Math.round(delay)))}>جرّب</button>
                {active ? <button type="button" className="boq-btn is-quiet" onClick={() => props.onWhatIf(null)}>إلغاء</button> : null}
            </div>
        </div>

        <div className="boq-editor-foot">
            {confirming
                ? <>
                    <span>{succ.length ? `البند ده ليه ${succ.length === 1 ? 'بند لاحق واحد' : succ.length === 2 ? 'بندين لاحقين' : `${succ.length} بنود لاحقة`} — لو مسحتهم هيرجعوا لبداية المشروع.` : 'تشيل البند نهائي؟'}</span>
                    <button type="button" className="boq-btn is-danger" onClick={props.onDelete}>{succ.length ? 'امسح وافصل' : 'أيوه، اشيله'}</button>
                    <button type="button" className="boq-btn" onClick={() => setConfirming(false)}>{succ.length ? 'إلغاء' : 'لا'}</button>
                </>
                : <button type="button" className="boq-btn is-quiet" onClick={() => setConfirming(true)}>امسح البند</button>}
        </div>
    </div>;
}

interface LibEntry { id: string; name: string; project: Project; cloudId?: string; role?: Role; savedAt?: number; /** آخر اسم شفناه من السحابة — بيهم نعرف هو غيّر الاسم هناك بنفسه ولا لأ */ cloudName?: string; /** الصف ده اتحفظ على الجهاز بس مقدرناش نقراه — بنسيبه ظاهر وممنوع نكتب فوقه */ broken?: boolean }

// سجل تغييرات النظام لكل مشروع (محلي): كل تطبيق لخطة AI بيتسجل بسطر واحد
const aiLogKey = (pid: string) => `boq-ailog.v1:${pid}`;
const readAiLog = (pid: string): { at: string; text: string }[] => { try { const v = JSON.parse(localStorage.getItem(aiLogKey(pid)) || '[]'); return Array.isArray(v) ? v.filter((e) => e && typeof e.text === 'string') : []; } catch (e) { return []; } };
const arCount = (n: number, one: string, two: string, few: string) => (n === 1 ? one : n === 2 ? two : n <= 10 ? `${n} ${few}` : `${n} ${one}`);
// «آخر تعديل» بشكل مقروء بدل معرّف سحابي خام
const lastEditLabel = (ms: number) => new Date(ms).toLocaleString('ar-EG-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' });
const localStamp = () => { const d = new Date(); const p = (n: number) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`; };
const appendAiLog = (pid: string, text: string) => { try { const v = readAiLog(pid); v.unshift({ at: new Date().toISOString(), text }); localStorage.setItem(aiLogKey(pid), JSON.stringify(v.slice(0, 20))); } catch (e) { void e; } };
const fmtLogAt = (iso: string) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()} ${d.getHours()}:${`${d.getMinutes()}`.padStart(2, '0')}`; };
interface Lib { current: string; list: LibEntry[] }

// أسماء الصفوف اللي مقدرناش نقراها في آخر تحميل — بتتعرض للمستخدم بالاسم، وممنوع الكتابة فوقها
let libRepairNames: string[] = [];
// سجل التعديلات: كل حاجة بتحرّك تاريخ لازم تبان بالتفصيل — مين اتغيّر، وإيه نوعه، وكام قبل وكام بعد
const itemTag = (it: { code?: string; name?: string; id: string }) => (it.code || '').trim() || (it.name || '').slice(0, 18) || it.id;
const linkKey = (it: Item, p: { id: string; type: string; lag?: number }) => `${it.id}>${p.id}|${p.type}|${p.lag || 0}`;
export function logChange(before: Project, after: Project): { at: string; text: string } | null {
    const at = new Date().toISOString();
    const nb = before.items.length; const na = after.items.length;
    if (na !== nb) return { at, text: na > nb ? `اتضافت ${arBand(na - nb)} (${nb} ← ${na})` : `اتشال ${arBand(nb - na)} (${nb} ← ${na})` };

    const byId = new Map(before.items.map((it) => [it.id, it]));
    const nowById = new Map(after.items.map((it) => [it.id, it]));

    // العلاقات: كل إضافة/حذف/تغيير بكوده ونوعه وتأخيره
    const links = (p: Project) => p.items.reduce((sum, item) => sum + ((item.preds || []).length), 0);
    const lb = links(before); const la = links(after);
    if (la !== lb || JSON.stringify(before.items.map((i) => i.preds)) !== JSON.stringify(after.items.map((i) => i.preds))) {
        const parts: string[] = [];
        for (const it of after.items) {
            const old = byId.get(it.id);
            const oldSet = new Map(((old && old.preds) || []).map((p) => [linkKey(old as Item, p), p]));
            const newSet = new Map((it.preds || []).map((p) => [linkKey(it, p), p]));
            for (const [k, p] of newSet) if (!oldSet.has(k)) {
                const pred = nowById.get(p.id) || byId.get(p.id);
                parts.push(`+${pred ? itemTag(pred) : p.id}→${itemTag(it)} (${p.type}${p.lag ? `، تأخير ${p.lag}` : ''})`);
            }
            for (const [k, p] of oldSet) if (!newSet.has(k)) {
                const pred = byId.get(p.id) || nowById.get(p.id);
                const samePair = Array.from(newSet.values()).find((q) => q.id === p.id);
                if (samePair) parts.push(`~${pred ? itemTag(pred) : p.id}→${itemTag(it)} (${p.type}${p.lag ? `، تأخير ${p.lag}` : ''} ← ${samePair.type}${samePair.lag ? `، تأخير ${samePair.lag}` : ''})`);
                else parts.push(`−${pred ? itemTag(pred) : p.id}→${itemTag(it)} (${p.type}${p.lag ? `، تأخير ${p.lag}` : ''})`);
            }
        }
        const head = parts.length ? parts.slice(0, 6).join(' · ') + (parts.length > 6 ? ` · و${arBand(parts.length - 6)} كمان` : '') : 'اتعدلت';
        return { at, text: `علاقات: ${head} (${lb} ← ${la} رابط)` };
    }

    // التثبيت
    const pinBits: string[] = [];
    for (const it of after.items) {
        const old = byId.get(it.id);
        const was = (old && old.pin) || 0; const now = it.pin || 0;
        if (was !== now) pinBits.push(now > 0 ? `ثبّت ${itemTag(it)} على يوم ${now + 1}` : `شال تثبيت ${itemTag(it)} (كان يوم ${was + 1})`);
    }
    if (pinBits.length) return { at, text: `تثبيت: ${pinBits.slice(0, 6).join(' · ')}${pinBits.length > 6 ? ` · و${arBand(pinBits.length - 6)} كمان` : ''}` };

    // المدد اليدوية
    const durBits: string[] = [];
    for (const it of after.items) {
        const old = byId.get(it.id);
        const was = (old && old.manual) || 0; const now = it.manual || 0;
        if (was !== now) durBits.push(`${itemTag(it)}: ${was ? `${was} يوم` : 'تلقائي'} ← ${now ? `${now} يوم` : 'تلقائي'}`);
    }
    if (durBits.length) return { at, text: `مدة: ${durBits.slice(0, 6).join(' · ')}${durBits.length > 6 ? ` · و${arBand(durBits.length - 6)} كمان` : ''}` };

    const rateSum = (p: Project) => p.items.reduce((sum, item) => sum + (item.rate || 0), 0);
    if (Math.round(rateSum(before)) !== Math.round(rateSum(after))) return { at, text: 'أسعار البنود اتعدلت' };
    const progSum = (p: Project) => p.items.reduce((sum, item) => sum + (item.progress || 0), 0);
    if (Math.round(progSum(before)) !== Math.round(progSum(after))) return { at, text: 'نسب الإنجاز اتحدثت' };
    return null;
}
function normalizeLib(value: Lib | null, onClamp?: () => void): Lib | null {
    if (!value || !Array.isArray(value.list) || value.list.length === 0) return null;
    libRepairNames = [];
    const list = value.list.map((entry) => {
        const project = normalize(entry.project, onClamp);
        if (project) return { id: entry.id, name: entry.name || 'مشروع', project, cloudId: entry.cloudId, role: entry.role } as LibEntry;
        // صف مقروش غلط: بنسيبه في المكتبة باسمه، وبنمنع أي كتابة على التخزين طول ما هو موجود
        libRepairNames.push(entry.name || 'مشروع بدون اسم');
        return { id: entry.id, name: entry.name || 'مشروع بدون اسم', project: emptyProject(), cloudId: entry.cloudId, role: entry.role, broken: true } as LibEntry;
    }).filter((entry): entry is LibEntry => !!entry.id);
    if (!list.length) return null;
    const pick = list.find((entry) => !entry.broken) || list[0];
    return { current: list.some((entry) => entry.id === value.current && !entry.broken) ? value.current : pick.id, list };
}

// سقف صفوف الجانت: فوق الرقم ده الرسم بيبطّأ الصفحة، فمبنرسمش تلقائيًا خالص — ملاحظة + زرار «ارسم الكل»
const GANTT_MAX_ROWS = 600;
// فوق العدد ده بنرسم الهيكل الأول وبعدين نحسب الجدول (الهيكل الأول): الصفحة والتبويبات تستجيب فورًا
const BIG_DEFER = 600;
// أعمدة الملف اللي مش عارفينها من آخر استيراد ملف — بتتعرض في شاشة المراجعة
let lastImportUnknown: string[] = [];
let lastImportDateCols: string[] = [];
let lastImportSkipped: { row: number; why: string; text: string; sheet: string }[] = [];
const EMPTY_SCHEDULE = { items: [], total: 0, cycle: false, cycleIds: [], criticalIds: [] } as unknown as ReturnType<typeof compute>;

const DEFAULT_COLS = ['qty', 'dur', 'dates'];
const dd = (project: Project, i: number) => fmtDate(dateFor(project.start, Math.max(0, i), project.weekend));
const ITEM_COLS: { key: string; label: string; tip?: string; render: (item: Computed, project: Project) => React.ReactNode }[] = [
    { key: 'trade', label: 'الفئة', render: (item) => TRADE_SHORT[item.trade] },
    { key: 'qty', label: 'الكمية', render: (item) => `${item.qty} ${item.unit}` },
    { key: 'dur', label: 'المدة', tip: 'Dur', render: (item, project) => `${itemDurLabel(item, project)}` },
    { key: 'dates', label: 'من / إلى', render: (item, project) => <span dir="ltr" style={{ unicodeBidi: 'isolate' }}><bdi>{fmtDate(itemStart(project, item))}</bdi><span> – </span><bdi>{fmtDate(itemFinish(project, item))}</bdi></span> },
    { key: 'cost', label: 'التكلفة', render: (item) => (costOf(item) > 0 ? money(costOf(item)) : '-') },
    { key: 'early', label: 'أبكر ES / EF', tip: 'ES', render: (item, project) => `${fmtDate(itemStart(project, item))} / ${fmtDate(itemFinish(project, item))}` },
    { key: 'late', label: 'أخر LS / LF', tip: 'LS', render: (item, project) => `${fmtDate(itemLateStart(project, item))} / ${fmtDate(itemLateFinish(project, item))}` },
    { key: 'float', label: 'السماحية TF', tip: 'TF', render: (item) => `${arDay(item.tf)}` },
    { key: 'preds', label: 'السوابق', tip: 'Pred', render: (item) => String((item.preds || []).length) },
];


// سطر واحد في الكارتين (البنود والجدول) بيقول إن البنود دي بتمنع الاعتماد — نفس الحساب، مفيش نسختين
function NoLinkGateLine({ noPred, schedule }: { noPred: { id: string; stage?: number }[]; schedule: { items: { id: string; stage?: number }[] } }) {
    // تعريف واحد للجذر: بند مالوش رابط داخل وبدايته = أول يوم في الجدول مش «ناقص سابق».
    // نفس القاعدة اللي الفحص المحلي بيستخدمها، فالرقمين ما يتخانقوش.
    const startOf = (id: string) => {
        const calc = schedule.items.find((x) => x.id === id) as unknown as { es?: number } | undefined;
        return calc?.es || 0;
    };
    const minStart = schedule.items.length ? Math.min(...schedule.items.map((it) => (it as unknown as { es?: number }).es || 0)) : 0;
    const blocked = noPred.filter((it) => startOf(it.id) > minStart + 0.01);
    if (!blocked.length) return null;
    const n = blocked.length;
    const word = n === 1 ? 'بند واحد' : n === 2 ? 'بندين' : n <= 10 ? `${n} بنود` : `${n} بند`;
    return <b className="boq-blockline">{`وده بيمنع اعتماد الجدول: ${word} بيبدأ بعد بداية المشروع ولسه مش مربوط بسابق — اربطه أو استخدم «اربطهم تلقائي». `}</b>;
}

function GanttLazy({ children }: { children: React.ReactNode }) {
    const [ready, setReady] = React.useState(false);
    React.useEffect(() => { const t = window.setTimeout(() => setReady(true), 60); return () => window.clearTimeout(t); }, []);
    if (!ready) return <div className="boq-ganttwait" role="status" aria-live="polite" style={{ padding: '48px 16px', textAlign: 'center', fontWeight: 700, border: '1px dashed var(--line, #cbd5e1)', borderRadius: 12, margin: '8px 0' }}>بنرسم الجدول الزمني…</div>;
    return <>{children}</>;
}

// مؤشر تقدم للحفظ في السحابة: يوضح المرحلة وحجم المشروع، ويعدّ الثواني لو الحفظ طوّل
function cloudSaveProgress(items: number, bytes: number, say: (m: string) => void): () => void {
    const t0 = Date.now();
    const kb = Math.max(1, Math.round(bytes / 1024));
    say(`بيرفع المشروع للسحابة (${arBand(items)}، ${kb} ك.ب)…`);
    const id = window.setInterval(() => {
        const sec = Math.round((Date.now() - t0) / 1000);
        if (sec >= 2) say(`لسه بيرفع المشروع للسحابة (${arBand(items)}، ${kb} ك.ب)… ${sec} ثانية`);
    }, 1000);
    return () => window.clearInterval(id);
}
function AiConsentRow() {
    const [on, setOn] = React.useState(aiConsent());
    return <div className="boq-tools" style={{ marginTop: 6 }}>
        {on
            ? <><span className="boq-muted">مسموح بإرسال أسماء البنود والكميات والمدد لخدمة خارجية لما تطلب البدائل.</span><button type="button" className="boq-btn is-quiet" onClick={() => { setAiConsent(false); setOn(false); }}>إلغاء الموافقة</button></>
            : <em className="boq-muted">مفيش موافقة على إرسال بيانات المشروع لأي خدمة خارجية.</em>}
    </div>;
}

// تحديث حقيقي: يشيل الـservice worker ويمسح الكاشات وينزّل آخر نسخة — ده مسار الريلود الوحيد اللي المستخدم بيكلكه
async function hardUpdate(): Promise<void> {
    // قبل أي ريلود: نطلب من التطبيق يفلش أي كتابة معلّقة ونستنى شوية، ونقارن التخزين قبل/بعد.
    // لو الكتابة ماوصلتش، بنقف وبنقول للمستخدم ينزّل نسخة احتياطية بدل ما نريلود ونضيّع شغله.
    const snapshot = () => { try { return JSON.stringify(Object.keys(localStorage).filter((k) => k.startsWith('boq.')).sort().map((k) => [k, (localStorage.getItem(k) || '').length])); } catch (e) { void e; return ''; } };
    const flushAll = () => {
        try { document.dispatchEvent(new Event('visibilitychange')); } catch (e) { void e; }
        try { window.dispatchEvent(new Event('pagehide')); } catch (e) { void e; }
        try { window.dispatchEvent(new Event('beforeunload')); } catch (e) { void e; }
    };
    const wait = (ms: number) => new Promise((r) => window.setTimeout(r, ms));
    flushAll();
    await wait(250);
    const first = snapshot();
    flushAll();
    await wait(250);
    const second = snapshot();
    if (first !== second) {
        // لسه بيتكتب — نستنى جولة كمان قبل ما نقرر
        flushAll();
        await wait(400);
        if (snapshot() !== second) {
            window.alert('فيه حفظ لسه بيتم. استنى ثانية وحاول تاني — أو نزّل نسخة احتياطية الأول من «المزيد ← نسخة احتياطية».');
            return;
        }
    }
    try {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
    } catch (e) { void e; }
    try {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
    } catch (e) { void e; }
    window.location.replace(window.location.pathname + '?u=' + Date.now() + window.location.hash);
}

// مشروع تجريبي لسه زي ما هو (محدش عدّله ومش مربوط بحساب): مش نسخة المستخدم، فماينفعش
// يبقى صف تاني في المكتبة جنب نسخته السحابية ولا يمنع فتح مشروع الحساب بعد الدخول
const isPristineDemo = (e: { cloudId?: string; broken?: boolean; project?: Project }): boolean => {
    const p = e.project as { demoSeed?: string; log?: unknown[] } | undefined;
    // «محدش عدّله» بنفس تعريف التطبيق في مكان تاني: مفيش سجل تعديلات
    return !e.cloudId && !e.broken && !!p && p.demoSeed === DEMO_SEED && !(Array.isArray(p.log) && p.log.length > 0);
};

function demoFingerprint(p: Project): string {
    return JSON.stringify([p.start, p.weekend, p.holidays || [], p.holidayPack, p.calendars || [], p.whatIf, p.lagCal, p.deadline || '', p.importedAsIs,
        p.items.map((i) => [i.id, i.code, i.name, i.trade, i.stage, i.qty, i.unit, i.prod, i.crew, i.manual, i.pin, i.rate, i.progress || 0, i.cstr, i.cal, i.preds.map((r) => [r.id, r.type, r.lag, r.status])])]);
}

export function App() {
    const [stored, , saved] = useLocalState('boq.project.v2', null);
    const [libStored, setLibStored, libSaved] = useLocalState('boq.projects.v1', null, { keepListRows: true, pack: packLib as never, unpack: unpackLib as never });
    const [lib, setLibState] = useState<Lib>({ current: 'p1', list: [{ id: 'p1', name: 'مشروع تجريبي', project: structuredClone(SAMPLE) }] });
    const libRef = useRef<Lib>(lib);
    libRef.current = lib;
    const [loaded, setLoaded] = useState(false);
    // تاب تاني كتب المكتبة: بنتبنى اللي هو كتبه بدل ما نفضل بحالة قديمة ونكتبها فوقه بعدين.
    // (useLocalState بيستقبل الـstorage event ويحدّث libStored؛ هنا بنوصّله لحالة التطبيق الفعلية)
    useEffect(() => {
        if (!loadedRef.current) return;
        let remote: Lib | null = null;
        try { remote = normalizeLib(libStored as Lib | null, () => undefined); } catch (e) { void e; remote = null; }
        if (!remote) return;
        try { if (JSON.stringify(remote) === JSON.stringify(libRef.current)) return; } catch (e) { void e; }
        libRef.current = remote;
        setLibState(remote);
    }, [libStored]);
    // المكتبة الحقيقية اتحمّلت؟ الكنس والحرس بيعتمدوا على ده — قبلها المكتبة فيها مشروع افتراضي واحد بس
    const loadedRef = useRef(false);
    // المستخدم خرج بنفسه؟ (عشان نعرف نفرّق بين خروج مقصود وجلسة اتقطعت)
    const explicitOutRef = useRef(false);
    // فرق ساعة الجهاز عن السيرفر — ساعة غلط بتخلّي تجديد الدخول يفشل نهائي وFirebase بيسجّل خروج
    const clockSkewRef = useRef(0);
    useEffect(() => { loadedRef.current = loaded; }, [loaded]);
    // لو المشاريع المحفوظة موجودة بس مقدرناش نقراها: بنوقف الكتابة ونقول للمستخدم، بدل ما نعرض المشروع التجريبي مكانها
    const [libBroken, setLibBroken] = useState(false);
    const [libRepair, setLibRepair] = useState<string[]>([]);
    // البند المفتوح بيتحفظ في الجلسة: أي ريلود (تحديث نسخة، رجوع من السكون) ما يقفلش البند اللي انت شغال عليه
    const [openId, setOpenId] = useState<string | null>(() => { try { return sessionStorage.getItem('boq.openId.v1') || null; } catch (e) { void e; return null; } });
    useEffect(() => { try { if (openId) sessionStorage.setItem('boq.openId.v1', openId); else sessionStorage.removeItem('boq.openId.v1'); } catch (e) { void e; } }, [openId]);
    const [delAsk, setDelAsk] = useState('');
    const [itemQ, setItemQ] = useState('');
    const [divF, setDivF] = useState('');
    const [dtName, setDtName] = useLocalState('boq.dtname.v1', 0);
    const [itName, setItName] = useLocalState('boq.itname.v1', 0);
    const [schedQ, setSchedQ] = useState('');
    const [colsOpen, setColsOpen] = useState(false);
    const [itemCols, setItemCols] = useState<string[]>(() => { try { const raw = localStorage.getItem('boq-item-cols'); const v = raw ? JSON.parse(raw) : null; return Array.isArray(v) ? v.filter((x: unknown) => typeof x === 'string') : DEFAULT_COLS; } catch (e) { return DEFAULT_COLS; } });
    const setCols = (next: string[]) => { setItemCols(next); try { localStorage.setItem('boq-item-cols', JSON.stringify(next)); } catch (e) { void e; } };
    const nameW = typeof itName === 'number' ? itName : 0;
    const dtW = typeof dtName === 'number' ? dtName : 0;
    const COLW: Record<string, string> = { qty: '56px', dur: '88px', dates: '176px' };
    const gridCols = `${nameW > 0 ? `${nameW}px` : 'minmax(380px,1fr)'} ${itemCols.length ? itemCols.map((k) => COLW[k] || '96px').join(' ') : ''}`;
    const [view, setView] = useState<'gantt' | 'net'>('gantt');
    const [zoom, setZoom] = useState<'week' | 'day' | 'month' | 'fit' | 'quarter'>('week');
    const [confirmClear, setConfirmClear] = useState(false);
    const [verAsk, setVerAsk] = useState<{ at: string; stamp: string; items: number } | null>(null);
    // تأكيد موحّد لكل عملية خطيرة: نفس شكل المودال الداخلي، وزرار الإلغاء هو الافتراضي (focus) مش الزرار الخطير
    const [askCfm, setAskCfm] = useState<{ title: string; body: string; label: string; cancelLabel?: string; danger?: boolean; blocking?: boolean; yes: () => void; no?: () => void } | null>(null);
    const askThen = (o: { title: string; body: string; label: string; danger?: boolean; yes: () => void }) => setAskCfm(o);
    // جسر المودال: أي ملف يقدر ينادي ask() وينتظر الجواب (ai.ts وغيره)
    useEffect(() => {
        registerAskHost((req, resolve) => setAskCfm({ ...req, yes: () => resolve(true), no: () => resolve(false) }));
        return () => registerAskHost(null);
    }, []);
    // الموافقة الإلزامية: Esc مابيقفلش
    useEffect(() => {
        if (!askCfm || !askCfm.blocking) return;
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); } };
        window.addEventListener('keydown', onKey, true);
        return () => window.removeEventListener('keydown', onKey, true);
    }, [askCfm]);
    const closeAsk = () => { const c = askCfm; setAskCfm(null); c?.no?.(); };
    const [interopReview, setInteropReview] = useState<{ r: ReturnType<typeof importProjectFile>; np: Project; fileClamped: boolean; fileName: string; warn: string[]; clean: boolean } | null>(null);
    const [confirmDelete, setConfirmDelete] = useState(false);
    const [demoConfirm, setDemoConfirm] = useState(false);
    // مساحة التخزين: بنقيس قبل الاستيراد ونمنعه لو مش هيتحفظ، بدل ما الشغل يضيع بعد الاستيراد
    const [importSpace, setImportSpace] = useState<{ need: number; free: number } | null>(null);
    const [importReview, setImportReview] = useState<{ items: Item[]; unresolved: string[]; lead: string; base?: Project; fromPaste: boolean; unknown: string[]; dateCols?: string[]; zeroProd?: number; zeroCrew?: number; lump?: number; newProj?: { name: string }; mode: 'new' | 'add' | 'replace' | 'paste'; skipped: { row: number; why: string; text: string; sheet: string }[] } | null>(null);
    const [importText, setImportText] = useState('');
    const [importNote, setImportNote] = useState('');
    const noteRef = useRef<HTMLParagraphElement | null>(null);
    // رسالة الاستيراد (نجاح أو فشل) لازم تظهر قدام المستخدم مش في آخر الصفحة
    // تصنيفات المستخدم اليدوية (IndexedDB) بتتحمّل مرة واحدة وبتغلب القاموس في المقترحات والعدّاد
    useEffect(() => { void loadLearned(); }, []);
    useEffect(() => { if (importNote && noteRef.current && typeof noteRef.current.scrollIntoView === 'function') noteRef.current.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, [importNote]);
    const [mapSheets, setMapSheets] = useState<SheetData[] | null>(null);
    const [mapFileName, setMapFileName] = useState('');
    const [mapGuessed, setMapGuessed] = useState(false);
    const [pendingImport, setPendingImport] = useState<{ lines: string[]; lead: string; fileName: string } | null>(null);
    const [exportNote, setExportNote] = useState('');
    // مراجعة قبل التنزيل: الفروق المفسَّرة بين المحفوظ والفعّال بتتعرض الأول، والتنزيل بيستنى تأكيد المستخدم
    const [expReady, setExpReady] = useState<null | { kind: 'xml' | 'xer'; text: string; file: string; mime: string; note: string; lines: string[] }>(null);
    const [aiProg, setAiProg] = useState<{ done: number; total: number } | null>(null);
    const cancelAi = useRef(false);
    const [aiCmp, setAiCmp] = useState<{ before: Project; rows: { name: string; d0: number; d1: number; c0: number; c1: number; p0: number; p1: number; unit: string }[]; t0: number; t1: number } | null>(null);
    // التقدير التلقائي بيتعرض كمعاينة الأول، ومش بيتطبق غير لما المستخدم يوافق
    const [aiPend, setAiPend] = useState<{ proj: Project; before: Project; rows: { name: string; d0: number; d1: number; c0: number; c1: number; p0: number; p1: number; unit: string }[]; changed: number; t0: number; t1: number; summary: string; links: number; durChanged: number; prodChanged: number; issues: LinkIssue[] } | null>(null);
    const [aiLogTick, setAiLogTick] = useState(0);
    const [holidayInput, setHolidayInput] = useState('');
    const [projOpen, setProjOpen] = useState(false);
    const [libOpen, setLibOpen] = useState(false);
    // الصف اللي بيتفتح دلوقتي من المكتبة — عشان الزرار يبان «بيفتح…» والشاشة تتغير بوضوح
    const [libOpening, setLibOpening] = useState('');
    const [userMenu, setUserMenu] = useState(false);
    const [renOpen, setRenOpen] = useState(false);
    const [verifiedNow, setVerifiedNow] = useState(false);
    const [verifyMsg, setVerifyMsg] = useState('');
    const [toast, setToast] = useState('');
    const [saving, setSaving] = useState(false);
    // إجراء تراجع اختياري مع التوست — كل تطبيق بيقول «تم التطبيق» ويسمح بالرجوع بضغطة
    const [undo, setUndo] = useState<(() => void) | null>(null);
    const [libExpand, setLibExpand] = useState(false);
    // المدقق بيشتغل لوحده عند فتح المشروع/بعد أي تعديل مؤثر — مرة واحدة لكل بصمة.
    // البصمة محفوظة في المشروع نفسه، فتغيير التاب أو إعادة التحميل مش بيعيد التشغيل ولا بيجيب اقتراحات مكررة.
    const [autoAudit, setAutoAudit] = useState<Awaited<ReturnType<typeof aiAuditRelations>> | null>(null);
    const [autoAuditState, setAutoAuditState] = useState<'idle' | 'busy' | 'done' | 'err'>('idle');
    const auditFpRef = useRef('');
    useEffect(() => { if (!toast) return undefined; const t = setTimeout(() => { setToast(''); setUndo(null); }, undo ? 20000 : 6000); return () => clearTimeout(t); }, [toast]);
    // التاب الحالي بيتحفظ في الجلسة: أي إعادة تحميل (تحديث نسخة، رجوع من السكون) ما ترجّعش المستخدم للجدول وهو في نص شغل
    const [page, setPage] = useState<string>(() => {
        try {
            const saved = sessionStorage.getItem('boq.page.v1') || '';
            return Object.keys(NAV_PATHS).includes(saved) ? saved : 'home';
        } catch (e) { void e; return 'schedule'; }
    });
    useEffect(() => { try { sessionStorage.setItem('boq.page.v1', page); } catch (e) { void e; } }, [page]);
    const [railRaw, setRailRaw] = useLocalState('boq.side.rail.v1', false);
    const railPref = railRaw === true;
    const railOn = railPref && (page === 'schedule' || page === 'items');
    const setRail = (next: boolean) => setRailRaw(next);
    // الداكن افتراضي في كل التطبيق. مظهر قديم محفوظ (فاتح/أزرق/ترابي) ما يقلبش الشاشة لفاتح من نفسه:
    // بنعمله ترحيل مرة واحدة لمظهر «ليلي»، وبعد كده لو المستخدم اختار فاتح بنحترم اختياره.
    const [theme, setTheme] = useState<string>(() => {
        try {
            const saved = localStorage.getItem('boq.theme.v1');
            const migrated = localStorage.getItem('boq.theme.v2');
            if (!saved) { localStorage.setItem('boq.theme.v2', '1'); return 'midnight'; }
            const id = THEME_ALIAS[saved] || saved;
            if (!migrated && (id === 'light' || id === 'blue' || id === 'earth')) { localStorage.setItem('boq.theme.v2', '1'); return 'midnight'; }
            localStorage.setItem('boq.theme.v2', '1');
            return id;
        } catch (e) { void e; return 'midnight'; }
    });
    useEffect(() => {
        try { localStorage.setItem('boq.theme.v1', theme); } catch (e) { void e; }
        document.documentElement.setAttribute('data-boq-theme', theme);
        // علامة للمظاهر الفاتحة بس (فاتح/أزرق/ترابي) عشان مكوّنات الداشبورد تاخد نسختها الفاتحة
        document.documentElement.setAttribute('data-boq-light', (theme === 'light' || theme === 'blue' || theme === 'earth') ? '1' : '0');
        if (theme !== 'dark' && theme !== 'midnight') lastLightTheme = theme;
    }, [theme]);
    const [guestFlag, setGuestFlag] = useSessionState('boq.guest.session', false);
    // مشاريع محفوظة على الجهاز = مش محتاجين نطلب دخول كل مرة المتصفح يفتح من الصفر
    const [hasLocalLib] = useState(() => {
        try { const raw = localStorage.getItem('boq.projects.v1'); const lib = raw ? JSON.parse(raw) : null; return !!(lib && Array.isArray(lib.list) && lib.list.length); } catch (e) { void e; return false; }
    });
    // الخروج الصريح بيرجّع شاشة الدخول حتى لو فيه مشاريع محلية
    const [forceAuth, setForceAuth] = useState(false);
    // تسجيل الخروج لازم يرجّع لشاشة الدخول: بنشيل علم الضيف من السيشن (كان بيسيب المستخدم داخل كضيف بعد الخروج)
    // الخروج: الواجهة بترجع لشاشة البداية فورًا (زي الأول)، وبعدها بنقفل جلسة Firebase فعليًا
    // ونتأكد إن مفتاحها اتشال من التخزين — جلسة سايبة على جهاز مشترك مش مقبولة
    const doLogout = () => {
        setUserMenu(false);
        setLibOpen(false);
        setVerifyMsg('');
        explicitOutRef.current = true;
        setGuestFlag(false);
        setForceAuth(true);
        setChosenFlag(false);
        void (async () => {
            try {
                // cm بيتحمّل lazy — لو لسه ماوصلش بنجيبه دلوقتي، وبنستنى signOut بحد أقصى 4 ثواني
                const mod = cm || await import('./cloud');
                await Promise.race([mod.logout(), new Promise((r) => setTimeout(r, 4000))]);
            } catch (e) { void e; }
            const leftover = (() => {
                const ks: string[] = [];
                try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && /^firebase:authUser:/.test(k)) ks.push(k); } } catch (e) { void e; }
                return ks;
            })();
            if (!leftover.length) return;
            // الجلسة لسه في التخزين: بنشيلها بإيدينا وبنجدد الصفحة عشان الذاكرة كمان تتفضّى
            try {
                leftover.forEach((k) => localStorage.removeItem(k));
                try { indexedDB.deleteDatabase('firebaseLocalStorageDb'); } catch (e) { void e; }
            } catch (e) { void e; }
            try { window.location.reload(); } catch (e) { void e; }
        })();
    };
    const [chosenFlag, setChosenFlag] = useLocalState('boq.chosen.v1', false);
    const [setupOpen, setSetupOpen] = useState(false);
    const [su, setSu] = useState({ name: '', client: '', location: '', start: todayISO(), deadline: '', weekend: '5,6' });
    // تسليم أقدم من نهاية الجدول: مايتحفظش غير بتأكيد صريح
    const [dlPending, setDlPending] = useState<string | null>(null);
    const [dlTick, setDlTick] = useState(0);
    const [libRaw, setLibRaw] = useLocalState('boq.prodlib.v1', []);
    const prodLib: ProdEntry[] = Array.isArray(libRaw) ? (libRaw as ProdEntry[]) : [];
    const prodLibRef = useRef<ProdEntry[]>(prodLib);
    prodLibRef.current = prodLib;
    const saveLib = (next: ProdEntry[]) => { prodLibRef.current = next; setLibRaw(next); };
    // تعديل معدل في جدول الإنتاجية لازم يتحول فورًا لمدد بنود المشروع المفتوح — من غير ما يضغط «طبّق المكتبة».
    // بنسيب البنود اللي معدلها المستخدم عدّله بنفسه على البند (prodSrc = user) زي ما هي.
    const applyLibToProject = (next: ProdEntry[]) => {
        const eff = withGlobal(next);
        let changed = false;
        const items = project.items.map((it) => {
            if (it.prodSrc === 'user') return it;
            const e = findEntry(eff, it.name, it.unit);
            if (!e || !(e.prod > 0)) return it;
            if (e.prod === it.prod && e.crew === it.crew) return it;
            changed = true;
            return { ...it, prod: e.prod, crew: e.crew > 0 ? e.crew : it.crew, prodSrc: 'lib' as const };
        });
        if (changed) {
            const latest = projectRef.current;
            const back = latest;
            const touched = items.filter((it, i) => it !== latest.items[i]).length;
            projectRef.current = { ...latest, items };
            update({ ...latest, items });
            setToast(`تم التطبيق: جدول الإنتاجية على ${arBand(touched)} في المشروع — المدد اتحسبت من جديد`);
            setUndo(() => () => { projectRef.current = back; update(back); setToast('تم التراجع عن تطبيق جدول الإنتاجية'); });
        }
    };
    const [newEntry, setNewEntry] = useState({ name: '', unit: 'م2', prod: 20, crew: 1, note: '' });
    const [interopMsg, setInteropMsg] = useState('');
    const [cm, setCm] = useState<typeof import('./cloud') | null>(null);
    const [cUser, setCUser] = useState<User | null | undefined>(undefined);
    // ليه الدخول وقع؟ «مفيش سجل على الجهاز» حاجة، و«السجل موجود والاسترجاع فشل» حاجة تانية خالص
    const [authWhy, setAuthWhy] = useState<'no-store' | 'restore-failed' | null>(null);
    const [cRows, setCRows] = useState<{ id: string; name: string; role: Role; ownerEmail?: string; upd?: number }[]>([]);
    // زرار «حدّث الفهرس»: بيعيد قراءة فهرس حسابك من السحابة بدل ما تفضل شايف قايمة ناقصة
    const [cRefTick, setCRefTick] = useState(0);
    // نتيجة «حدّث الفهرس»: مؤشر تحميل ثم رسالة صريحة (فاضي / عدد / فشل)
    const [cRefBusy, setCRefBusy] = useState(false);
    const [cRefMsg, setCRefMsg] = useState<{ text: string; err: boolean } | null>(null);
    // هل السحابة ردّت فعلاً بعد الضغط؟ من غير كده الفشل بيتلبس على «الحساب فاضي»
    const cRefSeen = useRef(0);
    // مراجعة الاستيراد بتحتاج أسماء مشاريع السحابة دلوقتي — مش لما الـ watcher يصحى
    const [cloudNames, setCloudNames] = useState<{ id: string; name: string }[] | null>(null);
    const [cloudCheck, setCloudCheck] = useState<'idle' | 'checking' | 'ok' | 'failed'>('idle');
    const [cloudLoaded, setCloudLoaded] = useState(false);
    // «الحساب فاضي» مش استنتاج من snapshot فاضي — لازم قراءة ناجحة تشهده
    const [cloudProven, setCloudProven] = useState(false);
    // ديالوج مسح صف سحابي جوه الصفحة (بدل window.confirm اللي المتصفحات المؤتمتة بتقفله لوحدها)
    const [cDel, setCDel] = useState<{ id: string; name: string; dirty?: boolean } | null>(null);
    // البنود المثبّتة: مكان واحد بيشوفهم فيه كلهم ويشيل التثبيت منهم مرة واحدة
    const [unpinAsk, setUnpinAsk] = useState(false);
    const [cDelMsg, setCDelMsg] = useState<{ tone: 'busy' | 'ok' | 'err'; text: string } | null>(null);
    // تأكيد مسح مشروع من المكتبة: ديالوج جوه الصفحة (window.confirm بيتم قبوله أو قفله لوحده في متصفحات كتير)
    const [delProj, setDelProj] = useState<{ id: string; name: string; versions: number; cloud: boolean; last: boolean } | null>(null);
    const [cOpenRow, setCOpenRow] = useState<string | null>(null);
    // فشل جلب مشروع سحابي من صف المكتبة — كان بيفضل ساكت والزر يرجع لحاله
    const [cRowErr, setCRowErr] = useState<string>('');
    // الموبايل: البنود بتتعرض على دفعات، ومقاس الشاشة بيحدد حجم الدفعة
    const [itemsShown, setItemsShown] = useState(40);
    // جدول البنود التفصيلي: كنا بنفرش كل البنود مرة واحدة (4000 بند = 56 ألف عنصر في الدوم)
    const [dtShown, setDtShown] = useState(200);
    const [trackShown, setTrackShown] = useState(25);
    const [prodShown, setProdShown] = useState(40);
    const [winW, setWinW] = useState<number>(() => (typeof window === 'undefined' ? 1200 : window.innerWidth));
    useEffect(() => {
        const onResize = () => setWinW(window.innerWidth);
        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
    }, []);
    const [cRemote, setCRemote] = useState<Remote | null>(null);
    const [cMsg, setCMsgRaw] = useState('');
    const [cMsgErr, setCMsgErr] = useState(false);
    // نص تقدّم الرفع للسحابة، بيتعرض جنب شارة الحفظ في الشريط الجانبي كمان (مش في لوحة السحابة بس)
    const [cSaveNote, setCSaveNote] = useState('');
    // نتيجة الحفظ من زر الشريط الجانبي — لازم تبان مكان الزر، لوحة السحابة مش مفتوحة وقتها
    const [cSideMsg, setCSideMsg] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
    // نوع الرسالة بيتحدد صريح: أي خطأ بيتحط بـ cErr عشان يطلع أحمر، ومفيش تخمين من نص الرسالة
    const setCMsg = (text: string, err = false) => { setCMsgRaw(text); setCMsgErr(err); };
    const cErr = (text: string) => setCMsg(text, true);
    const [cBusy, setCBusy] = useState(false);
    const [cSavingId, setCSavingId] = useState<string | null>(null);
    // المشروع اللي آخر كتابة ليه اتأكدت من السيرفر (مش من الكاش المحلي)
    const [ackId, setAckId] = useState<string>('');
    const [cBlocked, setCBlocked] = useState(false);
    const cloudOn = cUser !== null && !cBlocked;
    const [cPremium, setCPremium] = useState(false);
    // وثيقة بريميوم الخام: بتحمل الخطة وتاريخ الانتهاء عشان نعرض «باقي كام يوم»
    const [premVal, setPremVal] = useState<unknown>(null);
    // تجربة 14 يوم: العدّاد بيتحدث كل دقيقة من غير أي إعادة تحميل للصفحة
    const [trial, setTrial] = useState<TrialState>(() => trialState());
    useEffect(() => {
        const tick = () => setTrial((prev) => {
            const next = trialState();
            return next.daysLeft === prev.daysLeft && next.phase === prev.phase ? prev : next;
        });
        const id = window.setInterval(tick, 60000);
        return () => window.clearInterval(id);
    }, []);
    // حساب المالك/الإدارة معفى تمامًا من التجربة: مفيش عدّاد ولا بانر ولا قفل
    const isOwner = !!cUser && cUser.uid === ADMIN_UID;
    const premiumOn = cPremium || isOwner;
    const premLeft = premiumDaysLeft(premVal);
    const premUntil = premiumDoc(premVal);
    const trialOn = trial.phase !== 'expired' || isOwner;
    const [aiUsage, setAiUsage] = useState<AiUsage | null>(null);
    const [aiUsageErr, setAiUsageErr] = useState(false);
    const [aiUsageCode, setAiUsageCode] = useState('');
    const [aiUsageTick, setAiUsageTick] = useState(0);
    const [cEmail, setCEmail] = useState('');
    const [cPw, setCPw] = useState('');
    const [shareMail, setShareMail] = useState('');
    const [shareRole, setShareRole] = useState<'editor' | 'viewer'>('viewer');
    const [syncNote, setSyncNote] = useState('');
    // حالة المزامنة الظاهرة: لسه بقرأ من السحابة → متزامن → فيه تعديلات محلية → بترفع
    const [syncState, setSyncState] = useState<'off' | 'loading' | 'synced' | 'local' | 'pushing' | 'incoming' | 'conflict'>('off');
    // مشاريع السحابة اللي وصلت منها أول لقطة: قبلها ممنوع أي رفع
    const [cloudSeen, setCloudSeen] = useState<Record<string, boolean>>({});
    const revRef = useRef<Record<string, number>>({});
    const lastSent = useRef<Record<string, string>>({});
    // قفل ضد الضغط المزدوج على عمليات السحابة: الضغطة التانية في نفس اللحظة كانت بتعمل نسخة سحابية تانية بنفس الاسم
    const cloudLockAt = useRef(0);
    const cloudLock = () => { const now = Date.now(); if (now - cloudLockAt.current < 1800) return false; cloudLockAt.current = now; return true; };
    const openingRef = useRef<Set<string>>(new Set());
    // صف واحد لكل مشروع سحابي في المكتبة: لو نفس المشروع اتحفظ مرتين بنفس المعرّف السحابي مايتعرضش مرتين
    // القائمة بتعرض كل صف في المخزن. الدمج بالـid بس — والصف اللي ليه نسخة سحابية بيفضل ظاهر ومتعلّم، مش بيتشال من القايمة
    const uniqueLib = (list: LibEntry[]) => { const seen = new Set<string>(); return list.filter((e) => { if (seen.has(e.id)) return false; seen.add(e.id); return true; }); };
    const [profRaw, setProfRaw] = useLocalState('boq.profile.v1', { name: '', company: '', title: '' });
    const prof = (profRaw && typeof profRaw === 'object' ? profRaw : { name: '', company: '', title: '' }) as { name: string; company: string; title: string };
    const [fileMsg, setFileMsg] = useState('');
    const [linkMode, setLinkMode] = useState(false);
    const [sel, setSel] = useState<string[]>([]);
    const [lkType, setLkType] = useState<LinkType>('FS');
    const [lkLag, setLkLag] = useState(0);
    const [lkMsg, setLkMsg] = useState('');
    const [clearAllAsk, setClearAllAsk] = useState(false);
    const [pairSwap, setPairSwap] = useState(false);
    const [lkErr, setLkErr] = useState(false);
    const fillSecRef = useRef<HTMLInputElement | null>(null);
    const [fillSecAsk, setFillSecAsk] = useState(false);
    // نسخة احتياطية من روابط المشروع قبل التفضية: بتفضل في المتصفح بعد إعادة التحميل
    const [linkBak, setLinkBak] = useState<{ pid: string; at: string; n: number; preds: [string, NonNullable<Item['preds']>][] } | null>(null);
    const [lkFilter, setLkFilter] = useState('');
    const [lkOpen, setLkOpen] = useState(false);
    const [lkSortRaw, setLkSort] = useLocalState('boq.lksort.v1', 'seq');
    const [relViewRaw, setRelViewRaw] = useLocalState('boq.relview.v1', 'items');
    // صفوف مدير العلاقات اللي المستخدم فتح نصها الكامل (البنود نصوصها طويلة في المقايسات الحقيقية)
    const [lkExpand, setLkExpand] = useState<string[]>([]);
    const [relEdit, setRelEdit] = useState<{ ids: string[]; at: number; detect: boolean } | null>(null);
    const [affected, setAffected] = useState<string[] | null>(null);
    const [relNote, setRelNote] = useState('');
    const [relAiBusy, setRelAiBusy] = useState(false);
    const [relReview, setRelReview] = useState(false);
    const [exportOpen, setExportOpen] = useState(false);
    const [searchOpen, setSearchOpen] = useState(false);
    const [bellOpen, setBellOpen] = useState(false);
    // بحث سريع على المشاريع والبنود: Ctrl+K / Cmd+K، وEsc يقفل
    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            if ((event.ctrlKey || event.metaKey) && (event.key === 'k' || event.key === 'K')) { event.preventDefault(); setSearchOpen((v) => !v); }
            if (event.key === 'Escape') setBellOpen(false);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);
    const [exporting, setExporting] = useState(false);
    const [exportMsg, setExportMsg] = useState<{ kind: string; text: string } | null>(null);
    const [qQtyErr, setQQtyErr] = useState(false);
    const [exportStale, setExportStale] = useState(false);
    const [printSel, setPrintSel] = useState<SectionId[] | null>(null);
    // طباعة الشاشة زي ما هي: بناخد نسخة من أقسام الصفحة الحالية بنفس تنسيقاتها
    // (نفس الكلاسات والخطوط والألوان والرسوم) بدل مستند تقرير مختلف الشكل.
    const buildScreenClones = (): HTMLElement[] => {
        if (typeof document === 'undefined') return [];
        const skip = new Set(['boq-s-theme', 'boq-s-cloud', 'boq-s9', 'boq-s10']);
        const visible = Array.from(document.querySelectorAll('section.boq-sec'))
            .filter((el) => el.offsetParent !== null || el.getBoundingClientRect().height > 0);
        const printable = visible.filter((el) => !skip.has(el.id));
        // شاشة زي «إعدادات المشروع» كل أقسامها في قايمة الاستثناء، وكانت بتطلع ورقة فاضية —
        // لو مفيش قسم قابل للطباعة، بنطبع اللي على الشاشة بدل ورقة بيضا.
        return (printable.length ? printable : visible)
            .map((el) => {
                const clone = el.cloneNode(true) as HTMLElement;
                // الحقول كانت بتتشال كلها من نسخة الطباعة، فشاشة «إعدادات المشروع» كانت بتطبع العناوين بس
                // والصناديق فاضية (مفيش تاريخ بداية ولا تسليم ولا راحة). بنبدّل كل حقل بقيمته الحالية كنص.
                const srcFields = Array.from(el.querySelectorAll('input, select, textarea')) as HTMLElement[];
                const clFields = Array.from(clone.querySelectorAll('input, select, textarea')) as HTMLElement[];
                srcFields.forEach((sf, i) => {
                    const cf = clFields[i];
                    if (!cf) return;
                    let txt = '';
                    if (sf.tagName.toLowerCase() === 'select') {
                        const s = sf as HTMLSelectElement;
                        txt = ((s.selectedOptions && s.selectedOptions[0] && s.selectedOptions[0].textContent) || s.value || '').trim();
                    } else {
                        const inp = sf as HTMLInputElement;
                        txt = inp.type === 'checkbox' || inp.type === 'radio' ? (inp.checked ? '✓' : '') : String(inp.value || '').trim();
                    }
                    if (!txt) {
                        // حقل فاضي جوّه «حقل» معلّم: نكتب «—» عشان يبان إنه فاضي، مش يختفي ويبان إننا سقطناه
                        if (!sf.closest('.boq-field')) { cf.remove(); return; }
                        txt = '—';
                    }
                    const sp = document.createElement('span');
                    sp.className = 'boq-printval';
                    sp.textContent = txt;
                    cf.replaceWith(sp);
                });
                // الاختيارات (راحة أسبوعية، مظهر، مفاتيح) أزرار — بنعلّم المختار منها ونشيل الباقي
                clone.querySelectorAll('.boq-pill.is-on, .boq-theme-opt.is-on, [aria-pressed="true"], [aria-checked="true"]').forEach((node) => {
                    const sp = document.createElement('span');
                    sp.className = 'boq-printpick';
                    sp.textContent = '✓ ' + (node.textContent || '').replace(/\s+/g, ' ').trim();
                    node.replaceWith(sp);
                });
                clone.querySelectorAll('.boq-pill, .boq-theme-opt, .boq-printpanel, .boq-filterchips, .boq-muted, .boq-sorttog').forEach((node) => node.remove());
                clone.querySelectorAll('button, select, input, textarea, .boq-tools, .boq-dash-tools, .boq-aibar, .boq-itemtools, .boq-divbar, .boq-dash-printrow').forEach((node) => node.remove());
                clone.querySelectorAll('[aria-expanded]').forEach((node) => node.removeAttribute('aria-expanded'));
                // الجانت أعرض من صفحة A4: بنحسب تصغير يناسب عرض الورقة عشان ما يتقصّش أفقياً في الطباعة
                const srcG = el.querySelector('.boq-gantt') as HTMLElement | null;
                const clG = clone.querySelector('.boq-gantt') as HTMLElement | null;
                if (srcG && clG) {
                    const inner = srcG.querySelector('.boq-ginner') as HTMLElement | null;
                    const nat = (inner && inner.scrollWidth) || srcG.scrollWidth || 0;
                    const avail = 1060;
                    const z = nat > avail ? Math.max(0.4, Math.floor((avail / nat) * 100) / 100) : 1;
                    clG.style.setProperty('--boq-pz', String(z));
                }
                return clone;
            });
    };
    const screenPrintHtml = () => buildScreenClones().map((node) => node.outerHTML).join('');
    // الأقسام الحقيقية المعروضة (للتصوير في PDF) — من غير نسخ
    const liveSections = (): HTMLElement[] => {
        if (typeof document === 'undefined') return [];
        const skip = new Set(['boq-s-theme', 'boq-s-cloud', 'boq-s9', 'boq-s10']);
        return (Array.from(document.querySelectorAll('section.boq-sec')) as HTMLElement[]).filter((el) => !skip.has(el.id));
    };

    const [screenPrint, setScreenPrint] = useState(false);
    // PDF النصي هو الافتراضي: «تنزيل PDF» بينزّل ملف حقيقي. وضع «زي الشاشة» بقى اختيار صريح.
    const [screenPdf, setScreenPdf] = useState(false);
    const [pdfCover, setPdfCover] = useState(false);
    const [rulesAsk, setRulesAsk] = useState(false);
    const [newVer, setNewVer] = useState('');
    // فيه كلام/تعديل لسه ما اتسجلش — البانر والتأكيد بيستخدموه
    const [editPending, setEditPending] = useState(false);
    // الشبكة: متصل/مقطوع. لو مقطوع، التعديل بيتحفظ على الجهاز وبس، ولما ترجع بنزامن لوحدنا
    const [net, setNet] = useState<boolean>(() => { try { return navigator.onLine !== false; } catch (e) { void e; return true; } });
    // عدّاد بيزيد كل مرة الشبكة ترجع — بيعيد تشغيل الرفع للسحابة من غير ما المستخدم يعمل أي حاجة
    const [netBack, setNetBack] = useState(0);
    const [netBackMsg, setNetBackMsg] = useState('');
    // تاب تاني عدّل بعدنا: الكتابة اترفضت — البانر ده بيفضل لحد ما يعمل ريفريش
    const [staleBlock, setStaleBlock] = useState(false);
    // الشريط بياخد مساحة في التخطيط: بنقيس طوله وطول التاب بار ونحطهم في متغيرات CSS، فمفيش حاجة بتتغطى
    const offBarRef = useRef<HTMLDivElement | null>(null);
    useEffect(() => {
        const on = !net || !!netBackMsg;
        const html = document.documentElement;
        if (!on) { document.body.classList.remove('boq-offbar-on'); html.style.removeProperty('--boq-offbar-h'); html.style.removeProperty('--boq-tabbar-h'); return undefined; }
        const measure = () => {
            const bar = offBarRef.current;
            const tab = document.querySelector('.boq-tabbar') as HTMLElement | null;
            const bh = bar ? Math.round(bar.getBoundingClientRect().height) : 0;
            const th = tab ? Math.round(tab.getBoundingClientRect().height) : 0;
            html.style.setProperty('--boq-offbar-h', `${bh}px`);
            html.style.setProperty('--boq-tabbar-h', `${th}px`);
        };
        document.body.classList.add('boq-offbar-on');
        measure();
        const t0 = window.setTimeout(measure, 80);
        window.addEventListener('resize', measure);
        return () => { window.clearTimeout(t0); window.removeEventListener('resize', measure); document.body.classList.remove('boq-offbar-on'); html.style.removeProperty('--boq-offbar-h'); html.style.removeProperty('--boq-tabbar-h'); };
    }, [net, netBackMsg]);
    useEffect(() => {
        const onOff = () => { setNet(false); setNetBackMsg(''); };
        const onOn = () => { setNet(true); setNetBack((n) => n + 1); setNetBackMsg('رجعت الشبكة — بنزامن شغلك مع حسابك…'); };
        window.addEventListener('offline', onOff);
        window.addEventListener('online', onOn);
        return () => { window.removeEventListener('offline', onOff); window.removeEventListener('online', onOn); };
    }, []);
    // رسالة «رجعت الشبكة» بتقعد شوية وبعدين تختفي لوحدها
    useEffect(() => {
        if (!netBackMsg) return undefined;
        const t = window.setTimeout(() => setNetBackMsg(''), 6000);
        return () => window.clearTimeout(t);
    }, [netBackMsg]);
    useEffect(() => {
        // تاب تاني عدّل بعدنا → الكتابة اترفضت: نقولها للمستخدم على طول بدل ما تعديله يضيع في صمت
        const onBlocked = () => setStaleBlock(true);
        window.addEventListener('boq:writeblocked', onBlocked);
        window.addEventListener('boq:writeblocked', () => setStaleBlock(true));
        return () => window.removeEventListener('boq:writeblocked', onBlocked);
    }, []);
    useEffect(() => {
        const onNew = (e: Event) => {
            // مفيش ريلود تلقائي خالص: الشريط بيظهر والمستخدم هو اللي يقرر.
            // ريلود في نص شغل بيقفل البند اللي بيفتحه ويرجّعه، ومينفعش نعمل ده عليه.
            setNewVer(String((e as CustomEvent).detail || '1'));
        };
        window.addEventListener('boq:newversion', onNew);
        return () => window.removeEventListener('boq:newversion', onNew);
    }, [editPending]);
    const [picked, setPicked] = useState<SectionId[]>(SECTIONS.map((entry) => entry.id));
    const [orphanAsk, setOrphanAsk] = useState<{ kind: 'xlsx' | 'pdf'; ids: string[] } | null>(null);
    const [dupAsk, setDupAsk] = useState<{ name: string; id: string; project: Project; clamped: boolean; notes: string; cloud?: boolean } | null>(null);
    const [exportAfterLink, setExportAfterLink] = useState<'xlsx' | 'pdf' | null>(null);
    const [priceBusy, setPriceBusy] = useState(false);
    const [priceNote, setPriceNote] = useState('');
    const [bulkUndo, setBulkUndo] = useState<{ id: string; rate: number; rateSrc?: Item['rateSrc'] }[] | null>(null);
    const ready = !!(saved && saved.ready && libSaved && libSaved.ready);

    useEffect(() => {
        if (!ready || loaded) return;
        let wasClamped = false;
        const markClamped = () => { wasClamped = true; };
        let fromLib: Lib | null = null;
        try { fromLib = normalizeLib(libStored as Lib | null, markClamped); } catch (e) { void e; fromLib = null; }
        const hadStored = !!(libStored && Array.isArray((libStored as Lib).list) && (libStored as Lib).list.length > 0);
        if (!fromLib && hadStored) {
            // البيانات موجودة في المتصفح — ممنوع نمسحها أو نعرض مشروع تاني مكانها
            setLibBroken(true);
            setChosenFlag(true);
            setLoaded(true);
            return;
        }
        // استرجاع: أي سجل نسخة مش في المكتبة بيتحوّل صف كامل — قبل أي حذف، وقبل أي كتابة
        const recoverRows = (haveIds: string[]): LibEntry[] => {
            const rows: LibEntry[] = [];
            try {
                // النسخة الاحتياطية بتتقري بس لما يكون فيه صف تايه محتاج اسمه. قراءتها على كل فتح
                // كانت بتدفع تمن فك 700 ك.ب من JSON في كل مرة من غير أي فايدة لما المكتبة سليمة.
                // المشروع اللي المستخدم مسحه بنفسه مايرجعش أبدًا من سجل النسخ — قايمة المسح هي الفيصل
                const deletedIds = (() => { try { const raw = localStorage.getItem(DELETED_KEY); const arr = raw ? JSON.parse(raw) : []; return new Set<string>(Array.isArray(arr) ? arr : []); } catch (e) { void e; return new Set<string>(); } })();
                const orphans = orphanVersionIds(haveIds).filter((id) => !deletedIds.has(id));
                const backupNames = new Map<string, string>();
                if (orphans.length) {
                    try {
                        const rawBak = localStorage.getItem('boq.backup.v1');
                        const bak = rawBak ? JSON.parse(rawBak) : null;
                        const bakList = bak && bak.lib && Array.isArray(bak.lib.list) ? bak.lib.list : [];
                        bakList.forEach((row: { id?: string; name?: string }) => { if (row && row.id && row.name) backupNames.set(row.id, row.name); });
                    } catch (e) { void e; }
                }
                const demoItems = JSON.stringify((SAMPLE.items || []).map((i) => i.name));
                orphans.forEach((id) => {
                    const snaps = loadVersions(id);
                    const snap = snaps.length ? snaps[snaps.length - 1] : null;
                    if (!snap || snap.project == null) return;
                    const proj = normalize(snap.project, markClamped);
                    if (!proj) return;
                    const items = proj.items || [];
                    const bakName = (backupNames.get(id) || '').trim();
                    const looksDemo = JSON.stringify(items.map((i) => i.name)) === demoItems;
                    if (!items.length) return;
                    if (looksDemo && (!bakName || bakName === 'مشروع تجريبي')) return;
                    const nm = ((proj as { name?: string }).name || '').trim() || bakName || 'مشروع مستعاد';
                    rows.push({ id, name: nm, project: proj });
                });
            } catch (e) { void e; }
            return rows;
        };
        const announce = (rows: LibEntry[]) => {
            if (!rows.length) return;
            setToast(`رجّعنا ${arProj(rows.length)} من سجل النسخ اللي كان اتشال من المكتبة: ${rows.map((r) => `${r.name} (${arBand((r.project.items || []).length)})`).slice(0, 3).join(' · ')}${rows.length > 3 ? ' …' : ''}`);
        };
        if (fromLib) {
            const rows = recoverRows(fromLib.list.map((entry) => entry.id));
            const withRecovered = rows.length ? { current: fromLib.current, list: fromLib.list.concat(rows) } : fromLib;
            announce(rows);
            libRef.current = withRecovered;
            setLibState(withRecovered);
            if (withRecovered !== fromLib) { try { setLibStored(withRecovered); } catch (e) { void e; } }
            if (libRepairNames.length) { setLibBroken(true); setLibRepair(libRepairNames.slice()); }
        } else if (recoverRows([]).length) {
            // المكتبة فاضية خالص بس فيه سجلات نسخ — بنبني المكتبة من اللي اترجع
            const rows = recoverRows([]);
            announce(rows);
            const lib: Lib = { current: rows[0].id, list: rows };
            libRef.current = lib;
            setLibState(lib);
            try { setLibStored(lib); } catch (e) { void e; }
            setChosenFlag(true);
        } else {
            const legacy = normalize(stored as Project | null, markClamped);
            if (legacy && legacy.items.length > 0) {
                const first: Lib = { current: 'p1', list: [{ id: 'p1', name: 'مشروعي', project: legacy }] };
                libRef.current = first;
                setLibState(first);
            }
        }
        if (wasClamped) setToast('فيه قيم خارج المدى المتوقع في مشروع محفوظ — سيبتها زي ما هي. راجعها من تاب المتابعة.');
        if (fromLib || (stored && (stored as Project).items)) setChosenFlag(true);
        setLoaded(true);
    }, [ready, libStored, stored, loaded]);

    const freshIds = useRef<Set<string>>(new Set());
    // مشروع جديد من ملف: ما بيتعملش غير لما المستخدم يأكد الاستيراد من شاشة المراجعة
    const newProjRef = useRef<{ name: string } | null>(null);
    // مشاريع اتفتحت من ملف MS Project/Primavera: علاقات الملف تفضل زي ما هي، والمدقق يقترح بس وميغيّرش
    const fileImported = useRef<Set<string>>(new Set());
    // بصمة آخر كتابة: نفس المحتوى ما بيعملش كتابة تانية — مفيش savedAt بيتحرك ولا إصدار جديد بيتسجل من مجرد فتح
    const lastWriteFp = useRef<string>('');
    // أكبر حجم مكتبة اتخزن بنجاح — بنستخدمه عشان مانعملش فحص مساحة مع كل تعديل صغير
    // الحفظ مش بيتوقف عشان اللقطة، بس ممنوع يسكت: لو اللقطة ماتكتبتش بنقولها في سطر
    const skipVersion = useRef(false);
    const snapNoSpace = () => setToast('اتحفظ، بس النسخة دي ماتسجّلتش في سجل النسخ (المساحة مش كفاية).');
    const lastOkBytes = useRef<number>((() => { try { return (localStorage.getItem('boq.projects.v1') || '').length; } catch (e) { void e; return 0; } })());
    const projectFp = (lib: Lib): string => {
        try {
            const row = lib.list.find((e) => e.id === lib.current) || lib.list[0];
            if (!row) return '';
            // البصمة لازم تشمل شكل المكتبة كلها، مش المشروع الحالي بس — وإلا مسح مشروع مش هو الحالي
            // بيبان كأن مفيش تغيير، والكتابة بتترفض، والمشروع بيفضل في المكتبة بعد «امسح»
            const shape = lib.list.map((e) => `${e.id}:${e.name || ''}:${e.cloudId || ''}`).join('|');
            return JSON.stringify([lib.current, shape, row.project]);
        } catch (e) { void e; return ''; }
    };
    const commit = (next: Lib, savedOpen = false, opts?: { allowShrink?: boolean; noVersion?: boolean }): boolean => {
        // حرس: أي كتابة بتشيل مشروع من على الجهاز من غير مسح صريح بتترفض — المكتبة ما تصغرش بصمت
        // مفيش كتابة لو المحتوى زي اللي متخزن فعلًا (مش زي اللي في الذاكرة: أول بذر للديمو لازم يتكتب)
        const fp = projectFp(next);
        const storedFp = (() => { try { const raw = localStorage.getItem('boq.projects.v1'); return raw ? projectFp(unpackLib(JSON.parse(raw) as Lib)) : ''; } catch (e) { void e; return ''; } })();
        if (fp && (fp === lastWriteFp.current || fp === storedFp)) return true;
        try {
            // أي صف كان متخزن واختفى من الكتابة الجديدة — جهاز أو سحابة — لازم يبقى وراه مسح صريح
            const known = new Set(libRef.current.list.map((e) => e.id));
            const lost = Array.from(known).filter((id) => !next.list.some((e) => e.id === id));
            if (lost.length && !(opts && opts.allowShrink)) {
                const names = libRef.current.list.filter((e) => lost.includes(e.id)).map((e) => e.name || 'مشروع بدون اسم');
                setToast(`وقفنا حفظ كان هيشيل ${arProj(lost.length)} من على جهازك (${names.slice(0, 3).join(' · ')}${names.length > 3 ? ' …' : ''}). المشاريع زي ما هي، ولو عايز تشيل واحد امسحه بنفسك.`);
                return false;
            }
        } catch (e) { void e; }
        // حرس واحد على كل مسارات الكتابة (استيراد، نسخة، تحديث، فتح ملف): لو المكتبة الجديدة مش هتدخل
        // التخزين، ما نغيّرش الذاكرة ولا نكتب ولا نعرض رسالة نجاح — قبل كده كان الحرس على مسار الاستيراد بس،
        // فمسار «اتفتح كمشروع جديد» كان بيعدّي ويكتب لقطة ويترك شاشة فيها مشروع فاضي وتوست بيقول إنه اتفتح.
        const fitsNow = (() => {
            try {
                // الحجم المطلوب = نفس الشكل اللي هيتكتب فعلاً (مضغوط) — مش الشكل اللي في الذاكرة.
                // المقارنة بين مضغوط وغير مضغوط كانت بتخلي الفرق 113 ألف حرف على مشروع 1.5 ميجا،
                // فالزيادة الحقيقية 250 حرف كانت بتتحسب 113,343.
                const need = JSON.stringify(packLib(next)).length;
                // المطلوب هو الزيادة بس: المفتاح القديم بيتستبدل مش بيتضاف عليه.
                // (كان بيقارن الحجم الكامل بالفراغ، فأي جلسة حجمها أكبر من فراغها كانت بتمنع حتى استيراد 3 بنود)
                const oldLen = (() => { try { return (localStorage.getItem('boq.projects.v1') || '').length; } catch (e) { void e; return 0; } })();
                const delta = Math.max(0, need - oldLen);
                // لقطة سجل النسخ جزء من اللي بيتكتب: المفتاح بتاعها بيتستبدل، فالمطلوب زيادته بس.
                // قبل كده الحارس ماكانش بيحسبها خالص، فالمشروع يتكتب واللقطة تفشل في السكات.
                const snapDelta = (() => {
                    try {
                        const row = next.list.find((e) => e.id === next.current);
                        if (!row || (opts && opts.noVersion)) return 0;
                        const planned = versionPlan(row.id, { ...row.project, name: row.name || row.project.name });
                        const nextBytes = versionBytes(planned);
                        const curBytes = (localStorage.getItem(versionsKey(row.id)) || '').length;
                        return Math.max(0, nextBytes - curBytes);
                    } catch (e) { void e; return 0; }
                })();
                skipVersion.current = false;
                if (delta === 0 && snapDelta === 0) { lastOkBytes.current = Math.max(lastOkBytes.current, need); return true; }
                if (need <= lastOkBytes.current && snapDelta === 0) return true;
                const probe = '__boq_write_probe__';
                const probeFits = (bytes: number): boolean => {
                    if (bytes <= 0) return true;
                    try { localStorage.setItem(probe, 'x'.repeat(bytes)); } catch (e) { void e; try { localStorage.removeItem(probe); } catch (e2) { void e2; } return false; }
                    try { localStorage.removeItem(probe); } catch (e) { void e; }
                    return true;
                };
                // المشروع + اللقطة داخلين: اكتب الاتنين
                if (probeFits(delta + snapDelta)) { lastOkBytes.current = Math.max(lastOkBytes.current, need); return true; }
                // المشروع بس داخل: احفظه، اتخطى اللقطة، وقول للمستخدم
                if (snapDelta > 0 && probeFits(delta)) { lastOkBytes.current = Math.max(lastOkBytes.current, need); skipVersion.current = true; return true; }
                let lo = 0; let hi = 8 * 1024 * 1024;
                for (let i = 0; i < 10; i += 1) {
                    const mid = Math.floor((lo + hi) / 2);
                    try { localStorage.setItem(probe, 'x'.repeat(mid)); lo = mid; } catch { hi = mid; }
                }
                try { localStorage.removeItem(probe); } catch (e) { void e; }
                // الطلب الحقيقي = المكتبة + لقطة سجل النسخ (بتتكتب بنفس الحجم بعد كده)
                setImportSpace({ need: delta + snapDelta, free: lo });
                return false;
            } catch (e) { void e; return true; }
        })();
        if (!fitsNow) return false;
        try { if (savedOpen) throw new Error('saved'); const had = new Set(libRef.current.list.map((e) => e.id)); next.list.forEach((e) => { if (!had.has(e.id)) freshIds.current.add(e.id); }); } catch (e) { void e; }
        // ثبات الهوية: صف السحابة بيفضل بمعرّفه المحلي الأول — صف تاني بنفس cloudId مينفعش يستبدله ويسيب المستخدم فاكر إن مشروعه اتغيّر
        try {
            const seenCloud = new Set<string>();
            const kept = next.list.filter((e) => { if (!e.cloudId) return true; if (seenCloud.has(e.cloudId)) return false; seenCloud.add(e.cloudId); return true; });
            if (kept.length !== next.list.length) {
                const stillThere = kept.some((e) => e.id === next.current);
                next = { ...next, current: stillThere ? next.current : (kept[0] ? kept[0].id : next.current), list: kept };
            }
        } catch (e) { void e; }
        // مفيش استامب وقت على المشروع: «آخر تعديل» بيتقرا من سجل النسخ (لقطات التغيير الحقيقي)،
        // وsavedAt كان بيتكتب مع أي حفظ — والفتح نفسه بيعمل حفظ — فكان بيقول «اتعدّل» لمجرد الفتح
        lastWriteFp.current = fp || projectFp(next);
        libRef.current = next;
        setLibState(next);
        if (ready && !libBroken) setLibStored(next);
        // سجل نسخ: لقطة للمشروع الحالي (بتمنع التكرار وبتعمل فاصل دقيقة بين اللقطات)
        // فتح مشروع من المكتبة مش تعديل: مفيش لقطة جديدة لما noVersion
        try {
            const entry = next.list.find((row) => row.id === next.current);
            // الترتيب مهم: المشروع بيتكتب الأول (600 مللي بعد النداء)، واللقطة بعده وبس لو الكتابة نجحت —
            // قبل كده كانت اللقطة بتتكتب الأول وتاكل المساحة فتفشل كتابة المشروع نفسه
            if (entry && !(opts && opts.noVersion)) {
                const snapId = entry.id; const snapProj = { ...entry.project, name: entry.name || entry.project.name };
                window.setTimeout(() => {
                    try {
                        const raw = localStorage.getItem('boq.projects.v1');
                        const stored = raw ? (JSON.parse(raw) as { list?: { id?: string }[] }) : null;
                        const saved = !!(stored && Array.isArray(stored.list) && stored.list.some((e) => e && e.id === snapId));
                        if (!saved) return;
                        if (skipVersion.current) { skipVersion.current = false; snapNoSpace(); return; }
                        pushVersion(snapId, snapProj, { onError: snapNoSpace });
                    } catch (e) { void e; }
                }, 1500);
            }
        } catch (e) { void e; }
        return true;
    };
    // «آخر تعديل» الحقيقي: وقت الحفظ لو موجود، وإلا آخر لقطة فعلية من سجل النسخ — مفيش «—» ولا صفر
    const lastEditFor = (entry?: { id?: string; savedAt?: number } | null): number => {
        // «آخر تعديل» مصدره سجل النسخ (لقطة بتتسجل لما المحتوى يتغيّر فعلاً)، مش savedAt —
        // لأن savedAt بيتحرك مع أي كتابة، والكتابة بتحصل بمجرد فتح المشروع.
        // لو مفيش لقطة، بنرجّع 0 والسطر بيختفي بدل ما نكتب تاريخ مش تعديل.
        if (!entry || !entry.id) return 0;
        try {
            const snaps = (loadVersions(entry.id) || []).slice().sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
            if (!snaps.length) return 0;
            // نسخة بتساوي اللي قبلها = مفيش تغيير حقيقي (كانت بتتسجل بالفتح قبل الإصلاح) — مش تعديل
            // المقارنة على المحتوى الحقيقي بس: الاسم حقل عرض، واللقطة اللي بتتكتب بالفتح بتحمل الاسم جوه الكائن
            const sig = (v: unknown) => {
                try {
                    if (!v || typeof v !== 'object') return JSON.stringify(v);
                    const o = { ...(v as Record<string, unknown>) };
                    delete o.name;
                    return JSON.stringify(o);
                } catch (e) { void e; return ''; }
            };
            let lastReal = snaps[0];
            for (let i = 1; i < snaps.length; i += 1) {
                if (sig(snaps[i].project) !== sig(snaps[i - 1].project)) lastReal = snaps[i];
            }
            const t = Date.parse(lastReal.at || '');
            return Number.isFinite(t) ? t : 0;
        } catch (e) { void e; return 0; }
    };
    const current = lib.list.find((entry) => entry.id === lib.current) || lib.list[0];
    // لو الكتابة ما اتأكدتش خلال 15 ثانية، بنقول للمستخدم بصراحة بدل ما يفضل «لسه ما اتأكدش» للأبد
    // علامة إن التطبيق فتح المشروع فعلاً — بيستخدمها مسار التحديث التلقائي في main.tsx عشان ميعملش reload في نص الفتح
    useEffect(() => {
        if (current.project.items.length) (window as unknown as { __boqReady?: boolean }).__boqReady = true;
    }, [current.project.items.length]);
    const [ackSlow, setAckSlow] = useState(false);
    useEffect(() => {
        const cid = current.cloudId;
        if (!cid || ackId === cid) { setAckSlow(false); return undefined; }
        const t = window.setTimeout(() => setAckSlow(true), 15000);
        return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [current.cloudId, ackId]);

    // الجلسة اللي بتنتهي لوحدها (اتصال أو صلاحية دخول) لازم تتقال — مش تتغيّر الحالة في السكات
    const prevUserRef = useRef<{ seen: boolean; wasUser: boolean }>({ seen: false, wasUser: false });
    const cUserRef = useRef<User | null | undefined>(cUser);
    cUserRef.current = cUser;
    useEffect(() => {
        if (cUser === undefined) return;
        const prev = prevUserRef.current;
        prevUserRef.current = { seen: true, wasUser: cUser !== null };
        if (!prev.seen) return;
        if (prev.wasUser && cUser === null && !explicitOutRef.current) {
            // ممنوع نقول «الجلسة خلصت» لمجرد لحظة عبور في حالة الدخول: بنستنى شوية ونتأكد إن مفيش توكن فعلاً.
            window.setTimeout(() => {
            if (cUserRef.current !== null) return;
            try { if (cm?.auth?.currentUser) return; } catch (e) { void e; }
            try { if (cm?.hasStoredAuth && cm.hasStoredAuth()) return; } catch (e) { void e; }
            if (cUserRef.current !== null) return;
            // ليه الجلسة اتقطعت؟ بنقول السبب اللي نقدر نثبته بدل «حصلت مشكلة»
            let hasAuthRecord = false;
            try { for (let i = 0; i < localStorage.length; i += 1) { const k = localStorage.key(i) || ''; if (k.indexOf('firebase:authUser:') === 0) { hasAuthRecord = true; break; } } } catch (e) { void e; }
            const online = typeof navigator === 'undefined' || typeof navigator.onLine !== 'boolean' ? true : navigator.onLine;
            const skewMin = Math.round(Math.abs(clockSkewRef.current) / 60000);
            let why = '';
            // الرسالة بتسمّي السبب الحقيقي: لو السجل لسه على الجهاز، عمرنا ما بنقول إن المتصفح مسحه
            // الأول: الحالة اللي بنقدر نثبتها. «المتصفح مسح الدخول» مش بنقولها إلا لو إحنا online
            // ومفيش سجل خالص — مش لما الطلب يفشل والتوكن لسه موجود أو ضاع بسبب الشبكة.
            why = sessionLostNotice({ online, hasAuthRecord, authWhy, skewMin }).reason;
            try {
                const raw = localStorage.getItem('boq.authlog.v1');
                const prevLog = raw ? JSON.parse(raw) : [];
                const entry = { at: Date.now(), why, online, skewMin, ua: (typeof navigator === 'undefined' ? '' : navigator.userAgent).slice(0, 140) };
                localStorage.setItem('boq.authlog.v1', JSON.stringify((Array.isArray(prevLog) ? prevLog : []).concat([entry]).slice(-5)));
            } catch (e) { void e; }
            setToast(`${sessionLostNotice({ online, hasAuthRecord, authWhy, skewMin }).title}: ${why}`);
            }, 6000);
        }
        if (cUser !== null) explicitOutRef.current = false;
    }, [cUser]);

    // خصوصية: لما مفيش حساب مسجّل (بعد تسجيل الخروج أو ضيف)، أي مشروع سحابي كان متخزن على الجهاز لازم يتشال من الجهاز كله
    // (القايمة + سجل النسخ + سجل الملاحظات + النسخة الاحتياطية) — مشاريع الحساب تفضل في السحابة وترجع لما يسجّل دخول تاني.
    useEffect(() => {
        if (cUser !== null || !ready) return;
        // ممنوع نشيل مشاريع الحساب من الجهاز لما الجلسة تقع لوحدها (شبكة أو صلاحية):
        // ده كان بيصفّر القايمة المحفوظة، والمشروع كان بيرجع بعد ما السحابة تتحمّل — يعني فقد بيانات صامت
        if (!explicitOutRef.current) return;
        const cloudEntries = libRef.current.list.filter((e) => e.cloudId);
        if (!cloudEntries.length) return;
        try {
            const ids = new Set<string>();
            cloudEntries.forEach((e) => { ids.add(e.id); if (e.cloudId) ids.add(e.cloudId); });
            const doomed: string[] = [];
            for (let i = 0; i < localStorage.length; i += 1) { const k = localStorage.key(i); if (k && k.includes(':') && ids.has(k.slice(k.lastIndexOf(':') + 1))) doomed.push(k); }
            doomed.forEach((k) => localStorage.removeItem(k));
            // النسخة الاحتياطية: بنشيل منها المشاريع السحابية بس — مشاريع الجهاز بتفضل عشان اسمها يفضل موجود للاسترجاع
            try {
                const rawBak = localStorage.getItem('boq.backup.v1');
                const bak = rawBak ? JSON.parse(rawBak) : null;
                const bakList = bak && bak.lib && Array.isArray(bak.lib.list) ? bak.lib.list.filter((row: { cloudId?: string }) => !row.cloudId) : [];
                if (bakList.length) localStorage.setItem('boq.backup.v1', JSON.stringify({ at: new Date().toISOString(), lib: { current: bakList[0].id, list: bakList } }));
                else localStorage.removeItem('boq.backup.v1');
            } catch (e) { void e; }
        } catch (e) { void e; }
        // تسجيل خروج صريح: هنا بس مسموح نشيل مشاريع الحساب من الجهاز (خصوصية) — وده مسح مقصود
        const rest = libRef.current.list.filter((e) => !e.cloudId);
        if (rest.length) commit({ current: rest.some((e) => e.id === libRef.current.current) ? libRef.current.current : rest[0].id, list: rest }, false, { allowShrink: true });
        else { const id = `p${Date.now()}`; commit({ current: id, list: [{ id, name: 'مشروعي', project: emptyProject() }] }, false, { allowShrink: true }); }
        setCRemote(null);
    }, [cUser, ready, lib]);
    const project = current.project;
    // تقرير البنود اليتيمة: مرة واحدة لكل نسخة مشروع. كان بيتنادى في كل render وجواه مقارنة تربيعية
    // بين البنود اللي ملهاش سابق واللي ملهاش لاحق، وعلى 4000 بند ده بيعلّق الصفحة.
    const orphMemo = useMemo(() => orphanReport(project), [project]);
    // علامة «فيه تعديل لسه» بقت من الكتابة الفعلية بس (main.tsx: markEditing على input/change).
    // قبل كده كانت بتتجدد مع أي تغيير في project أو lib، فكانت بتأجّل أي تحديث جاي من السحابة من غير ما حد بيكتب.
    // «فيه حاجة لسه ما اتسجلتش» على مستوى الصفحة كلها: أي كتابة في خانة أو تعديل بتحط العلم، والبانر بيتابع العلم نفسه
    useEffect(() => {
        const read = () => setEditPending(Number((window as unknown as { __boqDirtyUntil?: number }).__boqDirtyUntil || 0) > Date.now());
        read();
        const id = window.setInterval(read, 1000);
        window.addEventListener('boq:editing', read);
        return () => { window.clearInterval(id); window.removeEventListener('boq:editing', read); };
    }, []);
    setHolidays(effectiveHolidays(project));

    // بدائل الجدول: بنحفظ الجدول الرئيسي وقت أول تطبيق، فكل البدائل بتتحسب منه وتبديلها حر
    // حالة البدايل لكل مشروع: الجدول الأصلي + البديل المطبَّق. state (مش ref) عشان أول رسم بعد
    // إعادة تحميل الصفحة يقرا القيمة المحفوظة، والبديل المطبَّق يفضل معروف ومنسوب لمشروعه.
    const [propBase, setPropBase] = useState<{ id: string; base: Project; key: string | null } | null>(null);
    // البطاقة ما ترسمش رقم «الأصلي» قبل ما المرجع يتحمّل من التخزين: وميض رقم غلط بيبان كأن البيانات ضاعت
    const [propBaseReady, setPropBaseReady] = useState(false);
    // الجدول المرجعي لبدايل الجدول: بيتحفظ مرة واحدة عند فتح المشروع، ومش بيتغيّر بأي تعديل ولا تطبيق بديل.
    // قبل كده كان بيتخزّن جوه scen، وأي تحديث عادي بيمسح scen، فأول «طبّق» بعد كده كان بياخد الجدول المطبَّق
    // نفسه كمرجع — فبطاقة «الأصلي» كانت بتتغيّر بعد كل تطبيق والمقارنة تفقد معناها.
    useEffect(() => {
        setPropBaseReady(false);
        try {
            // المرجع اللي جوه المشروع نفسه (بييجي مع نسخة السحابة) بيغلب أي حاجة على الجهاز
            const inProject = project.baseRef && project.baseRef.base && Array.isArray(project.baseRef.base.items) ? project.baseRef : null;
            if (inProject) {
                setPropBase({ id: current.id, base: inProject.base, key: inProject.key ?? null });
                setPropBaseReady(true);
                return;
            }
            const raw = localStorage.getItem('boq.propbase.v1');
            const saved = raw ? JSON.parse(raw) as { id: string; base: Project; key?: string | null } : null;
            if (saved && saved.base && Array.isArray(saved.base.items)) {
                if (saved.id === current.id) {
                    setPropBase({ id: saved.id, base: saved.base, key: saved.key || null });
                    setPropBaseReady(true);
                    return;
                }
                // السجل بتاع مشروع تاني: ما بنكتبش فوقه أبدًا. مرجع مشروع حد ما بيتبدلش بنسخة مطبَّق عليها
                setPropBase(null);
                setPropBaseReady(true);
                return;
            }
            const entry = { id: current.id, base: project, key: null as string | null };
            setPropBase(entry);
            localStorage.setItem('boq.propbase.v1', JSON.stringify(entry));
            setPropBaseReady(true);
        } catch {
            setPropBase({ id: current.id, base: project, key: null });
            setPropBaseReady(true);
        }
        // بنلتقط المشروع أول ما يفتح، وكمان أول ما المرجع اللي جوه المشروع يوصل (نسخة السحابة بتيجي بعد أول رسم)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [current.id, project.baseRef?.key ?? null]);
    // المدقق بيشتغل لوحده: أول ما مشروع يتفتح، بنراجع العلاقات بالقواعد ونصلّح أي مخالفة قبل ما المستخدم يشوفها
    const autoAuditRef = useRef<string>('');
    useEffect(() => {
        histRef.current = { past: [], future: [] }; // التراجع خاص بكل مشروع: مفيش لقطات من مشروع تاني
        setLinkAudit(null); // تنبيه المراجعة خاص بكل مشروع: ما يتسربش من مشروع لمشروع تاني
        const p = projectRef.current;
        if (!p || !p.items.length) return;
        if (autoAuditRef.current === current.id) return;
        autoAuditRef.current = current.id;
        // المشاريع الكبيرة: مراجعة العلاقات التلقائية بتتأجل. enforceLogic على 2000 بند بياخد عشرات الثواني
        // وعلى المشروع المحفوظ أصلاً هي بتقترح بس ومش بتغيّر حاجة، فمفيش داعي ندفع التمن ده عند الفتح.
        // المستخدم يشغّلها بنفسه من تبويب البنود («اربطهم تلقائي بالقواعد الهندسية»).
        if (p.items.length > BIG_DEFER) { setLinkAudit(auditLinks(p)); return; }
        try {
            const fixed = enforceLogic(p);
            let target = fixed.project;
            const isFresh = freshIds.current.has(current.id) && !fileImported.current.has(current.id);
            if (!isFresh && (fixed.added || fixed.removed)) {
                // مشروع محفوظ بيتفتح: ما نغيّرش علاقاته من نفسنا، نعرض الاقتراح بس
                const base = auditLinks(p);
                setLinkAudit(base.length ? base : [{ kind: 'unclassified', text: `فيه ${arNoun(fixed.added + fixed.removed, 'مخالفة واحدة', 'مخالفتين', 'مخالفات', 'مخالفة')} للقواعد الهندسية لسه ما اتعدّلتش. اضغط «اربطهم تلقائيًا» أو عدّلها من «تعديل العلاقات».` }]);
                return;
            }
            if (fixed.added || fixed.removed) {
                const beforeFix = p;
                const next = { ...target, whatIf: null };
                projectRef.current = next;
                update(next);
                setImportNote(`المدقق راجع العلاقات أوتوماتيك: اتعمل ${fixed.added} رابط واتشال ${fixed.removed} رابط مخالف للقواعد — من غير ما تشغّل حاجة.`);
                setUndo(() => () => { projectRef.current = beforeFix; update(beforeFix); setToast('تم التراجع عن مراجعة العلاقات التلقائية'); });
                setToast(`المدقق صلّح ${arCount(fixed.added + fixed.removed, 'علاقة', 'علاقتين', 'علاقات')} تلقائيًا — اضغط «تراجع» لو مش موافق`);
                target = next;
            }
            setLinkAudit(auditLinks(target));
        } catch (e) { void e; }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [current.id]);
    // النسخة الاحتياطية للروابط خاصة بكل مشروع: بنقراها من المتصفح أول ما المشروع يتفتح
    useEffect(() => {
        try {
            const raw = localStorage.getItem('boq.linksbackup.v1');
            const bak = raw ? JSON.parse(raw) as { pid: string; at: string; n: number; preds: [string, NonNullable<Item['preds']>][] } : null;
            setLinkBak(bak && bak.pid === current.id ? bak : null);
        } catch (e) { void e; setLinkBak(null); }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [current.id]);
    // تراجع/إعادة عام: كل تعديل على المشروع بيتحفظ كنسخة قبل التغيير (آخر 60 خطوة)
    const userEditedRef = useRef('');
    const histRef = useRef<{ past: Project[]; future: Project[] }>({ past: [], future: [] });
    const histSkip = useRef(false);
    const [, setHistTick] = useState(0);
    const applyHist = (target: Project) => {
        histSkip.current = true;
        update(target);
        histSkip.current = false;
    };
    const undoStep = () => {
        const h = histRef.current;
        const prev = h.past.pop();
        if (!prev) { setToast('مفيش تعديل أقدم نرجع له'); return; }
        const now = libRef.current.list.find((entry) => entry.id === libRef.current.current)?.project;
        if (now) h.future.push(now);
        applyHist(prev);
        setHistTick((n) => n + 1);
        setToast('تم التراجع عن آخر تعديل');
    };
    const redoStep = () => {
        const h = histRef.current;
        const next = h.future.pop();
        if (!next) { setToast('مفيش تعديل ملغي نعيده'); return; }
        const now = libRef.current.list.find((entry) => entry.id === libRef.current.current)?.project;
        if (now) h.past.push(now);
        applyHist(next);
        setHistTick((n) => n + 1);
        setToast('تمت إعادة التعديل');
    };
    const logEntry = (before: Project, after: Project) => logChange(before, after);
    const update = (rawNext: Project, keepScen = false, expectId?: string): boolean => {
        // خانة رقم بتستنى ٣٠٠ مللي قبل ما تبعت — لو المستخدم بدّل المشروع في النص، التعديل ده بتاع مشروع
        // تاني مش اللي قدامه دلوقتي: بنلغيه بهدوء، مفيش كتابة على الجديد ولا على القديم.
        if (expectId && libRef.current.current !== expectId) return false;
        userEditedRef.current = libRef.current.current;
        // التعديل العادي مش بيمسح البديل المطبَّق: العلامة بتتبع المشروع مش الجلسة
        void keepScen;
        setAiPend(null);
        // ممنوع نلمس روابط الملف هنا: breakCycles كان بيمسح روابط أصلية من الملف من غير ما حد يطلب.
        // منع الحلقات بقى عند توليد المقترح وعند الاعتماد، والجدول بيعرض تحذير لو فيه حلقة.
        let next = rawNext;
        const prevProject = libRef.current.list.find((entry) => entry.id === libRef.current.current)?.project;
        if (prevProject) {
            const entry = logEntry(prevProject, next);
            if (entry) next = { ...next, log: (next.log || []).concat([entry]).slice(-200) };
        }
        if (!histSkip.current) {
            const before = libRef.current.list.find((entry) => entry.id === libRef.current.current)?.project;
            if (before && JSON.stringify(before) !== JSON.stringify(next)) {
                histRef.current.past.push(before);
                if (histRef.current.past.length > 60) histRef.current.past.shift();
                histRef.current.future = [];
                setHistTick((n) => n + 1);
            }
        }
        const latest = libRef.current;
        return commit({ ...latest, list: latest.list.map((entry) => (entry.id === latest.current ? { ...entry, project: next } : entry)) });
    };
    // حذف بند من أي مكان (قايمة البنود أو تفاصيل البند): بيشيل البند وأي علاقة بتشاور عليه.
    // مفيش سؤال «متأكد؟» على التليفون: البند بيترجع بزرار «تراجع» في نفس اللحظة،
    // فاللمسة الغلط ما بتضيّعش بند ولا بتسأل مرتين على نفس البند.
    const delItem = (gone: string) => {
        const back = project;
        const it = project.items.find((x) => x.id === gone);
        const name = it ? it.name : 'بند';
        const kept = project.items.filter((x) => x.id !== gone);
        const dangling = kept.reduce((acc, x) => acc + (x.preds || []).filter((pr) => pr.id === gone).length, 0);
        update({ ...project, items: kept.map((x) => ((x.preds || []).some((pr) => pr.id === gone) ? { ...x, preds: (x.preds || []).filter((pr) => pr.id !== gone) } : x)), whatIf: null });
        setImportNote('');
        setToast(dangling ? `اتشال «${name}» ومعاه ${arRel(dangling)} كانت بتشاور عليه` : `اتشال «${name}»`);
        setUndo(() => () => { projectRef.current = back; update(back); setToast(`رجّعنا «${name}» زي ما كان`); });
        setDelAsk('');
        setOpenId(null);
    };
    // Esc بيقفل النوافذ المفتوحة (تصدير/مراجعة استيراد)
    useEffect(() => {
        const onEsc = (event: KeyboardEvent) => {
            if (event.key !== 'Escape') return;
            if (exportOpen && !exporting) { event.preventDefault(); setExportOpen(false); return; }
            if (importReview) { event.preventDefault(); setImportReview(null); return; }
            if (dupAsk) { event.preventDefault(); setDupAsk(null); return; }
            if (rulesAsk) { event.preventDefault(); setRulesAsk(false); }
        };
        window.addEventListener('keydown', onEsc);
        return () => window.removeEventListener('keydown', onEsc);
    });
    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            if (!(event.ctrlKey || event.metaKey)) return;
            const el = event.target as HTMLElement | null;
            const tag = (el?.tagName || '').toLowerCase();
            if (tag === 'input' || tag === 'textarea' || el?.isContentEditable) return;
            const key = event.key.toLowerCase();
            if (key === 'z' && !event.shiftKey) { event.preventDefault(); undoStep(); return; }
            if ((key === 'z' && event.shiftKey) || key === 'y') { event.preventDefault(); redoStep(); }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    });
    const switchTo = (id: string) => {
        setAiPend(null);
        setOpenId(null);
        setConfirmClear(false);
        setConfirmDelete(false);
        commit({ ...libRef.current, current: id }, false, { noVersion: true });
    };
    // فتح مشروع من المكتبة: بنقفل المكتبة، بنروح لأول تاب، وبنأكد للمستخدم باسم المشروع
    const openEntry = (id: string) => {
        const entry = libRef.current.list.find((x) => x.id === id);
        const label = entry?.name || 'مشروع بدون اسم';
        setLibOpening(id);
        // بنسيب فريم واحد للرسم عشان الزرار يبان «بيفتح…» قبل ما الشاشة تتغير
        window.setTimeout(() => {
            switchTo(id);
            // المشروع المفتوح بيدخل على لوحة التحكم — هي الصفحة الرئيسية الجديدة
            setPage('home');
            window.scrollTo({ top: 0 });
            setLibOpen(false);
            setLibOpening('');
            setToast(`فتح: ${label}`);
        }, 0);
    };
    const newProject = () => { setSu({ name: '', client: '', location: '', start: todayISO(), deadline: '', weekend: '5,6' }); setSetupOpen(true); };
    const createFromSetup = () => {
        const id = uid();
        const name = su.name.trim() || `مشروع ${libRef.current.list.length + 1}`;
        const proj: Project = { ...emptyProject(), start: su.start || emptyProject().start, weekend: su.weekend.split(',').map(Number), holidayPack: defaultPack(), deadline: su.deadline, client: su.client.trim(), location: su.location.trim() };
        setOpenId(null);
        const base = chosenFlag ? libRef.current.list : [];
        commit({ current: id, list: base.concat([{ id, name, project: proj }]) });
        setChosenFlag(true); setSetupOpen(false); setPage('items'); window.scrollTo({ top: 0 });
    };
    const downloadBackup = () => {
        try {
            const blob = new Blob([JSON.stringify({ at: new Date().toISOString(), lib: libRef.current })], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url; link.download = `جدول-نسخة-احتياطية-${todayISO()}.json`;
            document.body.appendChild(link); link.click(); link.remove();
            window.setTimeout(() => URL.revokeObjectURL(url), 1500);
            setToast('اتنزّلت نسخة احتياطية من كل مشاريعك على جهازك.');
        } catch (e) { setToast('معرفتش أنزّل النسخة الاحتياطية.'); }
    };
    const restoreBackup = () => {
        try {
            const raw = localStorage.getItem('boq.backup.v1');
            const bk = raw ? JSON.parse(raw) as { at: string; lib: Lib } : null;
            if (!bk || !bk.lib || !Array.isArray(bk.lib.list) || !bk.lib.list.length) { window.alert('مفيش نسخة احتياطية محفوظة لسه. بتتحفظ تلقائياً قبل كل استيراد أو استرجاع.'); return; }
            askThen({ title: 'استرجاع النسخة الاحتياطية', body: `هيرجّع كل مشاريعك لنسخة ${bk.at.slice(0, 16).replace('T', ' ')} (${arProj(bk.lib.list.length)}). المشاريع الحالية هتتبدل.`, label: 'أيوه، رجّع النسخة', danger: true, yes: () => commit(bk.lib, true) });
            return;
        } catch (e) { window.alert('النسخة الاحتياطية تالفة.'); }
    };
    useEffect(() => {
        if (!loaded) return undefined;
        // بنعيد الفحص كام مرة بعد التحميل لأن المكتبة بتوصل بعد أول رسم
        let tries = 0;
        const id = window.setInterval(() => {
            tries += 1;
            const clean = staleDemos().filter((e) => !demoWasEdited(e)).map((e) => e.id);
            if (clean.length) { refreshDemo(clean); window.clearInterval(id); return; }
            if (tries >= 20) window.clearInterval(id);
        }, 500);
        return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [loaded]);
    const [demoRefreshAsk, setDemoRefreshAsk] = useState<string[] | null>(null);
    const currentDemo = () => libRef.current.list.find((e) => !e.cloudId && !e.broken && e.project.demoSeed === DEMO_SEED && demoFingerprint(e.project) === demoFingerprint(SAMPLE));
    // ديمو قديم متخزن (من بيلد أقدم): لو محدش عدّله بنحدّثه في مكانه، ولو عدّله بنسأله الأول
    const staleDemos = () => libRef.current.list.filter((e) => !e.cloudId && !e.broken && !!e.project.demoSeed && e.project.demoSeed !== DEMO_SEED);
    const demoWasEdited = (e: LibEntry) => Array.isArray(e.project.log) && e.project.log.length > 0;
    const refreshDemo = (ids: string[]) => {
        const lib = libRef.current;
        commit({ ...lib, list: lib.list.map((e) => (ids.includes(e.id) ? { ...e, project: { ...structuredClone(SAMPLE), name: e.name } } : e)) });
        setToast(ids.length === 1 ? 'حدّثنا النسخة التجريبية لآخر بيانات — مشاريعك التانية زي ما هي.' : `حدّثنا ${arProj(ids.length)} نسخة تجريبية قديمة — مشاريعك التانية زي ما هي.`);
    };
    const demoName = () => {
        const base = 'مشروع تجريبي';
        const used = new Set(libRef.current.list.map((e) => e.name));
        if (!used.has(base)) return base;
        const revised = `${base} (الجدول المحدّث)`;
        if (!used.has(revised)) return revised;
        let n = 2;
        while (used.has(`${revised} ${n}`)) n += 1;
        return `${revised} ${n}`;
    };
    const addDemoCopy = () => {
        try { localStorage.setItem('boq.backup.v1', JSON.stringify({ at: new Date().toISOString(), lib: libRef.current })); } catch (e) { void e; }
        // نسخة واحدة تكفي: بنعيد استخدام اللي موجودة بدل ما نكدّس صفوف بنفس الاسم
        const existing = currentDemo();
        if (existing) {
            commit({ ...libRef.current, current: existing.id });
            setDemoConfirm(false); setChosenFlag(true); setSetupOpen(false); setPage('home'); window.scrollTo({ top: 0 });
            setToast(`فتحنا النسخة التجريبية «${existing.name}» — ومشروعك اللي قبلها زي ما هو.`);
            return;
        }
        const id = uid();
        const nm = demoName();
        commit({ current: id, list: libRef.current.list.concat([{ id, name: nm, project: structuredClone(SAMPLE) }]) });
        setOpenId(null); setImportNote(''); setRelReview(false);
        setDemoConfirm(false); setChosenFlag(true); setSetupOpen(false); setPage('home'); window.scrollTo({ top: 0 });
        setToast(`اتعملت النسخة التجريبية «${nm}» — ومشروعك السابق زي ما هو في المكتبة.`);
    };
    const enterDemo = () => {
        const existing = currentDemo();
        if (existing) commit({ ...libRef.current, current: existing.id });
        else { const id = uid(); commit({ current: id, list: libRef.current.list.concat([{ id, name: demoName(), project: structuredClone(SAMPLE) }]) }); }
        setChosenFlag(true); setSetupOpen(false); setPage('home'); window.scrollTo({ top: 0 });
    };
    // بداية مشروع من قالب قطاع: مشروع جديد بالكامل، ومشروع المستخدم الحالي مش بيتلمس
    const applyTemplate = (t: TemplateLike) => {
        const { project, name } = projectFromTemplate(t, todayISO());
        const id = uid();
        commit({ current: id, list: libRef.current.list.concat([{ id, name, project }]) });
        setChosenFlag(true); setSetupOpen(false); setPage('home'); window.scrollTo({ top: 0 });
    };
    const newProjectOld = () => {
        const id = uid();
        const name = `مشروع ${libRef.current.list.length + 1}`;
        setOpenId(null);
        commit({ current: id, list: libRef.current.list.concat([{ id, name, project: emptyProject() }]) });
    };
    const duplicateProject = () => {
        const id = uid();
        setOpenId(null);
        commit({ current: id, list: libRef.current.list.concat([{ id, name: `${current.name} (نسخة)`, project: JSON.parse(JSON.stringify(current.project)) }]) }, true);
    };
    const renameProject = (name: string) => {
        const latest = libRef.current;
        commit({ ...latest, list: latest.list.map((entry) => (entry.id === latest.current ? { ...entry, name } : entry)) });
    };
    const renameEntry = (id: string, name: string) => {
        commit({ ...libRef.current, list: libRef.current.list.map((x) => (x.id === id ? { ...x, name } : x)) });
    };
    const duplicateEntry = (id: string) => {
        const src = libRef.current.list.find((x) => x.id === id);
        if (!src) return;
        // ضغطة واحدة = نسخة واحدة: الضغط المزدوج كان بيعمل نسختين بنفس الاسم ونسختين في السحابة
        if (!cloudLock()) return;
        const nid = uid();
        // W-5: مفيش نسختين بنفس الاسم — لو الاسم متاخد نزوّد رقم
        const taken = new Set(libRef.current.list.map((x) => (x.name || '').trim()).concat(cRows.map((x) => (x.name || '').trim())));
        let copyName = `${src.name} (نسخة)`;
        let cn = 2;
        while (taken.has(copyName)) { copyName = `${src.name} (نسخة ${cn})`; cn += 1; }
        const copyProject = JSON.parse(JSON.stringify(src.project));
        commit({ ...libRef.current, list: libRef.current.list.concat([{ id: nid, name: copyName, project: copyProject }]) }, true);
        const m = cm;
        if (!m || !cUser || cBlocked) { setCMsg('اتعملت نسخة على جهازك. سجّل الدخول عشان النسخ تتحفظ في حسابك وتفتحها من أي جهاز.'); return; }
        const cid = uid() + uid();
        const data = JSON.stringify(copyProject);
        setCBusy(true); setCSavingId(nid);
        void m.createRemote(cid, cUser, copyName, data).then(async (ts) => {
            const ok = await m.confirmRemote(cid, data);
            if (!ok) { setCMsg(`اتعملت نسخة «${copyName}» على جهازك، بس الحفظ في حسابك ما اتأكدش من السيرفر — جرّب «حفظ في السحابة» تاني.`); return; }
            revRef.current[cid] = ts; lastSent.current[cid] = data; setAckId(cid);
            commit({ ...libRef.current, list: libRef.current.list.map((x) => (x.id === nid ? { ...x, cloudId: cid, role: 'owner' as Role } : x)) });
            setCRows((rows) => (rows.some((r) => r.id === cid) ? rows : rows.concat([{ id: cid, name: copyName, role: 'owner' as Role }])));
            setCMsg(`اتعملت نسخة «${copyName}» واتحفظت في حسابك.`);
        }).catch((e) => cErr(`اتعملت نسخة على جهازك، بس مقدرتش أحفظها في حسابك: ${humanCode(String((e as Error).message || e))}`)).finally(() => { setCBusy(false); setCSavingId(null); });
    };
    // «حفظ» سريع: بيزامن آخر حالة للمشروع الحالي على السحابة فورًا (مش نسخة جديدة)
    const saveNow = () => {
        const cid = current.cloudId;
        const m = cm;
        if (!m || !cUser || cBlocked) { setToast('المشروع محفوظ على جهازك. سجّل الدخول عشان يتحفظ في حسابك ويتفتح من أي جهاز.'); return; }
        if (!cid) { void enableCloudFor(current.id); return; }
        const data = JSON.stringify(project);
        setCMsg(null); setCSideMsg(null);
        setCBusy(true); setCSavingId(current.id);
        setAckId('');
        void m.pushRemote(cid, current.name, data).then(async (ts) => {
            const ok = await m.confirmRemote(cid, data);
            if (!ok) { setSyncNote('الحفظ ما اتأكدش من السيرفر — جرّب تاني.'); setToast('الحفظ ما اتأكدش من السيرفر. الشغل محفوظ على جهازك — اضغط «حفظ» تاني.'); return; }
            revRef.current[cid] = ts; lastSent.current[cid] = data; setAckId(cid);
            void m.indexTouch(cUser, cid, ts);
            setSyncNote('اتحفظ في السحابة ✓');
            setToast('اتحفظت آخر نسخة في حسابك ✓');
        }).catch((e) => setToast(`مقدرتش أحفظ في السحابة: ${humanCode(String((e as Error).message || e))}`)).finally(() => { setCBusy(false); setCSavingId(null); });
    };
    // «حفظ باسم» بمعنى ملف: بينزّل نسخة من المشروع على جهاز المستخدم وينفتح له مكان الحفظ في المتصفح
    const saveEntryFile = (id: string) => {
        const entry = libRef.current.list.find((x) => x.id === id);
        if (!entry) return;
        const safe = (entry.name || 'مشروع').replace(/[\\/:*?"<>|]+/g, '-');
        const payload = { format: 'boq-schedule', version: 1, kind: 'project', exportedAt: new Date().toISOString(), name: entry.name, project: entry.project };
        const url = URL.createObjectURL(new Blob([JSON.stringify(payload)], { type: 'application/json' }));
        const a = document.createElement('a');
        a.href = url; a.download = `${safe}.boq.json`; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
        setToast(`اتنزّل ملف المشروع: ${safe}.boq.json — تقدر ترجّعه من «افتح ملف مشروع»`);
    };
    const enableCloudFor = async (id: string) => {
        if (!cm || !cUser || cBlocked) return;
        const entry = libRef.current.list.find((x) => x.id === id);
        if (!entry || entry.cloudId) return;
        if (!cloudLock()) return;
        setCBusy(true); setCSavingId(id); setCSideMsg(null);
        try {
            const cid = uid() + uid();
            const data = JSON.stringify(entry.project);
            const saySave = (m: string) => { setCMsg(m); setCSaveNote(m); };
            const stopTick = cloudSaveProgress(entry.project.items.length, data.length, saySave);
            let ts: number;
            try { ts = await cm.createRemote(cid, cUser, entry.name, data); } finally { stopTick(); setCSaveNote(''); }
            const ack = await cm.confirmRemote(cid, data);
            if (!ack) throw new Error('unconfirmed');
            revRef.current[cid] = ts; lastSent.current[cid] = data; setAckId(cid);
            commit({ ...libRef.current, list: libRef.current.list.map((x) => (x.id === id ? { ...x, cloudId: cid, role: 'owner' as Role } : x)) });
            setCRows((rows) => (rows.some((r) => r.id === cid) ? rows : rows.concat([{ id: cid, name: entry.name, role: 'owner' as Role }])));
            setCMsg(`«${entry.name}» اتحفظ في حسابك — أي تعديل بيتزامن أوتوماتيك.`);
            setCSideMsg({ tone: 'ok', text: `«${entry.name}» اتحفظ في حسابك — أي تعديل بيتزامن أوتوماتيك.` });
        } catch (e) { const raw = String((e as Error).message || e); const t = raw === 'unconfirmed' ? 'الحفظ ما اتأكدش من السيرفر — جرّب تاني.' : `مقدرتش أحفظ في حسابك: ${humanCode(raw)}`; cErr(t); setCSideMsg({ tone: 'err', text: t }); } finally { setCBusy(false); setCSavingId(null); }
    };
    const askDeleteEntry = (id: string) => {
        const entry = libRef.current.list.find((x) => x.id === id);
        if (!entry) return;
        setDelProj({ id, name: entry.name || 'مشروع بدون اسم', versions: loadVersions(id).length, cloud: !!(entry.cloudId && entry.role === 'owner' && cUser), last: libRef.current.list.length <= 1 });
    };
    const confirmDeleteEntry = () => {
        const ask = delProj;
        if (!ask) return;
        const entry = libRef.current.list.find((x) => x.id === ask.id);
        setDelProj(null);
        if (!entry) return;
        const snap = JSON.parse(JSON.stringify(entry)) as LibEntry;
        if (ask.cloud) { snap.cloudId = undefined; snap.role = undefined; }
        const snaps = loadVersions(ask.id);
        const wasLast = libRef.current.list.length <= 1;
        deleteEntry(ask.id);
        setToast(wasLast ? `اتفضّى «${ask.name}» — كان المشروع الوحيد، فالمكتبة سايباله مكان مشروع فاضي.${ask.cloud ? ' والنسخة السحابية اتمسحت.' : ''}` : `اتمسح «${ask.name}».${ask.cloud ? ' والنسخة السحابية اتمسحت معاه — «تراجع» هيرجّعه على الجهاز بس.' : ''}`);
        setUndo(() => () => {
            // المشروع رجع بقرار المستخدم — المعرّف يخرج من قايمة المسح في نفس اللحظة
            unmarkDeleted(snap.id);
            const cur = libRef.current;
            if (cur.list.some((x) => x.id === snap.id)) {
                if (wasLast) {
                    commit({ current: snap.id, list: cur.list.map((x) => (x.id === snap.id ? snap : x)) }, false, { allowShrink: false });
                    if (snaps.length) writeVersions(snap.id, snaps);
                    setToast(`رجّعنا محتوى «${ask.name}»${snaps.length ? ` ومعاه ${arNoun(snaps.length, 'نسخة واحدة', 'نسختين', 'نسخ', 'نسخة')} محفوظة` : ''}.`);
                    return;
                }
                setToast('المشروع موجود في المكتبة خلاص.'); return;
            }
            commit({ current: snap.id, list: cur.list.concat([snap]) }, false, { allowShrink: false });
            if (snaps.length) writeVersions(snap.id, snaps);
            setToast(`رجّعنا «${ask.name}»${snaps.length ? ` ومعاه ${arNoun(snaps.length, 'نسخة واحدة', 'نسختين', 'نسخ', 'نسخة')} محفوظة` : ''}.`);
        });
    };
    // مسح النسخة اللي على الجهاز بس — نفس المسار اللي المكتبة بتستخدمه
    const dropLocalEntry = (id: string) => {
        const latest = libRef.current;
        if (!latest.list.some((x) => x.id === id)) return;
        markDeleted(id);
        clearVersions(id);
        if (latest.list.length <= 1) {
            // آخر مشروع: المكان بيفضل (التطبيق مش بيشتغل بمكتبة فاضية) بس الاسم والمحتوى بيروحوا
            commit({ current: latest.current, list: latest.list.map((x) => ({ ...x, name: 'مشروع جديد', project: emptyProject(), cloudId: undefined, role: undefined })) }, false, { allowShrink: true });
            return;
        }
        const rest = latest.list.filter((x) => x.id !== id);
        commit({ current: latest.current === id ? rest[0].id : latest.current, list: rest }, false, { allowShrink: true });
        // المسح لازم يثبت على التخزين فورًا: الكتابة العادية مؤجّلة 600ms، ولو الصفحة اتقفلت
        // أو اتعمل ريفريش في النافذة دي التخزين بيرجع القايمة القديمة ومعاها الصف الممسوح
        try { localStorage.setItem('boq.projects.v1', JSON.stringify(libRef.current)); } catch (e) { void e; }
    };
    const deleteEntry = (id: string) => {
        const latest = libRef.current;
        const entry = latest.list.find((x) => x.id === id);
        if (!entry) return;
        if (entry.cloudId && entry.role === 'owner' && cm && cUser) {
            // الصف بيتشال من «مشاريع في السحابة» فورًا، وإلا المكتبة كانت بترجّعه وتوهم إن المسح فشل
            const delId = entry.cloudId; const delName = entry.name || 'مشروع بدون اسم';
            setCRows((rows) => rows.filter((row) => row.id !== delId));
            setCDel({ id: delId, name: delName });
            setCDelMsg({ tone: 'busy', text: 'بيمسح من السحابة… استنى شوية.' });
            void cm.deleteRemote(delId, cUser).then((res) => {
                if (res.project === 'ok') setCDelMsg({ tone: 'ok', text: `اتمسح «${delName}» من جهازك ومن السحابة (المعرّف: ${delId}). ${res.gone ? 'المستند كان اتمسح قبل كده، وشيلنا الصف المتبقي من الفهرس.' : 'وراجعنا إن مستند المشروع مبقاش موجود في السحابة.'}` });
                else setCDelMsg({ tone: 'err', text: `اتمسح من جهازك، بس مسح النسخة السحابية فشل والمشروع لسه موجود في السحابة (المعرّف: ${delId}). اضغط «امسح من السحابة» تاني.` });
            }).catch(() => setCDelMsg({ tone: 'err', text: `اتمسح من جهازك، بس مقدرتش أمسح النسخة السحابية، المشروع ممكن يكون لسه في السحابة (المعرّف: ${delId}).` }));
        }
        dropLocalEntry(id);
    };
    // كنس لمرة واحدة عند التحميل: سجلات نسخ لمشاريع مش موجودة في المكتبة خلاص
    useEffect(() => {
        // M-1: الكنس ده مش مستعجل — بنأجّله لبعد أول رسم عشان الفتح ما يتعلّقش
        // ممنوع الكنس قبل ما المكتبة الحقيقية تتحمّل: الكنس بمكتبة فيها صف واحد بس بيمسح سجلات نسخ كل المشاريع التانية
        const run = () => {
            if (!loadedRef.current) return;
            try {
                const ids = libRef.current.list.map((x) => x.id);
                // سجل نسخ فيه محتوى حقيقي ممنوع يكون مرشح للكنس، حتى لو صفّه مش في المكتبة
                const keepContent = orphanVersionIds(ids).filter((id) => {
                    const snaps = loadVersions(id);
                    const last = snaps.length ? snaps[snaps.length - 1] : null;
                    const proj = last ? (last.project as { items?: unknown[] } | null) : null;
                    return !!(proj && Array.isArray(proj.items) && proj.items.length > 0);
                });
                // ممنوع يمسح سجل نسخة مشروع فاضي من غير ما يقول: ده فقد بيانات مالوش رجعة
                const droppedIds = orphanVersionIds(ids).filter((id) => !keepContent.includes(id));
                const removed = sweepVersions(ids.concat(keepContent));
                if (removed > 0) {
                    setToast(`اتشال سجل نسخ ${arProj(removed)} لأنه كان لقطة فاضية من غير بنود (${droppedIds.slice(0, 3).join('، ')}${droppedIds.length > 3 ? '…' : ''}) — الرجوع ليه مش ممكن بعد كده. نزّل نسخة احتياطية لو محتاجهم.`);
                }
            } catch (e) { void e; }
        };
        const w = window as unknown as { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => number };
        const t = w.requestIdleCallback ? w.requestIdleCallback(run, { timeout: 2500 }) : window.setTimeout(run, 800);
        return () => { window.clearTimeout(t as number); };
    }, []);
    const deleteProject = () => {
        setConfirmDelete(false);
        setOpenId(null);
        deleteEntry(libRef.current.current);
    };

    useEffect(() => {
        let on = true;
        let settled = false;
        // M-1: السحابة مش شرط تفتح عشان نشتغل — لو اتأخرت أكتر من 8 ثواني بنقول للمستخدم بصراحة
        const slow = window.setTimeout(() => { if (on && !settled) setSyncNote('السحابة بتتأخر في الاتصال. شغلك على الجهاز شغال عادي، والمزامنة هتكمل لوحدها لما الاتصال يرجع.'); }, 8000);
        fetch('/version.json?skew=' + Date.now(), { cache: 'no-store' }).then((r) => { const d = r.headers.get('date'); if (d) { const t = new Date(d).getTime(); if (isFinite(t)) clockSkewRef.current = Date.now() - t; } }).catch(() => undefined);
        import('./cloud').then((m) => { if (on) { settled = true; window.clearTimeout(slow); setCm(m); m.onUser((u, why) => { try { if (u) sessionStorage.setItem('boq.authhint', '1'); else sessionStorage.removeItem('boq.authhint'); } catch (e) { void e; } setAuthWhy(why || null); setCUser(u); }); } }).catch(() => { settled = true; window.clearTimeout(slow); setCUser(null); });
        return () => { on = false; window.clearTimeout(slow); };
    }, []);
    // حالة حظر الحساب من لوحة الإدارة: بتوقف أي مزامنة سحابية (الشغل المحلي شغال عادي)
    useEffect(() => {
        if (!cm || !cUser) { setCBlocked(false); return undefined; }
        return cm.watchBlocked(cUser, setCBlocked);
    }, [cm, cUser]);
    // حالة بريميوم مدى الحياة من لوحة الإدارة: بتفتح ميزات «سلاحك السري» من غير حدود — وحساب مالك الموقع دايمًا بريميوم
    useEffect(() => {
        if (!cm || !cUser) { setCPremium(false); setPremVal(null); return undefined; }
        if (cUser.uid === ADMIN_UID) { setCPremium(true); setPremVal(true); }
        cm.loadPremiumValue(cUser).then((v) => { setPremVal(v); setCPremium((prev) => prev || premiumActive(v)); }).catch(() => undefined);
        return cm.watchPremium(cUser, (on) => { setCPremium(on || cUser.uid === ADMIN_UID); });
    }, [cm, cUser]);
    // عداد المحاولات المجانية لـ«سلاحك السري»: سحابي لكل حساب — القواعد بتمنع التصفير أو المسح من جهاز المستخدم
    useEffect(() => {
        if (!cm || !cUser) { setAiUsage(null); setAiUsageErr(false); return undefined; }
        let on = true;
        setAiUsageErr(false);
        cm.loadAiUsage(cUser).then((u) => { if (on) setAiUsage(u); }).catch((e) => { if (on) { setAiUsageErr(true); setAiUsageCode((e && (e as Error).message) || 'unknown'); } });
        return () => { on = false; };
    }, [cm, cUser, aiUsageTick]);
    const consumeAi = (feature: AiFeature) => {
        setAiUsage((prev) => ({ ...(prev || { ask: 0, cmd: 0, radar: 0, report: 0, ready: 0, film: 0, late: 0 }), [feature]: ((prev && prev[feature]) || 0) + 1 }));
        if (cm && cUser) cm.bumpAiUsage(cUser, feature).then((n) => setAiUsage((prev) => (prev ? { ...prev, [feature]: n } : prev))).catch(() => undefined);
    };
    const cloudIds = lib.list.filter((e) => e.cloudId).map((e) => `${e.id}:${e.cloudId}`).join(',');
    useEffect(() => {
        if (!cm || !cUser) { setCRows([]); return undefined; }
        return cm.watchLists(cUser, (rows) => { cRefSeen.current += 1; setCloudLoaded(true); if (rows.length) setCloudProven(true); setCRows(rows); });
    }, [cm, cUser, cRefTick]);
    // قراءة REST مستقلة: الـ SDK بيرمي snapshot فاضي قبل ما البيانات توصل، فالفراغ مش دليل — والقراءة دي كمان بتعيد المحاولة لوحدها
    useEffect(() => {
        if (!cm || !cUser) { setCloudProven(false); return undefined; }
        let alive = true;
        const timers = [0, 4000, 12000].map((ms) => setTimeout(() => {
            void cm.listNow(cUser).then((rows) => {
                if (!alive) return;
                setCloudProven(true);
                setCRows((prev) => {
                    const seen = new Set(prev.map((r) => r.id));
                    const add = rows.filter((r) => !seen.has(r.id)).map((r) => ({ id: r.id, name: r.name, role: r.role }));
                    return add.length ? prev.concat(add) : prev;
                });
            }).catch(() => undefined);
        }, ms));
        return () => { alive = false; timers.forEach((t) => clearTimeout(t)); };
    }, [cm, cUser, cRefTick]);
    // بعد ما الفهرس يتقرا: رسالة صريحة بعدد المشاريع أو إن الحساب فاضي
    useEffect(() => {
        if (!cRefBusy) return;
        const t = setTimeout(() => {
            if (!cRefSeen.current && !cloudProven) setCRefMsg({ text: 'معرفناش نجيب قائمة مشاريعك من السحابة. جرّب «حدّث القائمة» تاني، ولو المشكلة فضلت كلّمنا.', err: true });
            else if (!cloudProven) setCRefMsg({ text: 'لسه بجيب قائمة مشاريعك من السحابة… لو ما ظهرتش خلال ثواني، جرّب «حدّث القائمة».', err: false });
            else setCRefMsg(cRows.length ? { text: `قائمة مشاريعك اتحدّثت: عندك ${arProj(cRows.length)} في حسابك.`, err: false } : { text: 'حسابك لسه مفيهوش مشاريع على السحابة.', err: false });
            setCRefBusy(false);
        }, 2500);
        return () => clearTimeout(t);
    }, [cRefBusy, cRows.length]);
    // مكتبة الإنتاجية في السحابة
    const libSynced = useRef(false);
    useEffect(() => {
        if (!cm || !cUser || !loaded) { libSynced.current = false; return; }
        void cm.loadLibCloud(cUser).then((json) => {
            if (json) {
                try {
                    const remote = JSON.parse(json) as ProdEntry[];
                    const have = new Set(prodLibRef.current.map((e) => e.id));
                    const merged = prodLibRef.current.concat(remote.filter((e) => !have.has(e.id)));
                    if (merged.length !== prodLibRef.current.length) saveLib(merged);
                } catch (e) { void e; }
            }
            libSynced.current = true;
        }).catch(() => void 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [cm, cUser, loaded]);
    useEffect(() => {
        if (!cm || !cUser || !libSynced.current) return undefined;
        const t = setTimeout(() => { void cm.saveLibCloud(cUser, JSON.stringify(prodLib)).catch(() => void 0); }, 1200);
        return () => clearTimeout(t);
    }, [cm, cUser, libRaw]);
    useEffect(() => {
        if (!cm || !cUser || !loaded) return;
        void cm.loadProfile(cUser).then((json) => { if (json && !prof.name && !prof.company) { try { setProfRaw(JSON.parse(json)); } catch (e) { void e; } } }).catch(() => void 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [cm, cUser, loaded]);
    useEffect(() => {
        if (!cm || !cUser || !libSynced.current) return undefined;
        const t = setTimeout(() => { void cm.saveProfile(cUser, JSON.stringify(prof)).catch(() => void 0); }, 1500);
        return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [cm, cUser, profRaw]);
    // تطبيق نسخة السحابة على مشروع محلي: لو عندنا تعديلات محلية لسه ما اترفعت، بندمج بدل ما نستبدل
    const applyRemoteProject = (cid: string, entryId: string, r: Remote) => {
        const localEntry = libRef.current.list.find((x) => x.id === entryId);
        if (!localEntry) return;
        let np: Project | null = null;
        try { np = normalize(JSON.parse(r.data) as Project); } catch (e) { void e; }
        if (!np) return;
        const local = localEntry.project;
        const localJson = JSON.stringify(local);
        const localDirty = lastSent.current[cid] !== localJson;
        let next: Project = np;
        let conflicts = 0;
        if (localDirty && localJson !== JSON.stringify(np)) {
            const baseP = lastSent.current[cid] ? (() => { try { return JSON.parse(lastSent.current[cid]) as Project; } catch (e) { void e; return null; } })() : null;
            const m = mergeProjects(local, np, baseP);
            next = m.project; conflicts = m.conflicts;
        }
        // مفيش تغيير حقيقي: بنحدّث العلامات وبس — مفيش كتابة على المكتبة ولا savedAt بيتحرك
        if (JSON.stringify(next) === localJson) {
            revRef.current[cid] = r.updatedAt;
            lastSent.current[cid] = JSON.stringify(np);
            setAckId(cid);
            return;
        }
        // لقطة نسخة بتتعمل لتعديل حقيقي بس: أول ما نستقبل نسخة السحابة بعد الفتح مفيش خط أساس للمقارنة
        // (lastSent فاضي)، والفرق ساعتها معناه «لسه شفناها» مش «المستخدم عدّل» — فمفيش لقطة
        try { if (localJson !== JSON.stringify(next) && lastSent.current[cid]) pushVersion(entryId, local, { force: true }); } catch (e) { void e; }
        revRef.current[cid] = r.updatedAt;
        // خط الأساس للمقارنة: آخر نسخة شفناها من السحابة. من غيرها «فيه تعديلات معلّقة» مش بيتعرف
        lastSent.current[cid] = JSON.stringify(np);
        const latest = libRef.current;
        // الاسم: اللي هو كتبه على الجهاز بيفضل. بناخد اسم السحابة بس لو هو غيّره هناك بعد آخر مرة شفناها
        const curEntry = latest.list.find((x) => x.id === entryId);
        const cloudRenamed = !!curEntry && curEntry.cloudName !== undefined && curEntry.cloudName !== r.name;
        const keepName = cloudRenamed ? r.name : ((curEntry && curEntry.name) || r.name);
        commit({ ...latest, list: latest.list.map((x) => (x.id === entryId ? { ...x, project: next, name: keepName, cloudName: r.name } : x)) });
        // بس لو النسخة اللي عندنا بقت نفس نسخة السحابة بالظبط. لو ضمّينا بنود محلية، لازم نرفعها
        if (JSON.stringify(next) === JSON.stringify(np)) lastSent.current[cid] = JSON.stringify(next);
        setAckId(cid);
        setSyncNote(conflicts ? 'فيه تعارض — دمجت شغلك مع نسخة السحابة' : 'وصل تحديث جديد من السحابة ✓');
    };
    const applyRef = useRef(applyRemoteProject);
    applyRef.current = applyRemoteProject;
    // رفع تعديلات المشروع الحالي
    useEffect(() => {
        const cid = current.cloudId;
        if (!cm || !cUser || !cid || current.role === 'viewer' || cBlocked) { setSyncState('off'); return undefined; }
        // ممنوع أي رفع قبل ما الاشتراك يجيب نسخة السحابة: الرفع الأعمى عند فتح الصفحة كان بيمسح شغل الأجهزة التانية
        if (!cloudSeen[cid]) {
            setSyncState('loading');
            // الاشتراك بيبدأ بعد أول رسم؛ لو ما وصلش في 3 ثواني بنقرا نسخة السحابة بـREST عشان الحفظ ما يتعلّقش أبدًا
            const t0 = window.setTimeout(() => {
                void cm.fetchRemote(cid).then((r) => {
                    try {
                        if (r && r.updatedAt > (revRef.current[cid] || 0)) {
                            applyRef.current(cid, current.id, r);
                        } else if (r) {
                            revRef.current[cid] = r.updatedAt;
                            setAckId(cid);
                        }
                    } catch (er) { void er; }
                    setCloudSeen((p) => ({ ...p, [cid]: true }));
                }).catch(() => setCloudSeen((p) => ({ ...p, [cid]: true })));
            }, 3000);
            return () => window.clearTimeout(t0);
        }
        const data = JSON.stringify(project);
        if (lastSent.current[cid] === data) { setSyncState('synced'); return undefined; }
        setCMsg(null); setCSideMsg(null);
        setSyncNote('بيحفظ في السحابة…');
        setSyncState('local');
        const t = setTimeout(() => {
            setSyncState('pushing');
            cm.pushRemoteIfCurrent(cid, current.name, data, revRef.current[cid] || 0).then(async (res) => {
                if (!res.ok) {
                    // حد تاني كتب بعد النسخة اللي شفناها: ممنوع نرفع فوق شغله — بندمج نسختنا مع نسخته
                    const theirs = normalize(JSON.parse(res.remote.data) as Project);
                    if (!theirs) { setSyncState('conflict'); setSyncNote('فيه نسخة على السحابة مش قادر أدمجها — شغلك محفوظ على جهازك.'); return; }
                    const baseP = lastSent.current[cid] ? (() => { try { return JSON.parse(lastSent.current[cid]) as Project; } catch (e) { void e; return null; } })() : null;
                    const merged = mergeProjects(projectRef.current, theirs, baseP);
                    const latest = libRef.current;
                    const list = latest.list.map((x) => (x.id === current.id ? { ...x, project: merged.project } : x));
                    // التعارض مش بيتحل بصمت: النسخة التانية بتتحفظ كمشروع منفصل باسم واضح
                    if (merged.conflicts) list.push({ id: uid(), name: `${current.name} — نسخة متعارضة ${localStamp()}`, project: theirs });
                    revRef.current[cid] = res.remote.updatedAt;
                    commit({ ...latest, list });
                    setSyncState('local');
                    setSyncNote(merged.conflicts ? 'فيه تعارض — دمجت شغلك مع السحابة وحفظت النسخة التانية' : 'فيه تحديث من السحابة — دمجته مع شغلك');
                    return;
                }
                const ok = await cm.confirmRemote(cid, data);
                if (!ok) { setSyncNote('الحفظ ما اتأكدش من السيرفر — جرّب «حفظ».'); setSyncState('local'); return; }
                revRef.current[cid] = res.ts; lastSent.current[cid] = data; setAckId(cid); void cm.indexTouch(cUser, cid, res.ts); setSyncNote('اتحفظ في السحابة ✓'); setSyncState('synced');
            })
                .catch((e) => { setSyncState('local'); setSyncNote(`مقدرتش أحفظ في السحابة (${humanCode(String((e as Error).message || e))}). الشغل محفوظ عندك على الجهاز.`); });
        }, 900);
        return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [cm, cUser, project, current.cloudId, current.name, current.role, cBlocked, cloudSeen, netBack]);
    // شبكة أمان: استطلاع خفيف كل 6 ثواني — الـwebsocket مش مضمون على كل الشبكات، والتحديث ما يضيعش
    useEffect(() => {
        const cid = current.cloudId;
        if (!cm || !cUser || !cid || current.role === 'viewer' || cBlocked || !cloudSeen[cid]) return undefined;
        const tick = () => {
            if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
            void cm.fetchRemote(cid).then((r) => {
                if (!r || !r.updatedAt) return;
                if (r.by === cm.clientId || r.updatedAt <= (revRef.current[cid] || 0)) return;
                if (Number((window as unknown as { __boqDirtyUntil?: number }).__boqDirtyUntil || 0) > Date.now()) return;
                applyRef.current(cid, current.id, r);
            }).catch((e) => { try { (window as unknown as { __boqPollErr?: string }).__boqPollErr = String((e as Error).message || e); } catch (er) { void er; } });
        };
        const id = window.setInterval(tick, 6000);
        return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [cm, cUser, current.cloudId, current.id, current.role, cBlocked, cloudSeen]);
    // استقبال تعديلات من أجهزة/أشخاص تانيين
    useEffect(() => {
        if (!cm || !cUser) return undefined;
        // M-1: الاشتراك في كل مشاريع السحابة بيبدأ بعد أول رسم، مش وهو بيفتح
        let offs: (() => void)[] = [];
        let cancelled = false;
        const subscribe = () => { if (cancelled) return; offs = libRef.current.list.filter((e) => e.cloudId).map((e) => cm.watchRemote(e.cloudId as string, (r) => {
            if (!r) return;
            const cid = e.cloudId as string;
            // أول لقطة من السحابة = عندنا نسخة السحابة، ومن هنا بس الرفع مسموح
            setCloudSeen((prev) => (prev[cid] ? prev : { ...prev, [cid]: true }));
            if (e.cloudId === libRef.current.list.find((x) => x.id === libRef.current.current)?.cloudId) setCRemote(r);
            if (r.by === cm.clientId || r.updatedAt <= (revRef.current[cid] || 0)) return;
            const applyRemote = () => { try { applyRef.current(cid, e.id, r); } catch (er) { void er; } };
            // تعديل محلي لسه ما اترفعش: ممنوع نستبدل المشروع من تحت إيد اللي بيكتب — بنأجّل التحديث لحد ما يسيب الخانة
            const deferRemote = () => {
                if (cancelled) return;
                const until = Number((window as unknown as { __boqDirtyUntil?: number }).__boqDirtyUntil || 0);
                if (Date.now() < until) {
                    setSyncState('incoming');
                    setSyncNote('فيه تحديث من السحابة — هيظهر لما تخلص اللي بتكتبه');
                    window.setTimeout(deferRemote, 1500);
                    return;
                }
                applyRemote();
            };
            deferRemote();
        }, () => setSyncNote('مقدرتش أقرا من السحابة (صلاحية أو إنترنت).'))); };
        const w = window as unknown as { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => number };
        const h = w.requestIdleCallback ? w.requestIdleCallback(subscribe, { timeout: 3000 }) : window.setTimeout(subscribe, 700);
        return () => { cancelled = true; window.clearTimeout(h as number); offs.forEach((f) => f()); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [cm, cUser, cloudIds]);
    const openShared = async (cid: string, alsoOpen = true) => {
        // كضيف مفيش جلسة: بنقول الحقيقة بدل ما الزرار يعمل حاجة من غير ما يقول
        if (!cUser) { cErr('انت داخل كضيف — المشاريع السحابية محتاجة تسجيل دخول. مشاريعك على الجهاز زي ما هي.'); setLibOpen(true); return false; }
        if (!cm) { cErr('السحابة مش جاهزة دلوقتي — جرّب تاني بعد شوية.'); return false; }
        const existing = libRef.current.list.find((x) => x.cloudId === cid);
        if (existing) { openEntry(existing.id); return true; }
        // منع فتح نفس المشروع مرتين في نفس اللحظة (كان بيعمل صفّين لنفس المشروع)
        if (openingRef.current.has(cid)) return;
        openingRef.current.add(cid);
        setTimeout(() => { openingRef.current.delete(cid); }, 8000);
        setCMsg('بجيب المشروع من السحابة…');
        setCOpenRow(cid);
        let r: Awaited<ReturnType<typeof cm.fetchRemote>> = null;
        try { r = await cm.fetchRemote(cid); } catch (e) {
            setCOpenRow(null);
            cErr(`مقدرتش أجيب المشروع من السحابة: ${humanCode(String((e as Error).message || e))}`);
            return false;
        }
        setCOpenRow(null);
        if (!r) {
            // مفيش سبب آمن لمسح الصف: لو الصف مش موجود أو الصلاحية اتغيرت، بنقول للمستخدم ونسيبه هو اللي يقرر
            cErr('مقدرتش أجيب المشروع ده من السحابة دلوقتي (ممكن يكون اتمسح من جهاز تاني أو الصلاحية اتغيرت). الصف سايبه في المكتبة — جرّب «افتح» تاني، أو امسحه بنفسك من زر «امسح».');
            return false;
        }
        const role = cm.roleOf(r, cUser);
        if (!role) { cErr('مفيش عندك صلاحية على المشروع ده.'); return false; }
        const np = normalize(JSON.parse(r.data) as Project);
        if (!np) { cErr('بيانات المشروع تالفة.'); return false; }
        revRef.current[cid] = r.updatedAt; lastSent.current[cid] = JSON.stringify(np); setAckId(cid);
        // معرّف ثابت مشتق من معرّف السحابة: نفس المشروع السحابي بيرجع لنفس المعرّف المحلي كل مرة،
        // على أي جهاز وبعد أي حذف — قبل كده كان uid() جديد فالمعرّف بيتغيّر مع كل استرجاع
        const id = 'i' + cid.replace(/^i/, '').slice(0, 5);
        const entry = { id, name: r.name, project: np, cloudId: cid, role };
        // مفيش تكرار بالاسم: ديمو أصلي بنفس اسم المشروع السحابي بيتشال وقت الفتح (مش بيانات مستخدم)
        const dropDemo = libRef.current.list.filter((x) => isPristineDemo(x) && (x.name || '').trim() === (r.name || '').trim()).map((x) => x.id);
        const baseList = dropDemo.length ? libRef.current.list.filter((x) => !dropDemo.includes(x.id)) : libRef.current.list;
        const roleTxt = role === 'viewer' ? 'قراءة فقط' : role === 'editor' ? 'تعديل' : 'مالك';
        if (!alsoOpen) {
            // «نزّل على الجهاز»: بينزل المشروع في المكتبة من غير ما يقلب الصفحة اللي واقف عليها
            commit({ current: libRef.current.current, list: baseList.concat([entry]) }, true, dropDemo.length ? { allowShrink: true } : undefined);
            setCMsg(`اتنزّل «${r.name}» على جهازك (${roleTxt}) — تفتحه من مكتبة المشاريع.`);
            setToast(`تنزيل: ${r.name}`);
            return true;
        }
        setOpenId(null);
        // لو المكتبة رفضت الكتابة، ما نعلنش نجاح: المشروع مش هيتفتح فعليًا
        const committed = commit({ current: id, list: baseList.concat([entry]) }, true, dropDemo.length ? { allowShrink: true } : undefined);
        if (!committed) { cErr('مقدرناش نفتح المشروع على الجهاز — المكتبة رفضت الكتابة. جرّب تاني أو نزّله على الجهاز من الصف.'); return false; }
        void cm.setLastProject(cUser, cid);
        setCMsg(`اتفتح «${r.name}» (${roleTxt}).`);
        setLibOpen(false);
        setPage('items');
        window.scrollTo({ top: 0 });
        setToast(`فتح: ${r.name}`);
        return true;
    };
    // مسح صف سحابي: بنفتح ديالوج جوه الصفحة (مش confirm المتصفح) وبعد التأكيد بنمسح بالمعرّف الظاهر بس
    const deleteCloudRow = (row: { id: string; name: string; role: Role; ownerEmail?: string; upd?: number }) => {
        if (!cm || !cUser) { cErr('محتاج تسجّل دخول الأول عشان تمسح من السحابة.'); return; }
        if (row.role !== 'owner') { cErr('الصف ده مش ملكك، فمينفعش يمسحه غير صاحبه.'); return; }
        setCDelMsg(null);
        // هل فيه شغل على الجهاز لسه ما اترفعش للسحابة؟ لو أيوه، المسح بيضيّعه
        const local = libRef.current.list.find((x) => x.cloudId === row.id);
        const sent = lastSent.current[row.id];
        const dirty = !!(local && sent !== undefined && sent !== JSON.stringify(local.project));
        setCDel({ id: row.id, name: row.name, dirty });
    };
    const doDeleteCloudRow = async (keepLocal = false) => {
        if (!cDel || !cm || !cUser) return;
        const row = cDel;
        const label = row.name || 'مشروع بدون اسم';
        setCBusy(true);
        setCMsg(`بيمسح «${label}» من السحابة…`);
        setCDelMsg({ tone: 'busy', text: keepLocal ? 'بيمسح من السحابة… استنى شوية.' : 'بيمسح من السحابة ومن الجهاز… استنى شوية.' });
        const codeOf = (e: unknown) => {
            const err = e as { code?: string; message?: string };
            return (err?.code || err?.message || String(e)).toString().slice(0, 120);
        };
        try {
            const res = await Promise.race([
                cm.deleteRemote(row.id, cUser),
                new Promise<never>((_, rej) => { setTimeout(() => rej(new Error('timeout بعد 20 ثانية')), 20000); }),
            ]);
            if (res.project !== 'ok') throw new Error(res.project === 'denied' ? 'PERMISSION_DENIED' : 'فشل الحذف');
            const latest = libRef.current;
            const localEntry = latest.list.find((x) => x.cloudId === row.id);
            if (localEntry) {
                commit({ ...latest, list: latest.list.map((x) => (x.cloudId === row.id ? { ...x, cloudId: undefined, role: undefined } : x)) });
            }
            // المسح معناه راح: بنشيل نسخة الجهاز كمان، إلا لو المستخدم اختار يسيبها
            if (!keepLocal && localEntry) dropLocalEntry(localEntry.id);
            setCRows((rows) => rows.filter((x) => x.id !== row.id));
            const tail = res.gone ? 'المستند كان اتمسح قبل كده، وشيلنا الصف المتبقي من الفهرس.' : 'واتمسح مستند المشروع من السحابة وراجعنا إنه مبقاش موجود.';
            const where = keepLocal ? 'من السحابة، وسيبنا النسخة اللي على الجهاز' : 'من السحابة ومن الجهاز';
            setCMsg(`اتمسح «${label}» ${where} (المعرّف: ${row.id}). ${tail}`);
            setCDelMsg({ tone: 'ok', text: `اتمسح «${label}» ${where} (المعرّف: ${row.id}). ${tail}` });
        } catch (e) {
            const code = codeOf(e);
            const why = humanCode(code);
            cErr(`مقدرتش أمسح «${label}» من السحابة (المعرّف: ${row.id}): ${why}`);
            setCDelMsg({ tone: 'err', text: `المسح فشل والمشروع لسه موجود في السحابة: ${why}. جرّب تاني، ولو كرر نفسه ابعتلنا صورة الشاشة.` });
            try { console.warn('boq-del-fail', code); } catch (e2) { void e2; }
        }
        setCBusy(false);
    };
    const cloudRow = (r: { id: string; name: string; role: Role; ownerEmail?: string; upd?: number }) => {
        // الصف ده بيتعرض دايمًا من الفهرس نفسه (بالاسم والمعرّف) — حتى لو المشروع مفتوح على الجهاز،
        // عشان محدش يشوف المكتبة ناقصة صف لمجرد إنه اتفتح أو اتعمل منه نسخة
        const local = lib.list.find((x) => x.cloudId === r.id);
        return (
            <div key={r.id} className="boq-sharerow boq-crow">
                <span className="boq-crow-main">
                    <b>{r.name || 'مشروع بدون اسم'}</b>
                    {r.ownerEmail ? <em>متشارك من {r.ownerEmail}</em> : <em>في قائمة مشاريعك</em>}
                    {lastEditFor(local) ? <em className="boq-crow-id">آخر تعديل: {lastEditLabel(lastEditFor(local))}</em> : null}
                    {local ? <em>مفتوح على الجهاز ده</em> : null}
                    {cRowErr === r.id ? <em className="boq-export-msg is-err" role="alert">مقدرناش نجيب المشروع من السحابة — جرّب تاني <button type="button" className="boq-linkbtn" onClick={() => { setCRowErr(''); void openShared(r.id).then((done) => { if (done) setChosenFlag(true); else setCRowErr(r.id); }); }}>حاول تاني</button></em> : null}
                </span>
                <span>{r.role === 'owner' ? 'ملكك' : r.role === 'editor' ? 'تعديل' : 'قراءة'}</span>
                <button type="button" className="boq-btn" disabled={cOpenRow === r.id} onClick={() => { setCRowErr(''); void openShared(r.id).then((done) => { if (done) setChosenFlag(true); else setCRowErr(r.id); }); }}>{cOpenRow === r.id ? 'بيجيب…' : 'افتح'}</button>
                {!local ? <button type="button" className="boq-btn is-quiet" disabled={cOpenRow === r.id} onClick={() => { setCRowErr(''); void openShared(r.id, false).then((done) => { if (!done) setCRowErr(r.id); }); }} aria-label={`نزّل مشروع ${r.name || 'بدون اسم'} على الجهاز`}>نزّل على الجهاز</button> : null}
                {local ? <button type="button" className="boq-btn is-quiet" onClick={() => duplicateEntry(local.id)}>نسخة في حسابي</button> : null}
                {local ? <button type="button" className="boq-btn is-quiet" onClick={() => { const latest = libRef.current; const rest = latest.list.filter((x) => x.id !== local.id); if (!rest.length) return; askThen({ title: 'مسح نسخة من الجهاز', body: `مسح نسخة «${r.name || 'مشروع بدون اسم'}» من الجهاز ده؟ المشروع في حسابك مش هيتأثر.`, label: 'امسح من الجهاز', danger: true, yes: () => commit({ current: latest.current === local.id ? rest[0].id : latest.current, list: rest }) }); }}>مسح من الجهاز</button> : null}
                {r.role === 'owner' ? <button type="button" className="boq-btn is-quiet" aria-label={`امسح مشروع ${r.name || 'بدون اسم'} من السحابة`} onClick={() => void deleteCloudRow(r)}>امسح</button> : null}
            </div>
        );
    };
    useEffect(() => {
        const m = /^#\/p\/([\w-]+)/.exec(window.location.hash);
        if (m && cm && cUser && loaded) void openShared(m[1]).catch((e) => cErr(`ما قدرتش أفتح المشروع المشارك: ${humanCode(String((e as Error).message || e))}`));
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [cm, cUser, loaded]);
    const authDo = async (kind: 'in' | 'up' | 'reset') => {
        if (!cEmail.trim()) { cErr('اكتب البريد الإلكتروني الأول.'); return; }
        if (kind !== 'reset' && cPw.length < 6) { cErr('كلمة السر لازم يكون 6 حروف أو أكتر.'); return; }
        const m = cm || await import('./cloud');
        setCBusy(true); setCMsg('');
        try {
            if (kind === 'reset') { await m.resetPw(cEmail); setCMsg('بعتنا لينك تغيير كلمة السر على إيميلك.'); }
            else { if (kind === 'up') { const r = await m.signUp(cEmail, cPw); setVerifyMsg(r.send.ok ? '' : `اتعمل الحساب بس إيميل التفعيل مابعتش (${r.send.code}). جرّب «ابعت اللينك تاني» بعد شوية.`); setCMsg(''); } else await m.signIn(cEmail, cPw); setCPw(''); }
        } catch (e) {
            const code = String((e as { code?: string }).code || e);
            cErr(/email-already/.test(code) ? 'البريد الإلكتروني ده مسجل قبل كده، جرّب تسجيل الدخول.' : /weak-password/.test(code) ? 'كلمة السر ضعيف: 6 حروف على الأقل.' : /invalid-email/.test(code) ? 'البريد الإلكتروني مش مظبوط.' : /invalid-credential|wrong-password|user-not-found/.test(code) ? 'البريد الإلكتروني أو كلمة السر غلط.' : `حصلت مشكلة: ${code.slice(0, 80)}`);
        } finally { setCBusy(false); }
    };
    const enableCloud = async () => {
        if (!cm || !cUser || cBlocked) return;
        if (!cloudLock()) return;
        setCBusy(true); setCSavingId(libRef.current.current);
        try {
            const cid = uid() + uid();
            const data = JSON.stringify(project);
            const saySave = (m: string) => { setCMsg(m); setCSaveNote(m); };
            const stopTick = cloudSaveProgress(project.items.length, data.length, saySave);
            let ts: number;
            try { ts = await cm.createRemote(cid, cUser, current.name, data); } finally { stopTick(); setCSaveNote(''); }
            const ack = await cm.confirmRemote(cid, data);
            if (!ack) throw new Error('unconfirmed');
            revRef.current[cid] = ts; lastSent.current[cid] = data; setAckId(cid);
            const latest = libRef.current;
            commit({ ...latest, list: latest.list.map((x) => (x.id === latest.current ? { ...x, cloudId: cid, role: 'owner' as Role } : x)) });
            setCRows((rows) => (rows.some((r) => r.id === cid) ? rows : rows.concat([{ id: cid, name: current.name, role: 'owner' as Role }])));
            setCMsg('المشروع اتحفظ في حسابك — أي تعديل بيتزامن أوتوماتيك.');
        } catch (e) { const raw = String((e as Error).message || e); cErr(raw === 'unconfirmed' ? 'الحفظ ما اتأكدش من السيرفر — جرّب تاني.' : `مقدرتش أحفظ في حسابك: ${humanCode(raw)}`); } finally { setCBusy(false); setCSavingId(null); }
    };
    const unlinkCloud = async (removeRemote: boolean) => {
        if (!cm || !cUser || !current.cloudId) return;
        const cid = current.cloudId;
        try { if (removeRemote && current.role === 'owner') { const res = await cm.deleteRemote(cid, cUser); if (res.project !== 'ok') { cErr('المسح من السحابة فشل: المشروع لسه موجود في السحابة.'); return; } } } catch (e) { cErr('مقدرتش أمسح من السحابة: المشروع لسه في السحابة.'); return; }
        const latest = libRef.current;
        commit({ ...latest, list: latest.list.map((x) => (x.id === latest.current ? { ...x, cloudId: undefined, role: undefined } : x)) });
        setCRemote(null);
        setCMsg(removeRemote ? 'اتمسح من السحابة، والنسخة اللي على جهازك فضلت.' : 'اتفصل عن السحابة، والنسخة اللي على جهازك فضلت.');
    };

    // اسم المشروع السحابي في الفهرس بيتبع أي إعادة تسمية (بهدوء عشان مايبعتش مع كل حرف)
    useEffect(() => {
        if (!cm || !cUser || !current.cloudId || current.role !== 'owner' || cBlocked) return undefined;
        const t = setTimeout(() => { void cm.indexRename(cUser, current.cloudId as string, current.name).catch(() => void 0); }, 1500);
        return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [cm, cUser, current.name, current.cloudId, current.role, cBlocked]);
    // مشروع كبير (فوق 600 بند): مفيش أي حساب تلقائي — الهيكل والتبويبات يظهروا فورًا، والمستخدم هو اللي يقرر
    const heavyProj = project.items.length > BIG_DEFER;
    const [schedAsk, setSchedAsk] = useState(false);
    const [schedReady, setSchedReady] = useState(false);
    useEffect(() => { setSchedAsk(false); setSchedReady(false); }, [lib.current]);
    // تصدير على مشروع كبير قبل ما الجدول يتحسب: كان بيطلّع ملف شبه فاضي ويقول «تم التنزيل».
    // دلوقتي بنبدأ الحساب ونستنى، والتصدير بيكمل على الأرقام المحسوبة للمشروع الحالي بس.
    const afterCalc = useRef<{ id: string; run: () => void } | null>(null);
    // الدوال الأحدث (بعد الحساب): الـclosure القديم شايف الجدول لسه مش محسوب
    const latestExp = useRef<{ runExport?: (k: 'xlsx' | 'pdf', f?: boolean, p?: boolean) => Promise<void>; exportChecked?: (k: 'xml' | 'xer') => void; openPrintView?: () => void }>({});
    const [calcWaitMsg, setCalcWaitMsg] = useState('');
    useEffect(() => { afterCalc.current = null; setCalcWaitMsg(''); }, [lib.current]);
    const needCalc = (run: () => void): boolean => {
        if (!(heavyProj && !schedReady)) return false;
        afterCalc.current = { id: lib.current, run };
        setCalcWaitMsg('بنحسب الجدول الأول عشان الملف يطلع كامل… التصدير هيكمل لوحده.');
        setSchedAsk(true);
        return true;
    };
    useEffect(() => {
        if (!schedReady) return;
        const pend = afterCalc.current;
        if (!pend) return;
        afterCalc.current = null; setCalcWaitMsg('');
        if (pend.id === lib.current) pend.run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [schedReady]);
    const firstPageRef = React.useRef(page);
    // أي تبويب محتاج أرقام يبدأ الحساب لوحده
    useEffect(() => { if (heavyProj && page !== firstPageRef.current) setSchedAsk(true); }, [page, heavyProj]);
    useEffect(() => {
        if (!schedAsk) { setSchedReady(false); return undefined; }
        const t = window.setTimeout(() => setSchedReady(true), 50);
        return () => window.clearTimeout(t);
    }, [schedAsk]);
    // نتيجة آخر حساب محفوظة: أرقام صغيرة مربوطة ببصمة المشروع — بتتعرض فورًا بعد الريلوض بدل «لسه ماتحسبش»
    const schedFp = useMemo(() => projectFp({ current: current.id, list: [{ id: current.id, name: current.name, project }] } as unknown as Lib), [project, current.id, current.name]);
    const schedCache = useMemo(() => (heavyProj ? readSchedCache(current.id) : null), [heavyProj, current.id, schedFp]);
    const cachedSched = useMemo(() => (schedCache && schedCache.fp === hashFp(schedFp)
        ? ({ ...EMPTY_SCHEDULE, total: schedCache.total, itemCount: schedCache.itemCount, criticalIds: new Array(Math.max(0, schedCache.crit)).fill('') } as typeof EMPTY_SCHEDULE)
        : null), [schedCache, schedFp]);
    const baseline = useMemo(() => (heavyProj && !schedReady ? (cachedSched || EMPTY_SCHEDULE) : applyCalDates(project, compute(project))), [project, heavyProj, schedReady, cachedSched]);
    useEffect(() => {
        if (!heavyProj || !schedReady) return;
        writeSchedCache(current.id, { fp: hashFp(schedFp), at: new Date().toISOString(), total: baseline.total, itemCount: baseline.itemCount || baseline.items.length, crit: baseline.criticalIds.length });
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [heavyProj, schedReady, baseline.total, baseline.criticalIds.length, schedFp, current.id]);
    // أثر تقويم الإجازات المصري على المدة والنهاية (قبل/بعد) — بيتحسب بمقارنة نفس المشروع بقايمتين من الإجازات
    const holImpact = useMemo(() => {
        // بيتعرض في إعدادات المشروع بس — مش مستاهل نحسب جدولين زيادة مع كل تعديل من أي صفحة تانية
        if (page !== 'settings') return null;
        if (!project.items.length) return null;
        const packOn = packIsOn(project);
        const cur = effectiveHolidays(project);
        const other = packOn ? (project.holidays || []).slice().sort() : effectiveHolidays({ ...project, holidayPack: defaultPack() });
        let from: { total: number; end: string }; let to: { total: number; end: string };
        const run = (list: string[]) => { setHolidays(list); const s = compute(project); return { total: s.total, end: fmtISO(dateFor(project.start, Math.max(0, s.total - 1), project.weekend)) }; };
        const a = run(packOn ? other : cur); const b = run(packOn ? cur : other);
        setHolidays(cur);
        from = a; to = b;
        return { packOn, from, to };
    }, [project, page]);
    const simulated = useMemo(() => {
        if (!project.whatIf) return null;
        const target = baseline.items.find((item) => item.id === project.whatIf?.id);
        if (!target) return null;
        return compute(project, { [project.whatIf.id]: target.es + project.whatIf.days });
    }, [project, baseline]);
    const schedule = simulated || baseline;
    // بنود بدايتها اتقصّت عند بداية المشروع بسبب فارق سالب: البند مينفعش يبدأ قبل أول يوم،
    // فالفارق بيتقصّ من غير ما يتغيّر في العلاقة — لازم يتقال للمستخدم صريح
    const startClipped = useMemo(() => {
        const out = new Set<string>();
        const byId2 = new Map(schedule.items.map((it) => [it.id, it] as [string, typeof it]));
        schedule.items.forEach((it) => {
            if (it.es !== 0) return;
            (it.preds || []).forEach((pred) => {
                if ((pred.lag || 0) >= 0) return;
                const other = byId2.get(pred.id);
                if (!other) return;
                const lag = pred.lag || 0;
                const need = pred.type === 'SS' ? other.es + lag
                    : pred.type === 'FF' ? other.ef + lag - it.dur
                        : pred.type === 'SF' ? other.es + lag + 1 - it.dur
                            : other.ef + lag;
                if (need < 0) out.add(it.id);
            });
        });
        return out;
    }, [schedule]);
    // محور الجانت: للمشاريع المستوردة من بريمافيرا بنرسم على أيام تقويمية عشان الشريط يطابق التاريخ المكتوب
    const ganttView = useMemo(() => calView(project, schedule), [project, schedule]);
    const ganttSchedule = useMemo(() => (ganttView ? applyView(schedule, ganttView) : schedule), [schedule, ganttView]);
    // سحب الشريط على محور الأيام التقويمية بيرجع موضع بالأيام، وبينحول لأيام عمل عشان pin يفضل بنفس معناه
    const viewToPin = (index: number): number => {
        if (!ganttView || !ganttView.dates.length) return Math.max(0, index);
        const iso = ganttView.dates[Math.max(0, Math.min(index, ganttView.dates.length - 1))];
        return Math.max(0, workIndexFor(project.start, iso, project.weekend));
    };
    // أقسام المقايسة زي ما جت في الملف (أعمال مكافحة الحريق، الكهرباء...) — عشان تتأكد إن كل حاجة اتستوردت
    const divList = (() => {
        const map = new Map<string, { n: number; sum: number }>();
        // العدّاد بيعُد بنود المقايسة بس: المعلَم المحسوب وصفوف العلاوات مش بنود
        const counted = new Set(project.items.map((it) => it.id));
        schedule.items.forEach((it) => {
            if (!counted.has(it.id)) return;
            const key = it.sec || '';
            const at = map.get(key) || { n: 0, sum: 0 };
            at.n += 1; at.sum += (it.qty || 0) * (it.rate || 0);
            map.set(key, at);
        });
        return Array.from(map.entries()).map(([name, v]) => ({ name, ...v })).sort((a, b) => b.n - a.n);
    })();
    const divMatch = (it: { sec?: string }) => !divF || (it.sec || '') === divF;
    // أسماء أقسام متشابهة (Structure Steel / Structural Steel، Masonry / Masonry Works): بنقترح الدمج بزرار ظاهر
    const secMerge = useMemo(() => sectionMergePlan(project.items), [project.items]);
    const secMergeBar = secMerge.length ? <div className="boq-mergebar" role="status">
        <span>الأقسام دي متشابهة وبتتقسم في الفلتر: {secMerge.slice(0, 4).map((m) => `«${m.from}» ← «${m.to}»`).join(' · ')}{secMerge.length > 4 ? ` و${arBand(secMerge.length - 4)} كمان` : ''}. دمجهم بيوحّد الفلتر من غير ما يلمس العلاقات ولا الأسعار ولا المدد.</span>
        <button type="button" className="boq-btn" onClick={() => {
            const res = applySectionMerge(projectRef.current);
            if (!res.merges.length) return;
            projectRef.current = res.project;
            update(res.project);
            setImportNote(`اتوحّدت أسماء الأقسام: ${res.merges.map((m) => `«${m.from}» دخل في «${m.to}» (${arBand(m.n)})`).join(' · ')}. مفيش أي تغيير في العلاقات ولا الأسعار ولا المدد.`);
        }}>وحّد الأقسام المتشابهة ({arBand(secMerge.reduce((sum, m) => sum + m.n, 0))})</button>
    </div> : null;
    const divPicker = divList.length > 1 ? <div className="boq-divbar" role="group" aria-label="أقسام المقايسة">
        <span>القسم:</span>
        <button type="button" className={divF ? '' : 'is-on'} aria-pressed={!divF} onClick={() => setDivF('')}>كل الأقسام ({schedule.itemCount || schedule.items.length})</button>
        {divList.map((d) => <button key={d.name || 'none'} type="button" className={divF === d.name ? 'is-on' : ''} aria-pressed={divF === d.name} onClick={() => setDivF(divF === d.name ? '' : d.name)} title={d.sum > 0 ? `${arBand(d.n)} · ${money(d.sum)} ج.م` : `${arBand(d.n)}`}>{d.name || 'بلا قسم'} ({d.n})</button>)}
    </div> : null;
    const byId = new Map(schedule.items.map((item) => [item.id, item] as [string, Computed]));
    const open = openId ? byId.get(openId) : undefined;
    // نهاية المشروع: للمشاريع المستوردة بناخدها من تواريخ البنود نفسها (تقويم البند)، وإلا من تقويم المشروع
    const end = useMemo(() => {
        if (schedule.calBaseISO && schedule.calTotal) {
            return new Date(Date.parse(schedule.calBaseISO + 'T00:00:00Z') + Math.max(0, schedule.calTotal - 1) * 86400000);
        }
        return dateFor(project.start, Math.max(0, schedule.total - 1), project.weekend);
    }, [project.start, project.weekend, schedule.total, schedule.calBaseISO, schedule.calTotal]);
    // البند اللي بيحدد نهاية المشروع + هل إنتاجيته مش واقعية (نفس منطق فاحص الجودة)
    const endDriver = schedule.endDriverId ? byId.get(schedule.endDriverId) : undefined;
    const endDriverRisk = !!endDriver && !endDriver.manualSet && endDriver.prodSrc !== 'file' && (endDriver.dur || 0) >= 45 && ((endDriver.prod || 0) <= 0 || (endDriver.prod || 0) * Math.max(1, endDriver.crew || 0) < 1);
    // الاستيراد: مقارنة المحسوب بأرقام الملف بند بند — مفيش بانر لو صفر فرق
    const importDiff = useMemo(() => {
        const out: { id: string; code: string; name: string; fileStart: string; fileEnd?: string; calcStart: string; calcEnd: string }[] = [];
        const byId2 = new Map(schedule.items.map((x) => [x.id, x] as [string, Computed]));
        project.items.forEach((it) => {
            if (!it.fileStart) return;
            const c = byId2.get(it.id);
            if (!c) return;
            const cs = dateFor(project.start, Math.max(0, c.es), project.weekend).toISOString().slice(0, 10);
            const ce = dateFor(project.start, Math.max(c.es, c.ef - 1), project.weekend).toISOString().slice(0, 10);
            if (cs !== it.fileStart || (it.fileEnd && ce !== it.fileEnd)) out.push({ id: it.id, code: it.code || '', name: it.name, fileStart: it.fileStart, fileEnd: it.fileEnd, calcStart: cs, calcEnd: ce });
        });
        return out;
    }, [project.items, project.start, project.weekend, schedule.items]);
    // أعطال العلاقات الحقيقية بس — هي اللي بتظهر كتنبيه في أول الجدول (الاقتراحات مش تنبيه)
    const relAudit = useMemo(() => auditLinks(project), [project]);
    const relDefects = useMemo(() => relationDefects(project, relAudit), [project, relAudit]);
    const repairRelations = () => {
        const back = project;
        const ids = new Set(project.items.map((i) => i.id));
        let dropped = 0;
        const seenPair = new Set<string>();
        const cleaned = project.items.map((it) => {
            const preds = (it.preds || []).filter((p) => {
                if (!p || !p.id || p.id === it.id || !ids.has(p.id)) { dropped += 1; return false; }
                const k = `${p.id}>${it.id}`;
                if (seenPair.has(k)) { dropped += 1; return false; }
                seenPair.add(k);
                return true;
            });
            return preds.length === (it.preds || []).length ? it : { ...it, preds };
        });
        const fixed = enforceLogic({ ...project, items: cleaned }).project;
        projectRef.current = fixed;
        update(fixed);
        setToast(`اتصلحت العلاقات: اتشال ${dropped} رابط بايظ${relDefects.total ? ' واتظبطت الاتجاهات' : ''}.`);
        setUndo(() => () => { projectRef.current = back; update(back); setToast('رجّعنا العلاقات زي ما كانت قبل الإصلاح.'); });
    };
    const [importDiffOpen, setImportDiffOpen] = useState(false);
    const [importDiffLimit, setImportDiffLimit] = useState(50);
    const [depSheet, setDepSheet] = useState<{ title: string; rows: { name: string; meta: string }[] } | null>(null);
    const todayIndex = useMemo(() => {
        const todayIso = todayISO();
        if (ganttView && ganttView.dates.length) return Math.round((Date.parse(todayIso + 'T00:00:00Z') - Date.parse(ganttView.dates[0] + 'T00:00:00Z')) / 86400000);
        return workIndexFor(project.start, todayIso, project.weekend);
    }, [project.start, project.weekend, ganttView]);
    const an = useMemo(() => analyse(schedule, project), [schedule, project]);
    const tsv = useMemo(() => (page === 'settings' ? tsvFor(schedule, project) : ''), [page, schedule, project]);
    const critical = schedule.items.filter((item) => item.critical).map((item) => `${item.code} ${item.name} (${arDay(item.dur)})`).join('\n  - ');
    const report = [
        `تقرير جدول: ${current.name}`,
        `البداية: ${fmtFull(parseISO(project.start))} | النهاية: ${fmtFull(dateFor(project.start, Math.max(0, schedule.total - 1), project.weekend))} | المدة: ${durText(project, schedule)}`,
        `عدد البنود: ${schedule.itemCount || schedule.items.length} | الحرجة: ${schedule.criticalIds.length}`,
        `ذروة العمالة: ${an.peakWorkers} عامل | إجمالي عامل/يوم: ${money(an.manDays)}`,
        an.totalCost > 0 ? `إجمالي التكلفة: ${money(an.totalCost)} ج.م` : 'التكلفة: لسه مفيش أسعار',
        `الإنجاز المخطط حتى ${an.statusDate}: ${an.plannedNow.toFixed(1)}% | الفعلي: ${an.actualNow.toFixed(1)}%`,
        '',
        'المسار الحرج:',
        `  - ${critical}`,
        '',
        an.totalCost > 0 ? 'التدفق النقدي الشهري:\n' + an.months.map((row) => `  ${row.label}: ${money(row.cost)} (تراكمي ${money(row.cum)})`).join('\n') : '',
    ].join('\n');
    const csv = useMemo(() => (page === 'settings' ? csvFor(schedule, project) : ''), [page, schedule, project]);
    const json = jsonFor(project, schedule);
    const criticalShare = (schedule.itemCount || schedule.items.length) ? Math.round((schedule.criticalIds.length / (schedule.itemCount || schedule.items.length)) * 100) : 0;
    const whatIfItem = project.whatIf ? baseline.items.find((item) => item.id === project.whatIf?.id) : undefined;
    const delta = simulated ? simulated.total - baseline.total : 0;

    const dayTicks = (count: number, bucket: number): Tick[] => {
        const slots = Math.max(1, Math.ceil(an.total / bucket));
        const wanted = Math.min(5, slots);
        const out: Tick[] = [];
        for (let k = 0; k < wanted; k += 1) {
            const i = wanted === 1 ? 0 : Math.round((k * (slots - 1)) / (wanted - 1));
            out.push({ i, label: fmtMonth(dateFor(project.start, Math.min(an.total - 1, i * bucket), project.weekend)) });
        }
        return count > 0 ? out : [];
    };
    const bucket = Math.max(1, Math.ceil(an.total / 70));
    const bucketed = (values: number[]) => {
        const out: number[] = [];
        for (let i = 0; i < values.length; i += bucket) out.push(Math.max(...values.slice(i, i + bucket)));
        return out;
    };
    const monthTicks: Tick[] = an.months.map((row, i) => ({ i, label: `${Number(row.key.slice(5))}/${row.key.slice(2, 4)}` }))
        .filter((_, i, all) => all.length <= 8 || i % Math.ceil(all.length / 8) === 0);
    const scurveTicks = dayTicks(an.total, 1).map((tick) => tick);
    const setItem = (id: string, patch: Partial<Item>) => {
        const latest = projectRef.current;
        update({ ...latest, items: latest.items.map((item) => (item.id === id ? { ...item, ...patch } : item)) }, false, current.id);
    };
    const addHoliday = () => {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(holidayInput)) return;
        const day = holidayInput;
        const already = (project.holidays || []).includes(day);
        const list = (project.holidays || []).filter((d) => d !== day).concat([day]).sort();
        update({ ...project, holidays: list });
        setHolidayInput('');
        setToast(already ? `إجازة ${fmtDate(parseISO(day))} مضافة على المشروع بالفعل` : `اتضافت إجازة ${fmtDate(parseISO(day))}`);
    };
    const goTo = (id: string) => {
        const node = document.getElementById(id);
        if (node) node.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
    const trackLabel = (item: Computed) => {
        const st = itemStatus(itemPlanned(item, an.statusIdx), item.progress);
        return { text: st.text, cls: st.late ? 'is-late' : st.key === 'idle' || st.key === 'unrecorded' ? 'is-idle' : '' };
    };

    const pick = (id: string) => setOpenId((current) => (current === id ? null : id));

    const changeItem = (next: Item) => {
        // مصدر الحالة الحقيقي هو projectRef مش نسخة الرندر — من غير كده تعديل سريع أو تغيير تاب بيرجّع القيمة القديمة
        const latest = projectRef.current;
        const old = latest.items.find((item) => item.id === next.id);
        if (!old) return;
        const rateChanged = old.prod !== next.prod || old.crew !== next.crew;
        if (rateChanged) {
            next = { ...next, prodSrc: 'user' };
            if (next.prod > 0 && next.crew > 0) saveLib(upsertEntry(prodLibRef.current, next, 'من تعديلك على بند في مشروع'));
        }
        const items = latest.items.map((item) => (item.id === next.id ? next : item));
        const patch = { ...latest, items };
        projectRef.current = patch;
        update(patch, false, current.id);
        if (rateChanged) {
            const beforeDur = durationOf(old);
            const afterDur = durationOf(next);
            const label = String(next.name || next.code || '').slice(0, 34);
            setToast(`تم التطبيق: «${label}» — الإنتاجية ${next.prod} ${next.unit}/يوم للطقم × ${next.crew} طقم، والمدة ${beforeDur} ← ${arDay(afterDur)} عمل`);
            setUndo(() => () => {
                const cur = projectRef.current;
                const back = { ...cur, items: cur.items.map((item) => (item.id === old.id ? old : item)) };
                projectRef.current = back;
                update(back);
                setToast('تم التراجع عن تعديل الإنتاجية — رجعنا للقيمة السابقة');
            });
        }
    };

    // هل target سابق (مباشر أو غير مباشر) لـ from؟ — منطق مشترك في boq.ts
    const reaches = (items: Item[], from: string, target: string): boolean => reachesPred(items, from, target);
    // يضيف رابط pred -> succ ويرجع المشروع الجديد أو سبب الرفض
    const addLinks = (pairs: [string, string][], type: LinkType, lag: number, options: { allowFlip?: boolean } = {}) => {
        const allowFlip = options.allowFlip !== false;
        let items = projectRef.current.items;
        let added = 0; let skipped = 0; let flipped = 0; let loops = 0; let exists = 0; let selfs = 0;
        pairs.forEach(([from, to]) => {
            if (from === to) { selfs += 1; skipped += 1; return; }
            // الاتجاه اللي المستخدم حدده هو اللي بيتنفذ — مفيش قلب صامت ولا ترتيب بالتاريخ
            let a = from; let b = to;
            if (reaches(items, a, b)) {
                // الاتجاه المطلوب بيعمل حلقة: بنرفض ونقول السبب بالمصري، ومش بنعكس من غير ما نقول
                if (!allowFlip) { loops += 1; skipped += 1; return; }
                a = to; b = from; flipped += 1;
            }
            const target = items.find((it) => it.id === b);
            if (target && (target.preds || []).some((pred) => pred.id === a)) { exists += 1; skipped += 1; return; }
            items = items.map((it) => (it.id === b ? { ...it, preds: it.preds.filter((p) => p.id !== a).concat([{ id: a, type, lag, src: 'user' as const }]) } : it));
            added += 1;
        });
        if (added) {
            const next = { ...projectRef.current, whatIf: null, items };
            if (auditLinks(next).some((issue) => issue.kind === 'cycle')) {
                // شبكة أمان أخيرة: لو أي حلقة ظهرت، مفيش تطبيق والرسالة تقول صفر
                setLkErr(true);
                setLkMsg('الرابط ده بيعمل حلقة مقفولة في الجدول — ماتعملش. امسح الرابط اللي بيقفل الحلقة الأول وبعدين اربط.');
                return;
            }
            projectRef.current = next; update(next); setLinkAudit(auditLinks(next));
        } else if (loops) {
            setLkErr(true);
            setLkMsg('الرابط ده بيعمل حلقة مقفولة في الجدول — ماتعملش. لو البندين مرتبطين بالفعل، امسح الرابط القديم الأول وبعدين اربط بالاتجاه الصح.');
            return;
        } else if (exists) {
            setLkErr(true);
            setLkMsg('الرابط ده موجود بالفعل — مفيش حاجة اتضافت.');
            return;
        }
        // D27: رابط البند بنفسه مرفوض، وبنقول السبب بدل ما يتشال في السكوت
        if (!added && selfs && !loops && !exists) {
            setLkErr(true);
            setLkMsg('مينفعش البند يبقى سابق لنفسه: البند مايسبقش نفسه، فالرابط ده اتشال. اختار بند تاني.');
            return;
        }
        setLkErr(false);
        if (added && lag < 0) {
            setLkErr(true);
            setLkMsg(`تحذير: الفارق السالب (${lag} يوم عمل) معناه تداخل — اللاحق هيبدأ قبل ما السابق يخلص. اتعمل ${arRel(added)} كده زي ما طلبت؛ شيل الإشارة السالبة لو مش قاصد.`);
            return;
        }
        setLkMsg(added ? `اتعمل ${arRel(added)}${flipped ? `، وعكسنا اتجاه ${flipped} منهم عشان الاتجاه التاني كان هيعمل حلقة مقفولة` : ''}${skipped - selfs ? `، واتخطّى ${skipped - selfs} لأنهم هيعملوا حلقة مقفولة` : ''}${selfs ? `، واتشال ${arRel(selfs)} كان بيوصل البند بنفسه` : ''}.` : 'الربط ده مرفوض: هيعمل حلقة مقفولة (البند التاني أصلاً من سوابق البند ده) أو البندين نفس البند.');
    };
    const toggleSel = (id: string) => setSel((list) => (list.includes(id) ? list.filter((x) => x !== id) : list.concat([id])));
    // ربط تلقائي تلقائيًا للبنود المعلّقة في كارت المراجعة — بنفس تحقق الربط اليدوي (حلقات/ترتيب تنفيذ/صحي وكهرباء)
    const runAutoLink = async () => {
        const cur = projectRef.current;
        const flagged = new Set((linkAudit || []).flatMap((issue) => issue.ids || []));
        if (!flagged.size || aiLinkBusy || aiBusy) return;
        setAiLinkBusy(true); setAiLinkDone(null); setAiLinkErr('');
        try {
            const { pairs } = await aiFixLinks(cur.items.map((it) => ({ id: it.id, name: it.name })), flagged);
            let items = cur.items;
            const made: string[] = [];
            let rejected = 0;
            const ctxNames = items.map((x) => x.name).join(' ');
            const nameOf = (id: string) => { const it = items.find((x) => x.id === id); return it ? `«${it.code}» ${it.name.slice(0, 45)}` : id; };
            pairs.forEach(([a, b]) => {
                if (!flagged.has(b)) return;
                const predIt = items.find((x) => x.id === a);
                const curIt = items.find((x) => x.id === b);
                if (!predIt || !curIt) return;
                if (curIt.preds.some((pred) => pred.id === a)) return;
                const bad = illogicalLink(predIt, curIt, ctxNames) || wouldCycle(items, a, b)
                    || guessStage(predIt.name, predIt.trade) > guessStage(curIt.name, curIt.trade)
                    || ((x: string, y: string) => (x === 'plumbing' && y === 'electrical') || (x === 'electrical' && y === 'plumbing'))(predIt.trade, curIt.trade);
                if (bad) { rejected += 1; return; }
                items = items.map((x) => (x.id === b ? { ...x, preds: x.preds.concat([{ id: a, type: 'FS' as LinkType, lag: 0, src: 'ai' as const, reason: 'اقترحها النظام واعتمدها المهندس من المعاينة', conf: 'med' as const, status: 'accepted' as const }]) } : x));
                made.push(`${nameOf(a)} ← ${nameOf(b)}`);
            });
            let left = 0;
            if (made.length) { const next = { ...cur, whatIf: null, items }; projectRef.current = next; update(next); const fresh = auditLinks(next); left = fresh.length; setLinkAudit(fresh); }
            else left = (linkAudit || []).length;
            setAiLinkDone({ links: made, rejected, left });
        } catch (e) {
            setAiLinkErr(String((e as Error)?.message) === 'no-consent' ? AI_NO_CONSENT_MSG : 'خدمة التقدير مشغولة أو ما ردّشت دلوقتي — حاول تاني بعد دقيقة، أو اربطهم يدوي من «تعديل العلاقات».');
        } finally {
            setAiLinkBusy(false);
        }
    };
    const orderedSel = () => schedule.items.filter((it) => sel.includes(it.id)).sort((x, y) => x.es - y.es || x.stage - y.stage).map((it) => it.id);
    // اسم مختصر للبند في سطر العلاقة (كود، أو أول كلمات الاسم)
    const lkTag = (id: string) => { const x = byId.get(id); return x ? (x.code || (x.name || '').slice(0, 18) || '?') : '?'; };
    const editLink = (to: string, from: string, patch: { type?: LinkType; lag?: number }) => {
        // التعديل بيتم على المشروع المعروض نفسه (مش مرجع ممكن يكون قديم)، ولو العلاقة مش متخزنة بنضيفها بالشكل المطلوب
        const base = project;
        const succ = base.items.find((it) => it.id === to);
        const pred = base.items.find((it) => it.id === from);
        if (!succ || !pred) { setLkErr(true); setLkMsg('مش لاقي البندين — حدّث الصفحة وجرّب تاني.'); return; }
        const has = (succ.preds || []).some((p) => p.id === from);
        if (!has && patch.type === undefined) { setLkErr(true); setLkMsg('العلاقة دي مش محفوظة في المشروع، فمفيش فارق يتعدّل عليها. اربطهم الأول.'); return; }
        const next = { ...base, items: base.items.map((it) => (it.id === to
            ? { ...it, preds: has
                ? it.preds.map((p) => (p.id === from ? { ...p, ...patch } : p))
                : it.preds.concat([{ id: from, type: (patch.type || 'FS') as LinkType, lag: patch.lag || 0, src: 'user' as const }]) }
            : it)) };
        projectRef.current = next; update(next, false, current.id);
        if (patch.lag !== undefined && patch.lag < 0) {
            setLkErr(true);
            setLkMsg(`تحذير: الفارق السالب (${patch.lag} يوم عمل) معناه تداخل — البند هيتزحزح قبل سابقه. اتطبّق زي ما طلبت.`);
        } else if (patch.lag !== undefined) setLkErr(false);
    };
    const deleteLink = (to: string, from: string) => {
        const next = { ...project, items: project.items.map((it) => (it.id === to ? { ...it, preds: it.preds.filter((p) => p.id !== from) } : it)) };
        projectRef.current = next; update(next, false, current.id);
    };
    const reverseLink = (to: string, from: string) => {
        const cur = project;
        const link = cur.items.find((it) => it.id === to)?.preds.find((p) => p.id === from);
        if (!link) return;
        const stripped = cur.items.map((it) => (it.id === to ? { ...it, preds: it.preds.filter((p) => p.id !== from) } : it));
        if (reaches(stripped, to, from)) { setLkMsg('مينفعش تعكس الرابط ده: هيعمل دورة.'); return; }
        const items = stripped.map((it) => (it.id === from ? { ...it, preds: it.preds.filter((p) => p.id !== to).concat([{ id: to, type: link.type, lag: link.lag }]) } : it));
        const next = { ...cur, items }; projectRef.current = next; update(next, false, current.id); setLkMsg('اتعكس الرابط.');
    };
    const clearSelLinks = () => {
        const s = new Set(sel);
        const next = { ...project, items: project.items.map((it) => ({ ...it, preds: it.preds.filter((p) => !(s.has(it.id) && s.has(p.id))) })) };
        projectRef.current = next; update(next, false, current.id); setLkMsg('اتشالت العلاقات اللي بين البنود المحددة.');
    };

    // نسخة احتياطية من الروابط: بتتحفظ في المتصفح، فالتفضية تفضل قابلة للرجوع حتى بعد إعادة تحميل الصفحة
    const saveLinkBak = (cur: Project, pid: string, n: number) => {
        const preds = cur.items.filter((it) => (it.preds || []).length).map((it) => [it.id, it.preds] as [string, NonNullable<Item['preds']>]);
        const bak = { pid, at: new Date().toISOString(), n, preds };
        try { localStorage.setItem('boq.linksbackup.v1', JSON.stringify(bak)); } catch (e) { void e; }
        setLinkBak(bak);
    };
    const restoreLinkBak = () => {
        const bak = linkBak; if (!bak) return;
        const cur = projectRef.current;
        const saved = new Map(bak.preds);
        const have = new Set(cur.items.map((it) => it.id));
        let back = 0;
        const items = cur.items.map((it) => {
            const rows = saved.get(it.id) || [];
            // الزوج = (البند اللاحق، السابق) — النوع مش جزء من الهوية: مقترح SS على نفس الزوج بيفضل تكرار للرابط الأصلي
            const savedIds = new Set(rows.map((p) => p.id));
            // لو الرابط الأصلي بقى موجود كمقترح (بأي نوع)، بنشيل المقترح ونرجّع الأصلي: الأصلي ما يتلغي مقابل اقتراح
            const kept = (it.preds || []).filter((p) => !(p.status === 'suggested' && savedIds.has(p.id)));
            const exists = new Set(kept.map((p) => p.id));
            const seenAdd = new Set<string>();
            const add = rows.filter((p) => {
                if (!have.has(p.id) || exists.has(p.id) || seenAdd.has(p.id)) return false;
                seenAdd.add(p.id); return true;
            });
            if (!add.length && kept.length === (it.preds || []).length) return it;
            back += add.length;
            return { ...it, preds: kept.concat(add) };
        });
        const next = { ...cur, items };
        projectRef.current = next; update(next);
        try { localStorage.removeItem('boq.linksbackup.v1'); } catch (e) { void e; }
        setLinkBak(null); setLkErr(false);
        setLkMsg(back ? `رجّعت ${arRel(back)} زي ما كانت قبل التفضية.` : 'مفيش روابط ترجع: البنود اتغيرت من وقت التفضية.');
    };

    // تفضية كل روابط المشروع (للقياس أو لبداية نظيفة) — بترجع بـ«تراجع» أو بزر «رجّع الروابط»
    const clearAllLinks = () => {
        const cur = project;
        const n = cur.items.reduce((acc, it) => acc + (it.preds || []).length, 0);
        if (!n) { setLkMsg('المشروع مافيهوش روابط أصلاً.'); return; }
        if (!clearAllAsk) { setClearAllAsk(true); setLkErr(false); setLkMsg(`هتفصل ${arRel(n)} من كل بنود المشروع (روابط الملف والمقترحات كمان). دوس «أيوه، افصل الكل» للتأكيد، وتقدر ترجع بزر «رجّع الروابط اللي اتفصلت».`); return; }
        setClearAllAsk(false);
        saveLinkBak(cur, current.id, n);
        const next = { ...cur, items: cur.items.map((it) => ({ ...it, preds: [] })) };
        projectRef.current = next; update(next);
        setLkErr(false);
        setLkMsg(`اتفصلت ${arRel(n)} من كل البنود. تقدر ترجع بـ«تراجع» في الشريط العلوي أو بزر «رجّع الروابط اللي اتفصلت».`);
    };

    const addFromLibrary = (normId: string) => {
        const norm = NORMS.find((entry) => entry.id === normId);
        if (!norm) return;
        const item: Item = {
            id: uid(),
            code: '',
            trade: norm.trade,
            name: norm.name,
            unit: norm.unit,
            qty: 100,
            crew: norm.crew,
            prod: norm.prod,
            stage: guessStage(norm.name, norm.trade),
            manual: 0,
            pin: 0,
            preds: [],
        };
        update(withLinks({ ...project, items: project.items.concat([item]) }, item.id));
        setOpenId(item.id);
        // الكمية 100 افتراضية: نقولها صريح بدل ما تبقى مفروضة في السكوت
        setToast(`اتضاف «${norm.name}» بكمية ${100} ${norm.unit} افتراضية — عدّلها من خانة الكمية.`);
    };

    const projectRef = useRef<Project>(project);
    projectRef.current = project;
    // بصمة المشروع (بنود + معدلات + علاقات) — أي تغيير فيها معناه إن المدقق يشتغل من جديد مرة واحدة
    const auditFingerprint = (p: Project) => {
        let h = 5381;
        const text = p.items.map((i) => `${i.id}|${i.qty}|${i.prod}|${i.crew}|${i.manual}|${(i.preds || []).map((x) => x.id + x.type + (x.lag || 0)).join(',')}`).join(';');
        for (let k = 0; k < text.length; k += 1) h = ((h * 33) ^ text.charCodeAt(k)) >>> 0;
        return `${p.items.length}-${h.toString(36)}`;
    };
    // العلاقات اللي المدقق/القواعد اعتمدها بتتسجل على الجهاز لوحدها (مش جوه المشروع) عشان
    // مزامنة السحابة ما ترجّعهاش «مقترحة» وتعيد الرسالة مع كل ريفريش.
    const acceptedStoreKey = () => `boq.auditAccepted.v1:${current.cloudId || current.id}`;
    const readAccepted = (): Set<string> => { try { return new Set(JSON.parse(localStorage.getItem(acceptedStoreKey()) || '[]')); } catch (e) { return new Set(); } };
    const markAccepted = (keys: string[]) => { if (!keys.length) return; try { const set = readAccepted(); keys.forEach((k) => set.add(k)); localStorage.setItem(acceptedStoreKey(), JSON.stringify(Array.from(set))); } catch (e) { void e; } };
    const auditFp = auditFingerprint(project);
    // المشروع المحفوظ اللي بيتفتح: المدقق يعرض اقتراحات بس ومبيغيّرش جدوله. الاعتماد التلقائي للمشاريع الجديدة/المستوردة/بعد تعديل المستخدم.
    const openedRef = useRef<{ id: string; fp: string } | null>(null);
    // مشروع محفوظ اتفتح ولسه المستخدم ما عدّلش فيه: المدقق يقترح بس ومايعدّلش لوحده
    const savedUntouched = () => !!openedRef.current && openedRef.current.fp !== '' && userEditedRef.current !== libRef.current.current;
    // ممنوع أي إرسال خارجي تلقائي: مدقق العلاقات بالذكاء الاصطناعي بيشتغل بس لما المستخدم يضغط زراره بنفسه.
    // فتح المشروع أو الحساب أو تغيير المشروع مش بيبعت أي طلب.
    useEffect(() => {
        if (!project.items.length) { setAutoAuditState('idle'); return; }
        const pid = current.cloudId || current.id;
        if (!openedRef.current || openedRef.current.id !== pid) openedRef.current = { id: pid, fp: freshIds.current.has(current.id) || freshIds.current.has(pid) ? '' : auditFp };
        setAutoAuditState((st) => (st === 'busy' ? 'done' : 'idle'));
    }, [auditFp]);
    // اعتماد تلقائي للعلاقات اللي القواعد رشّحتها بثقة عالية ومن غير تعارض أو حلقة — قرار المهندس:
    // المدقق يعتمد المناسب لوحده، والمشكوك فيه يفضل للمراجعة. كل اعتماد بيتسجل في سجل الملاحظات وله تراجع.
    useEffect(() => {
        if (!project.items.length) return;
        if (openedRef.current && (openedRef.current.fp === auditFingerprint(project) || savedUntouched())) return;
        // اعتماد تلقائي للعلاقات اللي القواعد رشّحتها بثقة عالية ومن غير تعارض أو حلقة — قرار المهندس:
        // المدقق يعتمد المناسب لوحده، والمشكوك فيه يفضل للمراجعة. كل اعتماد بيتسجل في سجل الملاحظات وله تراجع.
            const cur0 = projectRef.current;
            const hits: { itemId: string; predId: string }[] = [];
            const known = new Set(Array.from(readAccepted()).concat((cur0.feedback || []).filter((f) => f.action === 'accept').map((f) => `${f.itemId}|${f.predId}`)));
            const items0 = cur0.items.map((it) => {
                let changed = false;
                const preds = (it.preds || []).map((p) => {
                    if (p.status !== 'proposed' || p.src !== 'rules' || p.conf !== 'high') return p;
                    if (reachesPred(cur0.items, p.id, it.id)) return p;
                    changed = true;
                    // الاعتماد اللي اتسجل قبل كده بيتثبت من غير رسالة — الرسالة مرة واحدة بس
                    if (!known.has(`${it.id}|${p.id}`)) hits.push({ itemId: it.id, predId: p.id });
                    return { ...p, status: 'accepted' as const };
                });
                return changed ? { ...it, preds } : it;
            });
            if (items0.some((it, idx) => it !== cur0.items[idx])) {
                const back0 = cur0;
                const next0 = { ...cur0, items: items0, feedback: (cur0.feedback || []).concat(hits.map((h) => ({ ts: new Date().toISOString(), itemId: h.itemId, predId: h.predId, action: 'accept' as const, note: 'اعتماد تلقائي (قاعدة عالية الثقة)' }))) };
                markAccepted(items0.flatMap((it) => (it.preds || []).filter((p) => p.status === 'accepted' && p.src === 'rules').map((p) => `${it.id}|${p.id}`)));
                projectRef.current = next0;
                update(next0);
                if (hits.length) {
                    setToast(`اتعتمد تلقائيًا ${arRel(hits.length)} عالية الثقة — التفاصيل في سجل الملاحظات`);
                    setUndo(() => () => { projectRef.current = back0; update(back0); setToast('تم التراجع عن الاعتماد التلقائي'); });
                }
            }
    }, [project.items]);
    const [aiBusy, setAiBusy] = useState(false);
    const [staleDismissed, setStaleDismissed] = useSessionState('boq:staleDismissed', false);
    const aiPendScrolled = useRef(false);
    useEffect(() => { if (!aiPend) aiPendScrolled.current = false; }, [aiPend]);
    const [wiId, setWiId] = useState('');
    const [wiDays, setWiDays] = useState(5);
    const [qName, setQName] = useState('');
    const [qUnit, setQUnit] = useState('م2');
    const [qQty, setQQty] = useState('');

    const quickAdd = () => {
        const qn = parseNum(qQty || '1');
        if (qn === null || qn <= 0) { setQQtyErr(true); setImportNote('الكمية لازم تكون رقم أكبر من صفر.'); return; }
        if (qn > 1e7) { setQQtyErr(true); setImportNote('الكمية كبيرة جداً (الحد الأقصى 10,000,000). راجع الرقم والوحدة.'); return; }
        setQQtyErr(false);
        const parsed = parseBOQ(`${qName}\t${qn}\t${qUnit}`);
        if (!parsed.items.length) { setImportNote('مقدرتش أفهم اسم البند. اكتب اسم أوضح (مثال: خرسانة أعمدة).'); return; }
        const added = uniqueCodes(project.items, parsed.items)[0];
        const before = compute(project).total;
        // اربط البند الجديد بس (من غير ما نلمس علاقات الباقي): بسوابق من أقرب مرحلة أسبق
        const stages = Array.from(new Set(project.items.map((item) => item.stage))).sort((x, y) => x - y);
        const pos = stages.indexOf(added.stage);
        const earlier = pos > 0 ? stages[pos - 1] : null;
        const linked: Item = earlier === null
            ? added
            : { ...added, preds: linkTargets(project.items, added, earlier).map((other) => ({ id: other.id, type: 'FS' as LinkType, lag: 0, src: 'rules' as const, reason: 'ربط تلقائي للبند الجديد بأقرب مرحلة سابقة', conf: 'med' as const, status: 'proposed' as const })) };
        const next = { ...project, whatIf: null, items: project.items.concat([linked]) };
        const after = compute(next).total;
        projectRef.current = next;
        update(next);
        setQName('');
        setQQty('');
        const impact = after === before ? 'مدة المشروع زي ما هي' : after > before ? `مدة المشروع زادت من ${before} لـ ${arDay(after)} (+${after - before})` : `مدة المشروع قلّت من ${before} لـ ${arDay(after)}`;
        const estNote = added.prodSrc === 'est' ? ` إنتاجيته تقدير مبدئي (${added.prod} ${added.unit}/يوم) مش من مكتبة — راجعها في البند.` : '';
        const linkNote = linked.preds.length ? ` اتربط بعد: ${linked.preds.map((p) => { const o = project.items.find((x) => x.id === p.id); return o ? (o.code ? `${o.code} · ${o.name}` : o.name) : ''; }).filter(Boolean).join('، ')}.` : ' مفيش سوابق — بيبدأ مع أول المشروع.';
        setImportNote(`اتضاف «${added.name}» (مدته ${durationOf(added)} يوم). ${impact}.${estNote}${linkNote}`);
    };

    const keepNoteFor = useRef<string | null>(null);
    useEffect(() => { if (keepNoteFor.current && keepNoteFor.current === lib.current) { keepNoteFor.current = null; setAiCmp(null); return; } setImportNote(''); setAiCmp(null); }, [lib.current]);

    // اختصار أسماء البنود للعرض: بيتحسب محليًا مرة واحدة لكل بند وبيتخزن على البند (shortLabel)، مش كل رندر.
    // مفيش أي طلب شبكة، والأصل في item.name ما بيتغيّرش.
    useEffect(() => {
        const cur = libRef.current.list.find((x) => x.id === libRef.current.current) || libRef.current.list[0];
        if (!cur) return;
        let changed = 0;
        const items = cur.project.items.map((it) => {
            if (it.shortLabel !== undefined) return it;
            const s = shortLabelOf(it.name);
            if (s === undefined) return it;
            changed += 1;
            return { ...it, shortLabel: s };
        });
        if (!changed) return;
        // حارس التصادم: بندين مختلفين مايطلعوش بنفس الاسم المختصر — بنضيف الكود أو تفصيلة مميزة
        const seen = new Map<string, number>();
        items.forEach((it) => { const k = it.shortLabel || it.name; seen.set(k, (seen.get(k) || 0) + 1); });
        const fixed = items.map((it) => {
            const k = it.shortLabel || it.name;
            if ((seen.get(k) || 0) < 2) return it;
            const tag = it.code ? ` · ${it.code}` : ` · ${String(it.name).trim().slice(-6)}`;
            return { ...it, shortLabel: `${k}${tag}` };
        });
        commit({ ...libRef.current, list: libRef.current.list.map((x) => (x.id === cur.id ? { ...x, project: { ...x.project, items: fixed } } : x)) });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [lib.current]);
    // مشروع كبير: الجانت مش بيترسم تلقائيًا خالص، القرار للمستخدم (زرار «ارسم الكل»)
    const [ganttAll, setGanttAll] = React.useState(false);
    // حالة رسم الجانت الكبير: الزرار يتعطّل ويقول «بترسم الجانت…» لحد ما الرسم يخلص
    const [ganttBusy, setGanttBusy] = React.useState(false);
    useEffect(() => { setGanttAll(false); }, [lib.current]);

    const downloadNow = (kind: 'xml' | 'xer', text: string, file: string, mime: string) => {
        if (kind === 'xer') downloadBytes(xerBytes(text), file, mime);
        else downloadText(text, file, mime);
        setExpReady(null);
    };
    const exportChecked = (kind: 'xml' | 'xer'): void => {
        if (needCalc(() => latestExp.current.exportChecked?.(kind))) { setExportNote('بنحسب الجدول الأول عشان الملف يطلع كامل… التصدير هيكمل لوحده.'); return; }
        if (schedule.cycle) { setExportNote('التصدير مقفول: فيه اعتمادية دائرية في الجدول. امسح الرابط اللي بيقفل الحلقة الأول وبعدين صدّر.'); return; }
        const text = kind === 'xml' ? exportMspdi(project, current.name) : exportXer(project, current.name);
        const v = validateExport(kind, text, project);
        if (!v.ok) { setExportNote(`ملف التصدير ما اتنزّلش لأن الفحص لقى مشاكل: ${v.problems.join('، ')}. بلّغنا لو ده بيتكرر.`); return; }
        // اسم لاتيني بامتداد: الاسم العربي كان المتصفح بيرميه ويحفظ الملف باسم «download» من غير امتداد
        const slug = fileBase(current.name);
        const nowD = new Date();
        const dayStamp = `${nowD.getFullYear()}-${String(nowD.getMonth() + 1).padStart(2, '0')}-${String(nowD.getDate()).padStart(2, '0')}`;
        const ext = kind === 'xer' ? 'xer' : 'xml';
        const file = `gadwal-${slug}-${dayStamp}.${ext}`;
        const mime = kind === 'xer' ? 'application/octet-stream' : 'application/xml';
        // الملاحظات بتتعرض قبل التنزيل: الفروق المفسَّرة (روابط علاوة مش أنشطة، روابط مستنتجة، معالم محسوبة) والأعداد المحفوظة مقابل الداخلة في الحساب
        const lines = (v.notes || []).slice();
        if (typeof v.saved === 'number' && typeof v.effective === 'number') lines.unshift(`المحفوظ ${arRel(v.saved)} · الداخل في حساب الجدول ${arRel(v.effective)}`);
        if (lines.length) {
            const check = `الفحص راجَع ${arBand(v.items)} و${arRel(v.links)}${typeof v.dates === 'number' ? ` و${v.dates} تاريخ` : ''} بعد إعادة الاستيراد، وكله مطابق`;
            // الملاحظات بتتعرض نقطة في كل سطر عشان تتقري قبل التأكيد، مش فقرة متلزقة
            const points = [...lines, check].flatMap((l) => String(l).split(' · ')).map((l) => l.trim()).filter(Boolean);
            const note = `قبل التنزيل (${ext.toUpperCase()}): ${points.join(' · ')}.`;
            setExpReady({ kind, text, file, mime, note, lines: points });
            setExportNote('');
            return;
        }
        downloadNow(kind, text, file, mime);
        setExportNote(`اتنزّل الملف بعد فحصه: الحقول الإلزامية موجودة، وإعادة استيراد نفس الملف رجّعت ${arBand(v.items)} و${arRel(v.links)} زي المشروع. ملحوظة صريحة: فتح الملف جوه MS Project أو Primavera نفسهم مش متاح عندنا فمش مجرّب.`);
    };

    const runAi = async (ids: string[] | null, prefix: string) => {
        const current = projectRef.current;
        const allT = current.items.filter((item) => !ids || ids.includes(item.id));
        const targets = allT.filter((item) => !item.prodSrc);
        if (!targets.length) { setImportNote(`${prefix}كل البنود إنتاجيتها من مكتبتك فمحتاجناش النظام. راجعها في صفحة «الإنتاجية».`); return; }
        setAiBusy(true); cancelAi.current = false; setAiProg({ done: 0, total: Math.max(1, Math.ceil(targets.length / 25)) });
        const beforeAi = JSON.parse(JSON.stringify(current)) as Project;
        setImportNote(`${prefix}بيسأل النظام عن العلاقات، والمدد من القواعد الهندسية… (ممكن ياخد لحد دقيقة)`);
        try {
            const sigOf = (list: Item[]) => JSON.stringify(list.map((t) => [t.id, t.qty, t.unit, t.prod, t.crew, t.manual, (t.preds || []).map((p) => p.id + p.type + p.lag).sort().join(',')]));
            const sigAtAsk = sigOf(targets);
            // نفس المقايسة = نفس نتيجة النظام: بنحفظ علاقاته على بصمة البنود ونعيد استخدامها
            const fpText = JSON.stringify(current.items.map((t) => [t.name, t.qty, t.unit, targets.some((x) => x.id === t.id)]));
            let fpHash = 5381; for (let i = 0; i < fpText.length; i += 1) fpHash = ((fpHash * 33) ^ fpText.charCodeAt(i)) >>> 0;
            const fpKey = `boq-ai-links:v2:${fpHash}:${targets.length}`;
            let cachedLinks: [number, number, LinkType, number][] | null = null;
            try { const raw = localStorage.getItem(fpKey); cachedLinks = raw ? JSON.parse(raw) : null; } catch { cachedLinks = null; }
            const indexOf = (id: string) => current.items.findIndex((x) => x.id === id);
            const result = cachedLinks ? ({
                items: targets.map((t) => ({ ...t, preds: (cachedLinks as [number, number, LinkType, number][]).filter((l) => l[0] === indexOf(t.id)).map((l) => ({ id: current.items[l[1]]?.id || '', type: l[2], lag: l[3] })).filter((p) => p.id && p.id !== t.id) })),
                relations: cachedLinks.length, model: 'cache', okItems: targets.length, failedItems: 0, chunks: 0, failedChunks: 0,
            } as Awaited<ReturnType<typeof aiEstimateAll>>) : await aiEstimateAll(targets, (done, total, waitSeconds) => {
                setAiProg({ done, total });
                setImportNote(`${prefix}النظام بيقدّر على دفعات: ${done} من ${total}${waitSeconds ? ` (الخدمة المجانية بتسمح برد كل 45 ثانية، الدفعة الجاية بعد ${waitSeconds} ث)` : '…'}`);
            }, () => cancelAi.current);
            const latest = projectRef.current;
            // لو المستخدم عدّل البنود (أو اختار «قدّر بالقواعد») والنظام شغال، متطبّقش النتيجة على تعديلاته
            const currentTargets = latest.items.filter((item) => targets.some((t) => t.id === item.id));
            if (currentTargets.length !== targets.length || sigOf(currentTargets) !== sigAtAsk) {
                setImportNote(`${prefix}النظام خلّص، بس البنود اتعدلت وهو بيشتغل فما طبّقناش نتيجته عشان متبوظش شغلك. لو عايز تقديره اضغط «قدّر تلقائيًا» تاني.`);
                return;
            }
            const byId = new Map(result.items.map((item) => [item.id, item]));
            // نفس مكتبة الإنتاجية وتسلسل القواعد في المسارين، من غير اعتماد على مدد النموذج
            const baseline = rulesEstimate(latest);
            let cur2: Project = enforceLogic({ ...baseline, items: applyLib(baseline.items, withGlobal(prodLibRef.current)) }).project;
            const baseTotal = compute(cur2).total;
            const ctxNames = cur2.items.map((x) => x.name).join(' ');
            const aiLinks: [number, number, LinkType, number][] = [];
            let tried = 0;
            let linksRejected = 0;
            for (const it of latest.items) {
                const hit = byId.get(it.id);
                if (!hit) continue;
                for (const p of hit.preds) {
                    const predIt = cur2.items.find((x) => x.id === p.id);
                    const curIt = cur2.items.find((x) => x.id === it.id);
                    if (!predIt || !curIt || p.id === it.id) continue;
                    aiLinks.push([indexOf(it.id), indexOf(predIt.id), p.type, p.lag]);
                    if (curIt.preds.some((x) => x.id === p.id) || tried >= 400) continue;
                    tried += 1;
                    if (illogicalLink(predIt, curIt, ctxNames) || wouldCycle(cur2.items, p.id, it.id)) continue;
                    // ترتيب تنفيذي دايماً (guessStage بيرجع مرحلة لكل بند حتى لو الاسم ملقاش كلمة مفتاحية)
                    const sp = guessStage(predIt.name, predIt.trade); const ss = guessStage(curIt.name, curIt.trade);
                    if (sp > ss) { linksRejected += 1; continue; }
                    // الصحي والكهرباء شغل متوازي: مفيش رابط بينهم
                    const parallel = (x: string, y: string) => (x === 'plumbing' && y === 'electrical') || (x === 'electrical' && y === 'plumbing');
                    if (parallel(predIt.trade, curIt.trade)) { linksRejected += 1; continue; }
                    const trial: Project = { ...cur2, items: cur2.items.map((x) => (x.id === it.id ? { ...x, preds: x.preds.concat([{ id: p.id, type: p.type, lag: p.lag, src: 'ai' as const, reason: 'اقتراح التقدير التلقائي بعد مراجعة ترتيب المراحل', conf: 'med' as const, status: 'proposed' as const }]) } : x)) };
                    if (compute(trial).total <= Math.ceil(baseTotal * 1.02)) cur2 = trial;
                }
            }
            if (!cachedLinks && !result.failedItems) { try { localStorage.setItem(fpKey, JSON.stringify(aiLinks)); } catch (e) { void e; } }
            const checked = enforceLogic(linkOrphans(cur2)).project;
            const finalProj = compute(checked).total <= Math.ceil(baseTotal * 1.02) ? checked : baseline;
            // معاينة بس: مفيش أي تطبيق تلقائي على الجدول
            try {
                const after = finalProj;
                const beforeById = new Map(beforeAi.items.map((x) => [x.id, x] as [string, Item]));
                let durChanged = 0, prodChanged = 0, linksAdded = 0, linksRemoved = 0;
                const rows: { name: string; unit: string; d0: number; d1: number; c0: number; c1: number; p0: number; p1: number }[] = [];
                after.items.forEach((it) => {
                    const o = beforeById.get(it.id);
                    if (!o) return;
                    const d0 = durationOf(o), d1 = durationOf(it);
                    const oldPreds = new Set((o.preds || []).map((q) => q.id));
                    linksAdded += (it.preds || []).filter((q) => !oldPreds.has(q.id)).length;
                    const newPreds = new Set((it.preds || []).map((q) => q.id));
                    linksRemoved += (o.preds || []).filter((q) => !newPreds.has(q.id)).length;
                    const pc = o.prod !== it.prod || o.crew !== it.crew;
                    if (d0 !== d1) durChanged += 1;
                    if (pc) prodChanged += 1;
                    if (d0 !== d1 || pc) rows.push({ name: it.name, unit: it.unit, d0, d1, c0: o.crew, c1: it.crew, p0: o.prod, p1: it.prod });
                });
                rows.sort((x, y) => Math.abs(y.d1 - y.d0) - Math.abs(x.d1 - x.d0));
                const failed = result.failedItems
                    ? `خدمة التقدير ما ردّشت على ${arBand(result.failedItems)} في ${result.failedChunks} دفعة، فاتحسبوا بمكتبة الإنتاجية الاحتياطية.`
                    : '';
                const summary = `النظام راجع ${arBand(result.okItems)} من ${arBand(latest.items.length)} (${targets.length} منهم كانوا محتاجين علاقات)، واقترح ${arRel(result.relations)}، ودخل الجدول ${linksAdded} رابط جديد${linksRemoved ? ` بعد ما اتشال ${linksRemoved} رابط قديم` : ''}${linksRejected ? `، واتجاهل ${linksRejected} رابط مخالف لترتيب التنفيذ (بند لاحق قبل سابق أو ربط صحي بكهرباء)` : ''}.${failed}`;
                const netLinks = linksAdded - linksRemoved;
                const netTxt = netLinks < 0 ? `-${Math.abs(netLinks)}` : `+${netLinks}`;
                const changeTxt = [durChanged ? `مدة ${arBand(durChanged)} اتغيرت` : '', prodChanged ? `إنتاجية أو أطقم ${arBand(prodChanged)} اتغيرت` : ''].filter(Boolean).join(' و') || 'من غير أي تغيير في مدة أو إنتاجية أي بند';
                setAiPend({ proj: finalProj, before: beforeAi, rows: rows.slice(0, 8), changed: rows.length, t0: compute(beforeAi).total, t1: compute(after).total, summary, links: linksAdded, durChanged, prodChanged, issues: auditLinks(finalProj) });
                setAiDoneNote('تقدير الخطة جاهز للمعاينة.');
                window.clearTimeout(aiDoneTimer.current); aiDoneTimer.current = window.setTimeout(() => setAiDoneNote(''), 9000);
                setImportNote(`${prefix}التقدير التلقائي جاهز للمعاينة: المدة الكلية من ${compute(beforeAi).total} لـ ${compute(after).total} يوم، و${arRel(linksAdded)} جديد${linksRemoved ? ` (صافي ${netTxt} بعد شيل ${linksRemoved})` : ''}، و${changeTxt}. لسه ما اتطبّقش — راجعه وطبّقه أو استغنى عنه.`);
            } catch (e) { void e; }
            return;
        } catch (error) {
            if (cancelAi.current) { setImportNote(`${prefix}اتلغى التقدير التلقائي. فضل تقدير القواعد الهندسية زي ما هو.`); return; }
            if (String((error as Error)?.message) === 'no-consent') { setImportNote(`${prefix}${AI_NO_CONSENT_MSG}`); return; }
            setImportNote(`${prefix}خدمة التقدير التلقائي ما ردّشت دلوقتي، فاستخدمت مكتبة الإنتاجية الاحتياطية داخل التطبيق. تقدر تجرّب «قدّر تلقائيًا» تاني.`);
        } finally {
            setAiProg(null);
            setAiBusy(false);
        }
    };

    const runImport = (source: string = importText, lead: string = '', base?: Project, fromPaste = true, mode: 'new' | 'add' | 'replace' | 'paste' = 'paste') => {
        const parsed = parseBOQ(source);
        const leftOver = parsed.unresolved || [];
        if (!parsed.items.length) {
            setImportNote(`مفيش بنود مقروءة. كل سطر لازم يكون فيه اسم البند والكمية (والوحدة لو متاحة).${leftOver.length ? ` ${leftOver.length} سطر مش بند واضح (من غير كمية أو وحدة) ما اتضافش: ${leftOver.slice(0, 3).map((row) => `«${row.slice(0, 40)}${row.length > 40 ? '…' : ''}»`).join('، ')}${leftOver.length > 3 ? ' وغيرهم' : ''}.` : ''}`);
            return;
        }
        parsed.items = uniqueCodes((base || project).items, applyLib(parsed.items, withGlobal(prodLibRef.current)));
        setImportReview({ items: parsed.items, unresolved: leftOver, lead, base, fromPaste, unknown: fromPaste ? [] : lastImportUnknown, dateCols: fromPaste ? [] : lastImportDateCols, zeroProd: parsed.zeroProd, zeroCrew: parsed.zeroCrew, lump: parsed.lump, newProj: newProjRef.current || undefined, mode, skipped: fromPaste ? [] : lastImportSkipped });
    };
    // معدلات إنتاجية جديدة: بند دخل المشروع ومفيش معدل مسجل ليه ← النظام يقدّر المعدل ويدققه،
    // والقايمة الكاملة بتتعرض على الأدمن بس — يعتمد بند بند أو «اعتمد كل البنود»، ومفيش معدل بيتبنّى من غير اعتماده
    interface ProdProposal { name: string; unit: string; prod: number; crew: number; why: string }
    const [prodProps, setProdProps] = useState<ProdProposal[]>([]);
    const proposeProdRates = async (items: Item[]) => {
        if (!cUser || cUser.uid !== ADMIN_UID) return;
        const fresh = items.filter((it) => it.prodSrc === 'est' && it.qty > 0 && !findEntry(withGlobal(prodLibRef.current), it.name, it.unit));
        if (!fresh.length) return;
        try {
            const run = await aiEstimateAll(fresh, () => void 0);
            const libNow = withGlobal(prodLibRef.current);
            const seen = new Set<string>();
            const out: ProdProposal[] = [];
            run.items.forEach((it) => {
                const key = `${libKey(it.name)}|${it.unit}`;
                if (seen.has(key) || findEntry(libNow, it.name, it.unit)) return;
                const base = DEFAULT_PROD_BY_UNIT[it.unit] || 10;
                // تدقيق المنطقية: معدل موجب في حدود معقولة لوحدة البند وطاقم من 1 لـ 6
                if (!(it.prod > 0) || it.prod < base * 0.05 || it.prod > base * 20) return;
                if (!(it.crew >= 1 && it.crew <= 6)) return;
                seen.add(key);
                out.push({ name: it.name, unit: it.unit, prod: it.prod, crew: it.crew, why: 'تقدير النظام لمعدل السوق المصري — البند ده مالوش معدل مسجل في المكتبة' });
            });
            if (out.length) setProdProps(out);
        } catch (e) { void e; }
    };
    const adoptProdProp = (pr: ProdProposal) => {
        const entry: ProdEntry = { id: `u${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`, name: pr.name, unit: pr.unit, prod: pr.prod, crew: pr.crew, note: 'اقتراح النظام — اعتماد الأدمن', origin: 'user' };
        saveLib(prodLibRef.current.filter((e) => !(libKey(e.name) === libKey(pr.name) && e.unit === pr.unit)).concat([entry]));
        setProdProps((cur) => cur.filter((x) => x !== pr));
    };

    const applyImport = async (rev: { items: Item[]; unresolved: string[]; lead: string; base?: Project; fromPaste: boolean; newProj?: { name: string } }) => {
        // قبل أي كتابة: هل التخزين على الجهاز هيكفي المشروع الجاي؟
        // (localStorage بيفشل بصمت لو اتملى، وساعتها الاستيراد بيبان ناجح والبيانات بتضيع)
        const freeBytes = (() => {
            try {
                let lo = 0; let hi = 8 * 1024 * 1024; const probe = '__boq_space_probe__';
                for (let i = 0; i < 10; i += 1) {
                    const mid = Math.floor((lo + hi) / 2);
                    try { localStorage.setItem(probe, 'x'.repeat(mid)); lo = mid; } catch { hi = mid; }
                }
                localStorage.removeItem(probe);
                return lo;
            } catch { return 0; }
        })();
        // التقدير من الحجم الحقيقي للبنود بعد التسلسل (مش 700 بايت للبند): أسماء عربية طويلة
        // + علاقات كتير + لقطة سجل نسخ بتتكتب مع الحفظ، فبنضرب في 1.6 ونضيف 200 كيلو أساس.
        const estItems = (() => { try { return JSON.stringify(rev.items).length; } catch { return rev.items.length * 700; } })();
        // المقيس على 1,190 بند: المشروع بعد التسلسل = 8 أضعاف حجم بنود المقايسة (روابط + سجل اعتماد)،
        // ولقطة سجل النسخ بتحمل نسخة تانية بنفس الحجم. التقدير القديم (×1.6) كان بيعدّي الاستيراد وبعدين الكتابة تفشل.
        // مشروع جديد: مفيش لقطة نسخة بتتكتب، فالمطلوب حجم المشروع بس. مشروع موجود: + لقطة بنفس الحجم
        // المقيس على 1,190 بند: المشروع المضغوط ≈ 4.4× حجم بنود المقايسة (كان ×8 = حجز ضعف اللازم فبيمنع استيراد بيدخل)
        const needBytes = Math.round(estItems * 5) * (rev.newProj ? 1 : 2) + 200000;
        if (needBytes > freeBytes) { setImportSpace({ need: needBytes, free: freeBytes }); return; }
        const beforeLen = (() => { try { return (localStorage.getItem('boq.projects.v1') || '').length; } catch { return 0; } })();
        setImportReview(null);
        // قياس مراحل الاستيراد (بيتخزن على window.__importTiming للقياس بس — مش بيأثر على أي حاجة)
        const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
        const timing: Record<string, number> = {};
        const mark = (k: string) => { if (typeof performance !== 'undefined') timing[k] = Math.round(performance.now() - t0); };
        // القاعدة المتعلَّمة هي الأساس: بنحمّلها قبل الربط بدل ما نربط بقواعد المراحل ونستنى المستخدم يدوس زرار
        try { await primeKb(); } catch (e) { void e; }
        mark('kbPrime');
        const parsedItems = rev.items; const leftOver = rev.unresolved; const lead = rev.lead; const fromPaste = rev.fromPaste;
        const leftNote = leftOver.length
            ? ` ${leftOver.length} سطر مش بند واضح (من غير كمية أو وحدة) ما اتضافش ومش داخل في الجدول ولا التكلفة: ${leftOver.slice(0, 3).map((row) => `«${row.slice(0, 40)}${row.length > 40 ? '…' : ''}»`).join('، ')}${leftOver.length > 3 ? ' وغيرهم' : ''}.`
            : '';
        const baseProj = rev.base || project;
        parsedItems.forEach((it) => { if (it.rateSrc === 'file' && it.rate) it.fileRate = it.rate; });
        const priced = parsedItems.filter((it) => it.rate && it.rate > 0).map((it) => ({ name: it.name, unit: it.unit, rate: it.rate as number }));
        let dbSeed = { added: 0, updated: 0, total: loadDb().length };
        if (priced.length) { const merged = mergeIntoDb(loadDb(), priced.map((row) => ({ ...row, src: 'file' as const })), todayISO()); saveDb(merged.list); dbSeed = { added: merged.added, updated: merged.updated, total: merged.list.length }; }
        // نفس التصحيحات الهندسية اللي بيطبقها زر «قدّر بالقواعد الهندسية» عشان الاستيراد وإعادة الاشتقاق يطلعوا نفس النتيجة دايماً
        // استيراد/إنشاء: ربط بالقواعد ← تدقيق ← اعتماد آلي كامل من غير تدخل المستخدم (طلب المالك)
        // 1) القاعدة المتعلَّمة بتربط الأول (sequenceWithKb جوّه بتعمل autoSequence بعدين القاعدة بتغلب في البنود اللي عندها سابق واضح)
        // 2) enforceLogic بعدها بيمسك أي رابط معكوس أو دورة ويرفضه — تحقق مش أساس
        mark('prep');
        const kbSeq = await sequenceWithKbAdded({ ...baseProj, whatIf: null, items: baseProj.items.concat(parsedItems) });
        mark('sequence');
        const next = finalizeFreshProject(enforceLogic(kbSeq).project, RULES_VERSION, 'اعتماد آلي عند الاستيراد');
        mark('enforce');
        // فحص دقيق بالحجم الحقيقي قبل أي كتابة: المكتبة بعد إضافة المشروع + لقطة سجل النسخ
        const exactNeed = (() => {
            try {
                const libProbe = rev.newProj
                    ? { current: '__probe__', list: libRef.current.list.concat([{ id: '__probe__', name: rev.newProj.name, project: next }]) }
                    : { current: libRef.current.current, list: libRef.current.list.map((e) => (e.id === libRef.current.current ? { ...e, project: next } : e)) };
                const newLib = JSON.stringify(packLib(libProbe as unknown as Lib)).length;
                const oldLib = (() => { try { return (localStorage.getItem('boq.projects.v1') || '').length; } catch (e) { void e; return 0; } })();
                // الزيادة في المكتبة + لقطة سجل النسخ — إلا المشروع الجديد فمفيش لقطة أولى بتتكتب
                // (كان بيحجز مكان لقطة مش هتتكتب، فكان بيمنع استيراد بيدخل فعلاً)
                const deltaLib = Math.max(0, newLib - oldLib);
                return rev.newProj ? deltaLib : deltaLib + JSON.stringify([{ at: '2000-01-01T00:00:00.000Z', project: next }]).length;
            } catch (e) { void e; return 0; }
        })();
        const freeNow = (() => {
            try {
                let lo = 0; let hi = 8 * 1024 * 1024; const probe = '__boq_space_probe__';
                for (let i = 0; i < 10; i += 1) {
                    const mid = Math.floor((lo + hi) / 2);
                    try { localStorage.setItem(probe, 'x'.repeat(mid)); lo = mid; } catch { hi = mid; }
                }
                localStorage.removeItem(probe);
                return lo;
            } catch (e) { void e; return 0; }
        })();
        if (exactNeed && exactNeed > freeNow) { setImportSpace({ need: exactNeed, free: freeNow }); return; }
        const addedCount = next.items.length - baseProj.items.length;
        // الحارس جوه commit ممكن يمنع الكتابة — ساعتها مفيش تغيير للذاكرة ولا رسالة نجاح
        let stored = false;
        if (rev.newProj) {
            const nid = uid();
            newProjRef.current = null;
            keepNoteFor.current = nid;
            fileImported.current.add(nid); freshIds.current.delete(nid);
            // أول لقطة لمشروع جديد = المشروع نفسه، مش محتاجة تتخزن كنسخة تانية وتاكل مساحة
            stored = commit({ current: nid, list: libRef.current.list.concat([{ id: nid, name: rev.newProj.name, project: next }]) }, false, { noVersion: true });
        } else stored = update(next);
        if (!stored) return;
        projectRef.current = next;
        mark('commit');
        timing.items = parsedItems.length;
        if (typeof window !== 'undefined') (window as unknown as { __importTiming?: Record<string, number> }).__importTiming = timing;
        setLinkAudit(auditLinks(next)); setRelReview(true);
        mark('audit');
        // مفيش أي طلب للذكاء الاصطناعي هنا: الاستيراد بيخلص بالقواعد المحلية، وأي طلب خارجي بيبدأ من زرار المستخدم
        setImportText(fromPaste && leftOver.length ? leftOver.join('\n') : '');
        const rated = parsedItems.filter((item) => item.rate && item.rate > 0).length;
        setImportGaps({ noRate: parsedItems.filter((it) => !(it.rate > 0)).map((it) => it.name), noQty: parsedItems.filter((it) => !(it.qty > 0)).map((it) => it.name) });
        // مراجعة الاستيراد قسم بقسم: عدد البنود وإجمالي كل قسم، عشان يبان إن كل حاجة اتقرت
        const divNote = (() => {
            const m = new Map<string, { n: number; sum: number }>();
            parsedItems.forEach((it) => {
                const key = it.sec || 'بلا قسم';
                const at = m.get(key) || { n: 0, sum: 0 };
                at.n += 1; at.sum += (it.qty || 0) * (it.rate || 0);
                m.set(key, at);
            });
            if (m.size < 2) return '';
            const parts = Array.from(m.entries()).map(([key, v]) => `${key} ${v.n}${v.sum > 0 ? ` بـ ${money(v.sum)}` : ''}`);
            return ` الملف اتقسم على ${m.size} أقسام زي ما هو: ${parts.join(' · ')}.`;
        })();
        setImportNote(`${lead}${addedCount > 0 ? `اتضافت ${arBand(addedCount)}` : 'ما اتضافش أي بند جديد'}. ${rated ? `الأسعار اتقرت من الملف لـ ${arBand(rated)} واتحسبت التكلفة تلقائياً. ` : ''}${divNote} المدد دي تقدير مبدئي من مكتبة الإنتاجية والقواعد الهندسية، وثابتة زي ما هي لحد ما تطلب تحسينها بنفسك بزر «قدّر تلقائيًا».${rated < parsedItems.length ? ' في بنود من غير سعر — التطبيق مش بيقدّر أسعار من نفسه؛ لو عايز تقديرها هتلاقي زر «قدّر الأسعار الناقصة تلقائيًا» في صفحة التكلفة.' : ''}${dbSeed.added ? ` أسعار الملف (${dbSeed.added} سعر) اتضافت لقاعدة بيانات الأسعار في المتصفح ده (بقت ${arBand(dbSeed.total)}) عشان تقدر تسعّر بيها أي مشروع تاني من «تسعير جماعي».` : ''}${leftNote}`);
    };

    const finishInterop = (r: ReturnType<typeof importProjectFile>, np: Project, fileClamped: boolean, fileName: string, id: string) => {
        keepNoteFor.current = id;
        setOpenId(null);
            // اسم المشروع من غير امتداد الملف: «مقايسة.xml» اسم مش مشروع
            const baseName = cleanProjectName(r.name || '') || cleanProjectName(fileName);
            // D22: لو فيه مشروع بنفس الاسم، بنسأل: تحديث الموجود ولا نسخة جديدة (مش بنغيّر الاسم من غير ما نسأل)
            // المقارنة متسامحة: مسافات زيادة أو تشكيل أو تطويل في اسم الملف ميهربش من السؤال
            const dup = libRef.current.list.find((x) => normName(x.name) === normName(baseName));
            if (dup) { setDupAsk({ name: baseName, id: dup.id, project: np, clamped: fileClamped, notes: r.notes.join(' '), cloud: !!dup.cloudId }); return; }
            fileImported.current.add(id); freshIds.current.delete(id);
            commit({ current: id, list: libRef.current.list.concat([{ id, name: baseName, project: np }]) });
            setImportNote(`اتفتح «${baseName}» كمشروع جديد: ${np.items.length} نشاط.${fileClamped ? ' بعض القيم برّه المدى المتوقع وسيبتها زي ما هي — راجعها.' : ''} ${r.notes.join(' ')}`);
        setInteropMsg('');
    };
    // فحص أسماء السحابة قبل شاشة المراجعة: قراءة واحدة بسقف زمني قصير — الشاشة مينفعش تفضل «بتراجع» نص دقيقة
    const checkCloudNames = async () => {
        if (!cUser) { setCloudNames([]); setCloudCheck('ok'); return; }
        setCloudNames(null); setCloudCheck('checking');
        try {
            const m = cm || await import('./cloud');
            const rows = await Promise.race([
                m.listNow(cUser),
                new Promise<never>((_, rej) => { setTimeout(() => rej(new Error('timeout')), 6000); }),
            ]);
            setCloudNames(rows.map((r) => ({ id: r.id, name: r.name })));
            setCloudCheck('ok');
        } catch (e) { void e; setCloudCheck('failed'); }
    };
    const onInterop = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files && event.target.files[0];
        event.target.value = '';
        if (!file) return;
        try {
            if (/\.mpp$/i.test(file.name)) throw new Error('ملف MPP ثنائي مقفول ومينفعش يتقري في المتصفح. افتحه في MS Project واعمل Save As → XML ثم ارفعه.');
            const r = importProjectFile(file.name, xerTextFromBytes(await file.arrayBuffer()));
            let fileClamped = false;
            const np = normalize(r.project, () => { fileClamped = true; });
            if (!np) throw new Error('بيانات المشروع في الملف تالفة.');
            const id = uid();
            keepNoteFor.current = id;
            setOpenId(null);
            const warn = r.notes.filter((n) => /حلقة دائرية|اتشالت من الاستيراد|مفيهوش جدول علاقات/.test(n));
            // فحص العلاقات بالمحرك نفسه قبل الفتح: الحلقة والروابط المعكوسة بتظهر هنا قبل أي استيراد
            const audit = auditLinks(np).filter((e) => e.kind === 'cycle' || e.kind === 'reversed').slice(0, 6).map((e) => e.text);
            // كل ملف بيمر على شاشة المراجعة، حتى النضيف: العدد والعلاقات وفحص المحرك قبل أي استيراد (مش مشروطة بوجود تحذيرات)
            // بنسأل السحابة نفسها قبل ما نعرض الشاشة: قايمة محلية ناقصة معناها طمأنة كذابة لو الاسم بيطابق مشروع في الحساب
            void checkCloudNames();
            setInteropReview({ r, np, fileClamped, fileName: file.name, warn: warn.concat(audit), clean: !warn.length && !audit.length });
            return;
            finishInterop(r, np, fileClamped, file.name, id);
            setInteropMsg('');
        } catch (error) {
            { const m = `مقدرتش أقرا الملف: ${String((error as Error).message || error)}`; setImportNote(m); setToast(m); }
        }
    };
    // ترحيل المشاريع القديمة: قبل ما نقرا شجرة الـWBS، القسم كان فاضي في كل بند مستورد.
    // الزرار ده بياخد نفس الملف الأصلي وبيكمّل «القسم» بس — العلاقات والأسعار والمدد زي ما هي.
    const onFillSections = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files && event.target.files[0];
        event.target.value = '';
        if (!file) return;
        try {
            const r = importProjectFile(file.name, xerTextFromBytes(await file.arrayBuffer()));
            const norm = (v: string) => (v || '').replace(/[\s\u0640]+/g, ' ').trim();
            const byCode = new Map<string, string>();
            const byName = new Map<string, string>();
            r.project.items.forEach((it) => {
                const sec = (it.sec || '').trim();
                if (!sec) return;
                if (it.code && it.code.trim()) byCode.set(it.code.trim().toUpperCase(), sec);
                const nm = norm(it.name);
                if (nm) byName.set(nm, sec);
            });
            const cur = projectRef.current;
            let filled = 0; let missed = 0; let already = 0;
            const items = cur.items.map((it) => {
                if ((it.sec || '').trim()) { already += 1; return it; }
                const sec = byCode.get((it.code || '').trim().toUpperCase()) || byName.get(norm(it.name)) || '';
                if (!sec) { missed += 1; return it; }
                filled += 1;
                return { ...it, sec };
            });
            if (!filled) {
                const msg = !missed ? 'كل البنود ليها قسم، مفيش حاجة تتكمّل.' : `مفيش أقسام جديدة تتضاف: ${arBand(already)} قسمهم موجود بالفعل، و${arBand(missed)} مالقيتلهمش قسم في الملف (مفيش تطابق بالكود أو بالاسم).`;
                setImportNote(msg); setToast(msg);
                return;
            }
            const next = { ...cur, items };
            projectRef.current = next; update(next);
            setFillSecAsk(false);
            setImportNote(`اتكمّل قسم ${arBand(filled)} من الملف (اتطابقوا بالكود أو بالاسم). ${already ? `${arBand(already)} كان قسمهم موجود. ` : ''}${missed ? `${arBand(missed)} مالقيتلهمش قسم في الملف. ` : ''}مفيش أي تغيير في العلاقات ولا الأسعار ولا المدد.`);
            setInteropMsg('');
        } catch (error) {
            { const m = `مقدرتش أقرا الملف: ${String((error as Error).message || error)}`; setImportNote(m); setToast(m); }
        }
    };

    // مقارنة أسماء المشاريع: مسافات وتشكيل وتطويل وحالة الحروف ميفرقوش
    const normName = (s: string) => (s || '').replace(/[\u064B-\u0652\u0640]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
    const dupNote = (nm: string, d: { project: Project; clamped: boolean; notes: string }, verb: string) => `${verb} «${nm}»: ${d.project.items.length} نشاط.${d.clamped ? ' بعض القيم برّه المدى المتوقع وسيبتها زي ما هي — راجعها.' : ''} ${d.notes}`;
    const dupUpdate = () => {
        const d = dupAsk; if (!d) return;
        setDupAsk(null);
        fileImported.current.add(d.id); freshIds.current.delete(d.id);
        if (!commit({ current: d.id, list: libRef.current.list.map((e) => (e.id === d.id ? { ...e, project: d.project } : e)) })) { setInteropMsg(''); return; }
        setImportNote(dupNote(d.name, d, 'اتحدّث'));
        setToast(`اتحدّث «${d.name}» ببيانات الملف: ${d.project.items.length} نشاط.`);
        setInteropMsg('');
    };
    const dupCopy = () => {
        const d = dupAsk; if (!d) return;
        setDupAsk(null);
        const taken = new Set(libRef.current.list.map((e) => e.name));
        const dd = new Date(); const stamp = `مستورد ${String(dd.getDate()).padStart(2, '0')}/${String(dd.getMonth() + 1).padStart(2, '0')}`;
        let nm = `${d.name} (${stamp})`; let n = 2;
        while (taken.has(nm)) { nm = `${d.name} (${stamp} ${n})`; n += 1; }
        const id = uid(); keepNoteFor.current = id; setOpenId(null);
        fileImported.current.add(id); freshIds.current.delete(id);
        if (!commit({ current: id, list: libRef.current.list.concat([{ id, name: nm, project: d.project }]) })) { setInteropMsg(''); return; }
        setImportNote(dupNote(nm, d, 'اتفتح كمشروع جديد'));
        setToast(`اتفتح «${nm}» كمشروع جديد: ${d.project.items.length} نشاط.`);
        setInteropMsg('');
    };
    // XER بيتنزّل بايتات بترميز بريمافيرا (ويندوز-1256)، مش نص UTF-8
    const downloadBytes = (bytes: Uint8Array, filename: string, mime: string) => {
        const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: mime }));
        const link = document.createElement('a');
        link.href = url; link.download = filename; document.body.appendChild(link); link.click(); link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
        setInteropMsg('');
        setToast(`تم التنزيل: ${filename}`);
        setExportOpen(false);
    };
    const downloadText = (text: string, filename: string, mime: string) => {
        const url = URL.createObjectURL(new Blob([text], { type: mime }));
        const link = document.createElement('a');
        link.href = url; link.download = filename; document.body.appendChild(link); link.click(); link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
        setInteropMsg('');
        setToast(`تم التنزيل: ${filename}`);
        setExportOpen(false);
    };

    const saveProjectFile = (all: boolean) => {
        const payload = all
            ? { format: 'boq-schedule', version: 1, kind: 'library', exportedAt: new Date().toISOString(), projects: libRef.current.list.map((e) => ({ name: e.name, project: e.project })), prodLib: prodLibRef.current, profile: prof }
            : { format: 'boq-schedule', version: 1, kind: 'project', exportedAt: new Date().toISOString(), name: current.name, project, prodLib: prodLibRef.current };
        const safe = (all ? 'كل-المشاريع' : cleanProjectName(current.name)).replace(/[\\/:*?"<>|]+/g, '-');
        downloadText(JSON.stringify(payload), `${safe}.boq.json`, 'application/json');
        setFileMsg(all ? 'اتنزّل ملف فيه كل مشاريعك ومكتبة الإنتاجية.' : `اتنزّل ملف المشروع «${current.name}». تقدر ترجّعه في أي وقت من «افتح ملف مشروع».`);
    };
    const openProjectFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files && event.target.files[0];
        event.target.value = '';
        if (!file) return;
        try {
            const data = JSON.parse(await file.text()) as { format?: string; kind?: string; name?: string; project?: Project; projects?: { name: string; project: Project }[]; prodLib?: ProdEntry[]; profile?: typeof prof };
            if (data.format !== 'boq-schedule') throw new Error('الملف ده مش ملف مشروع من التطبيق.');
            const incoming = data.kind === 'library' && Array.isArray(data.projects) ? data.projects : data.project ? [{ name: data.name || file.name, project: data.project }] : [];
            const repairs: string[] = [];
            const taken = new Set(libRef.current.list.map((entry) => entry.name));
            const uniqueName = (base: string) => {
                let name = base; let n = 2;
                while (taken.has(name)) { name = `${base} (${n})`; n += 1; }
                taken.add(name);
                return name;
            };
            const entries = incoming.map((x) => ({ id: uid(), name: uniqueName(x.name || 'مشروع'), project: normalize(x.project, (notes) => { repairs.push(...notes); }) })).filter((x): x is { id: string; name: string; project: Project } => !!x.project);
            if (!entries.length) throw new Error('الملف مفيهوش مشاريع مقروءة.');
            const linkRepairs = repairs.filter((row) => row.startsWith('رابط '));
            const valueRepairs = repairs.filter((row) => !row.startsWith('رابط '));
            if (repairs.length) setToast(`الملف كان فيه ${arVal(valueRepairs.length)} مش سليمة اتصلحت${linkRepairs.length ? ` و${arRel(linkRepairs.length)} مش سليمة اتجاهلت` : ''}. راجعهم في مشروع «${entries[0].name}».`);
            if (Array.isArray(data.prodLib) && data.prodLib.length) {
                const have = new Set(prodLibRef.current.map((e) => e.id));
                saveLib(prodLibRef.current.concat(data.prodLib.filter((e) => e && e.id && !have.has(e.id))));
            }
            setOpenId(null);
            commit({ current: entries[0].id, list: libRef.current.list.concat(entries) });
            const repNote = repairs.length
                ? ` اتصلح ${arVal(valueRepairs.length)}${linkRepairs.length ? ` واتجاهلت ${arRel(linkRepairs.length)} مش سليمة (لبند مش موجود أو للبند نفسه)` : ''}: ${repairs.slice(0, 5).join('، ')}${repairs.length > 5 ? `، وغيرهم ${repairs.length - 5}` : ''}. راجع القيم دي قبل ما تعتمد الجدول.`
                : '';
            setFileMsg(`اتفتح ${arProj(entries.length)} من الملف${data.prodLib && data.prodLib.length ? ' ومعاهم مكتبة الإنتاجية' : ''}.${repNote}`);
        } catch (error) {
            setFileMsg(`مقدرتش أفتح الملف: ${String((error as Error).message || error)}`);
        }
    };

    // استيراد ملف: لو المشروع الحالي فيه بنود منسألش ونضيف بصمت، بنسأل (والافتراضي مشروع جديد)
    // نموذج فاضي بنفس أسماء الأعمدة المدعومة — المستخدم يملا ويستورد من غير ما يخمّن الأسماء
    const downloadImportTemplate = async () => {
        try {
            const mod = await dynImport(() => import('exceljs')) as any;
            const ExcelJS = (mod && mod.default) ? mod.default : mod;
            const wb = new ExcelJS.Workbook();
            const ws = wb.addWorksheet('المقايسة');
            ws.addRow(SUPPORTED_COLS.map((c) => c.label));
            ws.addRow(['حفر وردم أساسات', 'C01', 100, 'م3', 150, 20, 2, 1, '']);
            ws.addRow(['خرسانة عادية للقواعد', 'C02', 50, 'م3', 900, 10, 3, 2, '']);
            ws.columns.forEach((col: { width?: number }) => { col.width = 18; });
            const buffer = await wb.xlsx.writeBuffer();
            const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
            const link = document.createElement('a');
            link.href = URL.createObjectURL(blob);
            link.download = 'نموذج مقايسة.xlsx';
            link.click();
            window.setTimeout(() => URL.revokeObjectURL(link.href), 4000);
        } catch (e) { setImportNote('مقدرتش أجهّز النموذج — جرّب تاني.'); void e; }
    };
    const offerImport = (lines: string[], lead: string, fileName: string) => {
        if (!project.items.length) { runImport(lines.join('\n'), lead, undefined, false, 'add'); return; }
        setPendingImport({ lines, lead, fileName });
    };
    const chooseImport = (mode: 'new' | 'add' | 'replace') => {
        const pend = pendingImport;
        setPendingImport(null);
        if (!pend) return;
        const text = pend.lines.join('\n');
        if (mode === 'add') { runImport(text, pend.lead, undefined, false, 'add'); return; }
        if (mode === 'replace') { runImport(text, pend.lead, { ...project, whatIf: null, items: [] }, false, 'replace'); return; }
        const id = uid();
        const base: Project = { ...emptyProject(), start: project.start, weekend: project.weekend, holidays: project.holidays, holidayPack: project.holidayPack };
        const rawName = (pend.fileName.replace(/\.xlsx$/i, '').trim() || 'مشروع من ملف').slice(0, 56);
        const taken = new Set(libRef.current.list.map((entry) => entry.name));
        let name = rawName; let n = 2;
        while (taken.has(name)) { name = `${rawName} (${n})`; n += 1; }
        void id;
        newProjRef.current = { name };
        setOpenId(null);
        runImport(text, pend.lead, base, false, 'new');
    };
    const onFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files && event.target.files[0];
        event.target.value = '';
        if (!file) return;
        setImportNote(''); // مسح رسالة قديمة من محاولة سابقة قبل ما نقرا الملف الجديد
        if (file.size > 25 * 1024 * 1024) { setImportNote('الملف أكبر من 25 ميجا. صغّره أو قسّمه على أكتر من ملف.'); return; }
        try {
            try { localStorage.setItem('boq.backup.v1', JSON.stringify({ at: new Date().toISOString(), lib: libRef.current })); } catch (e) { void e; }
            const sheets = await readXlsxSheets(await file.arrayBuffer());
            const auto = autoImport(sheets);
            lastImportUnknown = auto.unknown || [];
            lastImportDateCols = auto.dateCols || [];
            lastImportSkipped = auto.skipped || [];
            if (auto.lines.length > 5000) { setImportNote('الملف فيه أكتر من 5000 بند. قسّمه على أكتر من مشروع.'); return; }
            if (auto.needMap) { setMapSheets(sheets); setMapFileName(file.name); setMapGuessed(auto.lines.length > 0); setImportNote(auto.lines.length ? 'الأعمدة اتخمّنت من المحتوى. راجعها قبل الاستيراد.' : 'مقدرتش أحدد أعمدة البنود لوحدي. اختارها من الشاشة اللي ظهرت.'); return; }
            offerImport(auto.lines, `اتقرأ الملف${auto.sheets.length > 1 ? ` (${auto.sheets.length} أوراق)` : ''}: ${auto.sheets.map((x) => `${x.name} (${arBand(x.count)})`).join('، ')}.${auto.skipped.length ? ` ${arRow(auto.skipped.length)} مش بنود مااتضافوش — شوفهم في تقرير الاستيراد.` : ''} `, file.name);
        } catch (error) {
            { setImportNote('مقدرتش أقرا الملف. اتأكد إنه Excel بامتداد xlsx (مش xls القديم)، أو حوّله لـ xlsx الأول وجرّب تاني.'); setToast('مقدرتش أقرا الملف. اتأكد إنه Excel بامتداد xlsx (مش xls القديم)، أو حوّله لـ xlsx الأول وجرّب تاني.'); }
        }
    };

    // تحديث المقايسة: نفس المشروع، مطابقة ذكية بالكود أو الاسم — البنود اللي ما اتغيرتش بتحافظ على
    // علاقاتها ومددها وتقدمها وإعداداتها، والجديد بيتضاف، والمتغير بيتحدّث، والمشال بيتشال بعد تأكيد.
    const normKey = (value: string) => (value || '').replace(/\s+/g, ' ').trim().toLowerCase();
    const diffImport = (parsed: Item[]) => {
        const byCode = new Map<string, Item>();
        const byName = new Map<string, Item>();
        project.items.forEach((item) => {
            if (item.code) byCode.set(normKey(item.code), item);
            byName.set(normKey(item.name), item);
        });
        const used = new Set<string>();
        const added: Item[] = [];
        const modified: { id: string; before: Item; after: Item }[] = [];
        parsed.forEach((row) => {
            const hit = (row.code ? byCode.get(normKey(row.code)) : undefined) || byName.get(normKey(row.name));
            if (hit && !used.has(hit.id)) {
                used.add(hit.id);
                const qtyChanged = row.qty > 0 && Math.abs((hit.qty || 0) - row.qty) > 0.0001;
                const unitChanged = !!row.unit && (hit.unit || '') !== row.unit;
                const nameChanged = !!row.name && normKey(hit.name) !== normKey(row.name);
                const rateChanged = row.rate > 0 && Math.abs((hit.rate || 0) - row.rate) > 0.0001;
                if (qtyChanged || unitChanged || nameChanged || rateChanged) {
                    modified.push({
                        id: hit.id,
                        before: hit,
                        after: { ...hit, name: row.name || hit.name, unit: row.unit || hit.unit, qty: row.qty || hit.qty, rate: rateChanged ? row.rate : hit.rate, sec: row.sec || hit.sec, sub: row.sub || hit.sub },
                    });
                }
                return;
            }
            added.push({ ...row, id: uid(), preds: [], stage: row.stage || 7, manual: 0, pin: 0, crew: row.crew || 1 });
        });
        const parsedNames = new Set(parsed.map((row) => normKey(row.name)));
        const removed = project.items.filter((item) => !used.has(item.id) && !parsedNames.has(normKey(item.name)));
        return { added, modified, removed };
    };

    const onUpdateFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files && event.target.files[0];
        event.target.value = '';
        if (!file) return;
        setImportNote(''); // مسح رسالة قديمة من محاولة سابقة قبل ما نقرا الملف الجديد
        if (file.size > 25 * 1024 * 1024) { setImportNote('الملف أكبر من 25 ميجا. صغّره وجرّب تاني.'); return; }
        try {
            const sheets = await readXlsxSheets(await file.arrayBuffer());
            const auto = autoImport(sheets);
            lastImportUnknown = auto.unknown || [];
            lastImportDateCols = auto.dateCols || [];
            lastImportSkipped = auto.skipped || [];
            if (!auto.lines.length) { setImportNote('ما لقيتش بنود في الملف ده. اتأكد إنه نفس شكل مقايسة Excel.'); return; }
            const parsed = parseBOQ(auto.lines.join('\n'));
            if (!parsed.items.length) { setImportNote('الملف اتقرا بس مفيش سطر بند واضح (اسم + كمية + وحدة).'); return; }
            const seen = new Set<string>();
            const deduped = parsed.items.filter((row) => {
                const key = normKey(row.code || row.name);
                if (!key || seen.has(key)) return false;
                seen.add(key);
                return true;
            });
            const prepared = uniqueCodes(project.items, applyLib(deduped, withGlobal(prodLibRef.current)));
            const diff = diffImport(prepared);
            if (!diff.added.length && !diff.modified.length && !diff.removed.length) {
                setImportNote('مفيش أي فرق بين الملف ده والمقايسة الحالية — مفيش حاجة تتحدّث.');
                return;
            }
            setMergePreview({ ...diff, fileName: file.name });
            setImportNote('');
        } catch (error) {
            { setImportNote('مقدرتش أقرا الملف. اتأكد إنه Excel بامتداد xlsx.'); setToast('مقدرتش أقرا الملف. اتأكد إنه Excel بامتداد xlsx.'); }
        }
    };

    const applyMerge = () => {
        if (!mergePreview) return;
        const removedIds = new Set(mergePreview.removed.map((item) => item.id));
        const changed = new Map(mergePreview.modified.map((row) => [row.id, row.after] as [string, Item]));
        const nextItems = project.items
            .filter((item) => !removedIds.has(item.id))
            .map((item) => changed.get(item.id) || item)
            .concat(mergePreview.added);
        let next: Project = { ...project, whatIf: null, items: nextItems };
        // البنود الجديدة بتتربط تلقائيًا بمرحلة التنفيذ اللي قبلها زي أي بند بيتضاف من الشاشة
        mergePreview.added.forEach((row) => { next = withLinks(next, row.id); });
        setMergeUndo(project);
        projectRef.current = next;
        update(next);
        setLinkAudit(auditLinks(next));
        setImportNote(`اتحدّثت المقايسة: زيادة ${arBand(mergePreview.added.length)}، وتعديل ${mergePreview.modified.length}، وشيل ${mergePreview.removed.length}. البنود اللي ما اتغيرتش فضلت بعلاقاتها ومددها وتقدمها زي ما هي.`);
        setMergePreview(null);
    };

    // دفعة «اقترح العلاقات بس»: تأكيد صريح قبل التنفيذ + تراجع يرجّع الحالة اللي قبلها بالظبط
    const [bulkLinksAsk, setBulkLinksAsk] = useState(false);
    const [bulkLinksUndo, setBulkLinksUndo] = useState<Project | null>(null);
    // دفعة «اقترح العلاقات بس»: تعريف واحد بيحسب الرقم وبيبني الحالة الجديدة — المودال والتأكيد والتنفيذ كلهم بيقروا منه
    const [bulkLinksCount, setBulkLinksCount] = useState<number | null>(null);
    const bulkSuggestPlan = async (p: Project): Promise<{ next: Project; added: number }> => {
        const s0 = await kbProposals(p);
        const sug = crossSectionProposals(s0);
        // العدّ = الصفوف الجديدة فعلاً: بنقارن قبل/بعد بمفتاح (بند|سابق|نوع) بدل ما نعدّ الاقتراحات الموجودة أصلًا
        const key = (itemId: string, q: { id: string; type?: string }) => `${itemId}|${q.id}|${q.type || 'FS'}`;
        const before = new Set<string>();
        p.items.forEach((it) => (it.preds || []).forEach((q) => before.add(key(it.id, q))));
        const items = sug.items.map((it) => {
            const dedup = new Set((it.preds || []).filter((q) => q.status !== 'suggested').map((q) => q.id));
            const preds = (it.preds || []).filter((q) => {
                if (q.status !== 'suggested') return true;
                if (dedup.has(q.id)) return false;
                dedup.add(q.id); return true;
            });
            return preds.length === (it.preds || []).length ? it : { ...it, preds };
        });
        let added = 0;
        items.forEach((it) => (it.preds || []).forEach((q) => { if (!before.has(key(it.id, q))) added += 1; }));
        return { next: { ...sug, items }, added };
    };
    useEffect(() => {
        if (!bulkLinksAsk) { setBulkLinksCount(null); return undefined; }
        let live = true;
        void bulkSuggestPlan(projectRef.current).then((plan) => { if (live) setBulkLinksCount(plan.added); }).catch(() => { if (live) setBulkLinksCount(null); });
        return () => { live = false; };
    }, [bulkLinksAsk]);
    const runBulkSuggest = () => {
        const before = projectRef.current;
        void bulkSuggestPlan(before).then(({ next, added }) => {
            if (added <= 0) {
                setImportNote('مفيش اقتراحات جديدة من قاعدة التسلسل للمشروع ده — علاقاتك الموجودة زي ما هي.');
                return;
            }
            setBulkLinksUndo(before);
            update(next); projectRef.current = next;
            setLinkAudit(auditLinks(next));
            setImportNote(`اتكتب ${added} صف علاقة جديد في قايمة العلاقات كمقترح (مش بدل ولا تعديل لأي رابط أصلي). علاقاتك الأصلية ومدد البنود ما اتغيروش، والمقترحات مش داخلة حساب الجدول قبل ما تعتمدها من «مراجعة العلاقات».`);
        });
    };
    const undoBulkLinks = () => {
        if (!bulkLinksUndo) return;
        projectRef.current = bulkLinksUndo;
        update(bulkLinksUndo);
        setLinkAudit(auditLinks(bulkLinksUndo));
        setBulkLinksUndo(null);
        setImportNote('اتلغت الدفعة ورجعنا للحالة اللي قبلها بالظبط — مفيش أي اقتراح من الدفعة دي اتسجل.');
    };

    const undoMerge = () => {
        if (!mergeUndo) return;
        projectRef.current = mergeUndo;
        update(mergeUndo);
        setMergeUndo(null);
        setImportNote('اتلغى تحديث المقايسة ورجعنا للنسخة اللي قبله.');
    };

    const sec = (name: string) => `boq-sec${page === name ? '' : ' is-off'}`;
    const hasPrices = an.totalCost > 0;
    // F02: الإجمالي ما يكذبش — نفصل المؤكد عن التقديري ونعدّ اللي من غير سعر
    const priceSplit = useMemo(() => {
        let conf = 0, est = 0, none = 0, unk = 0;
        project.items.forEach((it) => {
            const v = (it.qty || 0) * (it.rate || 0);
            if (!(it.rate > 0)) none += 1;
            // «مؤكد» = سعر جه من ملفه أو كتبه بنفسه. قاعدة الأسعار وتقدير النظام وسعر بلا مصدر = تقديري
            else if (it.rateSrc === 'file' || it.rateSrc === 'manual') conf += v;
            else { est += v; if (!it.rateSrc) unk += v; }
        });
        return { conf, est, none, unk, mixed: est > 0 || none > 0 };
    }, [project.items]);
    // الأيام اللي التقويم بيخصمها فعلاً من المدة: إجازات رسمية واقعى في يوم شغل جوه فترة المشروع
    const holDeduct = useMemo(() => {
        const ws = new Set((project.weekend || []).map((d) => Number(d)));
        const endISO = fmtISO(end);
        const nameOf = new Map<string, { name: string; approx: boolean }>();
        EG_HOLIDAYS.forEach((h) => h.dates.forEach((d) => nameOf.set(d, { name: h.name, approx: h.approx })));
        const rows = effectiveHolidays(project)
            .filter((d) => d >= project.start && d <= endISO)
            .filter((d) => !ws.has(new Date(`${d}T00:00:00Z`).getUTCDay()))
            .sort()
            .map((d) => { const n = nameOf.get(d); return { d, label: n ? n.name : 'إجازة مضافة', approx: !!(n && n.approx) }; });
        return { hit: rows };
    }, [project, end]);
    // مجموعة أيام العطل اللي جوه مدة المشروع — بتستخدمها إعدادات العطل عشان تعلّم الأيام المحسوبة
    const hitSet = useMemo(() => new Set(holDeduct.hit.map((r) => r.d)), [holDeduct.hit]);
    const exportCtx = { name: current.name, project, schedule, an, zoom };
    // تاريخ الأسعار: مستحيل يبقى «مش متسجّل» — آخر تاريخ سعر، وإلا آخر تعديل، وإلا بداية المشروع
    const ratesDateLabel = useMemo(() => {
        if (project.ratesDate) return isoToDmy(project.ratesDate);
        const log = project.log || [];
        const priced = log.filter((e) => /سعر|أسعار|تسعير|تكلفة/.test(e.text));
        const last = priced[priced.length - 1] || log[log.length - 1];
        // تاريخ فاضي أو مش صالح مايتكتبش في السطر — بننزل للبديل بدل ما يظهر «(آخر تعديل)» لوحده
        const ok = (v?: string) => { const t = v ? isoToDmy(v) : ''; return /^\d/.test(t) ? t : ''; };
        if (last) { const d = ok(last.at); if (d) return `${d} (آخر تعديل)`; }
        return `${ok(project.start) || '—'} (تاريخ بداية المشروع)`;
    }, [project.ratesDate, project.log, project.start]);
    const missingRates = project.items.filter((item) => !item.rate).length;
    const [importGaps, setImportGaps] = useState<{ noRate: string[]; noQty: string[] } | null>(null);
    // ملاحظات مراجعة العلاقات: مطوية افتراضيًا عشان ما تاخدش أول الشاشة
    const [auditOpen, setAuditOpen] = useState(false);
    // N2: لوحة «بنود ناقصها بيانات» ومراجعة العلاقات بتاعة آخر استيراد — لازم يتشالوا لما نبدّل مشروع
    useEffect(() => { setImportGaps(null); setRelReview(false); }, [lib.current]);
    const [mergePreview, setMergePreview] = useState<{ added: Item[]; modified: { id: string; before: Item; after: Item }[]; removed: Item[]; fileName: string } | null>(null);
    const [mergeUndo, setMergeUndo] = useState<Project | null>(null);
    const [linkAudit, setLinkAudit] = useState<LinkIssue[] | null>(null);
    const [aiLinkBusy, setAiLinkBusy] = useState(false);
    const [aiLinkErr, setAiLinkErr] = useState('');
    const [aiLinkDone, setAiLinkDone] = useState<{ links: string[]; rejected: number; left: number } | null>(null);
    const [aiDoneNote, setAiDoneNote] = useState('');
    const aiDoneTimer = useRef(0);
    const [priceProg, setPriceProg] = useState<{ done: number; total: number } | null>(null);
    const [rulesOpen, setRulesOpen] = useState(true);
    const [reviewOpen, setReviewOpen] = useState(false);
    const [moreOpen, setMoreOpen] = useState(false);
    useEffect(() => {
        if (!moreOpen) return;
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMoreOpen(false); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [moreOpen]);
    const [ckHidden, setCkHidden] = useLocalState('boq.checklist.v1', false);
    const TAB_MAIN = ['items', 'cost', 'prod', 'schedule', 'progress'];
    const clipName = (n: string) => (n.length > 70 ? `${n.slice(0, 70)}…` : n);
    const nav: { id: string; label: string; icon: string; grp?: string }[] = [
        { id: 'home', label: 'لوحة التحكم', icon: 'home', grp: 'الرئيسية' },
        { id: 'items', label: 'البنود', icon: '☰', grp: 'العمل' }, { id: 'cost', label: 'التكلفة', icon: '₤', grp: 'العمل' }, { id: 'prod', label: 'الإنتاجية', icon: '⚒', grp: 'العمل' }, { id: 'schedule', label: 'الجدول', icon: '▤', grp: 'الجدول والمتابعة' },
        { id: 'progress', label: 'المتابعة', icon: '✓', grp: 'الجدول والمتابعة' }, { id: 'crews', label: 'الأطقم والتكلفة', icon: '◈', grp: 'الجدول والمتابعة' }, { id: 'analysis', label: 'التحليل', icon: '◔', grp: 'التحليل والتقارير' }, { id: 'ai', label: AI_TAB_LABEL, icon: '✦', grp: 'التحليل والتقارير' }, { id: 'settings', label: 'إعدادات المشروع', icon: '⚙', grp: 'الإدارة' },
    ];
    // لوحة الإدارة تظهر في القايمة لحساب مالك الموقع بس
    if (cUser && cUser.uid === ADMIN_UID) nav.push({ id: 'admin', label: 'الإدارة', icon: '★' });
    const [sortRaw, setSortRaw] = useLocalState('boq.sortmode.v1', 'boq');
    const sortMode: 'boq' | 'finish' = sortRaw === 'finish' ? 'finish' : 'boq';
    const orderIdx = new Map<string, number>();
    project.items.forEach((it, i) => orderIdx.set(it.id, i));
    const sortItems = <T extends { id: string; ef: number }>(list: T[]): T[] => list.slice().sort((a, b) => sortMode === 'finish'
        ? (a.ef - b.ef || (orderIdx.get(a.id) ?? 0) - (orderIdx.get(b.id) ?? 0))
        : (orderIdx.get(a.id) ?? 0) - (orderIdx.get(b.id) ?? 0));
    const sortToggle = <div className="boq-sorttog" role="group" aria-label="ترتيب الجدول">
        <span>الترتيب:</span>
        <button type="button" className={sortMode === 'boq' ? 'is-on' : ''} aria-pressed={sortMode === 'boq'} onClick={() => setSortRaw('boq')}>ترتيب المقايسة</button>
        <button type="button" className={sortMode === 'finish' ? 'is-on' : ''} aria-pressed={sortMode === 'finish'} onClick={() => setSortRaw('finish')}>تاريخ النهاية</button>
    </div>;
    // فرز لكل عمود في جدول البنود: كليك على العنوان = تصاعدي، كليك تاني = تنازلي، وكليك تالت = رجوع لترتيب المقايسة
    const [colSortRaw, setColSortRaw] = useLocalState('boq.itable.sortcol.v1', '');
    const colSortKey = String(colSortRaw || '').split(':')[0];
    const colSortDir = String(colSortRaw || '').split(':')[1] === 'desc' ? -1 : 1;
    const colVal = (it: Computed, k: string): string | number => {
        switch (k) {
            case 'name': {
                // ترتيب طبيعي: الكود الرقمي بيتقارن كرقم (2 قبل 10)، والاسم بترتيبه الثانوي
                const m = /(\d+)/.exec(String(it.code || ''));
                const n = m ? Number(m[1]) : Number.MAX_SAFE_INTEGER;
                return `${String(n).padStart(12, '0')} ${it.name || ''}`;
            }
            case 'trade': return TRADE_SHORT[it.trade] || '';
            case 'qty': return it.qty || 0;
            case 'dur': return it.dur || 0;
            case 'dates': return it.es;
            case 'cost': return costOf(it);
            case 'early': return it.es;
            case 'late': return it.ls;
            case 'float': return it.tf;
            case 'preds': return (it.preds || []).length;
            default: return '';
        }
    };
    const toggleColSort = (k: string) => {
        if (colSortKey !== k) { setColSortRaw(`${k}:asc`); return; }
        if (colSortDir === 1) { setColSortRaw(`${k}:desc`); return; }
        setColSortRaw('');
    };
    const applyColSort = <T extends Computed>(list: T[]): T[] => {
        if (!colSortKey) return list;
        const dir = colSortDir;
        return list.slice().sort((a, b) => {
            const va = colVal(a, colSortKey); const vb = colVal(b, colSortKey);
            let r = 0;
            if (typeof va === 'number' && typeof vb === 'number') r = va - vb;
            else r = String(va).localeCompare(String(vb), 'ar');
            if (r === 0) r = (orderIdx.get(a.id) ?? 0) - (orderIdx.get(b.id) ?? 0);
            return r * dir;
        });
    };
    const sortArrow = (k: string) => (colSortKey === k ? (colSortDir === 1 ? ' ▲' : ' ▼') : '');
    const thSort = (k: string, label: string) => <button type="button" className={`boq-thsort${colSortKey === k ? ' is-on' : ''}`} aria-sort={colSortKey === k ? (colSortDir === 1 ? 'ascending' : 'descending') : 'none'} title={`فرز: ${label}`} onClick={() => toggleColSort(k)}>{label}{sortArrow(k)}</button>;
    // دفعات العرض: صفحة البنود وصفحة الإنتاجية كانت بتفرش كل البنود مرة واحدة (30 ألف بكسل على الموبايل)
    const pageChunk = winW < 700 ? 25 : 120;
    const prodChunk = winW < 700 ? 12 : 120;
    const trackChunk = winW < 700 ? 20 : 120;
    // البندين المحسوبين (__start/__finish) بيتحسبوا للـCPM بس — مالهمش لازمة كصفوف في جداول البنود
    const isComputedRow = (it: { id: string }) => it.id === '__start' || it.id === '__finish';
    const trackPageList = schedule.items.filter((it) => !isComputedRow(it)).slice(0, trackShown);
    // فلترة وترتيب البنود مرة واحدة لكل تغيير، مش في كل render (مهم على المشاريع الكبيرة)
    const itemsFiltered = useMemo(() => {
        const q = itemQ.trim();
        return applyColSort(sortItems(schedule.items)).filter((item) => !isComputedRow(item))
            .filter((item) => !divF || (item.sec || '') === divF)
            .filter((item) => !q || item.name.includes(q) || item.code.includes(q) || (item.unit || '').includes(q) || (item.sec || '').includes(q) || (TRADE_SHORT[item.trade] || '').includes(q));
    }, [schedule, divF, itemQ, sortMode, colSortRaw]);
    const itemsPageList = useMemo(() => itemsFiltered.slice(0, itemsShown), [itemsFiltered, itemsShown]);
    // نفس الحكاية لجدول البنود التفصيلي في تبويب الجدول
    const dtFiltered = useMemo(() => {
        const q = schedQ.trim();
        return applyColSort(sortItems(schedule.items)).filter((item) => !isComputedRow(item)).filter((item) => !divF || (item.sec || '') === divF).filter((item) => !q || item.name.includes(q) || item.code.includes(q));
    }, [schedule, divF, schedQ, sortMode, colSortRaw]);
    const dtPageList = useMemo(() => dtFiltered.slice(0, dtShown), [dtFiltered, dtShown]);
    const prodPageList = schedule.items.filter((it) => !isComputedRow(it)).slice(0, prodShown);
    useEffect(() => { setItemsShown(pageChunk); setProdShown(prodChunk); setTrackShown(trackChunk); setDtShown(200); }, [current.id, itemQ, pageChunk, prodChunk, trackChunk]);
    const toggleSec = (id: SectionId) => setPicked((list) => (list.includes(id) ? list.filter((x) => x !== id) : list.concat([id])));
    // ترتيب الخطوات مشتق من نفس قايمة التنقل — ترتيب واحد في القايمة والتاب بار وشريط الخطوات
    const steps: { id: string; label: string; n: number }[] = nav
        .filter((entry) => ['items', 'cost', 'prod', 'schedule', 'progress'].includes(entry.id))
        .map((entry, i) => ({ id: entry.id, label: entry.label, n: i + 1 }));
    const manualDurs = project.items.filter((it) => it.manual > 0).length;
    // مفيش أي نسبة إنجاز مسجلة: ما نعرضش 0.0% كأنها قياس — بنقول «غير مسجل» زي الداشبورد
    const progRecorded = project.items.some((it) => (it.progress || 0) > 0);
    const stepIdx = steps.findIndex((s) => s.id === page);
    const nextStep = stepIdx >= 0 ? steps[stepIdx + 1] : undefined;
    const goStep = (id: string) => { setPage(id); window.scrollTo({ top: 0 }); };
    // لما نافذة التصدير تتفتح: حمّل مكتبات التصدير مسبقاً واتأكد إن النسخة المفتوحة لسه أحدث نسخة
    useEffect(() => {
        if (!exportOpen) { setExportStale(false); return; }
        preloadExportChunks();
        let on = true;
        void newerVersionLive().then((newer) => { if (on && newer) setExportStale(true); });
        return () => { on = false; };
    }, [exportOpen]);
    const openPrintView = () => {
        if (needCalc(() => latestExp.current.openPrintView?.())) { setExportMsg({ kind: 'busy', text: 'بنحسب الجدول الأول عشان الطباعة تطلع كاملة…' }); return; }
        if (schedule.cycle) { setExportMsg({ kind: 'err', text: 'التصدير مقفول: فيه اعتمادية دائرية في الجدول. امسح الرابط اللي بيقفل الحلقة الأول وبعدين صدّر.' }); return; }
        if (!picked.length) { setExportMsg({ kind: 'err', text: 'اختار قسم واحد على الأقل.' }); return; }
        setPrintSel([...picked]);
        setExportOpen(false);
        setExportMsg(null);
        setTimeout(() => { try { window.print(); } catch (e) { void e; } }, 700);
    };
    // تحديث الجدول بالقواعد الجديدة: نسخة احتياطية + نسخة في سجل النسخ، وبعدين إعادة اشتقاق المدد
    const applyRulesUpdate = () => {
        try {
            localStorage.setItem('boq.backup.v1', JSON.stringify({ at: new Date().toISOString(), lib: libRef.current }));
            pushVersion(current.id, project, { force: true });
        } catch (e) { void e; }
        update(rulesEstimate(project));
        setImportNote('اتحدّث الجدول بقواعد الترتيب الجديدة. النسخة القديمة محفوظة في سجل النسخ لو حبيت ترجع.');
        setRulesAsk(false);
    };

    // مشروع محفوظ بمحرك أقدم: ما يتحركش لوحده أبدًا (حتى لو سحابي أو من جهاز تاني). التحديث بقرار المستخدم من التنبيه
    // اللي فوق، ومعاه نسخة احتياطية ونسخة في سجل النسخ، والتنبيه بيقول رقم إصدار المحرك القديم والحالي.

    const runExport = async (kind: 'xlsx' | 'pdf', force = false, previewOnly = false): Promise<void> => {
        if (needCalc(() => { void latestExp.current.runExport?.(kind, force, previewOnly); })) { setExportMsg({ kind: 'busy', text: 'بنحسب الجدول الأول عشان الملف يطلع كامل… التصدير هيكمل لوحده.' }); return; }
        if (schedule.cycle) { setExportMsg({ kind: 'err', text: 'التصدير مقفول: فيه اعتمادية دائرية في الجدول. امسح الرابط اللي بيقفل الحلقة الأول وبعدين صدّر.' }); return; }
        // تنبيه قبل تصدير الجدول لو في بنود معزولة تمامًا (لا سابق ولا لاحق): نعرض ربطها بمحرك العلاقات التلقائي الأول
        if (!force && (picked.includes('table') || picked.includes('gantt'))) {
            const hasSucc = new Set<string>();
            project.items.forEach((item) => item.preds.forEach((p) => hasSucc.add(p.id)));
            const orphans = project.items.filter((item) => item.preds.length === 0 && !hasSucc.has(item.id));
            if (orphans.length > 0) { setOrphanAsk({ kind, ids: orphans.map((item) => item.id) }); return; }
        }
        setExporting(true);
        setInteropMsg('');
        setExportMsg({ kind: 'busy', text: kind === 'xlsx' ? 'بيجهّز ملف Excel، ممكن ياخد لحد 15 ثانية…' : 'بيجهّز ملف PDF، ممكن ياخد دقيقة…' });
        // حارس التوقف: لو التجهيز ماردّش خلال 25 ثانية، بنقولها للمستخدم ونرجّع الأزرار بدل ما يفضل مستني
        let stallTimer = 0;
        const armStall = () => {
            if (stallTimer) window.clearTimeout(stallTimer);
            stallTimer = window.setTimeout(() => {
                setExportMsg({ kind: 'err', text: 'التجهيز واخد وقت أطول من المعتاد. الأزرار رجعت شغالة: جرّب «معاينة للطباعة» واحفظها PDF من المتصفح، أو قلّل الأقسام المختارة.' });
                setExporting(false);
            }, 25000);
        };
        try {
            const progress = (text: string) => { setExportMsg({ kind: 'busy', text }); armStall(); };
            armStall();
            const result = kind === 'xlsx'
                ? await exportXlsx(exportCtx, picked, progress)
                : (screenPdf ? await exportScreenPdf(exportCtx.name, liveSections(), progress, previewOnly) : await exportPdf(exportCtx, picked, progress, pdfCover, previewOnly));
            setExportMsg(null);
            setToast(`تم التنزيل: ${result.filename} (${Math.max(1, Math.round(result.bytes / 1024)).toLocaleString('en-US')} ك.ب)`);
            setExportOpen(false);
        } catch (error) {
            console.error('export failed', error);
            setExportMsg({
                kind: 'err',
                text: isChunkError(error)
                    ? 'مكتبات التصدير ماتحمّلتش (غالباً النت ضعيف أو الصفحة محتاجة تحديث). حدّث الصفحة وجرّب تاني، أو اضغط «معاينة للطباعة» واحفظها PDF من المتصفح.'
                    : 'حصلت مشكلة أثناء تجهيز الملف. جرّب تقليل الأقسام، أو اضغط «معاينة للطباعة» واحفظها PDF من المتصفح.',
            });
        } finally {
            if (stallTimer) window.clearTimeout(stallTimer);
            setExporting(false);
        }
    };
    latestExp.current = { runExport, exportChecked, openPrintView };
    // ربط البنود المعزولة بنفس محرك العلاقات المستخدم عند الاستيراد، وبعدين نكمل التصدير بالنسخة المحدثة
    const linkOrphansAndExport = () => {
        if (!orphanAsk) return;
        const { kind, ids } = orphanAsk;
        setOrphanAsk(null);
        const res = enforceLogic(project, new Set(ids));
        update(res.project);
        setToast(res.added > 0 ? `الربط التلقائي قبل التصدير: ${arBand(res.added)}` : 'المحرك مالقاش ربط مناسب لبعض البنود — التصدير هيكمل زي ما هو');
        setExportAfterLink(kind);
    };
    useEffect(() => {
        if (!exportAfterLink) return;
        const kind = exportAfterLink;
        setExportAfterLink(null);
        void runExport(kind);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [exportAfterLink, exportCtx]);
    const runPrices = async (onlyMissing: boolean) => {
        const current2 = projectRef.current;
        const targets = current2.items.filter((item) => (onlyMissing ? !item.rate : true));
        if (!targets.length) return;
        setPriceBusy(true);
        setPriceProg({ done: 0, total: Math.max(1, Math.ceil(targets.length / 25)) });
        setPriceNote('بيسأل خدمة الذكاء عن أسعار السوق المصري… سيب الصفحة مفتوحة والشريط شغال.');
        try {
            let clampedRates = 0;
            const result = await aiEstimatePrices(targets, (done, total, wait) => { setPriceProg({ done, total }); setPriceNote(`بيقدّر الأسعار على دفعات: ${done} من ${total}${wait ? ` (الدفعة الجاية بعد ${wait} ث)` : '…'}`); });
            const latest = projectRef.current;
            update({ ...latest, ...(result.ok > 0 ? { ratesDate: todayISO() } : {}), items: latest.items.map((item) => { const price = result.prices.get(item.id); if (!price) return item; const checked = saneRate(item.name, item.unit, price); if (checked.clamped) clampedRates += 1; return { ...item, rate: checked.value, rateSrc: 'ai' as const }; }) });
            setPriceNote(`خلصت بنجاح ✓ اتقدّرت أسعار ${arBand(result.ok)}${result.failed ? ` (و${arBand(result.failed)} ما اتقدّروش، اكتب سعرهم بإيدك)` : ''} بالجنيه المصري. الأسعار دي تقديرية من تقدير السوق مش من عروض أسعار حقيقية، وعليها علامة «تقديري». راجعها وعدّلها قبل الاعتماد.` + (clampedRates ? ` ملاحظة: ${arBand(clampedRates)} سعر طلع برّه حدود السوق فاتحصر على أقرب حد — شوفه قبل ما تعتمد.` : ''));
        } catch (error) {
            const reason = String((error as Error)?.message || '');
            const ours = /[\u0600-\u06FF]/.test(reason);
            setPriceNote(reason === 'no-consent' ? AI_NO_CONSENT_MSG : ours ? reason : 'خدمة التقدير التلقائي ما ردّشت دلوقتي. حاول تاني بعد شوية، أو اكتب الأسعار بإيدك.');
        } finally {
            setPriceBusy(false);
            setPriceProg(null);
        }
    };

    const hasHint = (() => { try { return sessionStorage.getItem('boq.authhint') === '1'; } catch (e) { return false; } })();
    // الدخول الصريح لازم يفتح شاشة الدخول حتى لو فيه مشاريع محفوظة على الجهاز (كانت بتتخطى لشاشة «تحب تبدأ إزاي؟»)
    const guestOn = guestFlag || (hasLocalLib && !forceAuth);
    const goAuth = () => { setForceAuth(true); setGuestFlag(false); setChosenFlag(false); setSetupOpen(false); setLibOpen(false); };
    // الجلسة لسه بتتأكد (cUser === undefined): مفيش أي واجهة ضيف ولا شاشة دخول قبل ما النتيجة تبان
    // شبكة أمان: أول تحميل بعد نشر جديد بينزل الحزمة الجديدة ويسجّل الـservice worker، وساعات بياخد أكتر من ٦ ثواني
    // فالتايمر بقى ٢٠ ثانية — والتحقق لما يوصل التطبيق بيكمل لوحده من غير ما يطلب من حد يعمل reload
    const [authWaitOver, setAuthWaitOver] = useState(false);
    useEffect(() => { const t = window.setTimeout(() => setAuthWaitOver(true), 20000); return () => window.clearTimeout(t); }, []);
    // استكمال تلقائي: لو فيه مشروع مفتوح قبل كده، التطبيق بيفتحه بدل ما يقف على «تحب تبدأ إزاي؟»
    // بعد الدخول بالحساب كان بيقف على قايمة مشاريع من غير أي رسالة — والمستخدم فاكر إن التطبيق معلّق.
    // استكمال تلقائي بعد الدخول: مرة واحدة لكل حساب (أو للضيف) — مش مرة واحدة للصفحة كلها،
    // عشان لو حد خرج ودخل تاني الشاشة ما تقفش على «تحب تبدأ إزاي؟» من غير أي حركة.
    const autoOpenKey = useRef<string | null>(null);
    // آخر مشروع محفوظ في الحساب بيتقرا مرة واحدة لكل حساب — الإفكت بيتنادي كذا مرة مع تحديث قايمة السحابة
    const lastProjCache = useRef<{ uid: string; p: Promise<string> } | null>(null);
    // الخروج بيرجّع الحارس لأوله: الدخول التاني لنفس الحساب لازم يستكمل من جديد
    useEffect(() => { if (!cUser) { autoOpenKey.current = null; lastProjCache.current = null; } }, [cUser]);
    const getLastProjectCached = (u: User): Promise<string> => {
        if (!cm) return Promise.resolve('');
        const c = lastProjCache.current;
        if (c && c.uid === u.uid) return c.p;
        const p = cm.getLastProject(u);
        lastProjCache.current = { uid: u.uid, p };
        return p;
    };
    useEffect(() => {
        if (!ready || !loaded) return;
        if (!(cUser || guestOn) || setupOpen) return;
        // الديمو الأصلي مش مشروع المستخدم: لو هو اللي مفتوح والحساب عنده مشاريع، بنكمّل للمشروع السحابي
        const curNow = libRef.current.list.find((e) => e.id === libRef.current.current);
        const demoOnly = !!cUser && !!curNow && isPristineDemo(curNow) && !libRef.current.list.some((e) => !isPristineDemo(e));
        if (chosenFlag && !demoOnly) return;
        const key = cUser ? cUser.uid : 'guest';
        if (autoOpenKey.current === key) return;
        const cur = libRef.current.current;
        const entry = libRef.current.list.find((e) => e.id === cur && !e.broken);
        if (entry) {
            // مين صاحب المشروع؟ مربوط بحساب = لازم يبان في قايمة الحساب اللي داخل دلوقتي.
            // مش مربوط بحساب = مشروع الجهاز، وبنفتحه تلقائيًا للضيف بس — لو داخل بحساب مش بنفتحه،
            // لأن ممكن يكون مشروع حساب تاني اتسجّل خروجه على نفس الجهاز — وبنكمّل لمشروع الحساب.
            const owned = entry.cloudId ? cRows.some((r) => r.id === entry.cloudId) : !cUser;
            if (owned) {
                autoOpenKey.current = key;
                setChosenFlag(true);
                openEntry(entry.id);
                return;
            }
        }
        // مفيش مشروع على الجهاز (جهاز جديد أو متصفح جديد): الحساب نفسه بيفتكر آخر مشروع فتحه،
        // فبنجيبه ونفتحه بدل ما الشاشة تقف على «تحب تبدأ إزاي؟» والمستخدم يفتكر إن التطبيق معلّق.
        if (!cUser || !cm || !cloudLoaded) return;
        autoOpenKey.current = key;
        void (async () => {
            const last = await getLastProjectCached(cUser);
            const inList = (id: string) => !!id && cRows.some((r) => r.id === id);
            let target = inList(last) ? last : (cRows.length === 1 ? cRows[0].id : '');
            // ولا مرة اتفتح مشروع على البيلد ده: بنفتح أحدث مشروع في الحساب بتاريخ آخر تعديل
            if (!target && cRows.length > 1 && cm) {
                const known: Record<string, number> = {};
                cRows.forEach((r) => { if (r.upd) known[r.id] = r.upd; });
                target = await cm.newestProjectId(cUser, cRows.map((r) => r.id), known);
            }
            if (!target) { autoOpenKey.current = null; return; } // مفيش حاجة نفتحها — شاشة الاختيار بتقول الكلام ده بنفسها
            const ok = await openShared(target);
            if (ok) setChosenFlag(true); else autoOpenKey.current = null;
        })();
    }, [ready, loaded, cUser, guestOn, chosenFlag, setupOpen, cRows, cloudLoaded]);
    // تنضيف لمرة واحدة بعد ما قايمة السحابة توصل: نسخة الديمو الأصلية اللي بنفس اسم مشروع سحابي
    // بتتشال. مشروع اتعدّل فيه أي حاجة (سجل تعديلات) ما بيتلمسش — بيفضل بعلامته إنه نسخة على الجهاز.
    const demoCleanupDone = useRef(false);
    useEffect(() => {
        if (!loaded || !cUser || !cloudLoaded || demoCleanupDone.current) return;
        // قايمة فاضية معناها إن الواتشر لسه ماجابتش حاجة — ما نعلّمش إن التنضيف خلص
        if (!cRows.length) return;
        const list = libRef.current.list;
        const cloudNames = new Set(cRows.map((r) => (r.name || '').trim()));
        const drop = list.filter((e) => isPristineDemo(e) && cloudNames.has((e.name || '').trim())).map((e) => e.id);
        if (!drop.length) { demoCleanupDone.current = true; return; }
        demoCleanupDone.current = true;
        const keep = list.filter((e) => !drop.includes(e.id));
        if (!keep.length) return;
        const nextCurrent = drop.includes(libRef.current.current) ? keep[0].id : libRef.current.current;
        if (commit({ current: nextCurrent, list: keep }, true, { allowShrink: true })) {
            setToast(`شيلنا ${arProj(drop.length)} تجريبي من على الجهاز — النسخة السحابية هي اللي بتتزامن.`);
        }
    }, [loaded, cUser, cloudLoaded, cRows]);

    const authPending = cUser === undefined && !authWaitOver;
    // لو الجلسة ما اتأكدتش خلال الست ثواني: شاشة محايدة بحاول تاني — مش ضيف ومش شاشة دخول
    const stage = setupOpen ? 'setup' : (cUser === undefined && !guestFlag) ? (authWaitOver ? 'stalled' : 'loading') : !(cUser || guestOn) ? 'auth' : !chosenFlag ? 'choose' : 'app';
    const pinnedItems = useMemo(() => project.items.filter((it) => (it.pin || 0) > 0), [project.items]);
    // صيغة العدد الصح للبنود المثبّتة
    const pinsAr = (n: number) => n === 1 ? 'بند واحد' : n === 2 ? 'بندين' : n <= 10 ? `${n} بنود` : `${n} بند`;
    const unpinAll = () => {
        const n = pinnedItems.length;
        if (!n) { setUnpinAsk(false); return; }
        update({ ...project, items: project.items.map((it) => (it.pin ? { ...it, pin: 0 } : it)) });
        setUnpinAsk(false);
        setToast(`شيلنا التثبيت من ${n === 1 ? 'بند واحد' : n === 2 ? 'بندين' : n <= 10 ? `${n} بنود` : `${n} بند`} — الجدول اتحسب من جديد.`);
    };
    const bulkDialog = bulkLinksAsk ? createPortal(<div className="boq-modal-back" onClick={() => setBulkLinksAsk(false)}>
        <div className="boq-modal" role="dialog" aria-label="اقترح العلاقات بس" onClick={(event) => event.stopPropagation()}>
            <div className="boq-modal-head"><h2>اقتراح علاقات</h2><button type="button" className="boq-x" aria-label="إغلاق" onClick={() => setBulkLinksAsk(false)}>×</button></div>
            <p className="boq-note">هيضيف <b>مقترحات علاقات</b> من قاعدة التسلسل على البنود اللي مفيهاش سابق.</p>
            <p className="boq-note is-warn"><b>دي مقترحات مش تعديل:</b> مدد البنود وعلاقاتك الحالية ما بتتغيرش، والمقترحات <b>مش داخلة حساب الجدول</b> قبل ما تعتمدها من «مراجعة العلاقات».</p>
            <p className="boq-note">{bulkLinksCount === null ? 'بنحسب عدد الروابط اللي هتتضاف…' : bulkLinksCount === 0 ? 'مفيش اقتراحات جديدة للمشروع ده — مفيش حاجة هتتضاف.' : <>هيضيف <b>{bulkLinksCount === 1 ? 'رابط مقترح واحد' : bulkLinksCount === 2 ? 'رابطين مقترحين' : bulkLinksCount <= 10 ? `${bulkLinksCount} روابط مقترحة` : `${bulkLinksCount} رابط مقترح`}</b> في قايمة العلاقات.</>} وبعد التنفيذ تقدر ترجّع الحالة اللي قبلها بزر «تراجع عن الدفعة».</p>
            <div className="boq-tools">
                <button type="button" className="boq-btn is-primary" disabled={bulkLinksCount === 0} onClick={() => { setBulkLinksAsk(false); runBulkSuggest(); }}>أيوه، اقترح العلاقات</button>
                <button type="button" className="boq-btn is-quiet" onClick={() => setBulkLinksAsk(false)}>إلغاء</button>
            </div>
        </div>
    </div>, document.body) : null;
    const unpinDialog = unpinAsk ? createPortal(<div className="boq-modal-back" onClick={() => setUnpinAsk(false)}>
        <div className="boq-modal" role="dialog" aria-label="شيل التثبيت من البنود" onClick={(e) => e.stopPropagation()}>
            <div className="boq-modal-head"><h2>شيل التثبيت</h2><button type="button" className="boq-x" aria-label="اقفل" onClick={() => setUnpinAsk(false)}>×</button></div>
            <p className="boq-p">هتشيل التثبيت من {pinsAr(pinnedItems.length)}، والجدول هيتحسب من جديد بعدها.</p>
            <ul className="boq-pinlist">
                {pinnedItems.slice(0, 40).map((it) => <li key={it.id}>{it.code ? `${it.code} — ` : ''}{it.name}<span className="boq-pinlist-day">يوم {String((it.pin || 0) + 1)}</span></li>)}
            </ul>
            {pinnedItems.length > 40 ? <p className="boq-note">وفيه {pinsAr(pinnedItems.length - 40)} كمان.</p> : null}
            <div className="boq-modal-acts">
                <button type="button" className="boq-btn is-danger" onClick={unpinAll}>أيوه، شيل التثبيت{pinnedItems.length === 1 ? '' : ` من ${pinsAr(pinnedItems.length)}`}</button>
                <button type="button" className="boq-btn is-quiet" onClick={() => setUnpinAsk(false)}>إلغاء</button>
            </div>
        </div>
    </div>, document.body) : null;
    const cloudDeleteDialog = cDel ? createPortal(<div className="boq-modal-back" onClick={() => { if (!cBusy) setCDel(null); }}>
            <div className="boq-modal" role="dialog" aria-label="مسح مشروع" onClick={(e) => e.stopPropagation()}>
                <div className="boq-modal-head"><h2>مسح مشروع</h2><button type="button" className="boq-x" aria-label="اقفل" onClick={() => { if (!cBusy) setCDel(null); }}>×</button></div>
                {/* حالة واحدة في الديالوج: بعد النجاح بيحل مكان النص القديم، مش يتكدّس فوقه */}
                {cDelMsg && cDelMsg.tone === 'ok' ? null : <>
                    <p className="boq-p">هتمسح «{cDel.name || 'مشروع بدون اسم'}» من حسابك في السحابة ومن الجهاز ده نهائي.</p>
                    <p className="boq-note">المعرّف: <span className="boq-crow-id" dir="ltr">{cDel.id}</span></p>
                    {cDel.dirty
                        ? <p className="boq-export-msg is-warn" role="status">فيه تعديلات على الجهاز ده لسه ما اترفعتش للسحابة، ولو مسحت هتضيع.</p>
                        : <p className="boq-note">مفيش تراجع بعد المسح.</p>}
                </>}
                {cDelMsg ? <p className={`boq-export-msg ${cDelMsg.tone === 'err' ? 'is-err' : cDelMsg.tone === 'ok' ? 'is-ok' : ''}`} role={cDelMsg.tone === 'err' ? 'alert' : 'status'}>{cDelMsg.text}</p> : null}
                <div className="boq-modal-acts">
                    {cDelMsg && cDelMsg.tone === 'ok'
                        ? <button type="button" className="boq-btn is-primary" onClick={() => setCDel(null)}>تمام</button>
                        : <>
                            <button type="button" className="boq-btn is-danger" disabled={cBusy} onClick={() => void doDeleteCloudRow(false)}>{cBusy ? 'بيمسح…' : cDelMsg && cDelMsg.tone === 'err' ? 'جرّب تاني' : 'امسح من السحابة ومن الجهاز'}</button>
                            {cDel.dirty ? <button type="button" className="boq-btn is-quiet" disabled={cBusy} onClick={() => void doDeleteCloudRow(true)}>امسح من السحابة وسيب نسخة الجهاز</button> : null}
                            <button type="button" className="boq-btn is-quiet" disabled={cBusy} onClick={() => setCDel(null)}>إلغاء</button>
                        </>}
                </div>
            </div>
        </div>, document.body) : null;
    const deleteAskDialog = delProj ? createPortal(<div className="boq-modal-back" onClick={() => setDelProj(null)}>
            <div className="boq-modal" role="dialog" aria-label="تأكيد مسح مشروع" onClick={(e) => e.stopPropagation()}>
                <div className="boq-modal-head"><h2>مسح مشروع</h2><button type="button" className="boq-x" aria-label="اقفل" onClick={() => setDelProj(null)}>×</button></div>
                <p className="boq-p">هتمسح «{delProj.name}»{delProj.cloud ? ' من جهازك ومن حسابك في السحابة' : ' من جهازك'}.</p>
                <p className="boq-note">{delProj.last ? 'ده المشروع الوحيد في المكتبة: المسح بيفضّي محتواه ويسيب مكانه مشروع فاضي. ' : ''}{delProj.versions ? `فيه ${delProj.versions === 1 ? 'نسخة واحدة' : `${arBand(delProj.versions)} نسخة`} محفوظة في سجله — هتتشال معاه.` : 'مفيش نسخ محفوظة في سجله.'}</p>
                <p className="boq-note">بعد المسح بيظهر «تراجع» في الشريط السفلي عشرين ثانية، وبيرجّع المشروع{delProj.versions ? ' ونسخه' : ''}.</p>
                <div className="boq-modal-acts">
                    <button type="button" className="boq-btn is-danger" onClick={confirmDeleteEntry}>أيوه، امسح «{delProj.name}»</button>
                    <button type="button" className="boq-btn is-quiet" onClick={() => setDelProj(null)}>إلغاء</button>
                </div>
            </div>
        </div>, document.body) : null;
    if (stage !== 'app') {
        const brand = <div className="boq-ob-brand"><img className="boq-logo-full" src={logoFull} alt="جدول" /></div>;
        const steps = (n: number) => <div className="boq-ob-steps" >{['الدخول', 'اختيار المشروع', 'بيانات المشروع'].map((t, i) => <span key={t} role={i + 1 < n ? 'button' : undefined} tabIndex={i + 1 < n ? 0 : undefined} style={i + 1 < n ? { cursor: 'pointer' } : undefined} onClick={() => { if (i + 1 >= n) return; setSetupOpen(false); if (i === 1) setChosenFlag(false); if (i === 0 && !cUser) { setChosenFlag(false); setGuestFlag(false); setForceAuth(true); } }} className={i + 1 === n ? 'is-on' : i + 1 < n ? 'is-done' : ''}><i>{i + 1}</i>{t}</span>)}</div>;
        const landing = stage === 'auth';
        const goLogin = () => { const el = document.getElementById('boq-login'); if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); const f = el.querySelector('input'); if (f) (f as HTMLInputElement).focus({ preventScroll: true }); setToast('تسجيل الدخول تحت: اكتب إيميلك وكلمة السر واضغط «تسجيل الدخول».'); } else { setToast('تسجيل الدخول من قائمة المستخدم اللي فوق.'); } };
        return <div className={`boq-ob${landing ? ' is-landing' : ''}`} dir="rtl" lang="ar">{landing && <>
            {lib.list.length ? <p className="boq-caption" role="status" style={{ maxWidth: 760, margin: '10px auto 0', padding: '0 16px', textAlign: 'center' }}>على الجهاز ده فيه {arProj(lib.list.length)} من مشاريعك — بتفضل موجودة بعد الخروج، وأي حد يفتح المتصفح ده هيشوفها.</p> : null}
            <header className="lp-top"><span className="lp-brand"><img src={logoIcon} alt="" width="32" height="32" /><b>جدول</b></span><button type="button" className="lp-toplogin" onClick={goLogin}>تسجيل الدخول</button></header>
            <section className="lp-hero">
                <h1>من المقايسة للجدول الزمني</h1>
                <p className="lp-sub lp-chain"><span>مقايسة عربية</span><i aria-hidden="true">→</i><span>مسار حرج (CPM)</span><i aria-hidden="true">→</i><span>جانت قابل للتصدير</span></p>
                <p className="lp-sub2">من ملف المقايسة لجدول جاهز للتنفيذ، بالعربي ومن الموبايل.</p>
                <div className="lp-cta"><button type="button" className="lp-start" onClick={goLogin}>ابدأ</button><button type="button" className="lp-ghost" onClick={() => setGuestFlag(true)}>جرّب بدون حساب</button></div>
                <figure className="lp-shot lp-hero-shot"><div className="lp-frame"><i /><i /><i /></div><img src={lpGantt} alt="الجدول الزمني والمسار الحرج" decoding="async" /></figure>
            </section>
            <section className="lp-price" id="boq-price" aria-labelledby="boq-price-h">
                <h2 id="boq-price-h">الأسعار</h2>
                <div className="lp-price-grid">
                    <div className="lp-price-card"><b>{PRICE_MONTHLY_TXT}</b><span>دفعة واحدة كل 30 يوم</span></div>
                    <div className="lp-price-card is-best"><b>{PRICE_YEARLY_TXT}</b><span>دفعة واحدة كل 365 يوم · توفير {PRICE_SAVE.toLocaleString('en-US')} ج.م عن الشهري</span></div>
                </div>
                <p className="lp-price-note">{TRIAL_TXT} — وبعدها الاشتراك بيفتح كل ميزات «سلاحك السري» بلا حدود على حسابك.</p>
                <p className="lp-price-note">مفيش خصم تلقائي ومفيش بطاقة: بتدفع على واتساب مرة واحدة، وبنفعّل حسابك للمدة اللي دفعت عنها. لو مجددتش، ميزات بريميوم بتتقفل وبياناتك بتفضل موجودة ومقروءة.</p>
                <div className="lp-cta">
                    <div className="lp-price-cta">
                        <a className="lp-start" href={waPlanUrl('monthly')} target="_blank" rel="noreferrer">{PLAN_BTN.monthly}</a>
                        <a className="lp-start is-alt" href={waPlanUrl('yearly')} target="_blank" rel="noreferrer">{PLAN_BTN.yearly}</a>
                    </div>
                    <button type="button" className="lp-ghost" onClick={goLogin}>ابدأ الآن</button>
                </div>
            </section></>}
            {!landing && <aside className="boq-ob-side" aria-hidden="true">
            <div className="boq-ob-side-top"><span className="boq-logo-mark is-img"><img src={logoIcon} alt="" /></span><b>جدول</b></div>
            <div className="boq-ob-side-mid">
                <h2>من المقايسة… لجدول زمني جاهز للتنفيذ</h2>
                <ul>
                    <li>استورد Excel أو MS Project / بريمافيرا</li>
                    <li title={TERM_TIP.CPM}>علاقات تلقائية ومسار حرج (CPM)</li>
                    <li>تكلفة وإنتاجية ومتابعة تنفيذ — بالعربي بالكامل</li>
                </ul>
            </div>
            <p className="boq-ob-side-foot">14 يوم تجربة كاملة — بدون بطاقة</p>
                </aside>}<div className="boq-ob-card" id={landing ? 'boq-login' : undefined}>
            {brand}
            {stage === 'loading' && <p className="boq-p">لحظة…</p>}
            {stage === 'stalled' && <>
                <h1 className="boq-ob-h">الشبكة بطيئة شوية</h1>
                <p className="boq-p">مفيش حاجة ضاعت — مشروعك وبياناتك زي ما هي. سيب الصفحة زي ما هي ولسه بنحمّل، والمشروع هيفتح لوحده أول ما الشبكة تلحق.</p>
                <button type="button" className="boq-btn is-primary" onClick={() => { window.location.reload(); }}>حمّل تاني دلوقتي</button>
            </>}
            {stage === 'auth' && <>
                {steps(1)}
                <h1 className="boq-ob-h">تسجيل الدخول</h1>
                <p className="boq-p">أهلاً بيك. سجّل دخولك عشان مشاريعك تتحفظ وتفتحها من أي جهاز، أو ادخل كضيف وجرّب التطبيق من غير حساب.</p>
                <div className="boq-ob-form">
                    <label className="boq-field"><span>البريد الإلكتروني</span><input type="email" autoComplete="email" placeholder="مثال: name@mail.com" value={cEmail} onChange={(e) => setCEmail(e.target.value)} /></label>
                    <label className="boq-field"><span>كلمة السر</span><input type="password" autoComplete="current-password" placeholder="6 حروف أو أكتر" value={cPw} onChange={(e) => setCPw(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && cEmail && cPw) void authDo('in'); }} /></label>
                    <button type="button" className="boq-btn is-primary" disabled={cBusy} onClick={() => void authDo('in')}>ادخل</button>
                    <button type="button" className="boq-btn boq-auth2" disabled={cBusy} onClick={() => void authDo('up')}>إنشاء حساب</button>
                    <button type="button" className="boq-linkbtn" disabled={cBusy} onClick={() => void authDo('reset')}>نسيت كلمة السر</button>
                </div>
                {cMsg && <p className={`boq-export-msg ${cMsgErr ? 'is-err' : 'is-ok'}`} role={cMsgErr ? 'alert' : 'status'}>{cMsg}</p>}
                <div className="boq-ob-or"><span>أو</span></div>
                <button type="button" className="boq-btn boq-ob-guest" onClick={() => setGuestFlag(true)}>ادخل كضيف (تجربة بدون حساب)</button>
                <p className="boq-caption">الضيف شغله بيتحفظ على جهازه بس، وتقدر تعمل حساب بعدين من قائمة المستخدم اللي فوق.</p>
            </>}
            {stage === 'choose' && <>
                {steps(2)}
                <h1 className="boq-ob-h">تحب تبدأ إزاي؟</h1>
                <p className="boq-caption">{(() => {
                    const cur = libRef.current.current;
                    const entry = libRef.current.list.find((e) => e.id === cur);
                    if (entry && !entry.broken && entry.cloudId && !cRows.some((r) => r.id === entry.cloudId)) return 'المشروع اللي كان مفتوح مربوط بحساب تاني على الجهاز ده — اختار من مشاريعك تحت، أو افتحه من «مكتبة المشاريع».';
                    if (entry && !entry.broken && !entry.cloudId && cUser) return 'المشروع اللي كان مفتوح محفوظ على الجهاز بس ومش مربوط بحسابك — افتحه من اللي تحت لو بتاعك، أو ابدأ مشروع جديد.';
                    if (entry && entry.broken) return 'المشروع اللي كان مفتوح مش قادرين نقراه دلوقتي — اختار مشروع تاني من تحت، وبياناته زي ما هي على الجهاز.';
                    if (cUser) return cloudLoaded && cRows.length === 0
                        ? 'حسابك لسه مفيهوش مشاريع — ابدأ «مشروع جديد» أو جرّب «مشروع تجريبي»، وأي مشروع تعمله هيفتح هنا لوحده من أي جهاز.'
                        : 'مفيش مشروع اتفتح على الجهاز ده قبل كده — اختار مشروع من حسابك تحت، أو ابدأ واحد جديد.';
                    return 'مفيش مشروع مفتوح على الجهاز ده — اختار مشروع من اللي تحت، أو ابدأ واحد جديد.';
                })()}</p>
                {cUser && !cloudLoaded && <p className="boq-caption" role="status">بنجيب مشاريعك من حسابك…</p>}
                <div className="boq-ob-choices">
                    <button type="button" className={`boq-ob-choice${!lib.list.length && !(cUser && cRows.length) ? ' is-first' : ''}`} onClick={() => { setSu({ name: '', client: '', location: '', start: todayISO(), deadline: '', weekend: '5,6' }); setSetupOpen(true); }}><b>مشروع جديد</b><span>ابدأ مشروعك بالاسم والتواريخ، وبعدين ضيف مقايستك.</span></button>
                    <button type="button" className="boq-ob-choice" onClick={enterDemo}><b>مشروع تجريبي</b><span>مشروع جاهز بجدول وبنود عشان تجرّب كل حاجة قبل ما تبدأ.</span></button>
                </div>
                <SectorTemplates onApply={applyTemplate} />
                {lib.list.length > 0 && <>
                    <div className="boq-sub">مشاريعك على الجهاز</div>
                    {lib.list.map((entry) => <div key={entry.id} className="boq-sharerow"><span>{entry.name || 'مشروع بدون اسم'}{entry.cloudId ? ' · متزامن مع حسابك' : ' · على الجهاز بس'}</span><button type="button" className="boq-btn" aria-label={`افتح مشروع ${entry.name || 'بدون اسم'}`} onClick={() => { setChosenFlag(true); openEntry(entry.id); }}>افتح</button></div>)}
                </>}
                {cUser && cRows.length > 0 && <>
                    <div className="boq-sub">مشاريعك في السحابة ({cRows.length})</div>
                    {cRows.map(cloudRow)}
                </>}
                {cUser && <p className="boq-caption">داخل بحساب <span dir="ltr">{cUser.email}</span></p>}
            </>}
            {stage === 'setup' && <>
                {steps(3)}
                <h1 className="boq-ob-h">بيانات المشروع</h1>
                <p className="boq-p">املا الأساسيات، وكلها تقدر تعدّلها بعدين من الإعدادات.</p>
                <div className="boq-ob-form">
                    <label className="boq-field"><span>اسم المشروع</span><input autoFocus placeholder="مثال: عمارة التجمع الخامس" value={su.name} onChange={(e) => setSu({ ...su, name: e.target.value })} /></label>
                    <div className="boq-pair">
                        <label className="boq-field"><span>العميل / المالك (اختياري)</span><input value={su.client} onChange={(e) => setSu({ ...su, client: e.target.value })} /></label>
                        <label className="boq-field"><span>الموقع (اختياري)</span><input value={su.location} onChange={(e) => setSu({ ...su, location: e.target.value })} /></label>
                    </div>
                    <div className="boq-pair">
                        <label className="boq-field"><span>تاريخ البداية</span><DateField label="تاريخ البداية" value={su.start} onChange={(v) => setSu({ ...su, start: v })} /></label>
                        <label className="boq-field"><span>تاريخ التسليم (لو فيه ميعاد ثابت)</span><DateField label="تاريخ التسليم" value={su.deadline} min={su.start} onChange={(v) => setSu({ ...su, deadline: v })} /></label>
                    </div>
                    <div className="boq-field"><span>الراحة الأسبوعية</span>
                        <div className="boq-pills">{[['5,6', 'الجمعة والسبت'], ['5', 'الجمعة بس'], ['6,0', 'السبت والأحد']].map(([v, l]) => <button key={v} type="button" className={`boq-pill${su.weekend === v ? ' is-on' : ''}`} onClick={() => setSu({ ...su, weekend: v })}>{l}</button>)}</div>
                    </div>
                    {su.deadline && su.start && su.deadline < su.start && <p className="boq-export-msg is-err">تاريخ التسليم قبل تاريخ البداية.</p>}
                    {!su.name.trim() && <p className="boq-muted">اكتب اسم المشروع الأول علشان تقدر تبدأ.</p>}
                    {su.start && su.weekend.split(',').map(Number).includes(new Date(`${su.start}T00:00:00Z`).getUTCDay()) && <p className="boq-muted">تاريخ البداية ده يوم راحة، فالمشروع هيبدأ فعليًا أول يوم عمل بعده.</p>}
                    <button type="button" className="boq-btn is-primary" disabled={!su.name.trim() || !su.start || (!!su.deadline && su.deadline < su.start)} onClick={createFromSetup}>ابدأ المشروع</button>
                    <button type="button" className="boq-btn is-quiet" onClick={() => { setSetupOpen(false); }}>رجوع</button>
                </div>
            </>}
        </div>{landing && <>
            <section className="lp-proof" aria-label="من التطبيق">
                {[[lpGantt, 'الجدول الزمني والمسار الحرج', 'جانت بأسهم العلاقات والبنود الحرجة'], [lpCost, 'التكلفة', 'إجمالي التكلفة وتوزيعها على البنود'], [lpTrack, 'متابعة التنفيذ', 'المخطط مقابل الفعلي والبنود المتأخرة']].map(([src, t, d]) => <figure key={t} className={`lp-shot${src === lpGantt ? ' lp-shot-g' : ''}`}><div className="lp-frame"><i /><i /><i /></div><img src={src} alt={t} decoding="async" /><figcaption><b>{t}</b><span>{d}</span></figcaption></figure>)}
                {/* إثبات وظيفي بدل أي شهادة أو رقم عميل مخترع: الزائر يفتح التطبيق نفسه على مشروع تجريبي */}
                <div className="lp-proof-cta">
                    <button type="button" className="lp-start" onClick={() => setGuestFlag(true)}>شوف التطبيق شغال: افتح مشروع تجريبي</button>
                </div>
            </section>
            <section className="lp-mob" aria-labelledby="lp-mob-h">
                <h2 className="lp-mob-h" id="lp-mob-h">نفس الشغل من الموبايل</h2>
                <p className="lp-mob-sub">لقطات حقيقية من التطبيق على شاشة 390: جانت بالعربي، والتكلفة، والمتابعة.</p>
                <div className="lp-mob-grid">
                    <figure className="lp-phone"><img src={lpMGantt} alt="الجدول الزمني على الموبايل" decoding="async" /><figcaption><b>الجدول</b><span>اسم البند وتاريخه وشريطه على المخطط</span></figcaption></figure>
                    <figure className="lp-phone"><img src={lpMCost} alt="التكلفة والتدفق النقدي على الموبايل" decoding="async" /><figcaption><b>التكلفة</b><span>صرف شهري وتراكمي على مدى المشروع</span></figcaption></figure>
                    <figure className="lp-phone"><img src={lpMTrack} alt="متابعة التنفيذ على الموبايل" decoding="async" /><figcaption><b>المتابعة</b><span>منحنى القيمة: مخطط ومكتسب وفعلي</span></figcaption></figure>
                </div>
            </section>
            <section className="lp-feats">
                <article><h3>استورد المقايسة زي ما هي</h3><p>Excel أو MS Project أو بريمافيرا. البنود بتتحول لأنشطة بكمياتها وأسعارها.</p></article>
                <article><h3>علاقات ومسار حرج</h3><p>ربط بين البنود بقواعد التنفيذ، وحساب المسار الحرج (CPM) بأيام العمل والإجازات الأسبوعية.</p></article>
                <article><h3>إنتاجية وتكلفة</h3><p>المدة = الكمية ÷ (معدل الإنتاجية × الطاقم)، والتكلفة بتتوزع على الجدول.</p></article>
                <article><h3>متابعة المخطط والفعلي</h3><p>نسب الإنجاز مقابل الخطة، والبنود المتأخرة، وخط أساس مجمّد للخطة الأصلية.</p></article>
            </section>
            <p className="lp-who">لمهندسي التخطيط ومهندسي المواقع والمقاولين اللي بيشتغلوا من مقايسة.</p>
            <section className="lp-end"><button type="button" className="lp-start" onClick={goLogin}>ابدأ</button></section>
        </>}{cloudDeleteDialog}</div>;
    }

    return <div className={`boq-app${railOn ? ' is-rail' : ''}${toast ? ' has-toast' : ''}`} dir="rtl" lang="ar">
        <aside className={`boq-side${railOn ? ' is-rail' : ''}`}>
            <button type="button" className="boq-railbtn" aria-pressed={railPref} aria-label={railPref ? 'توسيع القائمة الجانبية' : 'تصغير القائمة الجانبية لأيقونات'} title={railPref ? 'توسيع القائمة الجانبية' : 'تصغير القائمة الجانبية لأيقونات'} onClick={() => setRail(!railPref)}>{railPref ? '»' : '«'}</button>
            <div className="boq-logo"><span className="boq-logo-mark is-img" aria-hidden><img src={logoIcon} alt="" /></span><div><b>جدول</b><small>{prof.name ? `أهلاً ${prof.name}${prof.company ? ` · ${prof.company}` : ""}` : "من المقايسة للجدول الزمني"}</small></div></div>
            {isOwner ? null : !cUser ? <div className="boq-trial is-guest" role="status">
                <b>أنت بتجرّب جدول كضيف</b>
                <small>تقدر تجرّب الجدول والتكلفة والتحليل. علشان تجرّب «سلاحك السري»، سجّل الدخول بحساب مجاني.</small>
                <button type="button" className="boq-btn" onClick={goAuth}>سجّل الدخول</button>
            </div> : <div className={`boq-trial is-${premiumOn ? 'paid' : trial.phase}`} role="status">
                <b>{premiumOn ? (premLeft != null ? `بريميوم نشط — باقي ${premLeft} ${premLeft === 1 ? 'يوم' : 'أيام'}` : 'بريميوم نشط') : trialLeftTxt(trial)}</b>
                <small>{premiumOn
                    ? (premUntil ? `ينتهي في ${fmtDate(parseISO(premUntil.expiresAt.slice(0, 10)))} · ${PLAN_LABEL[premUntil.plan]}` : 'بلا تاريخ انتهاء')
                    : trial.phase === 'expired' ? 'ميزات «سلاحك السري» مقفولة، وكل بياناتك موجودة ومقروءة.'
                    : trial.phase === 'ending' ? 'آخر أيام التجربة — اشترك وكمّل من غير انقطاع.'
                    : 'تجربة كاملة لكل ميزات «سلاحك السري».'}</small>
                {!premiumOn && trial.phase === 'active' ? <small className="boq-trial-after">لما التجربة تخلص: الميزات بتتقفل وكل بياناتك بتفضل موجودة ومقروءة. الاشتراك بيتم بالتواصل معانا على واتساب — مفيش خصم تلقائي ومفيش بطاقة.</small> : null}
                {!premiumOn ? <>
                    <div className="boq-trial-cta">
                        <a className="boq-btn is-primary" href={waUrl('أهلاً، عايز أشترك في بريميوم تطبيق جدول («سلاحك السري»).')} target="_blank" rel="noreferrer">اشترك على واتساب</a>
                        <small>ابعت لصاحب التطبيق على واتساب. بعد الاتفاق هيفعّل الاشتراك على حسابك يدويًا. مفيش مدة رد ثابتة معلنة.</small>
                    </div>
                </> : null}
            </div>}
            <div className="boq-usermenu is-side">
                {(() => { const uname = cUser ? (prof.name || (cUser.email || '').split('@')[0]) : (authPending ? '…' : (prof.name || 'ضيف')); return <>
                <button type="button" className="boq-userchip" aria-expanded={userMenu} aria-haspopup="menu" onClick={() => setUserMenu(!userMenu)}>
                    <span className="boq-useravatar" aria-hidden>{uname.trim().slice(0, 1)}</span>
                    <span className="boq-username">{authPending ? 'بنأكد جلستك…' : `مرحبا، ${uname}`}</span>
                    <span className="boq-usercaret" aria-hidden>▾</span>
                </button>
                {userMenu && <>
                    <div className="boq-usermenu-back" onClick={() => setUserMenu(false)} />
                    <div className="boq-userdrop" role="menu">
                        <div className="boq-userdrop-who">
                            <span className="boq-useravatar is-big" aria-hidden>{uname.trim().slice(0, 1)}</span>
                            <span className="boq-userdrop-ids"><b>{uname}</b>{cUser ? <small dir="ltr">{cUser.email}</small> : <small>داخل كضيف — الشغل على جهازك بس</small>}</span>
                        </div>
                        <button type="button" role="menuitem" onClick={() => { setUserMenu(false); setPage('account'); window.scrollTo({ top: 0 }); }}>إدارة الحساب</button>
                        <button type="button" role="menuitem" onClick={() => { setUserMenu(false); setLibOpen(true); }}>مكتبة المشاريع</button>
                        {cUser ? <button type="button" role="menuitem" className="is-danger" onClick={doLogout}>تسجيل خروج</button> : null}
                        {cUser === null ? <button type="button" role="menuitem" onClick={() => { setUserMenu(false); setGuestFlag(false); setChosenFlag(false); setForceAuth(true); }}>تسجيل الخروج</button> : null}
                    </div>
                </>}
                </>; })()}
            </div>
                        <div className={`boq-side-proj${projOpen ? ' is-open' : ''}`}>
                <button type="button" className="boq-btn boq-projtoggle" aria-expanded={projOpen} onClick={() => setProjOpen(!projOpen)}>{projOpen ? 'إخفاء خيارات المشروع' : 'خيارات المشروع'}</button>
                <span className="boq-caption">المشروع الحالي</span>
                <select value={current.id} onChange={(event) => switchTo(event.target.value)} aria-label="اختار المشروع">
                    {lib.list.map((entry) => {
                        // في السايدبار الأسماء لوحدها مش كفاية: اسمين متكررين بيبقوا متطابقين، وجنبهم زرار مسح
                        const same = lib.list.filter((x) => x.name === entry.name);
                        const idx = same.findIndex((x) => x.id === entry.id) + 1;
                        // السيلكت الأصلي بيقص النص، فبنسيب الاسم + رقم التكرار بس، والعدّاد والتاريخ تحت السيلكت
                        return <option key={entry.id} value={entry.id}>{`${entry.name}${same.length > 1 ? ` (${idx})` : ''}`}</option>;
                    })}
                </select>
                {(() => { const cur = lib.list.find((e) => e.id === current.id) || lib.list[0]; const n = (cur?.project?.items || []).length; const le = lastEditFor(cur); return <span className="boq-caption boq-projmeta">{arBand(n)}{le ? ` · آخر تعديل ${lastEditLabel(le)}` : ''}</span>; })()}
                {renOpen
                    ? <input type="text" value={current.name} onChange={(event) => renameProject(event.target.value)} aria-label="اسم المشروع" autoFocus onBlur={() => setRenOpen(false)} />
                    : <button type="button" className="boq-linkbtn" onClick={() => setRenOpen(true)}>تغيير اسم المشروع</button>}
                <div className="boq-side-row">
                    <button type="button" className="boq-btn is-primary boq-sidesave" disabled={cBusy} onClick={saveNow}>{cSavingId === current.id ? <><Spin />بيتحفظ...</> : 'حفظ'}</button>
                    <button type="button" className="boq-btn boq-sidenew" onClick={() => { setLibOpen(false); newProject(); }}>+ مشروع جديد</button>
                </div>
                <button type="button" className="boq-linkbtn boq-demolink" onClick={() => setDemoConfirm(true)}>افتح المشروع التجريبي (من غير ما يمسح مشروعك)</button>
                <div className={`boq-savebadge${cSavingId === current.id ? ' is-saving' : (cloudOn && current.cloudId) ? ' is-cloud' : ''}`}>{cSavingId === current.id ? <><Spin />{cSaveNote || 'بيتحفظ في حسابك...'}</> : !(cloudOn && current.cloudId) ? <><IcoDevice />محفوظ على جهازك بس — مش هيتنقل لجهاز تاني، ولو مسحت بيانات المتصفح هيتمسح</> : syncState === 'loading' ? <><Spin />لسه بقرأ نسخة السحابة…</> : syncState === 'pushing' ? <><Spin />بترفع التعديلات للسحابة…</> : syncState === 'local' ? <><IcoCloud />{net ? 'فيه تعديلات محلية — هتترفع للسحابة خلال ثانية' : 'مفيش نت — التعديلات محفوظة على جهازك، وهتترفع أول ما الشبكة ترجع'}</> : syncState === 'incoming' ? <><IcoCloud />فيه تحديث من السحابة — هيظهر لما تخلص اللي بتكتبه</> : syncState === 'conflict' ? <><span className="boq-bad">تعارض — اتحفظت نسخة من شغلك</span></> : (ackId === current.cloudId) ? <><IcoCloud />متزامن مع السحابة ✓ — افتحه من أي جهاز</> : (ackSlow ? <><span className="boq-bad">الحفظ ما اتأكدش من السيرفر — جرّب تاني</span> <button type="button" className="boq-btn is-quiet" onClick={saveNow}>جرّب تاني</button></> : <><Spin />بيتحفظ في حسابك… لسه ما اتأكدش من السيرفر</>)}</div>
                {!(cloudOn && current.cloudId) && <button type="button" className="boq-linkbtn" onClick={downloadBackup}>نزّل نسخة احتياطية</button>}
                {cSideMsg && <p className={`boq-export-msg ${cSideMsg.tone === 'err' ? 'is-err' : 'is-ok'}`} role={cSideMsg.tone === 'err' ? 'alert' : 'status'}>{cSideMsg.text}</p>}
                <div className="boq-side-acts">
                    <button type="button" className="boq-btn boq-sidelib" onClick={() => setLibOpen(true)}>مكتبة المشاريع</button>
                    {cUser === null ? <button type="button" className="boq-btn boq-sidecloud" aria-label="سجّل الدخول عشان تفتح السحابة" onClick={goAuth}><IcoCloud />سجّل الدخول عشان تفتح السحابة</button>
                        : cUser && !current.cloudId && !cBlocked ? <button type="button" className="boq-btn boq-sidecloud" aria-label="احفظ المشروع في السحابة" disabled={cBusy} onClick={() => void enableCloudFor(current.id)}>{cSavingId === current.id ? <><Spin />بيتحفظ...</> : <><IcoCloud />احفظ في السحابة</>}</button> : null}
                            {libOpen && createPortal(<div className="boq-modal-back" onClick={() => setLibOpen(false)}>
                        <div className="boq-modal" role="dialog" aria-label="مكتبة المشاريع" onClick={(e) => e.stopPropagation()}>
                            <div className="boq-modal-head"><h2>مكتبة المشاريع ({arProj(lib.list.length)})</h2><button type="button" className="boq-x" aria-label="اقفل" onClick={() => setLibOpen(false)}>×</button></div>
                            <p className="boq-note">كل مشاريعك في مكان واحد: افتح، غيّر الاسم، اعمل نسخة (حفظ باسم)، احفظ في السحابة أو امسح. المشروع المحفوظ في حسابك بيتزامن أوتوماتيك مع كل تعديل.</p>
                            {cUser === null && <div className="boq-cloudgate"><div><b>انت داخل كضيف</b> — المشاريع محفوظة على الجهاز ده بس ومش هتتفتح من جهاز تاني.</div><button type="button" className="boq-btn is-primary" onClick={goAuth}>سجّل دخول / اعمل حساب</button></div>}
                            <button type="button" className="boq-libnew" onClick={() => { setLibOpen(false); newProject(); }}>+ افتح مشروع جديد</button>
                            <div className="boq-liblist">
                                {uniqueLib(lib.list).map((entry) => <div key={entry.id} data-boq-demo={isPristineDemo(entry) ? 'seed' : 'real'} className={`boq-librow${entry.id === current?.id ? ' is-current' : ''}`}>
                                    <input className="boq-input" defaultValue={entry.name || 'مشروع بدون اسم'} aria-label={`اسم المشروع ${entry.name || 'مشروع بدون اسم'}`} onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== entry.name) renameEntry(entry.id, v); }} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
                                    <span className="boq-libmeta">{`${arBand((entry.project.items || []).length)}`}{lastEditFor(entry) ? ` · آخر تعديل ${fmtDate(new Date(lastEditFor(entry)))}` : ' · من غير تعديلات مسجّلة'}</span>
                                    <span className={`boq-savebadge${entry.cloudId ? ' is-cloud' : ''}`}>{entry.broken ? <><IcoCloud />محتاج إصلاح — بياناته زي ما هي على جهازك</> : (cloudOn && entry.cloudId) ? <><IcoCloud />{`في حسابك — بيتزامن أوتوماتيك${entry.role === 'editor' ? ' (عندك تعديل)' : entry.role === 'viewer' ? ' (قراءة بس)' : ''}`}</> : entry.cloudId ? <><IcoCloud />نسخة سحابية — بتظهر كاملة لما تدخل حسابك</> : <><IcoDevice />على جهازك بس</>}</span>
                                    {/^مشروع تجريبي/.test(entry.name || '') ? <span className="boq-savebadge">تجريبي</span> : null}{lib.list.filter((x) => x.name === entry.name).length > 1 ? <em className="boq-crow-id">{(() => { const twins = lib.list.filter((x) => x.name === entry.name); const cloudTwin = twins.some((x) => x.cloudId); if (!cloudTwin) return `اسم مكرر · ${twins.findIndex((x) => x.id === entry.id) + 1}`; return entry.cloudId ? 'النسخة السحابية — وفي نسخة على الجهاز بنفس الاسم' : 'نسخة على الجهاز — مش مربوطة بالسحابة، فيه نسخة سحابية بنفس الاسم'; })()}</em> : null}{lastEditFor(entry) ? <em className="boq-crow-id">آخر تعديل: {lastEditLabel(lastEditFor(entry))}</em> : null}
                                    <div className="boq-tools">
                                        {entry.id !== current?.id ? <button type="button" className="boq-btn" disabled={libOpening === entry.id} onClick={() => openEntry(entry.id)}>{libOpening === entry.id ? 'بيفتح…' : 'افتح'}</button> : <span className="boq-muted">مفتوح دلوقتي</span>}
                                        <button type="button" className="boq-btn is-quiet" onClick={() => saveEntryFile(entry.id)}>حفظ باسم (ملف)</button>
                                        <button type="button" className="boq-btn is-quiet" onClick={() => duplicateEntry(entry.id)}>نسخة في حسابي</button>
                                        {!entry.cloudId && cUser && !cBlocked ? <><button type="button" className="boq-btn is-quiet" disabled={cBusy} onClick={() => void enableCloudFor(entry.id)}>{cSavingId === entry.id ? <><Spin />بيتحفظ...</> : <><IcoCloud />احفظ في السحابة</>}</button>{cSavingId === entry.id && cSaveNote ? <span className="boq-muted" role="status">{cSaveNote}</span> : null}</> : null}
                                        <button type="button" className="boq-btn is-quiet" onClick={() => askDeleteEntry(entry.id)}>مسح</button>
                                    </div>
                                </div>)}
                            </div>
                            {cUser ? <>
                                <div className="boq-sub">مشاريع في حسابك — كل اللي في قائمتك ({cRefBusy || !cloudProven ? '…' : cRows.length})</div>
                                {cRefMsg ? <p className={`boq-export-msg ${cRefMsg.err ? 'is-err' : 'is-ok'}`} role={cRefMsg.err ? 'alert' : 'status'}>{cRefMsg.text}</p> : null}
                                {cRows.filter((r) => !uniqueLib(lib.list).some((e) => e.cloudId && e.cloudId === r.id)).length === 0 && !(cRefMsg && cRefMsg.err)
                                    ? <p className="boq-note">{cRefBusy || !cloudProven ? 'بنجيب فهرس حسابك من السحابة…' : <>{'كل مشاريع حسابك موجودة فوق في قائمتك. '}<button type="button" className="boq-btn" onClick={() => { setLibOpen(false); void enableCloudFor(current.id); }}>احفظ مشروع في السحابة</button></>}</p>
                                    : cRows.filter((r) => !uniqueLib(lib.list).some((e) => e.cloudId && e.cloudId === r.id)).map(cloudRow)}
                            </> : <p className="boq-note">وأنت مسجّل خروج مشاريع حسابك مش بتظهر هنا — بتظهر كلها أول ما تسجّل دخول.</p>}
                            <div className="boq-modal-acts">
                                <button type="button" className={`boq-btn${page === 'schedule' ? '' : ' is-primary'}`} onClick={() => { setLibOpen(false); newProject(); }}>+ مشروع جديد</button>
                                {cUser ? <button type="button" className="boq-btn" disabled={cRefBusy} onClick={() => { setCRefBusy(true); setCRefMsg(null); setCRefTick((t) => t + 1); }}>{cRefBusy ? 'بيحدّث…' : cRefMsg?.err ? 'جرّب تاني' : 'حدّث القائمة'}</button> : null}
                                <button type="button" className="boq-btn" onClick={() => setLibOpen(false)}>اقفل</button>
                            </div>
                        </div>
                    </div>, document.body)}
                    {demoConfirm && createPortal(<div className="boq-modal-back" onClick={() => setDemoConfirm(false)}>
                        <div className="boq-modal" role="dialog" aria-label="فتح المشروع التجريبي" onClick={(e) => e.stopPropagation()}>
                            <div className="boq-modal-head"><h2>المشروع التجريبي</h2><button type="button" className="boq-x" aria-label="اقفل" onClick={() => setDemoConfirm(false)}>×</button></div>
                            <p className="boq-note">{'التطبيق هيفتح الجدول التجريبي المحدّث. مشاريعك الحالية، بما فيها أي نسخة تجريبية قديمة، هتفضل زي ما هي في المكتبة.'}</p>
                            <div className="boq-modal-acts">
                                <button type="button" className="boq-btn is-primary" onClick={() => { setDemoConfirm(false); addDemoCopy(); }}>افتح التجريبي</button>
                                <button type="button" className="boq-btn" onClick={() => setDemoConfirm(false)}>تراجع</button>
                            </div>
                        </div>
                    </div>, document.body)}
                    {interopReview && createPortal(<div className="boq-modal-back">
                        <div className="boq-modal" role="dialog" aria-label="راجع الملف قبل الفتح" onClick={(e) => e.stopPropagation()}>
                            <div className="boq-modal-head"><h2>راجع الملف قبل ما يتفتح</h2><button type="button" className="boq-x" aria-label="اقفل" onClick={() => setInteropReview(null)}>×</button></div>
                            <p className="boq-note">«{interopReview.r.name || interopReview.fileName}»: <b>{arBand(interopReview.np.items.length)}</b> و<b>{arRel(interopReview.np.items.reduce((a, x) => a + (x.preds || []).length, 0))}</b> بينهم. {interopReview.clean ? 'ومحّرر الجدول فحص العلاقات ومفيش حلقة ولا رابط معكوس.' : 'حاجات لازم تعرفها قبل ما يتفتح:'}</p>
                            {interopReview.warn.length ? <ul className="boq-issues">{interopReview.warn.map((w, i) => <li key={i} className="is-bad">{w}</li>)}</ul> : <p className="boq-export-msg is-ok" role="status">الملف نضيف: مفيش حلقة دايرية ولا رابط معكوس ولا علاقة ضايعة.</p>}
                            {(() => {
                                // لو الاسم متطابق مع مشروع موجود، التحذير بياخد مكان الطمأنة — مينفعش نقول «مفيش حاجة هتتغير» وبعدها نسأل عن استبدال
                                const nm = interopReview.r.name || interopReview.fileName;
                                // المطابقة على الجهاز وعلى السحابة: مشروع موجود في السحابة بس لازم يتحسب، وإلا الملف اللي بيطابق مشروعه الحقيقي بياخد طمأنة كذابة
                                const hit = lib.list.find((x) => normName(x.name) === normName(nm));
                                const cloudAll = (cloudNames || []).concat(cRows.map((r) => ({ id: r.id, name: r.name })));
                                const cloudHit = hit ? null : cloudAll.find((r) => normName(r.name || '') === normName(nm));
                                if (hit) return <p className="boq-note is-warn" role="alert">عندك مشروع اسمه «{hit.name}»{hit.cloudId ? ' ومتزامن مع حسابك على السحابة' : ''} — لما تفتح الملف هنسألك: تحدّثه، ولا تفتح الملف كنسخة جديدة وتسيب القديم زي ما هو. مفيش حاجة هتتغير من غير سؤالك.</p>;
                                if (cloudCheck === 'checking') return <p className="boq-note">بتراجع أسماء مشاريعك على السحابة قبل ما أفتح الملف…</p>;
                                if (cloudCheck === 'failed') return <p className="boq-note is-warn" role="alert">مقدرناش نراجع قائمة مشاريعك على السحابة دلوقتي، فمش هأكدلك إن مفيش مشروع بنفس الاسم. لو فيه، الملف هيتفتح كنسخة على الجهاز ومشروعك في السحابة مش هيتغير — بس راجع مكتبة المشاريع بعد الفتح. <button type="button" className="boq-linkbtn" onClick={() => void checkCloudNames()}>جرّب تاني</button></p>;
                                if (cloudHit) return <p className="boq-note is-warn" role="alert">عندك مشروع في حسابك على السحابة اسمه «{cloudHit.name}» — الملف ده بنفس الاسم. لو فتحته هيتفتح كمشروع جديد على الجهاز ده، ومشروعك اللي في السحابة مش هيتغير من غير ما تفتحه وتحدّثه بنفسك.</p>;
                                return <p className="boq-muted">لو فتحته هيتفتح كمشروع جديد زي ما هو، ومفيش حاجة في مشاريعك الحالية هتتغير.</p>;
                            })()}
                            <div className="boq-modal-acts">
                                <button type="button" className="boq-btn is-primary" onClick={() => { const v = interopReview; setInteropReview(null); finishInterop(v.r, v.np, v.fileClamped, v.fileName, uid()); }}>افتح الملف زي ما هو</button>
                                <button type="button" className="boq-btn" onClick={() => setInteropReview(null)}>مش دلوقتي</button>
                            </div>
                        </div>
                    </div>, document.body)}
                    {importSpace && createPortal(<div className="boq-modal-back" onClick={() => setImportSpace(null)}>
                        <div className="boq-modal" role="alertdialog" aria-modal="true" aria-live="assertive" aria-label="مساحة التخزين مش كفاية" onClick={(e) => e.stopPropagation()}>
                            <div className="boq-modal-head"><h2>مساحة التخزين مش كفاية — الاستيراد ما اتنفذش</h2><button type="button" className="boq-x" aria-label="اقفل" onClick={() => setImportSpace(null)}>×</button></div>
                            <p>المشروع الجاي محتاج حوالي <b>{(importSpace.need / 1048576).toFixed(1)} ميجا</b>، والمتاح على المتصفح دلوقتي <b>{(importSpace.free / 1048576).toFixed(1)} ميجا</b>.</p>
                            {importSpace.need > 5 * 1048576
                                ? <p><b>المشروع ده أكبر من تخزين المتصفح كله (حوالي 5 ميجا)</b> — مش هيلاقي مكان حتى لو مسحت مشاريع قديمة. سجّل الدخول عشان يتزامن مع السحابة، أو قسّم المقايسة على أكتر من ملف واستورد كل جزء في مشروع.</p>
                                : <p>لو استوردنا، المشروع مش هيتحفظ على الجهاز وهتضيّع شغلك. قبل ما تستورد: نزّل نسخة احتياطية، امسح مشروع قديم مش محتاجه، أو سجّل الدخول عشان المشروع يتزامن مع السحابة.</p>}
                            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                                <button type="button" className="boq-btn is-primary" aria-label="نزّل نسخة احتياطية من كل مشاريعك قبل الاستيراد" onClick={() => { downloadBackup(); setImportSpace(null); }}>نزّل نسخة احتياطية</button>
                                <button type="button" className="boq-btn" onClick={() => setImportSpace(null)}>اقفل</button>
                            </div>
                        </div>
                    </div>, document.body)}
                    {importReview && createPortal(<div className="boq-modal-back" onClick={() => { newProjRef.current = null; setImportReview(null); }}>
                        <div className="boq-modal" role="dialog" aria-label="مراجعة الاستيراد قبل التنفيذ" onClick={(e) => e.stopPropagation()}>
                            <div className="boq-modal-head"><h2>راجع قبل الاستيراد</h2><button type="button" className="boq-x" aria-label="اقفل" onClick={() => setImportReview(null)}>×</button></div>
                            <p className="boq-note">اتعرفنا على <b>{arBand(importReview.items.length)}</b> {importReview.mode === 'new' ? 'هيدخلوا مشروع جديد' : importReview.mode === 'replace' ? 'هيدخلوا بدل البنود الحالية' : importReview.mode === 'add' ? 'هيتضافوا للبنود الحالية' : 'هيدخلوا الجدول'}. راجع الأرقام دي الأول:</p>
                            <ul className="boq-issues">
                                <li>من غير سعر: <b>{arBand(importReview.items.filter((it) => !(it.rate > 0)).length)}</b> (مش هيتدخلوا في التكلفة لحد ما تسعّرهم)</li>
                                <li>من غير كمية واضحة: <b>{arBand(importReview.items.filter((it) => !(it.qty > 0)).length)}</b></li>
                                {importReview.unknown.length ? <li>أعمدة في الملف التطبيق مش عارفها: {importReview.unknown.slice(0, 6).map((name) => `«${name}»`).join('، ')}{importReview.unknown.length > 6 ? ` و${importReview.unknown.length - 6} تاني` : ''} — العمود اللي مش متعرف عليه بيتقرا كنص ومش بيدخل الحساب.</li> : null}
                                {importReview.dateCols && importReview.dateCols.length ? <li>أعمدة تواريخ اتجاهلت ({importReview.dateCols.slice(0, 4).join('، ')}): تواريخ المقايسة مش بتتقرا من الملف، والتواريخ بتتحسب من المدد والعلاقات والتقويم.</li> : null}
                                {(() => { const z = importReview.items.filter((it) => !(it.qty > 0)).length; return z ? <li className="is-bad"><b>{arBand(z)}</b> من البنود من غير كمية، وهيتضافوا بكمية صفر، فمدتهم وتكلفتهم هتبقى صفر لحد ما تكتب الكمية.</li> : null; })()}
                                {(() => { const z = Math.max(importReview.lump || 0, importReview.items.filter((it) => it.unit === 'عدد' && /مقطوع/.test(it.name)).length); return z ? <li className="is-bad"><b>{arBand(z)}</b> من البنود وحدتها مقطوعية (LS) واتسجلت «عدد»: مفيش وحدة مقطوعية منفصلة في التطبيق. السعر والكمية زي ما في الملف، بس راجع إن الكمية 1 والسعر هو إجمالي المقطوعية.</li> : null; })()}
                                {importReview.zeroProd ? <li><b>{arBand(importReview.zeroProd)}</b> من البنود إنتاجيتها صفر في الملف، فاتحط معدل افتراضي للوحدة بدلها. راجعها.</li> : null}
                                {importReview.zeroCrew ? <li><b>{arBand(importReview.zeroCrew)}</b> من البنود عدد أطقمها صفر في الملف، فاتحط طاقم تقديري بدله. راجعه.</li> : null}
                                {importReview.skipped.length ? <li>صفوف مااتضافتش: {importReview.skipped.slice(0, 6).map((row) => `صف ${row.row}${row.text ? ` «${row.text.slice(0, 40)}»` : ''} (${row.why})`).join('، ')}{importReview.skipped.length > 6 ? ` و${importReview.skipped.length - 6} تاني` : ''} — لو أي صف منهم بند حقيقي، عدّل الملف واستورد تاني.</li> : null}
                                <li>بمعدل إنتاجية موثق: <b>{arBand(importReview.items.filter((it) => it.prodSrc === 'lib' || it.prodSrc === 'user' || it.prodSrc === 'file' || normFor(it.name)).length)}</b> ({importReview.items.filter((it) => normFor(it.name)?.id.startsWith('kb')).length} من قاعدة المعرفة، والباقي من جدول المعدلات أو مكتبتك)</li>
                                <li>بتقدير عام من غير مصدر: <b>{arBand(importReview.items.filter((it) => it.prodSrc !== 'lib' && it.prodSrc !== 'user' && it.prodSrc !== 'file' && !normFor(it.name)).length)}</b> — راجع مددهم بعد الاستيراد</li>
                                {importReview.unresolved.length ? <li>سطور مترددة مش هتتضاف: <b>{importReview.unresolved.length}</b><details className="boq-details" style={{ marginTop: 6 }}><summary>اعرضهم كلهم ({importReview.unresolved.length})</summary><ul className="boq-issues is-scroll">{importReview.unresolved.map((row, i) => <li key={i}>{row}</li>)}</ul></details></li> : null}
                            </ul>
                            {(() => {
                                const check = validateImport(importReview.items);
                                return <>
                                    <p className="boq-note"><b>تقرير التحقق:</b> {!check.issues.length && (importReview.lump || importReview.zeroProd || importReview.zeroCrew || (importReview.dateCols && importReview.dateCols.length)) ? 'مفيش أخطاء تمنع الاستيراد، بس فيه ملاحظات فوق لازم تراجعها قبل ما تأكد.' : check.summary}</p>
                                    {check.issues.length ? <ul className="boq-issues">
                                        {check.issues.slice(0, 6).map((issue) => <li key={`${issue.index}-${issue.kind}`} className={issue.kind === 'missing-name' || issue.kind === 'missing-qty' ? 'is-bad' : ''}>{issue.text}</li>)}
                                        {check.issues.length > 6 ? <li>و{check.issues.length - 6} ملاحظة تانية — هتظهر في ملاحظات الاستيراد بعد التنفيذ.</li> : null}
                                    </ul> : null}
                                </>;
                            })()}
                            <div className="boq-modal-acts">
                                <button type="button" className="boq-btn is-primary" onClick={() => applyImport(importReview)}>{(() => { const z = importReview.items.filter((it) => !(it.qty > 0)).length; return z ? `استورد البنود دي (${arBand(z)} منها بكمية صفر)` : 'استورد البنود دي'; })()}</button>
                                <button type="button" className="boq-btn" onClick={() => { newProjRef.current = null; setImportReview(null); }}>تراجع</button>
                            </div>
                        </div>
                    </div>, document.body)}
                    {mergePreview && createPortal(<div className="boq-modal-back" onClick={() => setMergePreview(null)}>
                        <div className="boq-modal is-wide" role="dialog" aria-label="معاينة تحديث المقايسة" onClick={(e) => e.stopPropagation()}>
                            <div className="boq-modal-head"><h2>تحديث المقايسة — معاينة قبل التطبيق</h2><button type="button" className="boq-x" aria-label="اقفل" onClick={() => setMergePreview(null)}>×</button></div>
                            <p className="boq-note">الملف: <b>{mergePreview.fileName}</b> — اتطابق مع {arBand(project.items.length)} في المشروع الحالي.</p>
                            <ul className="boq-issues">
                                <li>بنود جديدة هتتضاف: <b>{mergePreview.added.length}</b></li>
                                <li>بنود اتغيّرت (كمية / وحدة / سعر / اسم): <b>{mergePreview.modified.length}</b> — هيتحدّثوا وعلاقاتهم ومددهم وتقدمهم زي ما هي</li>
                                <li>بنود اتشالت من الملف: <b>{mergePreview.removed.length}</b> — هيتشالوا من المشروع بعد التأكيد</li>
                                <li>بنود زي ما هي: <b>{Math.max(0, project.items.length - mergePreview.modified.length - mergePreview.removed.length)}</b> — مش هيتلمسوا</li>
                            </ul>
                            {mergePreview.added.length ? <div className="boq-table-wrap"><table className="boq-table is-merge"><thead><tr><th>بنود جديدة</th><th>الوحدة</th><th>الكمية</th><th>السعر</th></tr></thead>
                                <tbody>{mergePreview.added.slice(0, 12).map((row) => <tr key={row.id}><td className="is-name" title={row.name}>{row.name.length > 90 ? `${row.name.slice(0, 90)}…` : row.name}</td><td>{row.unit}</td><td>{row.qty}</td><td>{row.rate > 0 ? row.rate.toLocaleString('en-US') : '—'}</td></tr>)}</tbody></table>
                                {mergePreview.added.length > 12 ? <Caption>معروض أول 12 من {mergePreview.added.length}.</Caption> : null}</div> : null}
                            {mergePreview.modified.length ? <div className="boq-table-wrap"><table className="boq-table is-merge"><thead><tr><th>بند اتغيّر</th><th>قبل</th><th>بعد</th></tr></thead>
                                <tbody>{mergePreview.modified.slice(0, 12).map((row) => <tr key={row.id}><td className="is-name" title={row.after.name}>{row.after.name.length > 90 ? `${row.after.name.slice(0, 90)}…` : row.after.name}</td><td className="is-num">{`${row.before.qty} ${row.before.unit}${row.before.rate ? ` · ${row.before.rate.toLocaleString('en-US')}` : ''}`}</td><td className="is-num">{`${row.after.qty} ${row.after.unit}${row.after.rate ? ` · ${row.after.rate.toLocaleString('en-US')}` : ''}`}</td></tr>)}</tbody></table>
                                {mergePreview.modified.length > 12 ? <Caption>معروض أول 12 من {mergePreview.modified.length}.</Caption> : null}</div> : null}
                            {mergePreview.removed.length ? <div className="boq-table-wrap"><table className="boq-table is-merge"><thead><tr><th>بنود هتتشال</th><th>الوحدة</th><th>الكمية</th></tr></thead>
                                <tbody>{mergePreview.removed.slice(0, 12).map((row) => <tr key={row.id}><td className="is-name" title={row.name}>{row.name.length > 90 ? `${row.name.slice(0, 90)}…` : row.name}</td><td>{row.unit}</td><td>{row.qty}</td></tr>)}</tbody></table>
                                {mergePreview.removed.length > 12 ? <Caption>معروض أول 12 من {mergePreview.removed.length}.</Caption> : null}</div> : null}
                            <div className="boq-modal-acts">
                                <button type="button" className="boq-btn is-primary" onClick={applyMerge}>طبّق التحديث</button>
                                <button type="button" className="boq-btn" onClick={() => setMergePreview(null)}>إلغاء</button>
                            </div>
                            <Caption>بعد التطبيق هتلاقي زر «تراجع عن تحديث المقايسة» لو عايز ترجع زي الأول.</Caption>
                        </div>
                    </div>, document.body)}
                </div>
            </div>
            <nav className="boq-menu" aria-label="الأقسام">
                {nav.map((entry, i) => (<React.Fragment key={entry.id}>
                    {(i === 0 || nav[i - 1].grp !== entry.grp) ? <span className="boq-menu-cap">{entry.grp}</span> : null}
                    <button type="button" title={entry.label} aria-label={entry.label} className={page === entry.id ? 'is-on' : ''} onClick={() => { setPage(entry.id); window.scrollTo({ top: 0 }); }}><i><NavIco k={entry.id} /></i><span>{entry.label}</span></button>
                </React.Fragment>))}
            </nav>
            <button type="button" className="boq-btn is-primary boq-side-export" onClick={() => setExportOpen(true)}><IcoDownload />تصدير</button>
            <button type="button" className="boq-btn boq-side-export is-quiet" onClick={() => setScreenPrint(true)}>اطبع الشاشة دي (زي ما هي)</button>
                    <div className="boq-verline" title="رقم النسخة الحالية — قوله للدعم لو حصلت مشكلة">إصدار{"\u00A0"}{typeof __BUILD__ !== 'undefined' ? __BUILD__ : 'dev'}</div>
        </aside>
        <main className={`boq-main boq-pg-${page}`}>
            {cUser && !isOwner && trial.phase !== 'active' ? <div className={`boq-trialbar is-${trial.phase}`} role="status">
                <b>{trial.phase === 'expired' ? 'التجربة خلصت — ميزات «سلاحك السري» مقفولة، وبياناتك كلها موجودة ومقروءة.' : `فاضل ${trial.daysLeft} ${trial.daysLeft === 1 ? 'يوم' : 'أيام'} على آخر التجربة.`}</b>
                <div className="boq-trial-cta">
                    <a className="boq-btn is-primary" href={waUrl('أهلاً، عايز أشترك في بريميوم تطبيق جدول («سلاحك السري»).')} target="_blank" rel="noreferrer">اشترك على واتساب</a>
                        <small>ابعت لصاحب التطبيق على واتساب. بعد الاتفاق هيفعّل الاشتراك على حسابك يدويًا. مفيش مدة رد ثابتة معلنة.</small>
                </div>
            </div> : null}
        {(() => {
            // نسخة تجريبية قديمة عدّلها المستخدم: ممنوع نكتب عليها من نفسنا — بنعرض عليه التحديث وبنستنى ضغطته
            const staleEdited = lib.list.filter((e) => !e.cloudId && !e.broken && !!e.project.demoSeed && e.project.demoSeed !== DEMO_SEED && demoWasEdited(e));
            if (!staleEdited.length) return null;
            const ids = staleEdited.map((e) => e.id);
            const asking = !!demoRefreshAsk && demoRefreshAsk.join(',') === ids.join(',');
            return <Callout title="فيه نسخة تجريبية أحدث" tone="note">
                <Paragraph>{`النسخة التجريبية اللي على جهازك من بيلد أقدم (${arProj(staleEdited.length)})، وفيها تعديلاتك — فمش بنلمسها من نفسنا. لو حدّثتها هستبدل النسخة التجريبية بس، ومشاريعك التانية زي ما هي.`}</Paragraph>
                {asking
                    ? <><Paragraph>متأكد؟ التعديلات اللي عملتها في النسخة التجريبية هتتشال.</Paragraph>
                        <button type="button" className="boq-btn is-primary" onClick={() => { refreshDemo(ids); setDemoRefreshAsk(null); }}>أيوه، حدّثها</button>
                        <button type="button" className="boq-btn is-quiet" onClick={() => setDemoRefreshAsk(null)}>لا، سيبها</button></>
                    : <button type="button" className="boq-btn is-primary" onClick={() => setDemoRefreshAsk(ids)}>حدّث النسخة التجريبية</button>}
            </Callout>;
        })()}
        {libSaved && typeof libSaved.message === 'string' && /مش محفوظ/.test(libSaved.message) ? <Callout title={/تاب تاني/.test(libSaved.message) ? 'فيه تاب تاني عدّل — التعديل هنا مش محفوظ' : 'المتصفح مش بيحفظ على الجهاز دلوقتي'} tone="warning">
            <Paragraph>{libSaved.message}</Paragraph>
            <button type="button" className="boq-btn" onClick={downloadBackup}>نزّل نسخة احتياطية</button>
        </Callout> : null}
        {libBroken && <Callout title="مشاريعك المحفوظة لسه على جهازك — بس مقدرناش نقراها دلوقتي" tone="warning">
            <Paragraph>مش بنعرض مشروع تاني مكان مشاريعك ومش بنكتب على بياناتك. جرّب تحديث الصفحة الأول، ولو المشكلة فضلت نزّل نسخة خام من بياناتك واحتفظ بيها قبل أي حاجة تانية.</Paragraph>
            {libRepair.length ? <Paragraph>{`الصفوف اللي مقدرناش نقراها: ${libRepair.join(' · ')}. سايبينها في المكتبة باسمها، ومش بنكتب على التخزين طول ما هي موجودة.`}</Paragraph> : null}
            <div className="boq-tools">
                <button type="button" className="boq-btn is-primary" onClick={() => window.location.reload()}>حدّث الصفحة</button>
                <button type="button" className="boq-btn" onClick={() => { try { const blob = new Blob([JSON.stringify(libStored)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'بيانات-جدول-الخام.json'; document.body.appendChild(a); a.click(); a.remove(); } catch (e) { void e; } }}>نزّل بياناتك الخام</button>
            </div>
        </Callout>}
        <header className="boq-top">
            <span className="gd-top-user">
                <span className="gd-top-av" aria-hidden>{(cUser ? (prof.name || cUser.email || 'م') : (prof.name || 'ض')).trim().slice(0, 1)}</span>
                <span className="gd-top-who">
                    <b>{cUser ? (prof.name || (cUser.email || '').split('@')[0]) : (authPending ? '…' : (prof.name || 'ضيف'))}</b>
                    <small>{cUser ? (prof.company || prof.title || 'مدير المشروع') : 'جرّب بدون حساب'}</small>
                </span>
            </span>
            {(() => {
                // التنبيهات من بيانات المشروع نفسها: مفيش إشعارات مخترعة
                const alerts: string[] = [];
                if (an.late > 0) alerts.push(`${arBand(an.late)} بند متأخر عن الخطة`);
                const unpriced = an.costCoverage.total - an.costCoverage.priced;
                if (unpriced > 0) alerts.push(`${arBand(unpriced)} بند من غير سعر`);
                if (!project.approval) alerts.push('الجدول لسه مش معتمد');
                if (!project.baselinePlan) alerts.push('خط الأساس مش مثبّت');
                return <span className="gd-bell">
                    <button type="button" className="gd-top-ico" aria-label="تنبيهات المشروع" title="تنبيهات المشروع" aria-expanded={bellOpen} onClick={() => setBellOpen(!bellOpen)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ width: 17, height: 17 }}><path d="M18 8a6 6 0 1 0-12 0c0 7-3 8-3 8h18s-3-1-3-8" /><path d="M13.7 21a2 2 0 0 1-3.4 0" /></svg>{alerts.length ? <i className="gd-top-dot" aria-hidden /> : null}</button>
                    {bellOpen ? <div className="gd-bell-pop" role="status">
                        <h4>محتاج عينك</h4>
                        {alerts.length ? alerts.map((a) => <div key={a} className="gd-bell-item" onClick={() => { setBellOpen(false); setPage('progress'); }}>• {a}</div>) : <p className="gd-bell-ok">كله تمام — مفيش حاجة معلّقة.</p>}
                    </div> : null}
                </span>;
            })()}
            <span className="gd-top-undo">
                <button type="button" className="gd-top-ico" onClick={undoStep} disabled={histRef.current.past.length === 0} title="تراجع (Ctrl+Z)" aria-label="تراجع">↶</button>
                <button type="button" className="gd-top-ico" onClick={redoStep} disabled={histRef.current.future.length === 0} title="إعادة (Ctrl+Y)" aria-label="إعادة">↷</button>
            </span>
            <button type="button" className="gd-top-ico" onClick={() => setTheme(theme === 'midnight' ? lastLightTheme : 'midnight')} title={theme === 'midnight' ? 'التبديل إلى المظهر الفاتح' : 'التبديل إلى المظهر الليلي'} aria-label={theme === 'midnight' ? 'التبديل إلى المظهر الفاتح' : 'التبديل إلى المظهر الليلي'}>{theme === 'midnight' ? '☀' : '☾'}</button>
            <button type="button" className="gd-searchbtn" onClick={() => setSearchOpen(true)} aria-label="بحث سريع (Ctrl+K)">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" style={{ width: 16, height: 16, flex: 'none' }}><circle cx="11" cy="11" r="7" /><line x1="16.5" y1="16.5" x2="21" y2="21" /></svg>
                <span>ابحث عن مشروع أو نشاط…</span><b className="gd-kbd">Ctrl + K</b>
            </button>
            <div className="boq-top-title"><h1>{current.name}</h1><span>{nav.find((entry) => entry.id === page)?.label || (page === 'account' ? 'إدارة الحساب' : '')}</span></div>
        </header>
{cUser && !cUser.emailVerified && !verifiedNow && <div className="boq-verify-bar" role="status">
                <span className="boq-verify-bar-txt"><b>فعّل إيميلك</b> — التفعيل مش شرط للاستخدام، بس بيأمّن حسابك.</span>
                <div className="boq-verify-bar-acts">
                    <button type="button" className="boq-btn is-quiet" onClick={() => { const m = cm; if (!m) return; setVerifyMsg('بنبعت…'); void m.resendVerify().then((r) => setVerifyMsg(r.ok ? 'بعتنا لينك التفعيل تاني. لو مش لاقيه، بص في مجلد المهمل (Spam).' : `مقدرناش نبعت اللينك (${r.code}). جرّب تاني بعد شوية.`)).catch(() => setVerifyMsg('استنى شوية وجرّب تاني.')); }}>ابعت اللينك تاني</button>
                    <button type="button" className="boq-linkbtn" onClick={() => { const m = cm; if (!m) return; void m.refreshVerified().then((ok) => { if (ok) { setVerifiedNow(true); setVerifyMsg(''); } else setVerifyMsg('لسه ماتفعّلش — افتح اللينك اللي في البريد الأول.'); }); }}>تحققت؟ حدّث</button>
                </div>
                {verifyMsg && <span className="boq-verify-bar-msg">{verifyMsg}</span>}
            </div>}

        {page === 'home' && <Suspense fallback={<p className="boq-muted">بنحمّل لوحة التحكم…</p>}><Home
            project={project}
            schedule={schedule}
            an={an}
            projectId={current.id}
            userName={cUser ? (prof.name || (cUser.email || '').split('@')[0]) : 'ضيف'}
            onGoPage={(next) => { setPage(next); window.scrollTo({ top: 0 }); }}
            onOpenItem={(id) => { setOpenId(id); setPage('items'); setItemsShown((n) => Math.max(n, 400)); }}
            onExport={() => setExportOpen(true)}
            onOpenLib={() => setLibOpen(true)}
            snapshots={loadVersions(current.id)}
            projects={uniqueLib(lib.list).map((e) => ({ id: e.id, name: e.name || 'مشروع بدون اسم', count: (e.project.items || []).length, at: lastEditFor(e) || undefined, current: e.id === current.id }))}
            onOpenProject={(id) => { setLibOpen(false); openEntry(id); }}
        /></Suspense>}

        {page !== 'analysis' && page !== 'home' && page !== 'schedule' ? <div className={`boq-kpis is-page-${page}`}>
            {/* الرقم اللي كل الشاشات بتقيس عليه هو أيام العمل؛ التقويمي بيظهر جنبه كتفصيل مش كرقم تاني */}
            <Kpi label="مدة المشروع" value={schedule.cycle ? '—' : `${durSplit(project, schedule).work} يوم عمل`} note={schedule.cycle ? 'صلّح الحلقة الدائرية الأول' : (simulated ? `محاكاة تأخير — من غير التأخير ${arDay(baseline.total)} عمل` : `${durSplit(project, schedule).cal} يوم تقويمي`)} tone="critical" main icon="dur" />
            <Kpi label="تاريخ الانتهاء" value={schedule.cycle || !project.items.length ? '—' : fmtDate(end)} note={schedule.cycle ? 'صلّح الحلقة الدائرية الأول' : !project.items.length ? 'ضيف بنود عشان نحسب المدة' : endDriverRisk ? 'مبدئي — مستني تصحيح بند واحد' : (endDriver ? `من بند \u2066${endDriver.code || endDriver.name.slice(0, 14)}\u2069` : 'ميلادي')} tone={endDriverRisk ? 'critical' : undefined} icon="end" action={endDriverRisk && endDriver && winW > 480 ? <button type="button" className="boq-btn is-quiet boq-kpi-fix" onClick={() => pick(endDriver.id)}>صحّح البند</button> : undefined} />
            <Kpi label="بنود حرجة" value={schedule.cycle ? '—' : `${baseline.criticalIds.length}`} note={schedule.cycle ? 'صلّح الحلقة الدائرية الأول' : simulated ? `من ${arBand(schedule.itemCount || schedule.items.length)} · بعد التأخير المفروض: ${schedule.criticalIds.length}` : `من ${arBand(schedule.itemCount || schedule.items.length)}`} tone="critical" icon="crit" />
            <Kpi label="إجمالي البنود" value={hasPrices ? money(an.totalCost) : '—'} note={hasPrices ? (priceSplit.none > 0 ? `ج.م · ${arBand(priceSplit.none)} من غير سعر` : priceSplit.mixed ? 'ج.م · تقديرية' : 'ج.م') : 'مفيش أسعار لسه'} icon="cost" />
        </div> : null}

        {/* اسم البند اللي بيحدد النهاية — التاريخ مبيطلعش من الفراغ، والقرار بتاعه للمستخدم */}
        {page !== 'schedule' && endDriver && !schedule.cycle && project.items.length > 0 ? <div className={`boq-enddriver${endDriverRisk ? ' is-risk' : ''}`} role="status">
            <span>تاريخ النهاية <bdi dir="ltr">{fmtDate(end)}</bdi> جاي من بند واحد: <b>{endDriver.code ? `${endDriver.code} · ` : ''}{endDriver.name}</b> — {itemDurLabel(endDriver, project)}</span>
            {endDriverRisk ? <span className="boq-enddriver-risk">إنتاجيته {endDriver.prod || 0} × طاقم {endDriver.crew || 0} — رقم مش واقعي لبند تنفيذي، فالنهاية دي مش صالحة للاعتماد. صحّح الإنتاجية، أو علّمه بند توريد طويل الأجل وحدد مدة التوريد.</span> : null}
            <button type="button" className="boq-btn is-quiet" onClick={() => pick(endDriver.id)}>افتح البند</button>
        </div> : null}

        {page !== 'schedule' && project.items.length > 0 ? (() => {
            // التقويم لازم يبان: 7 أيام في الأسبوع أو صفر عطلة جوه المدى بيغيّروا تاريخ النهاية بالشهور
            const wd = project.weekend && project.weekend.length ? 7 - project.weekend.length : 7;
            const inRange = holDeduct.hit.length;
            // مصدر العطل لازم يبان: تقويم رسمي مفعّل، ولا أيام مضافة بإيد المستخدم
            const packOn = !!(project.holidayPack && project.holidayPack.on);
            const holWord = packOn ? 'عطل رسمية' : 'عطل بإيدك';
            return <div className="boq-calstrip" dir="rtl">
                <span>التقويم: <b>{wd} أيام في الأسبوع</b></span>
                <span title={packOn ? 'محسوبة من التقويم المصري الرسمي' : 'أيام عطلة أضفتها بإيدك — التقويم الرسمي مقفول على المشروع ده'}>{holWord} جوه مدى المشروع: <b>{inRange}</b></span>
                {wd === 7 ? <span className="boq-calwarn">مفيش يوم راحة أسبوعي في التقويم — التواريخ محسوبة أيام متصلة.</span> : null}
                {inRange === 0 ? <span className="boq-calwarn">{packOn ? 'مفيش عطلة رسمية جوه مدى المشروع — العطل المحمّلة كلها بره سنينه.' : 'مفيش أيام عطلة مضافة جوه مدى المشروع.'}</span> : null}
            </div>;
        })() : null}

        {project.items.length > 0 && holDeduct.hit.length > 0 ? <details className="boq-note boq-holn">
            <summary>المدة مطروح منها {holDeduct.hit.length} يوم {(project.holidayPack && project.holidayPack.on) ? 'إجازة رسمية' : 'عطلة مضافة بإيدك'} — شوف الأيام</summary>
            <p className="boq-caption">الأيام دي أيام عمل اتشالت من المدة. تاريخ الانتهاء بيتحرك بأيام تقويمية أكتر منها، لأن الإجازة بتزحزح الشغل اللي بعدها على أيام تقويمية كمان — عشان كده ممكن تشوف فرق بين عدد الإجازات وحركة النهاية.</p>
            <ul className="boq-holn-list">{holDeduct.hit.map((r) => <li key={r.d}>{fmtFull(parseISO(r.d))} — {r.label}{r.approx ? ' (تقديري)' : ''}</li>)}</ul>
        </details> : null}
        {page !== 'analysis' ? <p className="boq-kpihint">اسحب المؤشرات يمين وشمال تشوف الباقي ←</p> : null}
        {page !== 'schedule' && hasPrices && priceSplit.mixed ? <p className="boq-note is-warn">الإجمالي المسعّر (مش نهائي): <b>{money(priceSplit.conf + priceSplit.est)} ج.م</b> = مؤكد <b>{money(priceSplit.conf)} ج.م</b> + تقديري <b>{money(priceSplit.est)} ج.م</b>{priceSplit.none ? ` · و${arBand(priceSplit.none)} من غير سعر مش داخل الإجمالي` : ''}. الرقم ده مش نهائي ومينفعش يتعتمد كأنه كذلك.</p> : null}

        {(() => { return null; })()}
        {stepIdx >= 0 && page !== 'schedule' && <div className="boq-steps-wrap">
            {/* شريط الخطوات الخمسة اتشال: السايدبار فيه نفس الخمسة، والزرار اللي تحت بيفضل بيفتح الخطوة اللي بعدها */}
            {nextStep
                ? <button type="button" className="boq-btn is-primary boq-stepnext" onClick={() => goStep(project.items.length ? nextStep.id : 'items')}>{project.items.length ? `الخطوة اللي بعدها: ${nextStep.label} ←` : 'ارفع المقايسة الأول ←'}</button>
                : <span className="boq-stepdone">آخر خطوة في المسار</span>}
            <span className="boq-stepmini">خطوة {stepIdx + 1} من {steps.length} · {steps[stepIdx].label}</span>
            {winW < 700 && (() => {
                // على الموبايل: شريط القرارات بيدخل في نفس سطر الخطوات — من غير ما ياكل ارتفاع من الجدول
                // نفس المصدر: دالة عدّ القرارات المشتركة
                const pend = pendingDecisions(project);
                const sugg = pend.suggested;
                const noPred = pend.blocking;
                const n = pend.blocking;
                if (!n) return null;
                return <button type="button" className="boq-sugpill" onClick={() => { setReviewOpen(true); window.setTimeout(() => document.querySelector('.review-panel')?.scrollIntoView({ block: 'start' }), 60); }}>
                    <b>الطابور</b> · فاضل {n === 1 ? 'قرار واحد' : n === 2 ? 'قرارين' : `${n} قرارات`} ←
                </button>;
            })()}
        </div>}

        {importGaps && (importGaps.noRate.length > 0 || importGaps.noQty.length > 0) && <Callout title="بنود ناقصها بيانات (من الملف)" tone="warning">
            الأسعار اتنقلت من الملف زي ما هي من غير أي تقدير.{' '}
            {importGaps.noRate.length ? <>من غير سعر ({importGaps.noRate.length}): {importGaps.noRate.slice(0, 5).map(clipName).join('، ')}{importGaps.noRate.length > 5 ? ' وغيرهم' : ''}.{' '}</> : null}
            {importGaps.noQty.length ? <>من غير كمية ({importGaps.noQty.length}): {importGaps.noQty.slice(0, 5).map(clipName).join('، ')}{importGaps.noQty.length > 5 ? ' وغيرهم' : ''}.{' '}</> : null}
            تقدر تكمّل البيانات دي بنفسك من صفحة البنود أو التكلفة، ولو حابب تقدير تلقائيًا هتلاقي زر «قدّر الأسعار الناقصة» في صفحة التكلفة — مفيش تقدير بيحصل من نفسه.{' '}
            <button type="button" className="boq-btn is-quiet" onClick={() => setImportGaps(null)}>فهمت</button>
        </Callout>}

        {relReview && project.items.length > 0 && (() => {
            const all = project.items.flatMap((it) => it.preds);
            const cnt = (k: string) => all.filter((p) => (p.src || '') === k).length;
            const orph = orphMemo;
            const warn = linkAudit ? linkAudit.filter((i) => i.kind === 'cycle' || i.kind === 'reversed').length : 0;
            return <Callout title="فحص العلاقات بعد الاستيراد" tone={warn ? 'warning' : 'note'}>
                اتولّد {all.length} علاقة ({cnt('rules')} بقواعد هندسية، {cnt('ai')} تلقائيًا، {cnt('user')} من إدخالك). بنود مش مربوطة بسابق: {orph.noPred.length}. {warn ? `علاقات معكوسة أو دائرية: ${warn} — راجعها تحت.` : 'مفيش علاقات معكوسة ولا دائرية.'} راجع الجدول بنفسك قبل ما تعتمده: الأرقام دي مبنية على قواعد تسلسل عامة مش على رسوماتك.
                <div className="boq-audit-act">
                    <button type="button" className="boq-btn is-primary" onClick={() => { setLkOpen(true); setPage('schedule'); window.setTimeout(() => document.getElementById('boq-relmgr')?.scrollIntoView({ block: 'start' }), 150); }}>راجع كل العلاقات</button>
                    <button type="button" className="boq-btn is-quiet" onClick={() => setRelReview(false)}>تمام</button>
                </div>
            </Callout>;
        })()}

        {cUser && cUser.uid === ADMIN_UID && <div className="boq-audit-act" style={{ marginTop: 8 }}>
            <button type="button" className="boq-btn" onClick={() => void proposeProdRates(project.items)}>اقترح معدلات إنتاجية للبنود اللي مالهاش معدل</button>
        </div>}
        {prodProps.length > 0 && cUser && cUser.uid === ADMIN_UID && <Callout title={`معدلات إنتاجية جديدة مقترحة (${prodProps.length})`} tone="info">
            البنود دي دخلت المشروع ومفيش معدلات مسجلة ليها في المكتبة. النظام قدّر معدل كل بند ودقق إنه منطقي لوحدته — راجع القايمة كاملة واعتمد اللي يتضاف للمكتبة (مفيش معدل بيتبنّى من غير اعتمادك):
            <ul className="boq-issues">{prodProps.map((pr, i) => (
                <li key={i} style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                    <span style={{ flex: 1, minWidth: 200 }}>«{pr.name.length > 70 ? pr.name.slice(0, 70) + '…' : pr.name}» — {pr.prod} {pr.unit}/يوم × {pr.crew} {pr.crew === 1 ? 'فريق' : 'فرق'}</span>
                    <button type="button" className="boq-linkbtn" onClick={() => adoptProdProp(pr)}>أضفها للمكتبة</button>
                    <button type="button" className="boq-linkbtn" onClick={() => setProdProps((cur) => cur.filter((x) => x !== pr))}>تجاهل</button>
                </li>
            ))}</ul>
            <div className="boq-audit-act">
                <button type="button" className="boq-btn is-primary" onClick={() => { prodProps.forEach((pr) => adoptProdProp(pr)); }}>اعتمد كل البنود</button>
                <button type="button" className="boq-btn is-quiet" onClick={() => setProdProps([])}>تجاهل الكل</button>
            </div>
        </Callout>}

        {page === 'schedule' && project.items.length > 0 && (relDefects.total > 0
            ? <Callout title={`العلاقات فيها عطل حقيقي (${relDefects.total})`} tone="danger">
                الحاجات دي بتمنع الجدول إنه يتحسب صح. زرار واحد بيصلّحها كلها، ولو مش عاجبك في «تراجع».
                <ul className="boq-issues">{relDefects.items.map((d, i) => <li key={i}>{d.text}</li>)}</ul>
                <div className="boq-audit-act">
                    <button type="button" className="boq-btn is-primary" onClick={repairRelations}>صلّح العلاقات</button>
                    <button type="button" className="boq-btn is-quiet" onClick={() => setLinkAudit(null)}>مش دلوقتي</button>
                </div>
            </Callout>
            : <p className="boq-note" role="status">العلاقات سليمة — مفيش دورة ولا رابط معكوس ولا رابط لبند مش موجود.</p>)}
        {page === 'schedule' && project.items.length > 0 && (() => {
            // تفاصيل «الربط ناقص» مطوية — بنود من غير سابق طبيعي في أي مقايسة، فمش تنبيه
            const orph = orphMemo;
            const succIds = new Set(orph.noSucc.map((x) => x.id));
            const both = orph.noPred.filter((it) => succIds.has(it.id));
            if (!orph.noPred.length && !orph.noSucc.length) return null;
            const names = Array.from(new Set(orph.noPred.concat(orph.noSucc))).slice(0, 5).map((it) => (it.code ? `${it.code} · ${it.name}` : it.name)).join('، ');
            return <details className="boq-details" id="boq-orphfold"><summary>{`تفاصيل الربط: ${arBand(orph.noPred.length + orph.noSucc.length - both.length)} من غير سابق أو لاحق`}</summary>
                <p className="boq-note">{orph.noPred.length ? `${arBand(orph.noPred.length)} من غير بند قبله` : ''}{orph.noPred.length && orph.noSucc.length ? ' و' : ''}{orph.noSucc.length ? `${arBand(orph.noSucc.length)} من غير بند بعده` : ''}{(orph.noPred.length || orph.noSucc.length) && names ? ` — زي: ${names}` : ''}.</p>
                <button type="button" className="boq-btn is-quiet" onClick={() => {
                    const r = enforceLogic(project);
                    if (r.added === 0 && r.removed === 0) { setToast('مفيش رابط منطقي اتعمل — راجع المراحل يدوياً.'); return; }
                    update(r.project);
                    setToast(`اتصلّحت العلاقات: اتعمل ${r.added} رابط جديد${r.removed ? ` واتشال ${r.removed} رابط مخالف للتسلسل` : ''}.`);
                }}>اربطهم تلقائي بالقواعد الهندسية</button>
            </details>;
        })()}

        {aiLinkDone ? <Callout title="الربط التلقائي خلص" tone="note">
            <div className="boq-aidone">خلصت بنجاح ✓</div>
            {aiLinkDone.links.length ? <>
                <b>العلاقات اللي اتعملت ({aiLinkDone.links.length}):</b>
                <ul className="boq-issues">{aiLinkDone.links.map((l, i) => <li key={i}>{l}</li>)}</ul>
            </> : <Paragraph>مفيش علاقات مقبولة اتقترحت للبنود المعلّقة — تقدر تربطها يدوي من «تعديل العلاقات» في صفحة الجدول.</Paragraph>}
            {aiLinkDone.rejected ? <Paragraph>اتجاهل {aiLinkDone.rejected} اقتراح مخالف لترتيب التنفيذ أو كان هيعمل حلقة مقفولة.</Paragraph> : null}
            <Paragraph>{aiLinkDone.left ? `فاضل ${aiLinkDone.left} نقطة في كارت المراجعة محتاجة عينك.` : 'كارت المراجعة بقى سليم، مفيش نقط فاضلة.'}</Paragraph>
            <button type="button" className="boq-btn is-quiet" onClick={() => setAiLinkDone(null)}>تمام</button>
        </Callout> : null}

        {project.whatIf && whatIfItem && <Callout title={`محاكاة تأخير: ${whatIfItem.name} +${arDay(project.whatIf.days)}`} tone={delta > 0 ? 'warning' : 'note'}>
            {delta > 0
                ? `التأخير مش هيتغطى بالسماحية: البنود اللي بعده في سلسلته الحرجة كلها بتتزحزح، والمشروع يتأخر ${delta} يوم، والنهاية تبقى ${fmtFull(dateFor(project.start, Math.max(0, schedule.total - 1), project.weekend))}.`
                : `التأخير اتمتص جوه سماحية البند (${whatIfItem.tf} يوم) والمشروع مش بيتأثر.`}
            {' '}
            <button type="button" className="boq-linkbtn" onClick={() => update({ ...project, whatIf: null })}>إلغاء المحاكاة</button>
        </Callout>}

        {!schedule.cycle && project.items.length >= 3 && schedule.total / project.items.length > ABSURD_DAYS_PER_ITEM && <Callout title="المدة الكلية مش منطقية" tone="danger">
            الجدول طالع <b>{durText(project, schedule)}</b> على {arBand(project.items.length)} — يعني حوالي <b>{Math.round(schedule.total / project.items.length)} يوم للبند</b>. ده عادة معناه معدل إنتاجية أو عدد أطقم أقل من الحقيقي. راجع عمودي «الإنتاجية» و«الأطقم» قبل ما تعتمد الجدول.
        </Callout>}
        {page === 'analysis' && (() => {
            // الدرجة والحالة أول حاجة العين تشوفها في التحليل — قبل أي بلوك تاني
            const q = scheduleQuality(schedule, project);
            const st = approvalState(q, 90);
            const pd = pendingDecisions(project);
            const ready = !st.hardBlock && pd.blocking === 0;
            const nWord = (n: number, one: string, two: string, few: string, many: string) => n === 1 ? one : n === 2 ? two : n <= 10 ? `${n} ${few}` : `${n} ${many}`;
            return <div className={`boq-scorecard${ready ? ' is-ready' : ' is-notready'}`} role="status" aria-label="الدرجة والحالة">
                <div className="boq-scorecard-g"><b>{project.items.length ? q.score.toFixed(1) : '—'}</b><span>من 100</span></div>
                <div className="boq-scorecard-s">
                    <strong>{!project.items.length ? 'مفيش بنود لسه' : st.hardBlock ? 'غير صالح للاعتماد' : pd.blocking > 0 ? 'مش جاهز للاعتماد' : 'جاهز للاعتماد'}</strong>
                    <span>{!project.items.length ? 'ابدأ من تاب البنود عشان الدرجة تتحسب'
                        : pd.blocking > 0 ? `${nWord(pd.blocking, 'قرار واحد مانع', 'قرارين مانعين', 'قرارات مانعة', 'قرار مانع')}${pd.suggested > 0 ? ` · و${nWord(pd.suggested, 'اقتراح واحد مش مانع', 'اقتراحين مش مانعين', 'اقتراحات مش مانعة', 'اقتراح مش مانع')}` : ''}`
                        : pd.suggested > 0 ? `${nWord(pd.suggested, 'اقتراح واحد', 'اقتراحين', 'اقتراحات', 'اقتراح')} في الطابور — مش مانعين` : 'مفيش قرارات معلّقة'}</span>
                </div>
            </div>;
        })()}
        {(project.rulesV ?? 0) < RULES_VERSION && !staleDismissed && !schedule.cycle && <Callout title="قواعد الجدولة اتجددت" tone="warning" more>
            المشروع ده محفوظ بإصدار محرك {project.rulesV ?? 0} والحالي {RULES_VERSION}، وأرقامه (المدة والنهاية) متثبتة زي ما اتحفظت ومش هتتغير لوحدها. المحرك الجديد فيه قواعد ترتيب هندسي محدّثة (زي: الردم بعد عزل الأساسات مش قبلها). حدّث الجدول عشان يتعاد اشتقاقه بالقواعد الجديدة. تنبيه: أي مدة كنت معدّلها بإيدك هتتصفّر.{' '}
            <button type="button" className="boq-linkbtn" onClick={() => setRulesAsk(true)}>حدّث الجدول بالقواعد الجديدة</button>{' '}
            <button type="button" className="boq-linkbtn" onClick={() => setStaleDismissed(true)}>بعدين</button>
        </Callout>}

        {dupAsk && createPortal(<div className="boq-modal-back" onClick={() => setDupAsk(null)}>
            <div className="boq-modal" role="dialog" aria-label="مشروع بنفس الاسم" onClick={(e) => e.stopPropagation()}>
                <div className="boq-modal-head"><h2>فيه مشروع بنفس الاسم</h2><button type="button" className="boq-x" aria-label="اقفل" onClick={() => setDupAsk(null)}>×</button></div>
                <p className="boq-p">عندك مشروع اسمه «{dupAsk.name}». تحب تحدّثه ببيانات الملف، ولا تفتح الملف كمشروع جديد وتسيب القديم زي ما هو؟</p>
                <p className="boq-note">التحديث بيستبدل جدول «{dupAsk.name}» باللي في الملف ({dupAsk.project.items.length} نشاط). لو مش متأكد، افتحه كنسخة جديدة الأول.</p>
                {dupAsk.cloud ? <p className="boq-note is-warn" role="alert">المشروع ده متزامن مع حسابك على السحابة: التحديث هيستبدل نسخة السحابة كمان، ومش هينفع ترجّع اللي كان قبل كده إلا من نسخة محفوظة. لو عايز تحتفظ بالأصل، افتح الملف كنسخة جديدة.</p> : null}
                <div className="boq-modal-acts">
                    <button type="button" className={`boq-btn${dupAsk.cloud ? '' : ' is-primary'}`} onClick={dupUpdate}>{dupAsk.cloud ? 'حدّث الموجود (هيغيّر نسخة السحابة)' : 'حدّث المشروع الموجود'}</button>
                    <button type="button" className={`boq-btn${dupAsk.cloud ? ' is-primary' : ''}`} onClick={dupCopy}>افتح كنسخة جديدة</button>
                    <button type="button" className="boq-btn is-quiet" onClick={() => setDupAsk(null)}>إلغاء</button>
                </div>
            </div>
        </div>, document.body)}
        {verAsk && createPortal(<div className="boq-modal-back" onClick={() => setVerAsk(null)}>
            <div className="boq-modal" role="dialog" aria-label="استرجاع نسخة من سجل النسخ" onClick={(e) => e.stopPropagation()}>
                <div className="boq-modal-head"><h2>استرجاع نسخة</h2><button type="button" className="boq-x" aria-label="اقفل" onClick={() => setVerAsk(null)}>×</button></div>
                <p className="boq-p">هترجع المشروع لنسخة <b>{verAsk.stamp}</b> ({arBand(verAsk.items)}). التعديلات اللي بعدها هتتشال — بس تقدر ترجعها بـ«تراجع».</p>
                <p className="boq-note">مفيش تراجع بعد قفل الصفحة، فلو النسخة الحالية مهمة اعمل «حفظ باسم (ملف)» الأول.</p>
                <div className="boq-modal-acts">
                    <button type="button" className="boq-btn is-danger" onClick={() => {
                        const found = restoreVersion(current.id, verAsk.at);
                        if (!found) { setVerAsk(null); setToast('النسخة دي مش موجودة'); return; }
                        update(found.project as Project);
                        setToast(`رجعت المشروع لنسخة ${verAsk.stamp}`);
                        setVerAsk(null);
                    }}>أيوه، استرجع</button>
                    <button type="button" className="boq-btn is-quiet" onClick={() => setVerAsk(null)}>إلغاء</button>
                </div>
            </div>
        </div>, document.body)}
        {askCfm && createPortal(<div className={`boq-modal-back${askCfm.blocking ? ' is-blocking' : ''}`} onClick={askCfm.blocking ? undefined : closeAsk}>
            <div className={`boq-modal is-ask${askCfm.blocking ? ' is-blocking' : ''}`} role="dialog" aria-modal="true" aria-label={askCfm.title} onClick={(e) => e.stopPropagation()}>
                <div className="boq-modal-head"><h2>{askCfm.title}</h2>{askCfm.blocking ? null : <button type="button" className="boq-x" aria-label="اقفل" onClick={closeAsk}>×</button>}</div>
                <p className="boq-p">{askCfm.body}</p>
                <div className="boq-modal-acts">
                    {askCfm.blocking ? (
                        <>
                            <button type="button" className="boq-btn" onClick={() => { const run = askCfm.yes; setAskCfm(null); run(); }}>{askCfm.label}</button>
                            <button type="button" className="boq-btn" onClick={closeAsk}>{askCfm.cancelLabel || 'إلغاء'}</button>
                        </>
                    ) : (
                        <>
                            <button type="button" className={askCfm.danger ? 'boq-btn is-danger' : 'boq-btn is-primary'} onClick={() => { const run = askCfm.yes; setAskCfm(null); run(); }}>{askCfm.label}</button>
                            <button type="button" className="boq-btn is-quiet" onClick={closeAsk}>{askCfm.cancelLabel || 'إلغاء'}</button>
                        </>
                    )}
                </div>
            </div>
        </div>, document.body)}
        {rulesAsk && createPortal(<div className="boq-modal-back" onClick={() => setRulesAsk(false)}>
            <div className="boq-modal" role="dialog" aria-label="تحديث الجدول بالقواعد الجديدة" onClick={(e) => e.stopPropagation()}>
                <div className="boq-modal-head"><h2>تحديث الجدول بالقواعد الجديدة</h2><button type="button" className="boq-x" aria-label="اقفل" onClick={() => setRulesAsk(false)}>×</button></div>
                <p className="boq-p">هيتعاد اشتقاق مدد كل البنود بقواعد الترتيب الهندسي الجديدة (زي: الردم بعد عزل الأساسات مش قبلها).</p>
                {manualDurs > 0
                    ? <p className="boq-note">عندك <b>{manualDurs}</b> مدة معدّلة بإيدك هتتصفّر وترجع للتقدير التلقائي.</p>
                    : <p className="boq-note">مفيش مدد معدّلة بإيدك، فمش هيضيع أي شغل.</p>}
                <p className="boq-note">قبل التحديث بيتعمل نسخة احتياطية على الجهاز ونسخة في «سجل نسخ المشروع»، وتقدر ترجع للنسخة القديمة في أي وقت.</p>
                <div className="boq-modal-acts">
                    <button type="button" className="boq-btn is-primary" onClick={applyRulesUpdate}>حدّث واعمل نسخة احتياطية</button>
                    <button type="button" className="boq-btn is-quiet" onClick={() => setRulesAsk(false)}>بعدين</button>
                </div>
            </div>
        </div>, document.body)}

        {cOpenRow && createPortal(<div className="boq-busy-bar" role="status" aria-live="polite">
            <span className="boq-busy-dot" />بنجيب المشروع من السحابة… استنى شوية (على شبكة بطيئة ممكن ياخد لحد نص دقيقة)
        </div>, document.body)}

        {cloudDeleteDialog}
        {bulkDialog}
        {unpinDialog}
        {deleteAskDialog}

        {/* الحلقة بقت جزء من إجراء الإصلاح الواحد فوق — مش تنبيه تاني */}

        {heavyProj && !schedReady && <div className="boq-note" role="status" style={{ padding: '16px', border: '1px dashed var(--line, #cbd5e1)', borderRadius: 12, margin: '8px 0' }}>
            <p style={{ margin: '0 0 12px', fontWeight: 700 }}>{cachedSched
                ? `المشروع كبير (${arBand(project.items.length)}): الأرقام المعروضة من آخر حساب بتاريخ ${fmtFull(parseISO((schedCache ? schedCache.at : new Date().toISOString()).slice(0, 10)))}. اضغط «احسب الجدول» لتحديثها.`
                : `المشروع كبير (${arBand(project.items.length)}): الجدول الزمني لسه ماتحسبش، والصفحة والتبويبات شغالة عادي. اضغط «احسب الجدول» — أو افتح أي تبويب محتاج أرقام وهو هيحسب لوحده.`}</p>
            <button type="button" className="boq-btn is-primary" disabled={schedAsk} onClick={() => setSchedAsk(true)}>{schedAsk ? 'بنحسب الجدول الزمني…' : 'احسب الجدول'}</button>
        </div>}

        {/* «الربط ناقص» بقى سطر تفصيلي جوّه إجراء العلاقات الواحد — مش كارت تنبيه */}

        {page === 'schedule' && <section className="boq-sec" id="boq-deadline">

            {project.deadline && schedule.items.length > 0 && (() => {
                const diff = Math.round((end.getTime() - parseISO(project.deadline).getTime()) / 86400000);
                return <Callout title={diff > 0 ? `الجدول بيتأخر بـ ${arDay(diff)} عن ميعاد التسليم` : 'الجدول داخل ميعاد التسليم'} tone={diff > 0 ? 'warning' : 'note'}>
                    نهاية الجدول {fmtFull(end)} وميعاد التسليم {fmtFull(parseISO(project.deadline))}{diff > 0 ? '. جرّب تزوّد الأطقم في بنود المسار الحرج أو تعدّل العلاقات.' : `، وفاضل ${-diff} يوم سماحية.`}
                </Callout>;
            })()}
            {project.deadline && schedule.items.length > 0 && <details className="boq-mobacc" open={winW >= 700}>
                <summary className="boq-mobacc-sum">خطط الضغط على المسار الحرج (أطقم / مدد / توازي) — اضغط تشوفها</summary>
                <Deadline project={project} onApply={(next) => update(next)} compact end={end.toISOString().slice(0, 10)} />
            </details>}
        </section>}

        {page === 'schedule' && importDiff.length > 0 && <Callout title={`الجدول بعد الحساب مختلف عن الملف في ${arBand(importDiff.length)}`} tone="warning">
            الأرقام دي محسوبة من التطبيق بعد إعادة حساب CPM، ومش مطابقة لتواريخ الملف اللي استوردته. لو الملف هو المرجع، رجّع أرقامه.
            <div className="boq-tools">
                <button type="button" className="boq-btn" onClick={() => setImportDiffOpen(!importDiffOpen)}>{importDiffOpen ? 'اقفل الفروق' : 'شوف الفروق'}</button>
                <button type="button" className="boq-btn is-primary" onClick={() => {
                    askThen({ title: 'رجّع أرقام الملف', body: `هيترجع ${arBand(importDiff.length)} لتواريخ الملف بدل تواريخ الحساب، والجدول هيتغير.`, label: 'أيوه، رجّع', danger: true, yes: () => {
                    const back = project;
                    update({ ...project, items: project.items.map((it) => { const d = importDiff.find((x) => x.id === it.id); return d ? { ...it, pin: Math.max(0, workIndexFor(project.start, d.fileStart, project.weekend)) } : it; }) });
                    setToast(`اترجعت تواريخ الملف في ${arBand(importDiff.length)}.`);
                    setUndo(() => () => { projectRef.current = back; update(back); setToast('رجّعنا الجدول زي ما كان قبل «رجّع أرقام الملف».'); });
                    } });
                    return;
                }}>رجّع أرقام الملف</button>
            </div>
            {importDiffOpen ? <div className="boq-table-wrap"><table className="boq-table is-cash">
                <thead><tr><th>البند</th><th>من الملف</th><th>بعد الحساب</th></tr></thead>
                <tbody>{importDiff.slice(0, importDiffLimit).map((d) => <tr key={d.id}><td className="is-month is-wrap2">{d.code ? d.code + ' · ' : ''}{d.name}</td><td dir="ltr">{d.fileStart}{d.fileEnd ? ` → ${d.fileEnd}` : ''}</td><td dir="ltr">{d.calcStart} → {d.calcEnd}</td></tr>)}</tbody>
            </table>{importDiff.length > importDiffLimit ? <div className="boq-tools" style={{ marginTop: 8 }}><button type="button" className="boq-btn" onClick={() => setImportDiffLimit(importDiffLimit + 50)}>عرض المزيد ({importDiff.length - importDiffLimit} فاضل)</button></div> : null}</div> : null}
        </Callout>}
        {page === 'schedule' && <section className="boq-sec" id="boq-s1">
        {/* جانت أول: سطر ملخص مضغوط بدل 4 كروت KPI — نفس الأرقام في شيبس، والشارت يبدأ على طول */}
        <div className="boq-gsum" role="status">
            <span className="boq-gsum-chip is-ok">{schedule.cycle ? 'فيه حلقة دائرية — صلّحها' : (an.late > 0 ? `${an.late} بند متأخر` : 'في الموعد')}</span>
            <span className="boq-gsum-chip">الانتهاء المتوقع <b>{schedule.cycle || !project.items.length ? '—' : fmtDate(end)}</b></span>
            <span className="boq-gsum-chip">المدة <b>{schedule.cycle ? '—' : `${durSplit(project, schedule).work} يوم عمل`}</b></span>
            <span className="boq-gsum-chip">حرجة <b>{schedule.cycle ? '—' : baseline.criticalIds.length}</b></span>
            {endDriver && !schedule.cycle ? <span className="boq-gsum-chip">النهاية من <b>{endDriver.code || endDriver.name.slice(0, 12)}</b></span> : null}
            {endDriver && !schedule.cycle ? <button type="button" className="boq-gsum-chip is-btn" onClick={() => pick(endDriver.id)}>افتح البند</button> : null}
            <span className="boq-gsum-chip">تقويم <b>{project.weekend && project.weekend.length ? 7 - project.weekend.length : 7} أيام</b></span>
            {holDeduct.hit.length ? <span className="boq-gsum-chip">عطل <b>{holDeduct.hit.length}</b></span> : null}
            {hasPrices && priceSplit.mixed ? <span className="boq-gsum-chip">سعر <b>مختلط</b></span> : null}
        </div>
        <Group label="الجدول الزمني" heading>
            {/* الشارع البسيط: 4 أيقونات بس زي المرجع — الباقي في «خيارات متقدمة» تحت الشارت */}
            <div className="boq-gstreet" role="toolbar" aria-label="أدوات الجدول">
                <button type="button" className="boq-gstreet-btn" aria-label="تصدير" title="تصدير" onClick={() => setExportOpen(true)}><span aria-hidden="true">⤓</span><em>تصدير</em></button>
                <button type="button" className="boq-gstreet-btn" aria-label="تصغير" title="تصغير المقياس" onClick={() => document.querySelector<HTMLButtonElement>('.boq-gvzoom button[aria-label="تصغير المقياس"]')?.click()}><span aria-hidden="true">−</span><em>تصغير</em></button>
                <button type="button" className="boq-gstreet-btn" aria-label="الشاشة" title="ملء الشاشة" onClick={() => document.querySelector<HTMLButtonElement>('.boq-gtools button[aria-label="ملء الشاشة"]')?.click()}><span aria-hidden="true">⛶</span><em>الشاشة</em></button>
                <button type="button" className="boq-gstreet-btn" aria-label="تحميل" title="تحميل / طباعة" onClick={() => window.print()}><span aria-hidden="true">⤒</span><em>تحميل</em></button>
            </div>
            <details className="boq-gadv-app">
                <summary>خيارات العرض (جانت / شبكة AON / مقياس الزمن)</summary>
                <div className="boq-pills">
                    <button type="button" className={`boq-pill${view === 'gantt' ? ' is-on' : ''}`} onClick={() => setView('gantt')}>جانت</button>
                    <button type="button" className={`boq-pill${view === 'net' ? ' is-on' : ''}`} onClick={() => setView('net')}>شبكة AON</button>
                </div>
                {view === 'gantt' && <div className="boq-pills" role="group" aria-label="مقياس العرض">
                    <button type="button" className={`boq-pill${zoom === 'fit' ? ' is-on' : ''}`} onClick={() => setZoom('fit')}>ملاءمة</button>
                    <button type="button" className={`boq-pill${zoom === 'day' ? ' is-on' : ''}`} onClick={() => setZoom('day')}>يوم</button>
                    <button type="button" className={`boq-pill${zoom === 'week' ? ' is-on' : ''}`} onClick={() => setZoom('week')}>أسبوع</button>
                    <button type="button" className={`boq-pill${zoom === 'month' ? ' is-on' : ''}`} onClick={() => setZoom('month')}>شهر</button>
                    <button type="button" className={`boq-pill${zoom === 'quarter' ? ' is-on' : ''}`} onClick={() => setZoom('quarter')}>ربع سنة</button>
                </div>}
            </details>
            {winW >= 700 ? (() => {
                // مصدر واحد للعدّ: نفس دالة طابور المراجعة — البيانات المخزّنة، مش الجدول المحسوب
                const pend = pendingDecisions(project);
                const sugg = pend.suggested;
                const noPred = pend.blocking;
                const n = pend.blocking;
                if (!n) return null;
                return <div className="boq-sugbar" role="status">
                                        <span><b>فاضل {n} قرار</b><span className="boq-sugbar-d"> قبل ما الجدول يبقى جاهز للاعتماد{sugg ? ` — و${arRel(sugg)} مقترحة مستني قرارك` : ''}</span></span>
                    <button type="button" className="boq-btn is-primary" onClick={() => { setReviewOpen(true); window.setTimeout(() => document.querySelector('.review-panel')?.scrollIntoView({ block: 'start' }), 60); }}>ابدأ القرارات</button>
                </div>;
            })() : null}
            <div className="boq-linkbar">
                <button type="button" className={`boq-btn${linkMode ? ' is-primary' : ''}`} onClick={() => { setLinkMode(!linkMode); setSel([]); setLkMsg(''); setOpenId(null); }}>{linkMode ? '✓ تعديل العلاقات مفعّل (اضغط للإيقاف)' : 'تعديل العلاقات'}</button>
                <button type="button" className="boq-btn is-quiet" aria-expanded={reviewOpen} onClick={() => setReviewOpen(!reviewOpen)}>مراجعة العلاقات</button>
                {linkMode && <>
                    <span className="boq-lk-sel" data-off={sel.length ? undefined : "1"}>
                        <select value={lkType} disabled={!sel.length} title={LINK_LABEL[lkType]} onChange={(e) => setLkType(e.target.value as LinkType)} aria-label="نوع العلاقة">{(['FS', 'SS', 'FF', 'SF'] as LinkType[]).map((t) => <option key={t} value={t}>{t}</option>)}</select>
                        <label className="boq-lag">فارق <DNum className="boq-input boq-mini" min={-3650} max={3650} value={lkLag} onCommit={(n) => setLkLag(n)} aria-label="فارق أيام" /> يوم</label><SugBtn get={() => ({ value: 0, basis: 'علاقة نهاية ← بداية عادية من غير فاصل. استخدم فاصل بس لمعالجة الخرسانة (7 أيام) أو انتظار توريد' })} apply={(v) => setLkLag(v)} />
                        <span className="boq-lk-count" role="status">{sel.length ? `عدد البنود المختارة: ${sel.length}` : 'مفيش بند مختار — اضغط على بند في الجدول'}</span>
                        {sel.length === 2 ? (() => {
                            const o = orderedSel();
                            const from = pairSwap ? o[1] : o[0];
                            const to = pairSwap ? o[0] : o[1];
                            return <span className="boq-lk-pair">
                                <span className="boq-lk-dir">السابق: <b>{lkTag(from)}</b> ← اللاحق: <b>{lkTag(to)}</b></span>
                                <button type="button" className="boq-btn is-quiet" onClick={() => setPairSwap((v) => !v)}>اعكس الاتجاه</button>
                                <button type="button" className="boq-btn is-primary" onClick={() => addLinks([[from, to]], lkType, lkLag, { allowFlip: false })}>اربط بالاتجاه ده</button>
                            </span>;
                        })() : null}
                        {sel.length > 2 ? <>
                            <button type="button" className="boq-btn" onClick={() => { const o = orderedSel(); addLinks(o.slice(1).map((id, i) => [o[i], id] as [string, string]), lkType, lkLag, { allowFlip: false }); }}>اربطهم بالترتيب (سلسلة)</button>
                            <button type="button" className="boq-btn" onClick={() => { const o = orderedSel(); addLinks(o.slice(1).map((id) => [o[0], id] as [string, string]), lkType, lkLag, { allowFlip: false }); }}>الأول سابق للباقي</button>
                            <button type="button" className="boq-btn" onClick={() => { const o = orderedSel(); addLinks(o.slice(0, -1).map((id) => [id, o[o.length - 1]] as [string, string]), lkType, lkLag, { allowFlip: false }); }}>الأخير بعد الباقي</button>
                        </> : null}
                        <details className="boq-linkedit">
                            <summary>تعديل العلاقات الموجودة — النوع والفارق ({(project.items as { preds?: unknown[] }[]).reduce((n, it) => n + ((it.preds || []).length), 0)} رابط)</summary>
                            <div className="boq-linkedit-list">
                                {project.items.flatMap((succ) => (succ.preds || []).map((p) => {
                                    const pred = byId.get(p.id);
                                    const tag = (x?: { code?: string; name?: string }) => (x?.code || (x?.name || '').slice(0, 16) || '?');
                                    return <div key={`${p.id}>${succ.id}`} className="boq-linkedit-row">
                                        <button type="button" className="boq-linkedit-pair boq-deptag-btn" onClick={() => setDepSheet({ title: 'العلاقة كاملة', rows: [{ name: pred?.name || p.id, meta: 'سابق' }, { name: succ.name, meta: 'لاحق' }] })}>{tag(pred)} → {tag(succ)}{automaticLinkNote(p) ? <small className="boq-muted boq-rel-reason">{automaticLinkNote(p)}</small> : null}</button>
                                        <span className="boq-linkedit-src" data-l="المصدر">{linkSourceLabel(p)}<span className="boq-lksrc-st"> · {linkStatusLabel(p)}</span></span>
                                        <select value={p.type} title={LINK_LABEL[p.type]} aria-label={`نوع العلاقة ${tag(pred)} → ${tag(succ)}`} onChange={(e) => editLink(succ.id, p.id, { type: e.target.value as LinkType })}>{(['FS', 'SS', 'FF', 'SF'] as LinkType[]).map((t) => <option key={t} value={t}>{t}</option>)}</select>
                                        <label className="boq-lag">فارق <DNum className="boq-input boq-mini" min={-3650} max={3650} value={p.lag || 0} onCommit={(n) => editLink(succ.id, p.id, { lag: n })} aria-label="فارق أيام" /> يوم</label>
                                        <button type="button" className="boq-btn is-quiet" onClick={() => reverseLink(succ.id, p.id)} title="يقلب الاتجاه: اللاحق يبقى سابق، ولو ده بيعمل حلقة بنرفض ونقول السبب">↔ اعكس</button>
                                        <button type="button" className="boq-btn is-quiet" onClick={() => deleteLink(succ.id, p.id)}>امسح الرابط</button>
                                    </div>;
                                })).slice(0, 80)}
                            </div>
                        </details>
                        <button type="button" className="boq-btn is-quiet" disabled={sel.length < 2} onClick={clearSelLinks}>افصل العلاقات المحددة</button>
                        <button type="button" className="boq-btn is-quiet" disabled={!sel.length} onClick={() => setSel([])}>إلغاء التحديد</button>
                    </span>
                    <span className="boq-lk-danger">
                        <span className="boq-lk-danger-t">{clearAllAsk ? 'متأكد؟ ده هيفصل كل روابط المشروع' : 'مسح روابط المشروع كلها'}</span>
                        <button type="button" className={`boq-btn${clearAllAsk ? ' is-danger' : ' is-quiet'}`} onClick={clearAllLinks}>{clearAllAsk ? 'أيوه، افصل الكل' : 'افصل كل روابط المشروع'}</button>
                        {clearAllAsk ? <button type="button" className="boq-btn is-quiet" onClick={() => { setClearAllAsk(false); setLkMsg(''); }}>إلغاء</button> : null}
                    </span>
                </>}
                {linkBak && <button type="button" className="boq-btn is-quiet" onClick={restoreLinkBak}>رجّع الروابط اللي اتفصلت ({arRel(linkBak.n)})</button>}
                {lkMsg && <p className={`boq-export-msg ${lkErr ? 'is-err' : 'is-ok'}`} role={lkErr ? 'alert' : 'status'}>{lkMsg}</p>}
            </div>

            {reviewOpen && <Callout title="مراجعة العلاقات المقترحة" tone="note">
                <ReviewPanel project={project} onChange={update} initialAudit={autoAudit} startClipped={startClipped} />
            </Callout>}
            {pinnedItems.length > 0 && <div className="boq-pinbar" role="status">
                <span>مثبّت: {pinsAr(pinnedItems.length)} — بتبدأ في يوم محدد ومش بتتحرك مع الجدول.</span>
                <button type="button" className="boq-btn" onClick={() => setUnpinAsk(true)}>شوفهم وشيل التثبيت</button>
            </div>}
            {winW < 768 && view !== 'net'
                ? <GanttMobile schedule={ganttSchedule} project={project} view={ganttView} todayIndex={todayIndex} linkMode={linkMode} selected={sel} onToggle={toggleSel} onView={setView}
                    onMilestone={(id) => update({ ...project, items: project.items.map((item) => (item.id === id ? { ...item, milestone: !item.milestone } : item)) })}
                    onLink={(from, to, type) => addLinks([[from, to]], type || lkType, lkLag, { allowFlip: false })}
                    onEditLink={(to, from, patch) => editLink(to, from, patch)}
                    onDeleteLink={(to, from) => deleteLink(to, from)}
                    onSave={() => { setSaving(true); try { saveNow(); setToast('اتحفظت الخطة'); } finally { window.setTimeout(() => setSaving(false), 400); } }}
                    onRecompute={() => { setSchedAsk(true); setToast('بنجدول المشروع من جديد…'); }}
                    onAnalysis={() => setPage('analysis')}
                    saving={saving} />
                : view === 'gantt'
                ? (schedule.items.length > GANTT_MAX_ROWS && !ganttAll
                    ? <div className="boq-note" role="status" style={{ padding: '20px 16px', border: '1px dashed var(--line, #cbd5e1)', borderRadius: 12, margin: '8px 0' }}>
                        <p style={{ margin: '0 0 12px', fontWeight: 700 }}>المشروع كبير ({schedule.itemCount || schedule.items.length} بند): مش بنرسم الجانت تلقائيًا عشان الصفحة والتبويبات تفضل سريعة. البنود كلها موجودة في جدول البنود وفي التصدير.</p>
                        <button type="button" className="boq-btn" disabled={ganttBusy} onClick={() => { if (ganttBusy) return; setGanttBusy(true); window.setTimeout(() => { setGanttAll(true); window.setTimeout(() => setGanttBusy(false), 600); }, 60); }}>{ganttBusy ? `بترسم الجانت… (${arBand(schedule.items.length)})` : 'ارسم الكل (بطيء)'}</button>
                    </div>
                    : <GanttLazy><Gantt
                    linkMode={linkMode}
                    selected={sel}
                    onToggle={toggleSel}
                    onLink={(from, to, type) => addLinks([[from, to]], type || lkType, lkLag, { allowFlip: false })}
                    onEditLink={(to, from, patch) => editLink(to, from, patch)}
                    onDeleteLink={(to, from) => deleteLink(to, from)}
                    onFreezeBaseline={() => { update({ ...project, baselinePlan: freezeBaseline(schedule) }); setToast('اتثبت خط الأساس — أي تغيير بعد كده هيتقارن بيه'); }}
                    onSave={() => { setSaving(true); try { saveNow(); setToast('اتحفظت الخطة'); } finally { window.setTimeout(() => setSaving(false), 400); } }}
                    onRecompute={() => { setSchedAsk(true); setToast('بنجدول المشروع من جديد…'); }}
                    onAnalysis={() => setPage('analysis')}
                    saving={saving}
                    schedule={ganttSchedule}
                    project={project}
                    view={ganttView}
                    openId={openId}
                    zoom={zoom}
                    fit={zoom === 'fit'}
                    todayIndex={todayIndex}
                    onPick={pick}
                    onPin={(id, pin) => {
                        const day = viewToPin(pin);
                        update({ ...project, items: project.items.map((item) => (item.id === id ? { ...item, pin: day } : item)) });
                        setToast(day > 0 ? `البند اتثبّت على يوم ${day + 1} — شيل التثبيت` : 'شيلنا التثبيت عن البند.');
                    }}
                    onDuration={(id, days) => update({ ...project, items: project.items.map((item) => (item.id === id ? { ...item, manual: days } : item)) })}
                    onStretch={(id, _es, days) => update({ ...project, items: project.items.map((item) => (item.id === id ? { ...item, manual: days } : item)) })}
                    onMilestone={(id) => update({ ...project, items: project.items.map((item) => (item.id === id ? { ...item, milestone: !item.milestone } : item)) })}
                /></GanttLazy>)
                : <Network schedule={schedule} project={project} openId={openId} onPick={pick} linkMode={linkMode} selected={sel} onToggle={toggleSel} onLink={(from, to) => addLinks([[from, to]], lkType, lkLag, { allowFlip: false })} />}
            {openId && byId.get(openId) ? <LinkPanel key={openId} item={byId.get(openId) as Computed} project={project} stages={new Map(schedule.items.map((x) => [x.id, x.stage] as [string, number]))} onProject={update} onClose={() => setOpenId(null)} /> : null}
        </Group>
        </section>}

        {page === 'schedule' && project.items.length > 0 && <section className="boq-sec" id="boq-prop">
        <Group label="بدايل للجدول (الأسرع / المتوازن / الأمان)" heading>
            {/* على الموبايل البدائل بتاخد أكتر من شاشة قبل الجدول — بتتقفل في سطر واحد والجدول يطلع فوق */}
            <details className="boq-mobacc" open={winW >= 700}>
            <summary className="boq-mobacc-sum">بدايل الجدول (أسرع / متوازن / أمان) — اضغط تشوفها</summary>
            <Proposals
                project={project}
                base={propBase && propBase.id === current.id ? propBase.base : null}
                appliedKey={propBase && propBase.id === current.id ? propBase.key : null}
                baseReady={propBaseReady}
                onApply={(key, next) => { const baseProject = propBase && propBase.id === current.id ? propBase.base : project; setPropBase({ id: current.id, base: baseProject, key }); try { localStorage.setItem('boq.propbase.v1', JSON.stringify({ id: current.id, base: baseProject, key })); } catch { /* التخزين المحلي ممكن يكون مقفول */ } const fixed = enforceLogic(next); update({ ...fixed.project, baseRef: { key, base: { ...baseProject, baseRef: null } } }, true); setLinkAudit(auditLinks(fixed.project)); setImportNote(fixed.added || fixed.removed ? `طبّقنا البديل وراجعنا العلاقات تلقائيًا: اتعمل ${fixed.added} رابط واتشال ${fixed.removed} مخالف للقواعد.` : 'طبّقنا البديل وراجعنا العلاقات تلقائيًا: كلها سليمة.'); }}
                onReset={() => { const baseProject = propBase && propBase.id === current.id ? propBase.base : project; setPropBase({ id: current.id, base: baseProject, key: null }); try { localStorage.setItem('boq.propbase.v1', JSON.stringify({ id: current.id, base: baseProject, key: null })); } catch { /* التخزين المحلي ممكن يكون مقفول */ } update({ ...baseProject, baseRef: null }, true); }}
                onConvert={(next) => { setPropBase((prev) => (prev ? { ...prev, key: null } : prev)); try { localStorage.setItem('boq.propbase.v1', JSON.stringify({ id: current.id, base: project, key: null })); } catch { /* التخزين المحلي ممكن يكون مقفول */ } update(next, true); setImportNote('الملف كان مثبت المدد، فبقيت المدد محسوبة من الكمية والإنتاجية والأطقم. راجع النهاية والمسار الحرج.'); }}
            />
        </details>
        </Group>
        </section>}

        {page === 'schedule' && project.items.length > 0 && <section className="boq-sec" id="boq-s2">
        <Group label="لو حصل تأخير في بند" heading>
            <Paragraph>اختار البند وقول هيتأخر كام يوم، وهنقولك التأخير ده هيتبلع في السماحية ولا هيأخّر نهاية المشروع.</Paragraph>
            <div className="boq-tools">
                <ItemPick items={schedule.items} value={wiId || (schedule.items[0] ? schedule.items[0].id : '')} onChange={setWiId} label="النشاط" placeholder="ابحث بالاسم أو الكود أو القسم…" />
                <DNum className="boq-input is-short" min={1} max={3650} value={wiDays} onCommit={(n) => setWiDays(Math.round(n))} aria-label="التأخير بالأيام" /><SugBtn get={() => ({ value: 7, basis: 'أسبوع تأخير هو أقل رقم بيبان أثره في جداول المباني. جرّب 14 و30 كمان' })} apply={(v) => setWiDays(v)} />
                <button type="button" className="boq-btn is-primary" disabled={!schedule.items.length} onClick={() => update({ ...project, whatIf: { id: wiId || schedule.items[0].id, days: wiDays } })}>احسب التأثير</button>
                {project.whatIf ? <button type="button" className="boq-btn is-quiet" onClick={() => update({ ...project, whatIf: null })}>إلغاء المحاكاة</button> : null}
            </div>
            {project.whatIf && whatIfItem
                ? <p className="boq-note">{delta > 0
                    ? `«${whatIfItem.name}» +${project.whatIf.days} يوم: مش هيتغطى بالسماحية، والمشروع يتأخر ${delta} يوم — المدة بقت ${arDay(simulated ? simulated.total : baseline.total)} عمل بدل ${arDay(baseline.total)}.`
                    : `«${whatIfItem.name}» +${project.whatIf.days} يوم: اتمتص جوه السماحية (${whatIfItem.tf} يوم) والمشروع مش بيتأثر.`}</p>
                : <span className="boq-muted">النتيجة بتظهر هنا وفوق الجدول.</span>}
        </Group>
        </section>}

        {/* «الربط ناقص» بقى سطر تفصيلي جوّه إجراء العلاقات الواحد */}

        {page === 'schedule' && <section className="boq-sec">
        {(() => {
            const nm = (id: string) => { const it = project.items.find((x) => x.id === id); return it ? `${it.code ? it.code + ' · ' : ''}${it.name}` : '؟'; };
            const relView = typeof relViewRaw === 'string' ? relViewRaw : 'items';
            const applyItems = (next: Item[]) => update({ ...project, whatIf: null, items: next });
            // بعد أي تعديل: مين البنود اللي اتأثرت؟ (اتغير مسارها، أو بقى مش مربوط بسابق، أو اتكسر تسلسلها)
            const relSave = (next: Item[], editedIds: string[], detect: boolean) => {
                applyItems(next);
                setRelEdit(null);
                if (!detect) return;
                // المتأثرون: اللي اتشال منه سابق في التعديل ده، أو بقى مش مربوط بسابق، أو اتكسر تسلسله (حلقة/معكوس/بداية من يوم صفر)
                const beforeSet = new Set(project.items.reduce((all: string[], x) => all.concat(x.preds.map((p) => `${p.id}>${x.id}`)), []));
                const hit = new Set<string>();
                next.forEach((x) => { if (x.preds.some((p) => !beforeSet.has(`${p.id}>${x.id}`))) hit.add(x.id); });
                next.forEach((x, i) => { if (i > 0 && !x.preds.some((p) => next.some((y) => y.id === p.id))) hit.add(x.id); });
                auditLinks({ ...project, whatIf: null, items: next }).forEach((v) => { if (v.kind !== 'unclassified') (v.ids || []).forEach((id) => hit.add(id)); });
                const ids = Array.from(hit).filter((id) => editedIds.indexOf(id) === -1);
                if (ids.length) setAffected(ids); else setRelNote('تم التعديل — مفيش بند تاني اتأثر، والجدول اتحدث.');
            };
            // مسار النظام: يقترح روابط للبنود المتأثرة ويسيبها في مراجعة العلاقات للاعتماد
            const relAi = async (ids: string[]) => {
                setRelAiBusy(true); setRelNote('');
                if (!(await ensureAiConsent())) { setRelAiBusy(false); setRelNote(AI_NO_CONSENT_MSG); return; }
                try {
                    const audit = await aiAuditRelations({ items: project.items });
                    const targets = audit.missing.filter((m) => ids.indexOf(m.to) !== -1);
                    if (!targets.length) setRelNote('النظام مش لاقي روابط ناقصة للبنود دي — الأفضل تربطهم يدوي.');
                    else {
                        const next = project.items.map((it) => {
                            const mine = targets.filter((m) => m.to === it.id && !it.preds.some((p) => p.id === m.from));
                            if (!mine.length) return it;
                            return { ...it, preds: it.preds.concat(mine.map((m) => ({ id: m.from, type: 'FS' as LinkType, lag: 0, src: 'ai' as const, reason: `اقتراح مدقق النظام: ${m.why}`, conf: 'med' as const, status: 'proposed' as const }))) };
                        });
                        applyItems(next);
                        setRelNote(`${targets.length} اقتراح علاقة جاهز في «مراجعة العلاقات» تحت — راجعهم واعتمد أو ارفض.`);
                    }
                } catch (e) {
                    const code = e instanceof Error ? e.message : '';
                    setRelNote(code === 'busy' ? 'خدمة التقدير مضغوطة دلوقتي — استنى دقيقة وجرب تاني، أو اربط يدوي.' : 'النظام مش متاح دلوقتي — اربط يدوي أضمن.');
                }
                setRelAiBusy(false);
                setAffected(null);
            };
            const rows: { from: string; to: string; type: LinkType; lag: number; src?: Pred['src']; reason?: string; ruleRef?: string }[] = [];
            project.items.forEach((it) => it.preds.forEach((p) => { if (project.items.some((x) => x.id === p.id)) rows.push({ from: p.id, to: it.id, type: p.type, lag: p.lag, src: p.src, reason: p.reason, ruleRef: p.ruleRef }); }));
            const q = lkFilter.trim();
            const shown = rows.filter((r) => (sel.length ? sel.includes(r.from) || sel.includes(r.to) : true) && (!q || nm(r.from).includes(q) || nm(r.to).includes(q)));
            const order = (() => {
                const lkSort = typeof lkSortRaw === 'string' ? lkSortRaw : 'seq';
                if (lkSort !== 'es' && lkSort !== 'ef') return shown;
                const at = new Map(schedule.items.map((x) => [x.id, x] as [string, Computed]));
                const seq = new Map(project.items.map((x, i) => [x.id, i] as [string, number]));
                const key = (id: string) => { const c = at.get(id); return c ? (lkSort === 'es' ? c.es : c.ef) : 0; };
                return shown.slice().sort((a, b) => (key(a.to) - key(b.to)) || (key(a.from) - key(b.from)) || ((seq.get(a.to) || 0) - (seq.get(b.to) || 0)));
            })();
            const relCap = 800;
            const shownRows = order.slice(0, relCap);
            const itemsList = project.items.filter((it) => !q || nm(it.id).includes(q));
            return <>
        <Group label="مدير العلاقات" heading>
            <details className="boq-details" id="boq-relmgr" open={!!sel.length || !!lkFilter || lkOpen} onToggle={(e) => setLkOpen((e.currentTarget as HTMLDetailsElement).open)}><summary>اعرض كل العلاقات وعدّلها (النوع والفارق والعكس والمسح)</summary>
            <Paragraph>كل العلاقات في مكان واحد. اعرض بالبنود (البند + سوابقه + لواحقه + زرار تعديل بوب-أب للبند ده بس)، أو اعرض بالعلاقات (سطر لكل علاقة). أي تعديل بيقولك على طول مين البنود التانية اللي اتأثرت ويسألك تربطهم تلقائيًا ولا يدوي.</Paragraph>
            <input className="boq-input" placeholder="ابحث باسم بند…" value={lkFilter} onChange={(e) => setLkFilter(e.target.value)} />
            <div className="boq-tools" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap', marginTop: 8 }}>
                <select className="boq-input" style={{ width: 'auto' }} value={typeof lkSortRaw === 'string' ? lkSortRaw : 'seq'} onChange={(e) => setLkSort(e.target.value)} aria-label="ترتيب العلاقات في مدير العلاقات" title="ترتيب صفوف العلاقات">
                    <option value="seq">ترتيب: تسلسل المقايسة</option>
                    <option value="es">ترتيب: تاريخ بداية النشاط</option>
                    <option value="ef">ترتيب: تاريخ نهاية النشاط</option>
                </select>
                <small className="boq-muted">الترتيب بتاريخ بداية أو نهاية النشاط اللاحق (اللي بيستنى اللي قبله).</small>
            </div>
            <div className="boq-tools" style={{ gap: 8, marginTop: 8 }}>
                <button type="button" className={`boq-btn${relView === 'items' ? ' is-primary' : ''}`} aria-pressed={relView === 'items'} onClick={() => setRelViewRaw('items')}>عرض بالبنود (السابق / اللاحق)</button>
                <button type="button" className={`boq-btn${relView === 'links' ? ' is-primary' : ''}`} aria-pressed={relView === 'links'} onClick={() => setRelViewRaw('links')}>عرض بالعلاقات</button>
            </div>
            {relNote ? <p className="boq-note" style={{ marginTop: 8 }}>{relNote}</p> : null}
            {startClipped.size ? <p className="boq-note" style={{ marginTop: 8 }}>{startClipped.size === 1 ? 'بند واحد بدايته اتقصّت' : `${arBand(startClipped.size)} بدايتها اتقصّت`} عند بداية المشروع بسبب فارق سالب — مفيش جدولة قبل أول يوم في المشروع.</p> : null}
            {relView === 'items' ? <>
                <Caption>{arBand(project.items.length)} — اضغط «تعديل العلاقات» على أي بند تفتح نافذة علاقاته لوحدها.</Caption>
                <div className="boq-table-wrap"><table className="boq-table boq-libtable boq-lktable is-items">
                    <thead><tr><th>البند</th><th>السوابق</th><th>اللواحق (succ)</th><th></th></tr></thead>
                    <tbody>{itemsList.slice(0, 200).map((it) => {
                        const myPreds = it.preds.filter((p) => project.items.some((x) => x.id === p.id));
                        const mySuccs = project.items.filter((x) => x.preds.some((p) => p.id === it.id));
                        return <tr key={it.id}>
                            <td data-l="البند">
                                <button type="button" className="boq-lkname boq-lkname-btn" title={`${nm(it.id)} — اضغط تعرض الاسم كامل`} onClick={() => setDepSheet({ title: 'العلاقة كاملة', rows: [{ name: nm(it.id), meta: 'البند' }, ...it.preds.slice(0, 6).map((p) => ({ name: nm(p.id), meta: `سابق · ${p.type}${p.lag ? ` +${p.lag}` : ''}` }))] })}>{nm(it.id)}</button>
                            </td>
                            <td data-l="السوابق">{myPreds.length ? <>{myPreds.slice(0, 2).map((p, i) => <button key={p.id} type="button" className="boq-deptag boq-deptag-btn" title={`${nm(p.id)} · ${p.type}${p.lag ? `+${p.lag}` : ''}`} onClick={() => setDepSheet({ title: `سوابق «${(it.name || '').slice(0, 40)}»`, rows: myPreds.map((x) => ({ name: nm(x.id), meta: `${x.type}${x.lag ? ` +${x.lag}` : ''}` })) })}>{i + 1} · {p.type}{p.lag ? `+${p.lag}` : ''}</button>)}{myPreds.length > 2 ? <button type="button" className="boq-deptag boq-deptag-more boq-deptag-btn" onClick={() => setDepSheet({ title: `سوابق «${(it.name || '').slice(0, 40)}»`, rows: myPreds.map((x) => ({ name: nm(x.id), meta: `${x.type}${x.lag ? ` +${x.lag}` : ''}` })) })}>و{myPreds.length - 2} غيرهم</button> : null}</> : <small className="boq-muted">مفيش</small>}</td>
                            <td data-l="اللواحق">{mySuccs.length ? <>{mySuccs.slice(0, 2).map((s, i) => <button key={s.id} type="button" className="boq-deptag boq-deptag-btn" title={nm(s.id)} onClick={() => setDepSheet({ title: `لواحق «${(it.name || '').slice(0, 40)}»`, rows: mySuccs.map((x) => ({ name: nm(x.id), meta: 'لاحق' })) })}>{i + 1}</button>)}{mySuccs.length > 2 ? <button type="button" className="boq-deptag boq-deptag-more boq-deptag-btn" onClick={() => setDepSheet({ title: `لواحق «${(it.name || '').slice(0, 40)}»`, rows: mySuccs.map((x) => ({ name: nm(x.id), meta: 'لاحق' })) })}>و{mySuccs.length - 2} غيرهم</button> : null}</> : <small className="boq-muted">مفيش</small>}</td>
                            <td className="boq-lkacts"><button type="button" className="boq-btn is-quiet" onClick={() => setRelEdit({ ids: [it.id], at: 0, detect: true })} aria-label={`تعديل علاقات ${nm(it.id)}`}>{winW <= 480 ? 'تعديل' : 'تعديل العلاقات'}</button></td>
                        </tr>;
                    })}</tbody></table></div>
            </> : <>
                <Caption>{arRel(rows.length)} في المشروع{shown.length !== rows.length ? `، معروض ${shownRows.length} منهم` : ''}{typeof lkSortRaw === 'string' && lkSortRaw !== 'seq' ? ' — مرتبة بالتاريخ' : ' — بترتيب المقايسة'}.</Caption>
                <div className="boq-table-wrap"><table className="boq-table boq-libtable boq-lktable is-links rel-table">
                    <thead><tr><th>السابق</th><th>اللاحق</th><th>النوع</th><th>الفارق</th><th>المصدر</th><th></th></tr></thead>
                    <tbody>{shownRows.map((r) => <tr key={r.from + '>' + r.to}>
                        <td data-l="السابق"><button type="button" className="boq-lkname boq-lkname-btn" title={`${nm(r.from)} — اضغط تعرض العلاقة كاملة`} onClick={() => setDepSheet({ title: 'العلاقة كاملة', rows: [{ name: nm(r.from), meta: `سابق · ${r.type}${r.lag ? ` +${r.lag}` : ''}` }, { name: nm(r.to), meta: 'لاحق' }] })}>{nm(r.from)}</button></td><td data-l="اللاحق"><button type="button" className="boq-lkname boq-lkname-btn" title={`${nm(r.to)} — اضغط تعرض العلاقة كاملة`} onClick={() => setDepSheet({ title: 'العلاقة كاملة', rows: [{ name: nm(r.from), meta: `سابق · ${r.type}${r.lag ? ` +${r.lag}` : ''}` }, { name: nm(r.to), meta: 'لاحق' }] })}>{nm(r.to)}</button></td>
                        <td data-l="النوع"><select className="boq-lktype" title={LINK_LABEL[r.type]} value={r.type} onChange={(e) => editLink(r.to, r.from, { type: e.target.value as LinkType })} aria-label={`نوع علاقة ${nm(r.from)} ب ${nm(r.to)}`}>{(['FS', 'SS', 'FF', 'SF'] as LinkType[]).map((t) => <option key={t} value={t}>{t}</option>)}</select></td>
                        <td data-l="الفارق"><DNum className="boq-input boq-mini" min={-3650} max={3650} value={r.lag} onCommit={(n) => editLink(r.to, r.from, { lag: n })} aria-label={`فارق أيام بين ${nm(r.from)} و ${nm(r.to)}`} /></td>
                        <td data-l="المصدر"><small className="boq-muted">{linkSourceLabel(r)}<span className="boq-lksrc-st"> · {linkStatusLabel(r)}</span></small></td>
                        <td className="boq-lkacts"><button type="button" className="boq-btn is-quiet" onClick={() => reverseLink(r.to, r.from)} aria-label={`اعكس علاقة ${nm(r.from)} ب ${nm(r.to)}`}>اعكس</button><button type="button" className="boq-btn is-quiet" onClick={() => deleteLink(r.to, r.from)} aria-label={`امسح علاقة ${nm(r.from)} ب ${nm(r.to)}`}>امسح</button></td>
                    </tr>)}</tbody></table></div>
            </>}
            </details>
        </Group>
        {relEdit ? <RelEditor
            project={project}
            itemId={relEdit.ids[relEdit.at]}
            queue={{ index: relEdit.at, total: relEdit.ids.length }}
            onSave={(nextItems) => {
                if (relEdit.detect) relSave(nextItems, [relEdit.ids[relEdit.at]], true);
                else {
                    applyItems(nextItems);
                    if (relEdit.at + 1 < relEdit.ids.length) setRelEdit({ ids: relEdit.ids, at: relEdit.at + 1, detect: false });
                    else { setRelEdit(null); setRelNote('خلصت البنود المتأثرة — كلها بقت مربوطة، راجعها في الجدول.'); }
                }
            }}
            onClose={() => setRelEdit(null)}
        /> : null}
        {affected ? <div className="boq-modal-back" onClick={() => setAffected(null)}>
            <div className="boq-modal" role="dialog" aria-label="بنود اتأثرت" onClick={(e) => e.stopPropagation()}>
                <div className="boq-modal-head"><h2>تعديلك أثّر على {arBand(affected.length)}</h2><button type="button" className="boq-x" aria-label="اقفل" onClick={() => setAffected(null)}>×</button></div>
                <p className="boq-muted" style={{ margin: '2px 0 8px' }}>البنود دي اتشال منها سابق أو بقى ليها سلسلة ناقصة بعد التعديل. تحب أربطهم تلقائيًا ولا يدوي؟</p>
                <ul style={{ margin: '0 0 12px', paddingInlineStart: 18 }}>{affected.slice(0, 12).map((id) => <li key={id}>{nm(id)}</li>)}{affected.length > 12 ? <li>و{affected.length - 12} غيرهم…</li> : null}</ul>
                <div className="boq-modal-acts">
                    <button type="button" className="boq-btn is-primary" disabled={relAiBusy} onClick={() => { askThen({ title: 'ربط تلقائي', body: `هيتربط ${arBand(affected.length)} من غير ما تراجع كل رابط لوحده، والروابط هتتضاف كمقترحات محتاجة اعتماد.`, label: 'أيوه، اربطهم', yes: () => void relAi(affected) }); }}>{relAiBusy ? 'بيسأل النظام…' : 'اربطهم تلقائيًا'}</button>
                    <button type="button" className="boq-btn" onClick={() => { const ids = affected; setAffected(null); setRelEdit({ ids, at: 0, detect: false }); }}>أربطهم يدوي</button>
                    <button type="button" className="boq-btn is-quiet" onClick={() => setAffected(null)}>سيبهم زي ما هما</button>
                </div>
            </div>
        </div> : null}
            </>;
        })()}
        </section>}

        {page === 'ai' && cUser && !trialOn && !premiumOn ? <section className="boq-sec" id="boq-trial-over"><div className="boq-upgrade">
            <span className="boq-upgrade-badge">التجربة خلصت</span>
            <h3>ميزات «سلاحك السري» اتقفلت بعد 14 يوم تجربة</h3>
            <p>مشاريعك وبياناتك كلها موجودة ومقروءة زي ما هي — الجدول والتكلفة والتقارير شغالين. اللي اتقفل هو ميزات بريميوم بس.</p>
            <p><b>{PRICE_MONTHLY_TXT}</b> أو <b>{PRICE_YEARLY_TXT}</b> (توفير {PRICE_SAVE.toLocaleString('en-US')} ج.م)</p>
            <div className="boq-trial-cta">
                <a className="boq-btn boq-upgrade-cta" href={waPlanUrl('monthly', current?.name)} target="_blank" rel="noreferrer">{PLAN_BTN.monthly}</a>
                <a className="boq-btn boq-upgrade-cta" href={waPlanUrl('yearly', current?.name)} target="_blank" rel="noreferrer">{PLAN_BTN.yearly}</a>
            </div>
        </div></section> : null}
        {page === 'ai' && <Suspense fallback={null}><Assistant project={project} schedule={schedule} name={current.name} onApply={(next) => update(next)} onCloseGap={(day) => {
            if (current.role === 'viewer') return;
            const attempt = proposeGapClosure(project, day, (p) => applyCalDates(p, compute(p)));
            if (!attempt.project) { setToast('مفيش رابط آمن بيقلل الأيام الفاضية. الجدول زي ما هو.'); return; }
            projectRef.current = attempt.project;
            update(attempt.project);
            setToast(`الأيام الفاضية قلت من ${attempt.beforeCount} لـ ${attempt.afterCount}.`);
        }} onOpenItem={(id) => { setPage('items'); setOpenId(id); setItemsShown((n) => Math.max(n, 400)); window.setTimeout(() => { const el = document.querySelector(`[data-iid="${id}"]`); if (el) el.scrollIntoView({ block: 'center' }); }, 160); }} premium={premiumOn || trialOn} authReady={cUser !== undefined} signedIn={!!cUser} onSignIn={() => { setPage('account'); window.scrollTo({ top: 0 }); }} usage={aiUsage} usageError={aiUsageErr} usageErrorCode={aiUsageCode} onRetryUsage={() => { setAiUsage(null); setAiUsageErr(false); setAiUsageTick((t) => t + 1); }} onConsume={consumeAi} /></Suspense>}
        {page === 'admin' && cUser && <>
            <section className="boq-sec">
                <button type="button" className="boq-btn is-quiet" aria-expanded={rulesOpen} onClick={() => setRulesOpen(!rulesOpen)}>؟ قواعد الترتيب</button>
                {rulesOpen && <Callout title="إزاي بيبني التطبيق الترتيب والعلاقات؟" tone="note">
                الخطة الأولى بيبنيها النظام من نص كل بند ومعناه التنفيذي، وبتوصلك في معاينة تعتمدها أو تستغني عنها — مفيش خطة بتتطبّق من غير ضغطة منك.{' '}
                تحتها قواعد تنفيذ ثابتة شغالة كصمام أمان: حفر وتجهيز ← خرسانة عادية ← حديد وقواعد ← أعمدة ← أسقف ← مباني ← عزل ← محارة ← بلاط وأرضيات ← دهانات ونجارة ← تركيبات ونقاط ← اختبارات وتسليم. حديد أي عنصر قبل صبّته، وبين الصبّات فترة المعالجة اللي بتحددها من الإعدادات. أي رابط يخالف الترتيب ده مبيدخلش الجدول حتى لو اتقترح تلقائيًا.{' '}
                وبعدها مراجعة تلقائية بتفحص الخطة (حلقات مقفولة، علاقات معكوسة، بنود بتبدأ من أول يوم مش مربوطة بسابق، بنود وصفها مش واضح) وبتطلعها في كارت «علاقات محتاجة مراجعة» لتعتمدها أو تظبطها من تعديل العلاقات.{' '}
                لو خدمة التقدير التلقائي مش متاحة ساعتها، القواعد الهندسية بتبني الخطة لوحدها فوراً ومتوقفش شغلك.
                <KbPanel />
            </Callout>}
            </section>
            <Suspense fallback={null}><AdminPanel user={cUser} /></Suspense>
        </>}

        {page === 'prod' && <section className="boq-sec" id="boq-s-prod">
        <Group label="مكتبة البنود" heading>
            <Paragraph>مكتبتك الشخصية بتكسب على القاعدة العامة. أي بند اسمه بيطابق اسم عندك بياخد إنتاجيتك وطقمك الأول.</Paragraph>
            <details className="boq-details"><summary>إزاي المكتبة بتشتغل؟</summary>
            <Caption>تحت مكتبتك الشخصية فيه قاعدة عامة ثابتة لكل مستخدمي التطبيق (105 بند من ملف محطة الفردوس بإنتاجيتها وأسعارها) — أي بند عندك في مكتبتك بيكسب عليها، وأي بند مش عندك بيتقدّر منها تلقائي.</Caption>
            <Paragraph>المكتبة دي بتاعتك. أي بند اسمه بيطابق اسم في المكتبة (ونفس الوحدة) بياخد إنتاجيتها وطقمها الأول، قبل النظام وقبل القواعد الجاهزة. وأي تعديل بتعمله على الإنتاجية أو الأطقم في أي بند بيتحفظ هنا لوحده.</Paragraph>
            </details>
            <div className="boq-lib-add">
                <input className="boq-input" placeholder="اسم البند (مثال: مباني طوب)" value={newEntry.name} onChange={(e) => setNewEntry({ ...newEntry, name: e.target.value })} />
                <select value={newEntry.unit} onChange={(e) => setNewEntry({ ...newEntry, unit: e.target.value })}>{UNITS.map((u) => <option key={u} value={u}>{u}</option>)}</select>
                <label className="boq-field boq-lib-lbl"><span>الإنتاجية / يوم / طقم</span><DNum className="boq-input" min={0.1} max={100000} step={0.5} value={newEntry.prod} onCommit={(n) => setNewEntry({ ...newEntry, prod: n })} aria-label="الإنتاجية" /></label>
                <label className="boq-field boq-lib-lbl"><span>عدد الأطقم</span><DNum className="boq-input" min={1} max={9999} step={1} value={newEntry.crew} onCommit={(n) => setNewEntry({ ...newEntry, crew: Math.round(n) })} aria-label="الأطقم" /></label>
                <input className="boq-input" placeholder="المصدر / ملاحظة" value={newEntry.note} onChange={(e) => setNewEntry({ ...newEntry, note: e.target.value })} />
                <button type="button" className="boq-btn is-primary" disabled={!newEntry.name.trim() || !(newEntry.prod > 0) || !(newEntry.crew > 0)} onClick={() => {
                    saveLib(prodLib.concat([{ id: uid(), name: newEntry.name.trim(), unit: newEntry.unit, prod: newEntry.prod, crew: newEntry.crew, note: newEntry.note, origin: 'user' }]));
                    setNewEntry({ name: '', unit: 'م2', prod: 20, crew: 1, note: '' });
                }}>أضف للمكتبة</button>
            </div>
            <details className="boq-details boq-libfold"><summary>مكتبة البنود — الإنتاجية المحفوظة ({prodLib.length})</summary>
            {prodLib.length === 0 ? <Caption>المكتبة فاضية لسه. أضف بند فوق، أو عدّل إنتاجية أي بند وهيتسجل هنا.</Caption> : <><div className="boq-tools" style={{ marginBottom: 6 }}><button type="button" className="boq-btn is-quiet" aria-pressed={libExpand} onClick={() => setLibExpand(!libExpand)}>{libExpand ? 'اختصر الأسماء' : 'عرض الكل'}</button></div>
            <div className="boq-table-wrap"><table className={`boq-table boq-libtable is-lib${libExpand ? ' is-expanded' : ''}`}>
                <thead><tr><th>البند</th><th>الوحدة</th><th>الإنتاجية/يوم/طقم</th><th>الأطقم</th><th>المصدر</th><th></th></tr></thead>
                <tbody>{prodLib.map((e) => <tr key={e.id}>
                    <td data-l="البند"><span className="boq-libname" title={e.name}>{e.name}</span></td><td data-l="الوحدة">{e.unit}</td>
                    <td data-l="الإنتاجية"><DNum className="boq-input boq-mini" min={0.1} max={100000} step={0.5} value={e.prod} onCommit={(n) => { const next = prodLib.map((x) => (x.id === e.id ? { ...x, prod: n } : x)); saveLib(next); applyLibToProject(next); }} /></td>
                    <td data-l="الأطقم"><DNum className="boq-input boq-mini" min={1} max={9999} value={e.crew} onCommit={(n) => { const next = prodLib.map((x) => (x.id === e.id ? { ...x, crew: Math.round(n) } : x)); saveLib(next); applyLibToProject(next); }} /></td>
                    <td data-l="المصدر"><input className="boq-input" value={e.note} placeholder={e.origin === 'learned' ? 'اتعلّمت من تعديلك' : 'ملاحظة'} onChange={(ev) => saveLib(prodLib.map((x) => (x.id === e.id ? { ...x, note: ev.target.value } : x)))} /></td>
                    <td><button type="button" className="boq-btn is-quiet" onClick={() => { const next = prodLib.filter((x) => x.id !== e.id); saveLib(next); applyLibToProject(next); }}>حذف</button></td>
                </tr>)}</tbody></table></div></>}</details>
            <div className="boq-tools">
                <button type="button" className="boq-btn" onClick={() => { const n = applyLib(project.items, withGlobal(prodLibRef.current)); update({ ...project, items: n }); }}>طبّق المكتبة على بنود المشروع</button>
            </div>
        </Group>
        <Group label="مراجعة الافتراضات" heading>
            <Paragraph>كل بند وإنتاجيته جاية منين. غيّر الرقم هنا مباشرة وهيتحفظ في مكتبتك.</Paragraph>
            <div className="boq-tools" style={{ marginBottom: 6 }}><button type="button" className="boq-btn is-quiet" aria-pressed={libExpand} onClick={() => setLibExpand(!libExpand)}>{libExpand ? 'اختصر الأسماء' : 'عرض الكل'}</button></div>
            <div className="boq-table-wrap"><table className={`boq-table boq-libtable${libExpand ? ' is-expanded' : ''}`}>
                <thead><tr><th>الكود</th><th>البند</th><th>الوحدة</th><th>الإنتاجية</th><th>الأطقم</th><th>المدة</th><th>المصدر</th></tr></thead>
                <tbody>{prodPageList.map((it) => {
                    const src = it.prodSrc === 'lib' ? { t: 'مكتبتك', c: 'is-lib' } : it.prodSrc === 'user' ? { t: 'تعديلك', c: 'is-user' } : it.prodSrc === 'est' ? { t: 'تقدير مبدئي', c: 'is-est' } : { t: 'قواعد هندسية', c: 'is-auto' };
                    return <tr key={it.id}>
                        <td data-l="الكود" className="boq-codecell">{it.code || '—'}</td><td data-l="البند"><span className="boq-libname" title={it.name}>{it.name}</span></td><td data-l="الوحدة">{it.unit}</td>
                        <td data-l="الإنتاجية"><span className="boq-cellsug"><DNum className="boq-input boq-mini" step={0.5} value={it.prod} onCommit={(v) => changeItem({ ...project.items.find((x) => x.id === it.id)!, prod: v })} />{it.prod > 0 && it.prod < 1 ? <em className="boq-cellhint" title={`${it.prod} ${it.unit} في اليوم — يعني وحدة واحدة كل ${Math.round(1 / it.prod)} يوم`}>وحدة كل {Math.round(1 / it.prod)} يوم</em> : null}<SugBtn pop get={() => suggestProd(it)} apply={(v) => changeItem({ ...project.items.find((x) => x.id === it.id)!, prod: v })} /></span></td>
                        <td data-l="الأطقم"><span className="boq-cellsug">{(() => { const sg = suggestCrew(it); const shown = it.crew || (sg ? sg.value : 0); return <>
                            <DNum className="boq-input boq-mini" value={shown} onCommit={(v) => changeItem({ ...project.items.find((x) => x.id === it.id)!, crew: v })} />
                            {!it.crew && sg ? <em className="boq-cellhint" title={`اقتراح تلقائي: ${sg.basis}`}>اقتراح</em> : null}
                            <SugBtn pop get={() => suggestCrew(it)} apply={(v) => changeItem({ ...project.items.find((x) => x.id === it.id)!, crew: v })} />
                        </>; })()}</span></td>
                        <td data-l="المدة">{itemDurLabel(it, project)}</td>
                        <td data-l="المصدر"><span className={`boq-src ${src.c}`}>{src.t}</span></td>
                    </tr>;
                })}{schedule.items.length > prodPageList.length ? <tr><td colSpan={6} className="boq-morecell"><button type="button" className="boq-btn" onClick={() => setProdShown((n) => n + prodChunk)}>عرض المزيد ({arBand(schedule.items.length - prodPageList.length)} فاضل)</button><small>معروض {arBand(prodPageList.length)} من {arBand(schedule.items.length)}.</small></td></tr> : null}</tbody></table></div>
        </Group>
        <Group label="ملخص العمالة والتغطية" heading>
            <Paragraph>أيام العمل بتتحسب من أطقم كل بند × مدته — دي اللي بتحدد حجم العمالة اليومية اللي محتاجها المشروع. العمالة اليومية للبند = <b>عدد الأطقم × حجم الطقم</b> (تقدير: ٤ للمدني و٢ لبقية التخصصات) إلا لو كتبت «عمالة يومياً» بنفسك في البند، ساعتها رقمك هو المستخدم. {(() => { const estN = schedule.items.filter((it) => !(it.workers > 0)).length; return <>{arBand(estN)} على تقدير الأطقم × حجم طقم كل تخصص، و{arBand(schedule.items.length - estN)} بعمالة محددة منك.</>; })()}</Paragraph>
            {(() => {
                const byTrade = new Map<string, { items: number; days: number }>();
                schedule.items.forEach((it) => {
                    const t = it.trade || 'civil';
                    const cur = byTrade.get(t) || { items: 0, days: 0 };
                    cur.items += 1; cur.days += (it.crew || 0) * (it.dur || 0);
                    byTrade.set(t, cur);
                });
                const rows = [...byTrade.entries()].sort((a, b) => b[1].days - a[1].days);
                const totalDays = rows.reduce((sum, r) => sum + r[1].days, 0);
                const cov = schedule.items.reduce((acc, it) => { const k = it.prodSrc || 'auto'; acc[k] = (acc[k] || 0) + 1; return acc; }, {} as Record<string, number>);
                return <>
                    <div className="boq-table-wrap"><table className="boq-table2">
                        <thead><tr><th>نوع العمل</th><th>بنود</th><th>أيام عمل (طقم × يوم)</th><th>%</th></tr></thead>
                        <tbody>{rows.map(([t, r]) => <tr key={t}><td>{TRADE_LABEL[t] || t}</td><td>{r.items}</td><td>{Math.round(r.days)}</td><td>{totalDays ? Math.round((r.days / totalDays) * 100) : 0}%</td></tr>)}</tbody>
                    </table></div>
                    <p className="boq-note">{arBand(schedule.items.length)} · إجمالي أيام العمل {Math.round(totalDays)} يوم-طقم (أطقم × مدة) مقابل {arDay(schedule.total)} عمل لمدة المشروع — الرقم بيبقى أكبر لأن أكتر من طقم شغال في نفس الوقت، وده حجم عمالة مش تأخير.</p>
                    <div className="boq-sub">تغطية بيانات الإنتاجية</div>
                    <div className="boq-mini">
                        <div className="boq-stat"><span>من مكتبتك أو تعديلك</span><b>{(cov.lib || 0) + (cov.user || 0)}</b></div>
                        <div className="boq-stat"><span>تقدير مبدئي</span><b>{cov.est || 0}</b></div>
                        <div className="boq-stat"><span>قواعد هندسية</span><b>{cov.auto || 0}</b></div>
                    </div>
                    <Caption>كل ما زادت البنود اللي إنتاجيتها من مكتبتك، كل ما بقى الجدول أدق. عدّل إنتاجية أي بند من الجدول فوق وهيتحفظ في مكتبتك تلقائيًا.</Caption>
                </>;
            })()}
        </Group>
        </section>}

        {page === 'items' && <section className="boq-sec" id="boq-s3">
        <Group label="المقايسة" heading>
            {!project.items.length ? <Paragraph>ارفع مقايسة Excel، أو استورد من MS Project / بريمافيرا. ولو عدّلت بنود على جهازك، اضغط «تحديث المقايسة» وارفع الملف المعدّل — بيتحدّث نفس المشروع من غير ما تعمل مشروع جديد، والبنود اللي ما اتغيرتش بتحافظ على علاقاتها ومددها وتقدمها.</Paragraph> : null}
            {project.items.length > 0 && (() => {
                // عدّادين جنب بعض: فهم البند، ومصدر معدل الإنتاجية (موثق مقابل تقدير عام)
                const documented = (it: Item) => it.prodSrc === 'lib' || it.prodSrc === 'user' || !!normFor(it.name);
                const doc = project.items.filter(documented).length;
                return <Recognition names={project.items.map((it) => it.name)} rev={project} prodDoc={doc} prodEst={project.items.length - doc} fileDur={((project.calendars && project.calendars.length) ? project.items.length : project.items.filter((it) => it.startISO && it.endISO).length)} />;
            })()}
            {!ckHidden && (() => {
                const ck: [string, boolean][] = [
                    [project.items.length === 0 ? 'ارفع المقايسة أو ابدأ بالبنود' : (project.items.some((it) => !(it.rate > 0)) || project.items.some((it) => !((it.stage || '') + '').trim())) ? `كمّل البنود: ${[project.items.filter((it) => !(it.rate > 0)).length ? `${project.items.filter((it) => !(it.rate > 0)).length} من غير سعر` : '', project.items.filter((it) => !((it.stage || '') + '').trim()).length ? `${project.items.filter((it) => !((it.stage || '') + '').trim()).length} من غير قسم` : ''].filter(Boolean).join(' و ')}` : 'ارفع المقايسة أو ابدأ بالبنود', project.items.length > 0 && project.items.every((it) => it.rate > 0) && project.items.every((it) => ((it.stage || '') + '').trim())],
                    ['راجع العلاقات بين البنود', project.items.some((it) => (it.preds || []).some((x) => x.status !== 'proposed')) && !(linkAudit && linkAudit.length > 0)],
                    ['شوف الجدول والمسار الحرج', stepIdx > 3 || page === 'progress' || page === 'schedule'],
                    ['سجّل الإنجاز الفعلي في المتابعة', project.items.some((it) => it.progress != null)],
                ];
                if (ck.every((x) => x[1])) return null;
                return <div className="boq-checklist" role="group" aria-label="خطوات البداية">
                    <b>خطواتك الأولى</b>
                    <ol>{ck.map(([t, ok]) => <li key={t} className={ok ? 'is-ok' : ''}><span aria-hidden="true">{ok ? '✓' : '○'}</span>{t}</li>)}</ol>
                    <button type="button" className="boq-linkbtn" onClick={() => setCkHidden(true)}>إخفاء</button>
                </div>;
            })()}
            {fillSecAsk && <p className="boq-export-msg is-ok" role="status">اختار ملف MS Project (xml) أو بريمافيرا (xer) من النافذة اللي فتحت — هيكمّل «القسم» للبنود الناقصة بس، ومش هيلمس العلاقات ولا الأسعار ولا المدد. لو النافذة ما فتحتش، اضغط الزرار تاني.</p>}
            <div className="boq-tools">
                <label className="boq-btn boq-upload">
                    ارفع ملف Excel (xlsx)
                    <input type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={(event) => void onFile(event)} />
                </label>
                <label className="boq-btn boq-upload">
                    استورد من MS Project / بريمافيرا
                    <input type="file" accept=".xml,.xer" onChange={(event) => void onInterop(event)} />
                </label>
                {/* الزر ظاهر دايماً: المشروع ممكن يكون قسمه ناقص في بنود مش كلها، والمستخدم لازم يقدر يكمّله في أي وقت */}
                <input ref={fillSecRef} type="file" accept=".xml,.xer" data-boq="fill-sections" onChange={(event) => void onFillSections(event)} aria-label="ملف MS Project أو بريمافيرا لتكميل الأقسام" style={{ position: 'absolute', width: 1, height: 1, opacity: 0, pointerEvents: 'none' }} />
                <button type="button" className="boq-btn" aria-label="كمّل أقسام البنود من نفس ملف MS Project أو بريمافيرا" onClick={() => { setFillSecAsk(true); fillSecRef.current?.click(); }}>كمّل أقسام البنود من نفس الملف</button>
                <label className="boq-btn boq-upload">
                    تحديث المقايسة (ارفع الملف المعدّل)
                    <input type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={(event) => void onUpdateFile(event)} />
                </label>
                <select value="" onChange={(event) => addFromLibrary(event.target.value)} aria-label="أضف بند من المكتبة">
                    <option value="">ضيف بند من مكتبة البنود…</option>
                    {TRADE_ORDER.map((trade) => <optgroup key={trade} label={TRADE_LABEL[trade]}>
                        {NORMS.filter((norm) => norm.trade === trade).map((norm) => <option key={norm.id} value={norm.id}>{norm.name} ({norm.unit})</option>)}
                    </optgroup>)}
                </select>
                <button
                    type="button"
                    className="boq-btn"
                    onClick={() => {
                        const item: Item = {
                            id: uid(), code: '', trade: guessTrade('') || 'civil', name: 'بند جديد', unit: 'م2', qty: 100, crew: 1, prod: 20,
                            stage: 7, manual: 0, pin: 0, preds: [],
                        };
                        update(withLinks({ ...project, items: project.items.concat([item]) }, item.id));
                        setOpenId(item.id);
                    }}
                >بند فاضي</button>
                <button type="button" title="يحسب المدة والعلاقات والجدول كله من الكمية والإنتاجية في خطوة واحدة" aria-label="يحسب المدة والعلاقات والجدول كله من الكمية والإنتاجية في خطوة واحدة" className="boq-btn is-primary" disabled={aiBusy} onClick={() => void runAi(null, '')}>{aiBusy ? 'بيقدّر…' : 'قدّر تلقائيًا'}</button>
                <button type="button" title="يحسب المدة من قواعد ثابتة لكل نوع بند، ومن غير ما يلمس العلاقات اللي ظبطتها" aria-label="يحسب المدة من قواعد ثابتة لكل نوع بند، ومن غير ما يلمس العلاقات اللي ظبطتها" className="boq-btn" onClick={() => { update(rulesEstimate(project)); setImportNote('اتقدّرت كل البنود بالقواعد الهندسية (إنتاجية من المكتبة وعلاقات من تسلسل المراحل).'); }}>قدّر بالقواعد الهندسية</button>
                <button type="button" title="يقترح علاقات السابق/اللاحق بس — المدة والبيانات تفضل زي ما هي" aria-label="يقترح علاقات السابق/اللاحق بس — المدة والبيانات تفضل زي ما هي" className="boq-btn is-quiet" onClick={() => setBulkLinksAsk(true)}>اقترح العلاقات بس</button>
            </div>
            <div className="boq-tools">
                <input className="boq-input" value={qName} onChange={(event) => setQName(event.target.value)} placeholder="اسم بند جديد…" aria-label="اسم البند" />
                <input className={`boq-input is-short${qQtyErr ? ' is-bad' : ''}`} value={qQty} onChange={(event) => { setQQty(event.target.value); setQQtyErr(false); }} placeholder="الكمية" inputMode="decimal" aria-label="الكمية" />
                <select value={qUnit} onChange={(event) => setQUnit(event.target.value)} aria-label="الوحدة">
                    {UNITS.map((unit) => <option key={unit} value={unit}>{unit}</option>)}
                </select>
                <button type="button" className="boq-btn" onClick={quickAdd} disabled={!qName.trim()}>+ إضافة بند</button>
                {!qName.trim() ? <span className="boq-quickhint" role="status">اكتب اسم البند الأول عشان الزرار يشتغل</span> : null}
            </div>
            <p className="boq-muted" style={{ margin: '6px 0 10px' }}>
                أسماء الأعمدة المدعومة: {SUPPORTED_COLS.map((c) => `${c.label} (${c.hint})`).join(' · ')}. المسافات وحالة الحرف والتشكيل مش بتفرق.
            </p>
            <div className="boq-tools">
                <button type="button" className="boq-btn is-quiet" onClick={() => void downloadImportTemplate()}>نزّل نموذج فاضي (xlsx)</button>
            </div>
            {importNote ? <p ref={noteRef} role="alert" className={`boq-note${/(ما قدرتش|مقدرتش|مفيش بنود|أكبر من|ما لقيتش|الكمية)/.test(importNote) ? ' is-err' : ''}`}>{importNote}</p> : null}
            {bulkLinksUndo ? <div className="boq-note is-merge-undo"><span>الدفعة دي كتبت صفوف علاقة كمقترح — تقدر ترجّع الحالة اللي قبلها بالظبط.</span><button type="button" className="boq-btn is-quiet" onClick={undoBulkLinks}>تراجع عن الدفعة</button></div> : null}
            {mergeUndo ? <div className="boq-note is-merge-undo"><span>عايز ترجع زي الأول؟ نسخة ما قبل التحديث محفوظة.</span><button type="button" className="boq-btn is-quiet" onClick={undoMerge}>تراجع عن تحديث المقايسة</button></div> : null}
            {aiBusy && aiProg ? <AiBar label="النظام بيشتغل على الخطة…" prog={aiProg} onCancel={() => { cancelAi.current = true; setImportNote('بيلغي بعد الدفعة الحالية…'); }} /> : null}
            {aiDoneNote ? <div className="boq-aidone">خلصت بنجاح ✓ <small>{aiDoneNote}</small></div> : null}
            {aiPend ? <div className="boq-adv-impact is-pend" id="boq-aipend" ref={(el) => { if (el && !aiPendScrolled.current) { aiPendScrolled.current = true; setTimeout(() => { try { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { void e; } }, 120); } }}>
                <div className="boq-adv-h">التقدير التلقائي جاهز — معاينة قبل التطبيق: المدة الكلية {aiPend.t0} ← {arDay(aiPend.t1)} عمل · {aiPend.links} علاقة جديدة · {aiPend.durChanged || aiPend.prodChanged ? [aiPend.durChanged ? `${arBand(aiPend.durChanged)} اتغيرت مدته` : '', aiPend.prodChanged ? `${arBand(aiPend.prodChanged)} اتغيرت إنتاجيته أو أطقمه` : ''].filter(Boolean).join(' · ') : 'مفيش تغيير في مدة أو إنتاجية أي بند'}</div>
                {aiPend.issues.length ? <div className="boq-adv-audit"><b>المراجعة التلقائية على الخطة دي رصدت {aiPend.issues.length} نقطة تستاهل عينك:</b><ul className="boq-issues">{aiPend.issues.slice(0, 10).map((issue, i) => <li key={i}>{issue.text}</li>)}</ul></div> : <Caption>المراجعة التلقائية على الخطة دي: سليمة، مفيش نقاط محتاجة مراجعة.</Caption>}
                {aiPend.rows.length ? <div className="boq-table-wrap"><table className="boq-table"><thead><tr><th>البند</th><th>الإنتاجية</th><th>الأطقم</th><th>المدة (يوم)</th></tr></thead>
                    <tbody>{aiPend.rows.map((r) => <tr key={r.name}><td>{r.name}</td><td>{Math.round(r.p0 * 10) / 10} ← {Math.round(r.p1 * 10) / 10} {r.unit}/يوم</td><td>{r.c0} ← {r.c1}</td><td>{r.d0} ← {r.d1}</td></tr>)}</tbody></table></div> : null}
                <Caption>{aiPend.summary} المعروض أكبر 8 تغييرات.{aiPend.changed === 0 ? ' مفيش بند اتغيرت مدته أو إنتاجيته، والتغيير في المدة الكلية جاي من ترتيب العلاقات الجديدة بس.' : ''} لسه ما اتطبّقش على جدولك — التطبيق بضغطة منك بس.</Caption>
                <div className="boq-tools">
                    <button type="button" className="boq-btn is-primary" onClick={() => { const pend = aiPend; update(pend.proj); appendAiLog(libRef.current.current, `طبّق التقدير التلقائي: المدة ${pend.t0} ← ${arDay(pend.t1)} عمل · ${arRel(pend.links)} جديدة${pend.durChanged ? ` · ${arBand(pend.durChanged)} اتغيرت مدته` : ''}${pend.prodChanged ? ` · ${arBand(pend.prodChanged)} اتغيرت إنتاجيته أو أطقمه` : ''}`); setAiLogTick((t) => t + 1); setAiCmp({ before: pend.before, rows: pend.rows, t0: pend.t0, t1: pend.t1 }); setLinkAudit(pend.issues.length ? pend.issues : null); setImportNote('اتطبّق التقدير التلقائي على الجدول. تقدر ترجع لتقدير القواعد من الزرار تحت.'); }}>طبّق التقدير التلقائي</button>
                    <button type="button" className="boq-btn" onClick={() => { setAiPend(null); setImportNote('استغنى عن التقدير التلقائي. الجدول زي ما هو بتقدير المكتبة والقواعد.'); }}>استغنى عنه وسيب الجدول زي ما هو</button>
                </div>
            </div> : null}
            {aiCmp ? <div className="boq-adv-impact is-bad">
                <div className="boq-adv-h">قبل وبعد التقدير التلقائي: المدة الكلية {aiCmp.t0} ← {arDay(aiCmp.t1)} عمل</div>
                {aiCmp.rows.length ? <div className="boq-table-wrap"><table className="boq-table"><thead><tr><th>البند</th><th>الإنتاجية</th><th>الأطقم</th><th>المدة (يوم)</th></tr></thead>
                    <tbody>{aiCmp.rows.map((r) => <tr key={r.name}><td>{r.name}</td><td>{Math.round(r.p0 * 10) / 10} ← {Math.round(r.p1 * 10) / 10} {r.unit}/يوم</td><td>{r.c0} ← {r.c1}</td><td>{r.d0} ← {r.d1}</td></tr>)}</tbody></table></div> : null}
                <Caption>{aiCmp.rows.length ? 'الأسباب: التقدير التلقائي غيّر الإنتاجية أو عدد الأطقم حسب نوع البند وحجمه. معروض أكبر 8 تغييرات. لو مش مقتنع، ارجع لتقدير القواعد الهندسية.' : 'مفيش بند اتغيرت مدته أو إنتاجيته — الفرق في المدة الكلية جاي من ترتيب العلاقات الجديدة بس. لو مش مقتنع، ارجع لتقدير القواعد الهندسية.'}</Caption>
                <div className="boq-tools">
                    <button type="button" className="boq-btn" onClick={() => { update(aiCmp.before); setAiCmp(null); setImportNote('رجعنا لتقدير القواعد الهندسية.'); }}>ارجع لتقدير القواعد</button>
                    <button type="button" className="boq-btn is-primary" onClick={() => setAiCmp(null)}>تمام، كمّل تلقائيًا</button>
                </div>
            </div> : null}
            <span className="boq-muted">«اقترح العلاقات بس» بيضيف السوابق من مراحل البنود كمقترحات بس، وعلاقاتك اللي عملتها بإيدك بتفضل زي ما هي، وبعدها النظام بيراجع الترتيب كله ويقترح خطته في معاينة تعتمدها أو تستغني عنها. الأرقام تقديرية مبنية على معدلات إنتاج شائعة في السوق المصري، راجعها وعدّلها حسب طاقمك وموقعك قبل ما تعتمد الجدول.</span>
            {(() => { void aiLogTick; const log = readAiLog(current.id); return log.length ? <details className="boq-details"><summary>سجل تغييرات النظام على المشروع ده ({log.length})</summary><ul className="boq-issues">{log.map((e, i) => <li key={i}><b>{fmtLogAt(e.at)}</b> — {e.text}</li>)}</ul></details> : null; })()}

            {(() => {
                // فرق القاعدة لازم يبان على مستوى المشروع مش بند بند
                const drifted = project.items.filter((x) => x.prodSrc === 'lib' && (() => { const e = findEntry(GLOBAL_PROD, x.name, x.unit); return !!e && (Math.abs((e.prod || 0) - (x.prod || 0)) > 1e-9 || Math.abs((e.crew || 0) - (x.crew || 0)) > 1e-9); })());
                if (!drifted.length) return null;
                return <p className="boq-note is-warn boq-libdriftbar" role="status">
                    <span>{drifted.length === 1 ? 'بند واحد قيمته مختلفة عن قاعدة الأسعار' : `${arBand(drifted.length)} قيمتهم مختلفة عن قاعدة الأسعار`} — القيمة المتخزنة في المشروع هي اللي محسوبة، والقاعدة اتغيّرت بعدها.</span>
                    <button type="button" className="boq-btn is-quiet" onClick={() => { setItemQ(''); pick(drifted[0].id); }}>شوفه</button>
                </p>;
            })()}
            <div className="boq-itemtools">
                <input className="boq-input" value={itemQ} onChange={(event) => setItemQ(event.target.value)} placeholder="ابحث في البنود بالاسم أو الكود…" aria-label="ابحث في البنود" />
                <button type="button" className={`boq-gtool${colsOpen ? ' is-on' : ''}`} aria-expanded={colsOpen} onClick={() => setColsOpen(!colsOpen)}>الأعمدة</button>
            </div>
            {sortToggle}
            {colsOpen && <div className="boq-colpick" role="group" aria-label="اختار الأعمدة">
                {ITEM_COLS.map((col) => <label key={col.key} className="boq-colopt"><input type="checkbox" checked={itemCols.includes(col.key)} onChange={() => setCols(itemCols.includes(col.key) ? itemCols.filter((x) => x !== col.key) : itemCols.concat([col.key]))} /><span>{col.label}</span></label>)}
                <button type="button" className="boq-linkbtn" onClick={() => setCols(DEFAULT_COLS)}>الأعمدة الأساسية بس</button>
            </div>}
            {divPicker}{secMergeBar}
            <div className={`boq-itable${nameW > 0 ? ' is-wide' : ''}`} role="table" aria-label="جدول البنود">
                <div className="boq-irow is-head" role="row" style={{ gridTemplateColumns: gridCols }}>
                    <span className="boq-icell is-name">{thSort('name', 'البند')}<ColDrag label="عرض عمود البند" onDrag={(w) => setItName(w)} /></span>
                    {ITEM_COLS.filter((col) => itemCols.includes(col.key)).map((col) => <span key={col.key} className="boq-icell" title={col.tip ? TERM_TIP[col.tip] : undefined}>{thSort(col.key, col.label)}</span>)}
                </div>
                {itemsPageList.map((item) => <React.Fragment key={item.id}>
                    <div
                        role="row"
                        tabIndex={0}
                        aria-expanded={item.id === openId}
                        data-iid={item.id}
                        className={`boq-irow${item.id === openId ? ' is-open' : ''}${item.critical ? ' is-crit' : ''}`}
                        style={{ gridTemplateColumns: gridCols }}
                        onClick={() => pick(item.id)}
                        onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); pick(item.id); } }}
                    >
                        <span className={`boq-icell is-name${(item.name || '').length > 45 ? ' is-longname' : ''}`}><b title={item.name}>{item.code ? `${item.code} · ` : ''}{item.name}</b>
                            {item.sec ? <em className="boq-secchip" title={item.sec}>{item.sec}</em> : null}
                            {item.critical ? <i className="boq-badge is-crit">حرج</i> : null}
                            {item.preds.some((p) => p.lag < 0) ? <i className="boq-badge is-neg" title="فيه علاقة بفارق سالب — البند بيدخل في اللي قبله (تداخل)">فارق سالب</i> : null}
                            {item.preds.some((p) => (p as { inferred?: boolean }).inferred) ? <i className="boq-badge is-inferred" title="التطبيق استنتج إن البند ده بييجي بعد البند اللي قبله في نفس القسم — من ترتيب المقايسة. تقدر تغيّره من مراجعة العلاقات">رابط مستنتج</i> : null}
                            {item.prodSrc === 'est' ? <i className="boq-badge is-est" title="إنتاجية البند تقدير مبدئي بالوحدة، راجعها">تقدير مبدئي</i> : null}
                            <em className="boq-ichev" role="img" aria-label={item.id === openId ? 'اقفل التفاصيل' : 'تفاصيل البند'} title={item.id === openId ? 'اقفل التفاصيل' : 'تفاصيل البند'}>⋯</em>
                            <button
                                type="button"
                                className="boq-idel"
                                title="حذف البند — تقدر ترجّعه بزر «تراجع»"
                                aria-label={`حذف «${item.name}»`}
                                onClick={(event) => { event.stopPropagation(); delItem(item.id); }}
                            >×</button></span>
                        {/* على الموبايل التواريخ لازم تبان مع كل صف من غير ما تفتح البند */}
                        <span className="boq-icell boq-idates-row">
                            <bdi dir="ltr">{fmtDate(itemStart(project, item))}</bdi>
                            <span className="boq-idates-arrow" aria-hidden="true">←</span>
                            <bdi dir="ltr">{fmtDate(itemFinish(project, item))}</bdi>
                            <span className="boq-idates-dur">{itemDurLabel(item, project)}</span>
                        </span>
                        {ITEM_COLS.filter((col) => itemCols.includes(col.key)).map((col) => <span key={col.key} className="boq-icell" data-label={col.label}>{col.render(item, project)}</span>)}
                    </div>
                    {item.id === openId && open ? <div className="boq-idetail" aria-label="تفاصيل البند">
            {/* التواريخ أول حاجة في التفاصيل: صف الموبايل مش بيعرضها، فأول ما البند يتفتح لازم تبان */}
            <div className="boq-ifullname"><b>{open.code ? `${open.code} · ` : ''}{open.name}</b></div>
            <div className="boq-idates">
                <span>من <bdi dir="ltr">{fmtDate(itemStart(project, open))}</bdi></span>
                <span>إلى <bdi dir="ltr">{fmtDate(itemFinish(project, open))}</bdi></span>
                <span>{itemDurLabel(open, project)}</span>
            </div>
            <Editor
                    planned={itemPlanned(open, an.statusIdx)}
                    key={open.id}
                    item={open}
                    project={project}
                    baseline={baseline.items.find((item) => item.id === open.id)}
                    onChange={changeItem}
                    onStage={(stage) => update(withLinks({ ...project, items: project.items.map((item) => (item.id === open.id ? { ...item, stage } : item)) }, open.id))}
                    onClose={() => setOpenId(null)}
                    onDelete={() => delItem(open.id)}
                    onWhatIf={(days) => update({ ...project, whatIf: days === null ? null : { id: open.id, days } })}
                    onUnpin={() => { update({ ...project, items: project.items.map((item) => (item.id === open.id ? { ...item, pin: 0 } : item)) }); setToast('شيلنا التثبيت عن البند.'); }}
                    onPinHere={() => { const d = Math.max(0, Math.round(open.es || 0)); update({ ...project, items: project.items.map((item) => (item.id === open.id ? { ...item, pin: d } : item)) }); setToast(`البند اتثبّت على يوم ${d + 1} — شيل التثبيت`); }}
                />
                    </div> : null}
                </React.Fragment>)}
                {itemsFiltered.length > itemsPageList.length ? <div className="boq-morerows">
                    <button type="button" className="boq-btn" onClick={() => setItemsShown((n) => n + pageChunk)}>عرض المزيد ({arBand(itemsFiltered.length - itemsPageList.length)} فاضل)</button>
                    <small>معروض {arBand(itemsPageList.length)} من {arBand(itemsFiltered.length)} — استخدم البحث فوق للوصول لأي بند على طول.</small>
                </div> : null}
                {schedule.items.length === 0 && <p className="boq-muted">مفيش بنود. ارفع مقايسة من فوق أو ابدأ من مكتبة البنود.</p>}
            </div>
        </Group>
        </section>}

        {page === 'schedule' && <section className="boq-sec" id="boq-s4">
        <Group label="الجدول التفصيلي" heading>
            <details className="boq-details" id="boq-detail-table"><summary>اعرض الجدول التفصيلي للبنود ({schedule.itemCount || schedule.items.length} بند)</summary>
            <input className="boq-input" value={schedQ} onChange={(event) => setSchedQ(event.target.value)} placeholder="ابحث في الجدول بالاسم أو الكود…" aria-label="ابحث في الجدول التفصيلي" />
            {sortToggle}
            {divPicker}{secMergeBar}
            <div className="boq-dtwrap" style={{ ...(dtW > 0 ? { ['--dt-name' as string]: `${dtW}px`, ['--dt-minw' as string]: `${dtW + 330}px` } : {}) }}>
            <div className="boq-table">
                <div className="boq-tr boq-th">
                    <span className="boq-seq">م</span><span className="is-name">البند<ColDrag label="عرض عمود البند" onDrag={(w) => setDtName(w)} /></span><span title={TERM_TIP.Dur}>المدة (يوم)</span><span title={TERM_TIP.ES}>أبكر بداية ES</span><span title={TERM_TIP.EF}>أبكر نهاية EF</span><span title={TERM_TIP.LS}>أخر بداية LS</span><span title={TERM_TIP.LF}>أخر نهاية LF</span><span title={TERM_TIP.TF} data-label="سماحية كلية TF">TF</span><span title={TERM_TIP.FF} data-label="سماحية حرة FF">FF</span>
                </div>
                {(() => {
                    // المعلَم المحسوب صف على الشاشة بس — ماياخدش رقم صف، عشان الترقيم يطابق المقايسة
                    let seq = 0;
                    return dtPageList.map((item) => <div key={item.id} className={`boq-tr${item.critical ? ' is-critical' : ''}`}>
                    <span className="boq-seq">{item.milestone || item.id === schedule.finishId ? '' : (seq += 1)}</span>
                    <span className="is-name" data-label="البند">{item.code ? `${item.code} · ` : ''}{item.name}{item.sec ? <small className="boq-dtsec">{item.sec}{item.sub ? ` · ${item.sub}` : ''}</small> : null}</span>
                    <span data-label="المدة">{itemDurLabel(item)}</span>
                    <span data-label="أبكر بداية ES">{fmtDate(itemStart(project, item))}<small className="boq-dayn"> (يوم {item.es + 1})</small></span>
                    <span data-label="أبكر نهاية EF">{fmtDate(itemFinish(project, item))}<small className="boq-dayn"> (يوم {item.ef})</small></span>
                    <span data-label="أخر بداية LS">{fmtDate(itemLateStart(project, item))}<small className="boq-dayn">{item.ls >= 0 ? ` (يوم ${item.ls + 1})` : ''}</small></span>
                    <span data-label="أخر نهاية LF">{fmtDate(itemLateFinish(project, item))}<small className="boq-dayn"> (يوم {item.lf})</small></span>
                    <span data-label="سماحية كلية TF">{arDay(item.tf)}</span>
                    <span data-label="سماحية حرة FF">{arDay(item.ff)}</span>
                </div>); })()}
                {(() => { const total = dtFiltered.length; return total > dtShown ? <div className="boq-tr" style={{ padding: '10px 4px' }}>
                    <button type="button" className="boq-btn" onClick={() => setDtShown((n) => n + 200)}>عرض المزيد ({arBand(total - dtShown)} فاضل)</button>
                </div> : null; })()}
            </div>
            </div>
            {(() => { const q = schedQ.trim(); const real = dtFiltered.filter((x) => x.id !== schedule.finishId); const n = real.length; const pool = schedule.items.filter((item) => item.id !== schedule.finishId && (!divF || (item.sec || '') === divF)); return <p className="boq-caption boq-dtend">عرضنا كل {arBand(n)} من {arBand(pool.length)}{divF || q ? ` (${[divF ? `قسم «${divF}»` : '', q ? 'بعد البحث' : ''].filter(Boolean).join(' · ')})` : ''}.</p>; })()}
            </details>
            <Caption>التواريخ بتتحسب بأيام العمل: الراحة الأسبوعية، بالإضافة لـ{holDeduct.hit.length ? `${arDay(holDeduct.hit.length)} إجازة محسوبة على المشروع` : 'مفيش أيام إجازة جوّه المدة'} {packIsOn(project) ? '· التقويم المصري الرسمي مفعّل' : '· التقويم المصري الرسمي متعطّل على المشروع ده (الأيام اللي فوق مضافين على المشروع نفسه)'}. الرقم بين القوسين هو ترتيب يوم العمل من بداية المشروع.</Caption>
        </Group>
        </section>}

        {page === 'crews' && <section className="boq-sec" id="boq-s-crews">
        <Optimiser project={project} projectId={current.id} update={update} />
        </section>}

        {page === 'analysis' && <Suspense fallback={<p className="boq-muted">بنحمّل شاشة التحليل…</p>}><Dashboard project={project} schedule={schedule} an={an} title={current.name} onOpenItem={(id) => {
        // نفتح البند نفسه: التاب + عرض كافي من الصفوف + تمرير للصف، مش رجوع لأول تاب
        setOpenId(id);
        setPage('items');
        setItemsShown((n) => Math.max(n, 400));
        window.setTimeout(() => {
            const el = document.querySelector(`[data-iid="${id}"]`);
            if (el) { el.scrollIntoView({ block: 'center' }); } else { window.scrollTo({ top: 0 }); }
        }, 160);
    }} onGoPage={(pg) => { setPage(pg as typeof page); window.scrollTo({ top: 0 }); }} onApprove={(a) => update({ ...project, approval: a })} onApplyCloseout={(items) => update({ ...project, items })} onChange={(next) => update({ ...project, items: next.items, qDismissed: next.qDismissed, whatIf: null })} /></Suspense>}

        {page === 'analysis' && <section className="boq-sec" id="boq-s-adv">
        <Advisor project={project} update={update} />
        </section>}

        {page === 'analysis' && <section className="boq-sec" id="boq-s5">
        <Group label="العمالة والمعدات" heading>
            <Paragraph>العمالة اليومية لكل بند = عدد الأطقم × حجم الطقم (٤ للمدني و٢ لبقية التخصصات)، وتقدر تغيّرها (وتحط معدات) من محرر البند. الرسم بيوضّح الذروة علشان تظبط التوريد.</Paragraph>
            <div className="boq-mini">
                <div className="boq-stat"><span>ذروة العمالة</span><b>{an.peakWorkers} عامل</b></div>
                <div className="boq-stat"><span>يوم الذروة</span><b>{fmtDate(dateFor(project.start, an.peakDay, project.weekend))}</b></div>
                <div className="boq-stat"><span>إجمالي أيام العمل (عامل/يوم)</span><b>{money(an.manDays)}</b></div>
                <div className="boq-stat" title="بيتحسب من بيانات المعدات في محرر البند"><span>ذروة المعدات</span><b>{an.peakEquip || 'غير مسجل'}</b></div>
            </div>
            <div className="boq-legend2"><span><i style={{ background: '#5c76ad' }} />عمال لكل يوم</span></div>
            <BarChart values={bucketed(an.workers)} ticks={dayTicks(1, bucket)} color="#5c76ad" label="رسم توزيع العمالة" />
            {an.peakEquip > 0 && <>
                <div className="boq-legend2"><span><i style={{ background: '#e36d42' }} />معدات لكل يوم</span></div>
                <BarChart values={bucketed(an.equip)} ticks={dayTicks(1, bucket)} color="#e36d42" label="رسم توزيع المعدات" />
            </>}
            <CapacityPanel project={project} update={update} />
        </Group>
        </section>}

        {page === 'analysis' && <section className="boq-sec" id="boq-s6">
        <Group label="منحنى S والتقدم المخطط" heading>
            <Paragraph>المنحنى بيبيّن نسبة الإنجاز المخططة تراكميًا على مدار المشروع. الوزن بالتكلفة لو دخلت أسعار، وإلا بالمدة.</Paragraph>
            {schedule.cycle ? <Callout title="منحنى S متوقف — الجدول فيه حلقة مقفولة" tone="warning">
                <Paragraph>طول ما في حلقة مقفولة في العلاقات، الجدول نفسه مش محسوب، فأي منحنى أو نسبة إنجاز هنا هتبقى رقم كاذب. صلّح العلاقات من «مراجعة العلاقات» في صفحة الجدول، والمنحنى والمؤشرات هيرجعوا لوحدهم.</Paragraph>
            </Callout> : <>
            {!project.baselinePlan ? <p className="boq-note is-warn" role="status">مفيش خط أساس مثبّت: «المخطط» هنا من الخطة الحالية اللي بتتغير مع أي تعديل، فمش انحراف رسمي. ثبّت خط الأساس من الإعدادات.</p> : null}
            <div className="boq-mini">
                <div className="boq-stat"><span>المخطط حتى {fmtDate(parseISO(an.statusDate))}</span><b>{`${an.plannedNow.toFixed(1)}%`}</b></div>
                <div className="boq-stat"><span>الفعلي</span><b>{progRecorded ? `${an.actualNow.toFixed(1)}%` : 'غير مسجل'}</b></div>
                <div title={TERM_TIP.SPI} className={`boq-stat ${progRecorded && an.plannedNow > 0 ? (an.spi >= 0.95 ? 'is-good' : 'is-bad') : ''}`}><span>مؤشر الأداء (SPI)</span><b>{progRecorded && an.plannedNow > 0 ? an.spi.toFixed(2) : '—'}</b></div>
                <div className={`boq-stat ${an.late > 0 ? 'is-bad' : ''}`}><span>بنود متأخرة</span><b>{an.late}</b></div>
            </div>
            <Caption>الوزن بالتكلفة معناه إن البند الغالي بياخد وزن أكبر في النسبة (الأدق ماليًا). الوزن بالمدة بيعدّ كل يوم شغل بنفس الوزن (الأقرب للجدول). الفرق بينهم طبيعي لو البنود الغالية غير الطويلة.</Caption>
            <div className="boq-legend2"><span><i style={{ background: '#5c76ad' }} />المخطط</span><span>{progRecorded ? <><i style={{ background: '#d62839' }} />الفعلي (من قسم المتابعة)</> : 'الفعلي: غير مسجل — سجّله من قسم المتابعة'}</span></div>
            <SCurve cum={an.cum} ticks={scurveTicks} statusIdx={an.statusIdx} actual={an.actualNow} planned={an.plannedNow} hasActual={progRecorded} />
            </>}
        </Group>
        </section>}

        {page === 'cost' && <section className="boq-sec" id="boq-s7">
        <Group label="التكلفة والتدفق النقدي" heading>
            {project.items.length > 0 && (() => {
                const documented = (it: Item) => it.prodSrc === 'lib' || it.prodSrc === 'user' || !!normFor(it.name);
                const doc = project.items.filter(documented).length;
                return <Recognition names={project.items.map((it) => it.name)} rev={project} prodDoc={doc} prodEst={project.items.length - doc} fileDur={((project.calendars && project.calendars.length) ? project.items.length : project.items.filter((it) => it.startISO && it.endISO).length)} />;
            })()}
            <Paragraph>حط سعر الوحدة لكل بند بالجنيه. التكلفة بتتحسب = الكمية × السعر، وبتتوزع على أيام تنفيذ البند، فتقدر تشوف صرف كل شهر. الأسعار في المشروع النموذجي تجريبية للتجربة بس. ولو المقايسة اللي رفعتها فيها عمود سعر الوحدة، السعر بيتاخد منها تلقائيًا.</Paragraph>
            {(() => { const sp = splitTotals(project.items); if (!(sp.total > 0)) return null; return <p className="boq-note">تقسيم التكلفة: مواد <b>{money(sp.m)}</b> · عمالة <b>{money(sp.l)}</b> · معدات <b>{money(sp.e)}</b> — من إجمالي {money(sp.total)} ج.م.{sp.est ? ` ${arBand(sp.est)} بنسب استرشادية (تقدير) — عدّلها من تفاصيل البند.` : ' كل النسب متحددة.'}</p>; })()}
            <div className="boq-pricebox">
                <div><b>{missingRates ? `${arBand(missingRates)} من ${project.items.length} من غير سعر` : 'كل البنود مسعّرة'}</b><small>{missingRates ? 'التقدير التلقائي بيقدّر سعر الوحدة بالسوق المصري، والأسعار بتتوسم «تقديري» وتقدر تعدّلها.' : 'عدّل أي سعر من الجدول تحت.'}</small></div>
                <div className="boq-tools">
                    {missingRates ? <button type="button" className="boq-btn is-primary" disabled={priceBusy || aiBusy} title={priceBusy || aiBusy ? 'التقدير شغال دلوقتي — استنى لما يخلص' : `بيقدّر سعر ${arBand(missingRates)} ناقص`} onClick={() => { askThen({ title: 'تقدير الأسعار الناقصة', body: `هتتقدّر أسعار ${arBand(missingRates)} تلقائيًا. الأسعار دي تقديرية من تقدير السوق المصري (مش تغذية أسعار لحظية) وهتتعلّم «تقديري». الخدمة المجانية بترد كل 45 ثانية تقريبًا، فأول سعر ممكن ياخد دقيقة أو أكتر — استنى والشريط بيفضل شغال.`, label: 'أيوه، قدّر', yes: () => void runPrices(true) }); }}>{priceBusy ? 'بيقدّر…' : 'قدّر الأسعار الناقصة تلقائيًا'}</button>
                        : null}
                    {project.items.some((item) => item.rateSrc === 'ai') && <button type="button" className="boq-btn" disabled={priceBusy || aiBusy} onClick={() => update({ ...project, items: project.items.map((item) => (item.rateSrc === 'ai' ? { ...item, rate: 0, rateSrc: undefined } : item)) })}>امسح الأسعار التقديرية</button>}
                </div>
                {priceProg ? <AiBar label="بيقدّر الأسعار…" prog={priceProg} /> : null}
                {priceNote ? <p className="boq-note">{priceNote}</p> : null}
                <BulkPricing
                    items={project.items}
                    totalNow={an.totalCost}
                    canUndo={!!bulkUndo}
                    onApply={(rates) => {
                        setBulkUndo(project.items.map((it) => ({ id: it.id, rate: it.rate || 0, rateSrc: it.rateSrc })));
                        update({ ...project, items: project.items.map((it) => { const r = rates.get(it.id); return r ? { ...it, rate: r.rate, rateSrc: r.src } : it; }) });
                    }}
                    onUndo={() => {
                        if (!bulkUndo) return;
                        const m = new Map(bulkUndo.map((row) => [row.id, row]));
                        update({ ...project, items: project.items.map((it) => { const row = m.get(it.id); return row ? { ...it, rate: row.rate, rateSrc: row.rateSrc } : it; }) });
                        setBulkUndo(null);
                    }}
                />
                <PriceDbPanel />
                <Caption>تاريخ الأسعار: {ratesDateLabel}. المصدر: التقدير التلقائي (تقدير السوق المصري) أو أسعارك بإيدك أو من ملفك. راجع الأسعار قبل أي عرض أو عقد.</Caption>
                {(() => {
                    const dbl = schedule.items.filter((c) => c.inclRebar && c.rate && kindOf(c.name) === 'concrete' && schedule.items.some((r) => kindOf(r.name) === 'rebar' && elementOf(r.name) === elementOf(c.name) && r.rate));
                    return dbl.length ? <p className="boq-note is-warn">احتمال حساب الحديد مرتين: سعر خرسانة ({dbl.map((c) => c.name).join('، ')}) متعلّم «شامل الحديد» وفي نفس الوقت بند حديد نفس العنصر ليه سعر. صفّر سعر الحديد أو شيل علامة «شامل».</p> : null;
                })()}
            </div>
            <div className="boq-mini">
                <div className="boq-stat"><span>{priceSplit.none > 0 ? `إجمالي البنود المسعّرة (مش نهائي) — ${arBand(priceSplit.none)} من غير سعر` : `إجمالي التكلفة (ج.م)${priceSplit.mixed ? ' — تقديرية' : ''}`}</span><b>{money(an.totalCost)}</b>{(priceSplit.mixed || priceSplit.none > 0) ? <small className="boq-muted">منها مؤكد {money(priceSplit.conf)} · تقديري {money(priceSplit.est)}{priceSplit.unk > 0 ? ` (منها ${money(priceSplit.unk)} بسعر من غير مصدر)` : ''}{priceSplit.none ? ` · و${arBand(priceSplit.none)} بلا سعر مش داخل الرقم` : ''}</small> : null}</div>
                <div className="boq-stat"><span>{`متوسط الصرف الشهري${priceSplit.none ? ' (جزئي)' : ''}`}</span><b>{an.months.length ? `${money(an.totalCost / an.months.length)} ج.م` : '0'}</b>{priceSplit.none ? <small className="boq-muted">من المسعّر بس</small> : null}</div>
                <div className="boq-stat"><span>{`أعلى شهر صرف${priceSplit.none ? ' (جزئي)' : ''}`}</span><b>{an.months.length && an.totalCost > 0 ? `${money(Math.max(...an.months.map((row) => row.cost)))} ج.م` : '—'}</b>{an.months.length ? <small className="boq-muted">{(an.months.slice().sort((x, y) => y.cost - x.cost)[0] || { label: '' }).label}{priceSplit.none ? ' · من المسعّر بس' : ''}</small> : null}</div>
                <div className="boq-stat"><span>{`تكلفة يوم العمل${priceSplit.none ? ' (جزئي)' : ''}`}</span><b>{schedule.total ? `${money(an.totalCost / schedule.total)} ج.م` : '0'}</b>{priceSplit.none ? <small className="boq-muted">من المسعّر بس</small> : null}</div>
                {priceSplit.none ? <p className="boq-note" style={{ flexBasis: '100%' }}>{`التلات أرقام اللي فوق محسوبة من التكلفة المسعّرة بس: ${arBand(priceSplit.none)} من ${schedule.itemCount || schedule.items.length} بند من غير سعر ومش داخل الحساب، فالمتوسط وأعلى شهر وتكلفة يوم العمل أقل من الحقيقة — مش رقم نهائي.`}</p> : null}
            </div>
            {(() => {
                // F10: التدفق الشهري كامل (شهر/مبلغ/تراكمي) + تحذير تركيز لو شهر واحد فوق 50%
                const months = an.months;
                if (!months.length || !(an.totalCost > 0)) return null;
                const sum = months.reduce((acc, m) => acc + m.cost, 0);
                if (!(sum > 0)) return null;
                const top = months.slice().sort((a, b) => b.cost - a.cost)[0];
                const pct = (top.cost / sum) * 100;
                return <>
                    {pct > 50 ? <p className="boq-note is-warn" role="alert">الصرف مركّز في شهر واحد: <b>{top.label}</b> لوحده فيه <b>{pct.toFixed(1)}%</b> من التكلفة ({money(top.cost)} من {money(sum)} ج.م). راجع توزيع البنود على الشهور قبل ما تعتمد التدفق النقدي.</p> : null}
                    <div className="boq-sub">التدفق النقدي الشهري</div>
                    <div className="boq-table-wrap"><table className="boq-table is-cash">
                        <thead><tr><th>الشهر</th><th>الصرف (ج.م)</th><th>التراكمي (ج.م)</th></tr></thead>
                        <tbody>
                            {months.map((m) => <tr key={m.key}><td className="is-month" data-k="الشهر">{m.label}</td><td data-k="الصرف" dir="ltr">{money(m.cost)}</td><td data-k="التراكمي" dir="ltr">{money(m.cum)}</td></tr>)}
                            <tr className="is-total"><td data-k="الشهر"><b>الإجمالي</b></td><td data-k="الصرف" dir="ltr"><b>{money(sum)}</b></td><td data-k="التراكمي" dir="ltr"><b>{money(months[months.length - 1].cum)}</b></td></tr>
                        </tbody>
                    </table></div>
                </>;
            })()}
            {(() => {
                const ranked = schedule.items.map((it) => ({ it, cost: costOf(it) })).filter((r) => r.cost > 0).sort((a, b) => b.cost - a.cost);
                const total = ranked.reduce((sum, r) => sum + r.cost, 0);
                if (!total) return null;
                let cum = 0;
                return <>
                    <div className="boq-sub">أعلى 10 بنود في التكلفة</div>
                    <div className="boq-pareto">
                        {ranked.slice(0, 10).map(({ it, cost }) => {
                            const pct = (cost / total) * 100; cum += pct;
                            return <div className="boq-pareto-row" key={it.id}>
                                <span className="boq-pareto-name" title={it.name}>{it.name.length > 70 ? `${it.name.slice(0, 68).trim()}…` : it.name}</span>
                                <span className="boq-pareto-bar"><i style={{ width: `${Math.max(2, pct)}%` }} /></span>
                                <span className="boq-pareto-val">{money(cost)}<small>{Math.round(pct)}% · تراكمي {Math.round(cum)}%</small></span>
                            </div>;
                        })}
                    </div>
                    <Caption>البنود اللي فوق هي اللي تستاهل تركيزك في التفاوض وجدولة الدفعات — أي تغيير في سعرها بيحرّك إجمالي المشروع أكتر من غيرها.</Caption>
                </>;
            })()}
            {an.totalCost > 0
                ? <>
                    <div className="boq-legend2"><span><i style={{ background: '#73a89a' }} />صرف الشهر</span><span><i style={{ background: '#d62839' }} />التراكمي</span></div>
                    <BarChart values={an.months.map((row) => row.cost)} ticks={monthTicks} color="#73a89a" label="التدفق النقدي الشهري" line={an.months.map((row) => row.cum)} lineColor="#d62839" lineLabel="التراكمي" />
                    <div className="boq-scroll">
                        <table className="boq-table2">
                            <thead><tr><th>الشهر</th><th>صرف الشهر</th><th>التراكمي</th><th>%</th></tr></thead>
                            <tbody>{an.months.map((row) => <tr key={row.key}><td data-k="الشهر" className="is-k">{row.label}</td><td data-k="صرف الشهر">{money(row.cost)}</td><td data-k="التراكمي">{money(row.cum)}</td><td data-k="% التراكمي">{Math.round((row.cum / an.totalCost) * 100)}%</td></tr>)}</tbody>
                        </table>
                    </div>
                    {an.topMonths.length ? <><div className="boq-sub">أعلى 3 دفعات شهرية</div><div className="boq-scroll"><table className="boq-table2"><thead><tr><th>الشهر</th><th>المبلغ</th><th>% من الإجمالي</th><th>أكبر بند فيه</th></tr></thead><tbody>{an.topMonths.map((m) => <tr key={m.label}><td data-k="الشهر" className="is-k">{m.label}</td><td data-k="المبلغ">{money(m.cost)}</td><td data-k="% من الإجمالي">{Math.round(m.pct)}%</td><td data-k="أكبر بند فيه">{m.item}</td></tr>)}</tbody></table></div><Caption>لو شهر واحد عالي بشكل مبالغ فيه، غيّر «شروط الدفع» للبند الكبير (دفعة مقدمة أو استلام مواد) عشان الصرف يتوزع.</Caption></> : null}
                </>
                : <p className="boq-note">لسه مفيش أسعار. اكتب سعر الوحدة في الجدول تحت وهيظهر الرسم والتدفق النقدي.</p>}
            <CashTerms project={project} update={update} an={an} />
            <div className="boq-rows boq-scroll">
                <div className="boq-row is-head"><span>البند</span><span>سعر الوحدة</span><span>التكلفة</span></div>
                {schedule.items.filter((item) => !isComputedRow(item)).map((item) => <div className="boq-row" key={item.id}>
                    <span className="boq-rn"><b className="boq-rn-name">{item.name}</b>{isAdjustmentName(item.name) ? <em className="boq-est" title="صف تعديل سعري على بند سابق: بيدخل التكلفة بس، ومش نشاط في الجدول">صف تعديل سعري</em> : null}<small>{item.qty} {item.unit}{item.extraCost ? <em className="boq-est">+{money(item.extraCost)} تعافي</em> : null}{item.rateSrc === 'ai' ? <em className="boq-est">تقدير السوق</em> : item.rateSrc === 'file' ? <em className="boq-est is-file">من الملف</em> : item.rateSrc === 'manual' ? <em className="boq-est is-manual">تعديل يدوي</em> : item.rateSrc === 'db' ? <em className={`boq-est${dbEmpty() ? '' : ' is-db'}`}>{dbEmpty() ? 'من قاعدة الأسعار (مش محمّلة على الجهاز ده)' : 'من قاعدة أسعارك'}</em> : <em className="boq-est is-nosrc">بدون مصدر</em>}</small></span>
                    <span className="boq-cellsug"><DNum min={0} inputMode="decimal" placeholder="0" aria-label={`سعر ${item.name}`} blankZero value={item.rate || 0} onCommit={(v) => setItem(item.id, { rate: Math.max(0, v), rateSrc: 'manual' })} /><SugBtn pop get={() => suggestRate(item)} apply={(v) => setItem(item.id, { rate: v, rateSrc: 'manual' })} /></span>
                    <span>{money(costOf(item))}</span>
                    <div className="boq-rowx">
                        <label>شروط الدفع <select value={item.pay || ''} onChange={(e) => setItem(item.id, { pay: (e.target.value || undefined) as Item['pay'] })}><option value="">على التنفيذ</option><option value="advance">دفعة مقدمة 30%</option><option value="delivery">استلام مواد 50%</option></select></label>
                        {kindOf(item.name) === 'concrete' ? <label><input type="checkbox" checked={!!item.inclRebar} onChange={(e) => setItem(item.id, { inclRebar: e.target.checked })} /> السعر شامل الحديد</label> : null}
                    </div>
                </div>)}
            </div>
        </Group>
        </section>}

        {page === 'progress' && <section className="boq-sec" id="boq-s8">
            <p className="boq-caption boq-baseline-state" role="status">{project.baselinePlan ? `خط الأساس: مجمّد في ${fmtDate(new Date(project.baselinePlan.at))}` : 'خط الأساس: مش مثبّت — «المخطط» هنا من الخطة الحالية، والمقارنة هتتحسب أول ما تثبّته.'}</p>
        <Group label="المتابعة: الفعلي مقابل المخطط" heading>
            <Paragraph>اختار تاريخ المتابعة واكتب نسبة الإنجاز الفعلية لكل بند، والتطبيق يقارنها بالمخطط ويطلعلك البنود المتأخرة ومؤشر الأداء. البند اللي لسه ما اتسجّلش ليه إنجاز بيظهر «لم يُسجَّل بعد» ومش بيتحسب متأخر.</Paragraph>
            {project.sanityFlags && project.sanityFlags.length ? <div className="boq-callout is-warn">
                <b>{`فيه ${arBand(project.sanityFlags.length)} قيمة خارج المدى المتوقع — سيبتها زي ما إنت كاتبها.`}</b>
                <ul className="boq-flaglist">{project.sanityFlags.slice(0, 8).map((f, i) => <li key={i}>{`${f.label}: ${f.value} (المتوقع ${f.lo}–${f.hi})${f.used !== undefined && f.used !== f.value ? ` — الحساب استخدم ${f.used}` : ''}`}</li>)}</ul>
                <button type="button" className="boq-btn" onClick={() => {
                    const cl = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Number.isFinite(v) ? v : lo));
                    update({ ...project,
                        rulesV: cl(project.rulesV || 0, 0, 999),
                        capacity: cl(project.capacity || 0, 0, 10000),
                        curing: project.curing == null ? project.curing : cl(project.curing, 0, 365),
                        cash: project.cash ? { advance: cl(project.cash.advance, 0, 100), retention: cl(project.cash.retention, 0, 100), tax: cl(project.cash.tax, 0, 100) } : project.cash,
                        delays: project.delays ? project.delays.map((d) => ({ ...d, days: cl(d.days, 0, 3650) })) : project.delays,
                        items: project.items.map((it) => ({ ...it,
                            pin: cl(it.pin, 0, 20000), manual: cl(it.manual, 0, 3650), qty: cl(it.qty, 0, 1e7),
                            rate: cl(it.rate || 0, 0, 1e9), crew: cl(it.crew || 1, 1, 500), prod: cl(it.prod || 20, 0.0001, 1e6),
                            preds: (it.preds || []).map((q) => ({ ...q, lag: cl(q.lag, -3650, 3650) })),
                        })),
                        sanityFlags: undefined });
                    setToast('اتطبّقت الحدود المقترحة على القيم اللي وافقت عليها.');
                }}>طبّق الحدود المقترحة</button>
            </div> : null}
            <div className="boq-tools">
                <label className="boq-field"><span>تاريخ المتابعة</span>
                    <DateField label="تاريخ المتابعة" value={project.statusDate || todayISO()} onChange={(v) => update({ ...project, statusDate: v })} />
                </label>
                <button type="button" className="boq-btn" onClick={() => { askThen({ title: 'اضبط الفعلي = المخطط', body: 'ده هيكتب «الإنجاز الفعلي» لكل بند مساوي للمخطط لحد تاريخ المتابعة — يعني هيتسجل إنجاز ما حدش أكده، وكل تقارير المتابعة هتطلع كأنها متابعة حقيقية. مفيد لتجربة أو لعرض، ومتستعملوش على مشروع شغال.', label: 'أيوه، اضبط', danger: true, yes: () => update({ ...project, items: project.items.map((item) => {
                    const row = byId.get(item.id);
                    return row ? { ...item, progress: itemPlanned(row, an.statusIdx) } : item;
                }) }) }); }}>اضبط الفعلي = المخطط</button>
                <button type="button" className="boq-btn is-quiet" onClick={() => update({ ...project, items: project.items.map((item) => ({ ...item, progress: undefined })) })}>امسح الإنجاز المسجل</button>
            </div>
            {an.statusIdx < 0 ? <p className="boq-note">تاريخ المتابعة ({fmtFull(parseISO(an.statusDate))}) قبل بداية المشروع، فالمخطط صفر. غيّر تاريخ المتابعة لتاريخ داخل مدة المشروع علشان تتقارن بالمخطط.</p> : null}
            <div className="boq-tools"><button type="button" className="boq-btn" onClick={() => { setPage('analysis'); window.setTimeout(() => document.getElementById('boq-s-adv')?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 120); }}>مستشار التعافي: احسب أثر التأخير وشوف الحلول المقترحة</button></div>
            {(() => {
                const costPartial = an.byCost && an.costCoverage.priced < an.costCoverage.total;
                const weightLabel = !an.byCost ? 'المخطط (موزون بالمدة)' : costPartial ? 'المخطط (موزون بالتكلفة — جزئي)' : 'المخطط (موزون بالتكلفة)';
                const actualLabel = !an.byCost ? 'الفعلي (موزون بالمدة)' : costPartial ? 'الفعلي (موزون بالتكلفة — جزئي)' : 'الفعلي (موزون بالتكلفة)';
                const diffLabel = !an.byCost ? 'الفرق (بالمدة)' : costPartial ? 'الفرق (بالتكلفة الجزئية)' : 'الفرق (بالتكلفة)';
                const weightNote = !an.byCost
                    ? 'مفيش بند مسعّر في المشروع، فمفيش وزن بالتكلفة — الأرقام فوق موزونة بالمدة: كل يوم شغل نفس الوزن.'
                    : costPartial
                        ? `التكلفة جزئية: ${an.costCoverage.priced} من ${arBand(an.costCoverage.total)} مسعّرة بس. الوزن بالتكلفة بيغطي المسعّر، والباقي مش داخل الوزن — ما تقراهوش كوزن كامل.`
                        : 'الفرق بين الرقمين: «موزون بالتكلفة» بيدّي البند الغالي وزن أكبر، و«موزون بالمدة» بيدّي كل يوم شغل نفس الوزن. المخطط والفرق بيتحسبوا بالتكلفة.';
                return <div className="boq-mini">
                    <div className="boq-stat"><span>{weightLabel}</span><b>{`${an.plannedNow.toFixed(1)}%`}</b></div>
                    <div className="boq-stat"><span>{actualLabel}</span><b>{progRecorded ? `${an.actualNow.toFixed(1)}%` : 'غير مسجل'}</b></div>
                    {an.byCost ? <div className="boq-stat"><span>الفعلي (موزون بالمدة)</span><b>{progRecorded ? `${an.actualDur.toFixed(1)}%` : 'غير مسجل'}</b></div> : null}
                    <p className="boq-note" style={{ flexBasis: '100%' }}>{weightNote}</p>
                    <div className={`boq-stat ${progRecorded && an.plannedNow > 0 ? (an.actualNow >= an.plannedNow ? 'is-good' : 'is-bad') : ''}`}><span>{diffLabel}</span><b dir="ltr">{progRecorded && an.plannedNow > 0 ? `${an.actualNow - an.plannedNow > 0 ? '+' : ''}${(an.actualNow - an.plannedNow).toFixed(1)}%` : '—'}</b></div>
                </div>;
            })()}
            <div className="boq-rows boq-scroll">
                <div className="boq-row is-track is-head"><span>البند</span><span>مخطط</span><span>فعلي %</span><span>الحالة</span></div>
                {trackPageList.map((item) => {
                    const tag = trackLabel(item);
                    return <div className="boq-row is-track" key={item.id}>
                        <span className="boq-rn">{item.name}<small>{item.code}</small></span>
                        <span>{Math.round(itemPlanned(item, an.statusIdx))}%</span>
                        <span className="boq-cellsug"><DNum min={0} max={100} inputMode="numeric" aria-label={`إنجاز ${item.name}`} blankZero value={Math.round((item.progress || 0) * 10) / 10} onCommit={(v) => setItem(item.id, { progress: Math.max(0, Math.min(100, v)) })} /></span>
                        <span className={`boq-tag ${tag.cls}`}>{tag.text}</span>
                    </div>;
                })}
                {schedule.items.length > trackPageList.length ? <div className="boq-morerows"><button type="button" className="boq-btn" onClick={() => setTrackShown((n) => n + trackChunk)}>عرض المزيد ({arBand(schedule.items.length - trackPageList.length)} فاضل)</button><small>معروض {arBand(trackPageList.length)} من {arBand(schedule.items.length)}.</small></div> : null}
            </div>
            <EvmPanel project={project} projectId={current.id} update={update} an={an} />
            <DelayLog project={project} update={update} />
        </Group>
        </section>}

        {page === 'settings' && <section className="boq-sec" id="boq-s-theme">
        <Group label="المظهر" heading>
            <Paragraph>اختار شكل التطبيق. الاختيار محفوظ على الجهاز ده وبيتطبق على كل مشاريعك.</Paragraph>
            <div className="boq-themes" role="group" aria-label="اختيار المظهر">
                {THEMES.map((t) => <button key={t.id} type="button" className={`boq-theme-opt${theme === t.id ? ' is-on' : ''}`} aria-pressed={theme === t.id} onClick={() => setTheme(t.id)}>
                    <i className={`boq-theme-sw is-${t.id}`} aria-hidden="true" /><span>{t.label}</span>
                </button>)}
            </div>
        </Group>
        </section>}

        {page === 'account' && <section className="boq-sec" id="boq-s-cloud">
        <Group label="الملف الشخصي والحفظ" heading>
            <div className="boq-sub">بياناتك</div>
            <div className="boq-lib-add boq-auth">
                <input className="boq-input" placeholder="الاسم" value={prof.name} onChange={(e) => setProfRaw({ ...prof, name: e.target.value })} />
                <input className="boq-input" placeholder="الشركة" value={prof.company} onChange={(e) => setProfRaw({ ...prof, company: e.target.value })} />
                <input className="boq-input" placeholder="الوظيفة (مثال: مهندس تخطيط)" value={prof.title} onChange={(e) => setProfRaw({ ...prof, title: e.target.value })} />
            </div>
            <Caption>البيانات دي بتتحفظ على جهازك وبتظهر في أعلى القايمة، وبتتحفظ في حسابك لو داخل.</Caption>
            <div className="boq-sub">ملفات على جهازك</div>
            <Paragraph>احفظ المشروع كملف على جهازك وارجع افتحه في أي وقت، حتى من غير إنترنت أو حساب.</Paragraph>
            <div className="boq-tools">
                <button type="button" className="boq-btn is-primary" onClick={() => saveProjectFile(false)}>احفظ المشروع الحالي كملف</button>
                <button type="button" className="boq-btn" onClick={() => saveProjectFile(true)}>احفظ كل المشاريع + المكتبة</button>
                <label className="boq-btn boq-upload">افتح ملف مشروع<input type="file" accept=".json,application/json" onChange={(event) => void openProjectFile(event)} /></label>
            </div>
            {fileMsg && <p className="boq-export-msg is-ok" role="status">{fileMsg}</p>}
            <div className="boq-sub">الحساب والسحابة</div>
            {cUser === undefined ? <Caption>بيحمّل الحساب…</Caption> : !cUser ? <>
                <Paragraph>سجّل ببريد إلكتروني وكلمة سر (مجاني) عشان مشاريعك تتحفظ في السحابة وتفتحها من أي جهاز وتشاركها. من غير حساب الشغل بيفضل على جهازك زي ما هو.</Paragraph>
                <div className="boq-lib-add boq-auth">
                    <input className="boq-input" type="email" autoComplete="email" placeholder="البريد الإلكتروني" value={cEmail} onChange={(e) => setCEmail(e.target.value)} />
                    <input className="boq-input" type="password" autoComplete="current-password" placeholder="كلمة السر (6 حروف أو أكتر)" value={cPw} onChange={(e) => setCPw(e.target.value)} />
                    <button type="button" className="boq-btn is-primary" disabled={cBusy || !cEmail || !cPw} onClick={() => void authDo('in')}>دخول</button>
                    <button type="button" className="boq-btn" disabled={cBusy || !cEmail || !cPw} onClick={() => void authDo('up')}>إنشاء حساب</button>
                    <button type="button" className="boq-btn is-quiet" disabled={cBusy || !cEmail} onClick={() => void authDo('reset')}>نسيت كلمة السر</button>
                </div>
            </> : <>
                {cBlocked ? <p className="boq-note">الإدارة أوقفت الحفظ والمزامنة السحابية لحسابك. شغلك على جهازك شغال عادي ومحفوظ محلياً.</p> : null}
                <Paragraph>داخل بحساب <b dir="ltr">{cUser.email}</b>{cUser.emailVerified ? '' : ' (البريد الإلكتروني لسه متفعّلش: المشاريع اللي بتتشارك بالبريد الإلكتروني مش هتظهر لحد ما تفعّله من البريد الإلكتروني اللي بعتناه)'}.</Paragraph>
                <div className="boq-tools">
                    <button type="button" className="boq-btn is-quiet" onClick={doLogout}>تسجيل خروج</button>
                    {!cUser.emailVerified && <button type="button" className="boq-btn is-quiet" onClick={() => { void (cm && cm.resendVerify().then((r) => setCMsg(r.ok ? 'بعتنا إيميل التفعيل تاني.' : `مقدرناش نبعت الإيميل (${r.code}).`)).catch(() => setCMsg('استنى شوية وجرّب تاني.'))); }}>ابعت إيميل التفعيل تاني</button>}
                </div>
                <div className="boq-sub">المشروع الحالي: {current.name}</div>
                {!current.cloudId ? <div className="boq-tools"><button type="button" className="boq-btn is-primary" disabled={cBusy} onClick={() => void enableCloud()}>{cSavingId === current.id ? <><Spin />بيتحفظ في حسابك...</> : <><IcoCloud />احفظ المشروع ده في السحابة</>}</button></div> : <>
                    <Caption>{current.role === 'viewer' ? 'قراءة فقط: تعديلاتك هنا محلية ومش بتتحفظ.' : current.role === 'editor' ? 'عندك صلاحية تعديل.' : 'إنت المالك.'} {syncNote}</Caption>
                    {current.role === 'owner' && cRemote && <div className="boq-share">
                        <label className="boq-field"><span>مشاركة باللينك (لأي حد مسجّل الدخول)</span>
                            <select value={cRemote.linkAccess || 'none'} onChange={(e) => void (cm && current.cloudId && cm.setLinkAccess(current.cloudId, e.target.value as 'none' | 'view' | 'edit'))}>
                                <option value="none">متقفل (بالبريد الإلكتروني بس)</option><option value="view">أي حد معاه اللينك يشوف بس</option><option value="edit">أي حد معاه اللينك يعدّل</option>
                            </select></label>
                        {cRemote.linkAccess && cRemote.linkAccess !== 'none' && <div className="boq-tools"><CopyButton text={`${window.location.origin}/#/p/${current.cloudId}`} label="انسخ لينك المشاركة" /></div>}
                        <div className="boq-lib-add boq-auth">
                            <input className="boq-input" type="email" placeholder="إيميل الشخص" value={shareMail} onChange={(e) => setShareMail(e.target.value)} />
                            <select value={shareRole} onChange={(e) => setShareRole(e.target.value as 'editor' | 'viewer')}><option value="viewer">قراءة فقط</option><option value="editor">تعديل</option></select>
                            <button type="button" className="boq-btn is-primary" disabled={!/.+@.+\..+/.test(shareMail)} onClick={() => { void (cm && current.cloudId && cm.shareEmail(current.cloudId, current.name, cUser, shareMail, shareRole).then(() => { setCMsg(`اتشارك مع ${shareMail}. هيشوفه في «الحساب والسحابة» لما يسجل بنفس البريد الإلكتروني ويفعّله.`); setShareMail(''); }).catch((e) => setCMsg(`مقدرتش أشارك: ${humanCode(String((e as Error).message || e))}`))); }}>شارك</button>
                        </div>
                        {[...Object.keys(cRemote.editors || {}).map((k) => ({ k, r: 'تعديل' })), ...Object.keys(cRemote.viewers || {}).map((k) => ({ k, r: 'قراءة' }))].map((x) => <div key={x.k} className="boq-sharerow"><span dir="ltr">{x.k.replace(/,/g, '.')}</span><span>{x.r}</span><button type="button" className="boq-btn is-quiet" onClick={() => void (cm && current.cloudId && cm.unshareEmail(current.cloudId, x.k))}>شيل</button></div>)}
                    </div>}
                    <div className="boq-tools">
                        <button type="button" className="boq-btn is-quiet" onClick={() => void unlinkCloud(false)}>افصله عن السحابة (يفضل على جهازي)</button>
                        {current.role === 'owner' && <button type="button" className="boq-btn is-quiet" onClick={() => void unlinkCloud(true)}>امسحه من السحابة</button>}
                    </div>
                </>}
                {cRows.length > 0 && <>
                    <div className="boq-sub">مشاريعك ومشاريع اتشاركت معاك ({cRows.length})</div>
                    {cRows.map(cloudRow)}
                </>}
            </>}
            {cMsg && <p className={`boq-export-msg ${cMsgErr ? 'is-err' : 'is-ok'}`} role={cMsgErr ? 'alert' : 'status'}>{cMsg}</p>}
        </Group>
        <Group label="إدارة المشاريع" heading>
            <Paragraph>كل مشاريعك: افتح، غيّر الاسم، اعمل نسخة (حفظ باسم)، احفظ في السحابة أو امسح. المشروع المحفوظ في حسابك بيتزامن أوتوماتيك مع كل تعديل.</Paragraph>
            <div className="boq-liblist">
                {lib.list.map((entry) => <div key={entry.id} className={`boq-librow${entry.id === current?.id ? ' is-current' : ''}`}>
                    <input className="boq-input" defaultValue={entry.name || 'مشروع بدون اسم'} aria-label={`اسم المشروع ${entry.name || 'مشروع بدون اسم'}`} onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== entry.name) renameEntry(entry.id, v); }} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
                    <span className="boq-libmeta">{`${arBand((entry.project.items || []).length)}`}{lastEditFor(entry) ? ` · آخر تعديل ${fmtDate(new Date(lastEditFor(entry)))}` : ' · من غير تعديلات مسجّلة'}</span>
                    <span className={`boq-savebadge${(cloudOn && entry.cloudId) ? ' is-cloud' : ''}`}>{(cloudOn && entry.cloudId) ? <><IcoCloud />{`في حسابك — بيتزامن أوتوماتيك${entry.role === 'editor' ? ' (عندك تعديل)' : entry.role === 'viewer' ? ' (قراءة بس)' : ''}`}</> : <><IcoDevice />على جهازك بس</>}</span>
                    <div className="boq-tools">
                        {entry.id !== current?.id ? <button type="button" className="boq-btn" disabled={libOpening === entry.id} onClick={() => openEntry(entry.id)}>{libOpening === entry.id ? 'بيفتح…' : 'افتح'}</button> : <span className="boq-muted">مفتوح دلوقتي</span>}
                        <button type="button" className="boq-btn is-quiet" onClick={() => saveEntryFile(entry.id)}>حفظ باسم (ملف)</button>
                                        <button type="button" className="boq-btn is-quiet" onClick={() => duplicateEntry(entry.id)}>نسخة في حسابي</button>
                        {!entry.cloudId && cUser && !cBlocked ? <><button type="button" className="boq-btn is-quiet" disabled={cBusy} onClick={() => void enableCloudFor(entry.id)}>{cSavingId === entry.id ? <><Spin />بيتحفظ...</> : <><IcoCloud />احفظ في السحابة</>}</button>{cSavingId === entry.id && cSaveNote ? <span className="boq-muted" role="status">{cSaveNote}</span> : null}</> : null}
                        <button type="button" className="boq-btn is-quiet" onClick={() => askDeleteEntry(entry.id)}>مسح</button>
                    </div>
                </div>)}
            </div>
            <div className="boq-modal-acts">
                <button type="button" className="boq-btn is-primary" onClick={() => { newProject(); window.scrollTo({ top: 0 }); }}>+ مشروع جديد</button>
            </div>
        </Group>
        </section>}

        {page === 'settings' && <section className="boq-sec" id="boq-s9">
        <Group label="إعدادات المشروع" heading>
            <div className="boq-settings">
                <label className="boq-field">
                    <span>تاريخ البداية</span>
                    <DateField label="تاريخ البداية" value={project.start} onChange={(v) => v && update({ ...project, start: v })} />
                </label>
                <label className="boq-field">
                    <span>تاريخ التسليم (اختياري)</span>
                    <DateField key={dlTick} label="ميعاد التسليم" value={project.deadline || ''} onChange={(v) => {
                        const finishISO = fmtISO(end);
                        if (v && project.items.length > 0 && v < finishISO) { setDlPending(v); return; }
                        setDlPending(null); update({ ...project, deadline: v });
                    }} />
                </label>
                <div className="boq-field">
                    <span>راحة أسبوعية</span>
                    <div className="boq-pills">
                        {[{ value: '5,6', label: 'الجمعة والسبت' }, { value: '5', label: 'الجمعة بس' }, { value: '0,6', label: 'السبت والأحد' }].map((option) => <button
                            key={option.value}
                            type="button"
                            className={`boq-pill${project.weekend.slice().sort().join(',') === option.value ? ' is-on' : ''}`}
                            onClick={() => {
                                const next = option.value.split(',').map(Number);
                                const res = applyWeekend(project, next);
                                update({ ...project, weekend: next, ...(res.calendars.length ? { calendars: res.calendars } : {}) });
                                if (res.changed) setToast(`إعداد الإجازة اتغيّر على ${res.changed} تقويم مستورد — الجدول اتعاد حسابه بالتواريخ الجديدة.`);
                            }}
                        >{option.label}</button>)}
                    </div>
                </div>
            </div>
            {dlPending && (() => {
                const gap = Math.round((Date.parse(fmtISO(end)) - Date.parse(dlPending)) / 86400000);
                return <div className="boq-callout is-warning" role="alert">
                    <p className="boq-callout-t">ميعاد التسليم اللي اخترته قبل نهاية الجدول</p>
                    <p className="boq-note is-err">التسليم {fmtFull(parseISO(dlPending))} والنهاية المحسوبة {fmtFull(end)} — يعني الجدول متأخر <b>{gap}</b> يوم تقويمي. مفيش حفظ تلقائي: لازم تأكيد صريح.</p>
                    <div className="boq-tools">
                        <button type="button" className="boq-btn is-primary" onClick={() => { update({ ...project, deadline: dlPending }); setDlPending(null); setToast('اتحفظ ميعاد التسليم — الجدول متأخر عنه، والاعتماد هيطلب قرار موثق.'); }}>أيوه، احفظ التسليم قبل النهاية</button>
                        <button type="button" className="boq-btn" onClick={() => { setDlPending(null); setDlTick((t) => t + 1); }}>إلغاء</button>
                    </div>
                </div>;
            })()}
            <div className="boq-field boq-egcal">
                <span>تقويم الإجازات المصري (رسمي)</span>
                <div className="boq-tools">
                    <button type="button" role="switch" aria-checked={packIsOn(project)} aria-label="استخدام التقويم المصري الرسمي" className={`boq-switch${packIsOn(project) ? ' is-on' : ''}`} title={packIsOn(project) ? 'التقويم المصري الرسمي محسوب على المشروع ده' : 'التقويم المصري الرسمي مش محسوب على المشروع ده'} onClick={() => update({ ...project, holidayPack: { ...(project.holidayPack || defaultPack()), on: !packIsOn(project) } })}><span className="boq-switch-knob" aria-hidden /><span className="boq-switch-lbl">استخدام التقويم المصري الرسمي</span><b>{packIsOn(project) ? 'مفعّل' : 'متعطّل'}</b></button>
                </div>
                {holImpact ? (() => { const dayMs = 86400000; const dd2 = Math.round((parseISO(holImpact.to.end).getTime() - parseISO(holImpact.from.end).getTime()) / dayMs); return <p className="boq-note">{holImpact.packOn
                    ? (dd2 > 0 ? `التقويم المصري أخّر نهاية المشروع ${arDay(dd2)} تقويمي (بسبب الإجازات اللي وقعت جوّه المدة): من ${fmtFull(parseISO(holImpact.from.end))} لـ ${fmtFull(parseISO(holImpact.to.end))}. ${holImpact.to.total === holImpact.from.total ? `أيام العمل ثابتة (${holImpact.to.total} يوم) والتواريخ هي اللي اتزحزحت.` : `أيام العمل كمان اتغيرت: بقت ${arDay(holImpact.to.total)} بدل ${holImpact.from.total} (${holImpact.to.total > holImpact.from.total ? '+' : ''}${holImpact.to.total - holImpact.from.total})، لأن فيه مدد مربوطة بتواريخ (تأخيرات أو بدايات مثبتة) فالإجازات بتزحزحها.`}` : (Number(String(project.start).slice(0, 4)) < HOLIDAY_COVERAGE.from ? `التقويم المصري في التطبيق مغطّي من ${HOLIDAY_COVERAGE.from}، والمشروع ده قبلها، فالإجازات الرسمية مش محسوبة عليه.` : 'مفيش إجازة من التقويم المصري جوّه مدة المشروع، فالتواريخ ما اتغيرتش.'))
                    : (dd2 > 0 ? `لو فعّلته النهاية هتتأخر ${arDay(dd2)} تقويمي: من ${fmtFull(parseISO(holImpact.from.end))} لـ ${fmtFull(parseISO(holImpact.to.end))} (أيام العمل ثابتة ${holImpact.to.total} يوم). المشاريع المحفوظة ما بتتغيرش لوحدها.` : (Number(String(project.start).slice(0, 4)) < HOLIDAY_COVERAGE.from ? `التقويم المصري في التطبيق مغطّي من ${HOLIDAY_COVERAGE.from}، والمشروع ده قبلها، فالإجازات الرسمية مش محسوبة عليه — ضيفها بإيدك لو محتاجها.` : (packIsOn(project) ? `التقويم المصري مفعّل بالفعل، ومش بيضيف يوم جديد: ${arDay(holDeduct.hit.length)} إجازة جوّه المدة محسوبة على المشروع.` : `التقويم المصري متعطّل على المشروع ده. ${holDeduct.hit.length ? `${arDay(holDeduct.hit.length)} إجازة مضافين على المشروع بإيدك ومحسوبين بالفعل` : 'ومفيش أيام إجازة جوّه المدة دلوقتي'}.`)))}</p>; })() : null}
                {(() => { const endISO = holImpact ? holImpact.to.end : fmtISO(end); const endY = Number(endISO.slice(0, 4)); const startY = Number(String(project.start).slice(0, 4)); return <>
                    {endY > HOLIDAY_COVERAGE.to ? <p className="boq-note">التقويم الرسمي مغطّي لحد سنة {HOLIDAY_COVERAGE.to}، والمشروع ده بينتهي في {endY} — الإجازات الرسمية بعد {HOLIDAY_COVERAGE.to} مش محسوبة، فالنهاية ممكن تكون قبل معادها. ضيف الإجازات المهمة بإيدك من «إجازات إضافية بتضيفها بنفسك» تحت.</p> : null}
                    {startY < HOLIDAY_COVERAGE.from ? <p className="boq-note">التقويم الرسمي المصري في التطبيق مغطّي من سنة {HOLIDAY_COVERAGE.from}، والمشروع ده بيبدأ في {startY} — يعني الإجازات الرسمية للسنين اللي قبله مش محسوبة، والنهاية ممكن تكون متأخرة عن معادها الحقيقي. ضيفها بإيدك من «إجازات إضافية بتضيفها بنفسك» تحت لو المشروع قديم.</p> : null}
                </>; })()}
                {project.holidayPack && project.holidayPack.on ? <>
                    <Caption>التقويم مغطّي لحد سنة {HOLIDAY_COVERAGE.to} — الإجازات الثابتة رسمية، والأعياد الإسلامية وشم النسيم تواريخها تقديرية (ممكن تتحرك يوم حسب رؤية الهلال وقرار الحكومة). اقفل أي إجازة متعتبرهاش، ورمضان مش إجازة رسمية فهو متعطّل لحد ما تفعّله (ساعات العمل بتقل).</Caption>
                    <div className="boq-egchips">
                        {EG_HOLIDAYS.filter((h) => h.dates[h.dates.length - 1] >= project.start && h.dates[0] <= (holImpact ? holImpact.to.end : fmtISO(end))).map((h) => {
                            const pk = project.holidayPack || defaultPack();
                            const on = h.optional ? pk.opt.includes(h.id) : !pk.off.includes(h.id);
                            const toggle = () => update({ ...project, holidayPack: h.optional ? { ...pk, opt: on ? pk.opt.filter((x) => x !== h.id) : pk.opt.concat([h.id]) } : { ...pk, off: on ? pk.off.concat([h.id]) : pk.off.filter((x) => x !== h.id) } });
                            const first = fmtDate(parseISO(h.dates[0])); const last = fmtDate(parseISO(h.dates[h.dates.length - 1]));
                            // كام يوم من العطلة دي جوه مدة المشروع فعلًا — الرقم اللي بيتخصم
                            const inside = h.dates.filter((d) => hitSet.has(d)).length;
                            return <button key={h.id} type="button" className={`boq-pill${on ? ' is-on' : ''}`} aria-pressed={on} onClick={toggle} title={h.approx ? 'تاريخ تقريبي' : 'تاريخ ثابت'}>{on ? '✓ ' : ''}{h.name} · {first}{h.dates.length > 1 ? ` ← ${last}` : ''}{h.approx ? ' (تقريبي)' : ''}{inside > 0 ? <b className="boq-holin"> · {inside} جوه المدة</b> : null}</button>;
                        })}
                    </div>
                </> : null}
            </div>
            <div className="boq-field">
                <span>إجازات إضافية بتضيفها بنفسك (بتتخصم من أيام العمل)</span>
                <div className="boq-tools">
                    <DateField label="تاريخ الإجازة" value={holidayInput} onChange={(iso) => setHolidayInput(iso)} />
                    <button type="button" className="boq-btn" onClick={addHoliday} disabled={!holidayInput}>+ أضف إجازة</button>
                </div>
                <div className="boq-chips2">
                    {(project.holidays || []).map((day) => <span key={day}>{fmtFull(parseISO(day))}{hitSet.has(day) ? <b className="boq-holin"> · جوه المدة</b> : null}<button type="button" aria-label={`شيل إجازة ${day.slice(8, 10)}/${day.slice(5, 7)}/${day.slice(0, 4)}`} onClick={() => update({ ...project, holidays: (project.holidays || []).filter((other) => other !== day) })}>×</button></span>)}
                    {!(project.holidays || []).length ? <em className="boq-muted">مفيش إجازات مضافة. الجدول بيحسب الراحة الأسبوعية بس.</em> : <em className="boq-muted">إجازات مضافة ({(project.holidays || []).length}) — دوس × عشان تشيل أي إجازة.</em>}
                </div>
            </div>
            <details className="boq-field">
                <summary className="boq-muted" style={{ cursor: 'pointer' }}>خيارات متقدمة: موافقة إرسال بيانات المشروع لمزوّد الذكاء</summary>
                <AiConsentRow />
                <em className="boq-muted">التقدير والاقتراحات المحسوبة مش بيتبعتوا لوحدهم: بيتبعتوا بس لما تضغط بنفسك وبعد موافقتك على إرسال بيانات المشروع لمزوّد خارجي لمعالجتها.</em>
            </details>
                        <NumberField label="فترة معالجة الخرسانة بين الصبّات (أيام)" value={project.curing ?? DEFAULT_CURING} onChange={(curing) => update(applyCuring({ ...project, curing: Math.max(0, Math.round(curing)) }, true))} hint="فارق نهاية ← بداية بين قواعد ← أعمدة ← أسقف. التغيير بيتطبّق على العلاقات الموجودة"  suggest={() => ({ value: 7, basis: 'الكود المصري للخرسانة بيطلب معالجة 7 أيام على الأقل للأسمنت العادي قبل التحميل الكامل' })} />
            <div className="boq-tools">
                <button type="button" className="boq-btn is-quiet" onClick={() => setDemoConfirm(true)}>رجّع المشروع النموذجي</button>
                <button type="button" className="boq-btn is-quiet" onClick={restoreBackup}>استرجع آخر نسخة احتياطية</button>
                <button type="button" className="boq-btn" onClick={downloadBackup}>نزّل نسخة احتياطية من كل مشاريعك</button>
                <span className="boq-ver boq-ver-set">إصدار النسخة: <b>{typeof __BUILD__ !== 'undefined' ? __BUILD__ : 'dev'}</b></span>
                {confirmClear
                    ? <>
                        <span className="boq-note is-warn" role="alert">هتتمسح {arBand(project.items.length)} من مشروع «{current?.name || project.name || 'من غير اسم'}»{project.items.length ? ' وعلاقاتها ومتابعتها' : ''}. تقدر تتراجع بعدها لمدة ثواني.</span>
                        <button type="button" className="boq-btn is-danger" onClick={() => { const back = project; update(emptyProject()); setOpenId(null); setConfirmClear(false); setToast(`اتمسح ${arBand(back.items.length)}`); setUndo(() => () => { projectRef.current = back; update(back); setToast('رجّعنا المشروع زي ما كان'); }); }}>أيوه، امسح الكل</button>
                        <button type="button" className="boq-btn" onClick={() => setConfirmClear(false)}>لا</button>
                    </>
                    : <button type="button" className="boq-btn is-quiet" onClick={() => setConfirmClear(true)}>امسح كل البنود</button>}
            </div>
            {/* الجملة دي بتتبع الحالة الحقيقية للمشروع: في السحابة ولا على الجهاز بس — مفيش رسالة محفوظة قديمة بتظهر هنا */}
            <Caption>{cUser && current.cloudId
                ? 'المشروع ده محفوظ في حسابك ومتزامن، وتقدر تفتحه من أي جهاز.'
                : cUser
                    ? 'المشروع ده على جهازك بس — مش في حسابك. ارفعه من «احفظ في السحابة» عشان تفتحه من أي جهاز.'
                    : 'الشغل بيتحفظ على جهازك بس، ومحدش تاني بيشوفه. سجّل دخول وارفع المشروع للسحابة عشان تفتحه من أي جهاز.'}</Caption>
        </Group>
        <Group label="خط الأساس (الخطة الأصلية)" heading>
            <p className="boq-note">لقطة مجمّدة للخطة — ما بتتغيرش مع المتابعة أو تعديل المدد، إلا لما تثبّت خطة جديدة بنفسك</p>
            {(() => {
                const diff = compareBaseline(project.baselinePlan, schedule);
                if (!diff) return <div className="boq-tools">
                    <span className="boq-note">لسه مفيش خط أساس. ثبّت الخطة الحالية عشان تقارن بيها التأخير بعد كده.</span>
                    <button type="button" className="boq-btn is-primary" onClick={() => { update({ ...project, baselinePlan: freezeBaseline(schedule) }); setToast('اتثبت خط الأساس — أي تغيير بعد كده هيتقارن بيه'); }}>ثبّت الخطة الحالية كخط أساس</button>
                </div>;
                const at = new Date(diff.baseTotal >= 0 ? project.baselinePlan!.at : '');
                const stamp = `${at.getDate()}/${(at.getMonth() + 1)}/${at.getFullYear()}`;
                return <>
                    <div className="boq-mini">
                        <div className="boq-stat"><span>خط الأساس (يوم)</span><b>{diff.baseTotal}</b></div>
                        <div className="boq-stat"><span>الخطة الحالية (يوم)</span><b>{diff.nowTotal}</b></div>
                        <div className={`boq-stat ${diff.totalDelta > 0 ? 'is-bad' : diff.totalDelta < 0 ? 'is-good' : ''}`}><span>الفرق</span><b>{diff.totalDelta > 0 ? `+${diff.totalDelta}` : diff.totalDelta}</b></div>
                        <div className={`boq-stat ${diff.slipped.length ? 'is-bad' : ''}`}><span>بنود اتأخرت</span><b>{diff.slipped.length}</b></div>
                    </div>
                    <Caption>{diff.onPlan ? `الخطة مطابقة لخط الأساس المثبت في ${stamp}.` : `خط الأساس مثبت في ${stamp}. ${diff.slipped.length ? `أكتر بند اتأخر: ${diff.slipped[0].name} (+${diff.slipped[0].days} يوم). ` : ''}${diff.added ? `${arBand(diff.added)} جديد. ` : ''}${diff.removed ? `${arBand(diff.removed)} اتشال. ` : ''}`}</Caption>
                    <div className="boq-tools">
                        <button type="button" className="boq-btn is-quiet" onClick={() => { askThen({ title: 'تثبيت خط أساس جديد', body: 'هتثبت الخطة الحالية كخط أساس جديد، والخط القديم هيتشال.', label: 'أيوه، ثبّت', danger: true, yes: () => { update({ ...project, baselinePlan: freezeBaseline(schedule) }); setToast('اتثبت خط أساس جديد'); } }); }}>ثبّت الخطة الحالية كخط أساس جديد</button>
                        <button type="button" className="boq-btn is-quiet" onClick={() => { askThen({ title: 'مسح خط الأساس', body: 'هتشيل خط الأساس؟ المقارنة هتختفي.', label: 'أيوه، امسح', danger: true, yes: () => { const next = { ...project }; delete next.baselinePlan; update(next); setToast('اتشال خط الأساس'); } }); }}>امسح خط الأساس</button>
                    </div>
                </>;
            })()}
        </Group>
        <Group label="سجل التعديلات" heading>
            <p className="boq-note">آخر التغييرات المهمة على المشروع (بنود، علاقات، أسعار، إنجاز)</p>
            {(() => {
                const entries = (project.log || []).slice(-15).reverse();
                if (!entries.length) return <p className="boq-note">لسه مفيش تعديلات مسجلة على المشروع ده.</p>;
                return <div className="boq-verlist">
                    {entries.map((row, index) => {
                        const at = new Date(row.at);
                        const stamp = `${String(at.getDate()).padStart(2, '0')}/${String(at.getMonth() + 1).padStart(2, '0')} ${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`;
                        return <div className="boq-verrow" key={`${row.at}-${index}`}><span>{row.text}</span><small>{stamp}</small></div>;
                    })}
                </div>;
            })()}
        </Group>
        <Group label="سجل نسخ المشروع" heading>
            <p className="boq-note">آخر 20 نسخة بتتسجل مع التعديلات — تقدر ترجع لأي واحدة. لو مساحة الجهاز ضاقت، الحفظ بيكمل من غير لقطة وبيقولك في سطر.</p>
            {(() => {
                const versions = loadVersions(current.id).slice(-8).reverse();
                if (!versions.length) return <p className="boq-note">لسه مفيش نسخ محفوظة للمشروع ده — أول تعديل هيعمل نسخة.</p>;
                return <div className="boq-verlist">
                    {versions.map((row) => {
                        const at = new Date(row.at);
                        const stamp = `${at.getDate()}/${(at.getMonth() + 1)} ${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`;
                        const snapshot = row.project as Project | null;
                        const items = snapshot && Array.isArray(snapshot.items) ? snapshot.items.length : 0;
                        return <div className="boq-verrow" key={row.at}>
                            <span>{stamp}</span>
                            <small>{arBand(items)}</small>
                            <button type="button" className="boq-btn is-quiet" aria-label={`استرجع نسخة ${stamp} — ${arBand(items)}`} onClick={() => setVerAsk({ at: row.at, stamp, items })}>استرجع</button>
                        </div>;
                    })}
                </div>;
            })()}
        </Group>
        </section>}

        {page === 'settings' && <section className="boq-sec" id="boq-s10">
        <Group label="تصدير" heading>
            <Paragraph>نزّل تقرير Excel أو PDF جاهز، وإنت اللي تختار الأقسام اللي تظهر فيه: الجدول، جانت، العمالة، منحنى S، الأسعار، التدفق النقدي، المتابعة وغيرها.</Paragraph>
            <div className="boq-tools">
                <button type="button" className="boq-btn is-primary" onClick={() => setExportOpen(true)}>⬇ تصدير</button>
            </div>
            <Paragraph>ولو عايز تنسخ البيانات وتلصقها في أي مكان:</Paragraph>
            <div className="boq-tools">
                <CopyButton text={tsv} label="انسخ للإكسل (بالتكلفة)" variant="secondary" />
                <CopyButton text={csv} label="انسخ CSV" variant="secondary" />
                <CopyButton text={json} label="انسخ JSON" variant="secondary" />
                <CopyButton text={report} label="انسخ تقرير ملخص" variant="secondary" />
            </div>
        </Group>
        </section>}

        <Closing>الحساب كله على جهازك بطريقة المسار الحرج (CPM). الإنتاجيات والأسعار التقديرية أرقام استرشادية، عدّلها على شغلك.</Closing>
        </main>
        <nav className="boq-tabbar" aria-label="الأقسام">
            {nav.filter((entry) => TAB_MAIN.includes(entry.id)).map((entry) => <button key={entry.id} type="button" className={page === entry.id ? 'is-on' : ''} onClick={() => { setMoreOpen(false); setPage(entry.id); window.scrollTo({ top: 0 }); }}><i><NavIco k={entry.id} /></i><span>{entry.label}</span></button>)}
            <button type="button" className={`${!TAB_MAIN.includes(page) || moreOpen ? 'is-on' : ''}`} aria-expanded={moreOpen} onClick={() => setMoreOpen((v) => !v)}><i>⋯</i><span>المزيد</span></button>
            {moreOpen && createPortal(<>
            <div className="boq-more-back" onClick={() => setMoreOpen(false)} />
            <div className="boq-more" role="menu"><div className="boq-more-head"><strong>المزيد</strong><button type="button" className="boq-x" aria-label="اقفل" onClick={() => setMoreOpen(false)}>×</button><div className="boq-moresel"><span className="boq-caption">المشروع الحالي</span><select value={current.id} aria-label="اختار المشروع" onChange={(event) => { switchTo(event.target.value); setMoreOpen(false); }}>{lib.list.map((entry) => { const same = lib.list.filter((x) => x.name === entry.name); const idx = same.findIndex((x) => x.id === entry.id) + 1; return <option key={entry.id} value={entry.id}>{`${entry.name}${same.length > 1 ? ` (${idx})` : ''}`}</option>; })}</select></div></div>{nav.filter((entry) => !TAB_MAIN.includes(entry.id)).map((entry) => <button key={entry.id} type="button" role="menuitem" className={page === entry.id ? 'is-on' : ''} onClick={() => { setMoreOpen(false); setPage(entry.id); window.scrollTo({ top: 0 }); }}><i><NavIco k={entry.id} /></i><span>{entry.label}</span></button>)}<button type="button" role="menuitem" onClick={() => { setMoreOpen(false); setLibOpen(true); }}><i><NavIco k="projects" /></i><span>مكتبة المشاريع</span></button></div>
            </>, document.body)}
        </nav>
        <Search
            open={searchOpen}
            onClose={() => setSearchOpen(false)}
            projects={lib.list.map((e) => ({ id: e.id, name: e.name }))}
            items={project.items.map((it) => ({ id: it.id, code: it.code, name: it.name, sec: it.sec }))}
            onPickProject={(id) => switchTo(id)}
            onPickItem={(id) => { setOpenId(id); setPage('items'); setItemsShown((n) => Math.max(n, 400)); window.scrollTo({ top: 0 }); }}
        />
        {toast ? <div className="boq-toast" role="status">{toast}{undo ? <button type="button" className="boq-linkbtn" style={{ marginInlineStart: 10, color: 'inherit', textDecoration: 'underline' }} onClick={() => { if (staleBlock) { setToast('التراجع ما اتحفظش: تاب تاني عدّل نفس المشروع بعد ما فتحت الصفحة دي. اعمل ريفريش وكرّر — شغلك اللي في التاب التاني ما اتغيّرش.'); return; } const fn = undo; setUndo(null); setToast(''); fn(); }}>تراجع</button> : null}</div> : null}
        {mapSheets && <ImportMapDialog guessed={mapGuessed} sheets={mapSheets} onClose={() => setMapSheets(null)} onImport={(lines, note, skipped) => { lastImportSkipped = skipped || []; lastImportUnknown = []; lastImportDateCols = []; setMapSheets(null); offerImport(lines, `${note} `, mapFileName); }} />}
        {pendingImport && (() => {
            const names = new Set(project.items.map((it) => `${it.name}|${it.qty}`));
            const dup = pendingImport.lines.filter((l) => { const f = l.split('\t'); return names.has(`${f[0]}|${Number(f[1])}`); }).length;
            const allDup = dup >= Math.max(1, Math.round(pendingImport.lines.length * 0.9));
            return <div className="boq-modal-back" onClick={() => setPendingImport(null)}>
                <div className="boq-modal boq-imp" role="dialog" aria-label="استيراد الملف" onClick={(event) => event.stopPropagation()}>
                    <div className="boq-modal-head"><h2>استيراد الملف</h2><button type="button" className="boq-x" aria-label="اقفل" onClick={() => setPendingImport(null)}>×</button></div>
                    <p className="boq-map-help">الملف فيه {arBand(pendingImport.lines.length)}، والمشروع الحالي «{current.name}» فيه {arBand(project.items.length)}. تحب تعمل إيه؟</p>
                    {(() => {
                        const names = pendingImport.lines.map((l) => l.split('\t')[0]);
                        const doc = names.filter((n) => !!normFor(n)).length;
                        return <Recognition names={names} rev={pendingImport} compact prodDoc={doc} prodEst={names.length - doc} />;
                    })()}
                    {dup > 0 ? <p className="boq-note">{allDup ? 'الملف ده اتستورد قبل كده في المشروع ده (نفس البنود والكميات).' : `${arBand(dup)} من الملف موجودين في المشروع بنفس الاسم والكمية.`}</p> : null}
                    <div className="boq-imp-acts">
                        <button type="button" className="boq-btn is-primary" onClick={() => chooseImport('new')}>مشروع جديد باسم الملف (مقترح)</button>
                        <button type="button" className="boq-btn" disabled={allDup} onClick={() => chooseImport('add')}>أضفهم للمشروع الحالي</button>
                        <button type="button" className="boq-btn" onClick={() => chooseImport('replace')}>استبدل بنود المشروع الحالي</button>
                        <button type="button" className="boq-btn is-quiet" onClick={() => setPendingImport(null)}>إلغاء</button>
                    </div>
                </div>
            </div>;
        })()}
        {exportOpen && (() => {
            // التحذير ده بيقول الحقيقة اللي المستلم هيلاقيها: الجدول مش معتمد ولا هيتعتمد قبل ما الملاحظات تتحل
            const ap = approvalState(scheduleQuality(schedule, project), 90);
            const blocked = ap.key === 'invalid' || ap.key === 'review';
            return <div className="boq-modal-back" onClick={() => { if (!exporting) setExportOpen(false); }}>
            <div className="boq-modal" role="dialog" aria-label="تصدير" onClick={(event) => event.stopPropagation()}>
                <div className="boq-modal-head"><h2>تصدير</h2><button type="button" className="boq-x" aria-label="اقفل" disabled={exporting} onClick={() => setExportOpen(false)}>×</button></div>
                {(() => { const pd = pendingDecisions(project); const pend = pd.blocking; const sugg = pd.suggested; return pend > 0 ? <div className="boq-export-msg is-warn" role="alert">
                    <b>فاضل {pend} قرار معلّق قبل الاعتماد.</b>{sugg > 0 ? <><br /><span className="boq-muted">+{sugg === 1 ? 'اقتراح واحد' : sugg === 2 ? 'اقتراحين' : sugg <= 10 ? `${sugg} اقتراحات` : `${sugg} اقتراح`} في الطابور — مش مانعين للاعتماد.</span></> : null}
                    <br />التصدير مش هيتوقف، بس اللي هيستلم الملف هيشوف قرارات لسه محتاجة قرارك — زي بوابة الاعتماد بالظبط.
                </div> : null; })()}
                {blocked ? <div className="boq-export-msg is-warn" role="alert">
                    <b>الجدول ده «{ap.label}» — الاعتماد مقفول.</b>
                    <br />التصدير مش هيتوقف، بس اللي هيستلم الملف مش هيقدر يعتمد الجدول قبل ما تتحل: {ap.reasons.join('، ')}.
                </div> : null}
                <div className="boq-export-sec">
                    <span className="boq-export-cap">1 · تصدير الجدول الزمني (يفتح في بريمافيرا أو MS Project)</span>
                    <div className="boq-modal-acts">
                        <button type="button" className="boq-btn is-primary" title="XER — افتحه من File ← Open في بريمافيرا" onClick={() => exportChecked('xer')}>⬇ بريمافيرا (XER)</button>
                        <button type="button" className="boq-btn" onClick={() => exportChecked('xml')}>⬇ MS Project (XML)</button>
                    </div>
                    <p className="boq-p">الملف بيتنزّل بكل البنود والعلاقات والتواريخ عشان تكمّل عليه في برنامج إدارة المشاريع.</p>
                    
                </div>
                <div className="boq-export-sec">
                    <span className="boq-export-cap">2 · الأقسام اللي هتظهر في التقرير</span>
                    <p className="boq-p">علّم على الأقسام اللي عايزها في التقرير.</p>
                    <div className="boq-modal-quick"><button type="button" className="boq-btn is-quiet" onClick={() => setPicked(SECTIONS.map((entry) => entry.id))}>تحديد الكل</button><button type="button" className="boq-btn is-quiet" onClick={() => setPicked([])}>إلغاء الكل</button></div>
                    <div className="boq-checks">
                        {SECTIONS.map((entry) => <label key={entry.id} className={picked.includes(entry.id) ? 'is-on' : ''}>
                            <input type="checkbox" checked={picked.includes(entry.id)} onChange={() => toggleSec(entry.id)} />
                            <span><b>{entry.label}</b><small>{entry.hint}{(entry.id === 'prices' || entry.id === 'cashflow') && !hasPrices ? ' · (مفيش أسعار لسه)' : ''}</small></span>
                        </label>)}
                    </div>
                </div>
                {orphanAsk ? <div className="boq-export-msg is-warn" role="alert">
                    <b>{arBand(orphanAsk.ids.length)} مفيش بينهم أي علاقة تبعية (لا سابق ولا لاحق).</b>
                    <br />البنود دي هتظهر في الجدول كأنها بتبدأ من أول يوم. تحب تربطهم بمحرك العلاقات التلقائي الأول ولا تصدّر زي ما هو؟
                    <div className="boq-modal-acts">
                        <button type="button" className="boq-btn is-primary" onClick={linkOrphansAndExport}>اربطهم وأكمل التصدير</button>
                        <button type="button" className="boq-btn" onClick={() => { const kind = orphanAsk.kind; setOrphanAsk(null); void runExport(kind, true); }}>صدّر زي ما هو</button>
                        <button type="button" className="boq-btn is-quiet" onClick={() => setOrphanAsk(null)}>إلغاء</button>
                    </div>
                </div> : null}
                <div className="boq-export-sec">
                    <span className="boq-export-cap">3 · التقرير (PDF / Excel)</span>
                    <div className="boq-modal-acts">
                        <button type="button" className="boq-btn" disabled={exporting} onClick={() => { if (screenPdf) { setExportOpen(false); setScreenPrint(true); setToast('معاينة الطباعة بنفس شكل الشاشة — من الزرار اللي فوق اختار «اطبع / احفظ PDF من المتصفح». '); } else { void runExport('pdf'); } }}>⬇ تنزيل PDF</button>
                        <button type="button" className="boq-btn" disabled={exporting} onClick={() => void runExport('xlsx')}>⬇ تنزيل Excel (.xlsx)</button>
                    </div>
                    <details className="boq-export-more"><summary>مشكلة في تنزيل PDF؟ جرّب طريقة تانية</summary>
                    <div className="boq-modal-acts">
                        <button type="button" className="boq-btn" disabled={exporting} onClick={() => void runExport('pdf', false, true)}>معاينة PDF في تاب جديد</button>
                        <button type="button" className="boq-btn" disabled={exporting} onClick={openPrintView}>معاينة للطباعة (بديل PDF)</button>
                    </div></details>
                    <div className="boq-modal-acts" hidden>
                    </div>
                    {exportStale ? <p className="boq-export-msg is-err" role="alert">فيه نسخة جديدة من التطبيق اتنشرت والصفحة المفتوحة قديمة، فالتصدير ممكن يفشل. <button type="button" className="boq-btn is-quiet" onClick={() => window.location.reload()}>حدّث الصفحة دلوقتي</button> — شغلك محفوظ ومش هيضيع — وبعدين صدّر عادي.</p> : null}
                    {exportNote ? <p className="boq-note">{exportNote}</p> : null}
                    {expReady ? <div className="boq-exp-notes" role="status">
                        <p className="boq-exp-notes-lead">قبل التنزيل ({expReady.kind === 'xer' ? 'XER' : 'XML'}) — اقرأ الفروق دي الأول، وبعدين نزّل:</p>
                        <ul className="boq-exp-notes-list">{expReady.lines.map((l, i) => <li key={i}>{l}</li>)}</ul>
                    </div> : null}
                    {expReady ? <div className="boq-modal-acts">
                        <button type="button" className="boq-btn is-primary" onClick={() => { const r = expReady; downloadNow(r.kind, r.text, r.file, r.mime); setExportNote(`اتنزّل الملف بعد فحصه (${r.file}).`); }}>نزّل الملف دلوقتي</button>
                        <button type="button" className="boq-btn is-quiet" onClick={() => { setExpReady(null); setExportNote('مفيش حاجة اتنزّلت. الملف جاهز لما تضغط التصدير تاني.'); }}>بلاش</button>
                    </div> : null}
                    <label className="boq-check boq-export-pdfmode"><input type="checkbox" checked={screenPdf} onChange={(event) => setScreenPdf(event.target.checked)} /><span>PDF بنفس شكل الشاشة (بيفتح معاينة الطباعة للصفحة اللي انت واقف عليها — احفظها PDF من المتصفح)</span></label>
                    <label className={`boq-check boq-export-pdfmode${screenPdf ? ' is-off' : ''}`}><input type="checkbox" disabled={screenPdf} checked={pdfCover} onChange={(event) => setPdfCover(event.target.checked)} /><span>أضف صفحة غلاف للـ PDF (مساحة شعار واسم المشروع وملخص) — اختياري، والشكل الافتراضي ما بيتغيرش</span></label>
                </div>
                {interopMsg && <p className="boq-export-msg is-ok" role="status">{interopMsg}</p>}
                {exportMsg && <p className={`boq-export-msg is-${exportMsg.kind}`} role="status">{exportMsg.text}</p>}
                {exportMsg && exportMsg.kind === 'busy' ? <div className="boq-prog" aria-hidden="true"><i /></div> : null}
                <p className="boq-caption">الملف بيتنزّل مباشرة على جهازك. الـ PDF بصفحات A4 عرضية، وكل حاجة بتتولّد على جهازك. ولو التنزيل مش راضي، «معاينة للطباعة» شغالة حتى من غير نت.</p>
            </div>
        </div>;
        })()}
        {newVer && createPortal(<div className="boq-updatebar" role="alert">
            <span>{editPending ? 'فيه نسخة جديدة — اضغط تحديث لما تخلص.' : 'فيه نسخة جديدة من التطبيق جاهزة — شغلك محفوظ. اضغط «تحديث» لما تحب تنزّلها؛ مفيش تحديث لوحده.'}</span>
            <button type="button" onClick={() => { if (editPending) { askThen({ title: 'تحديث التطبيق', body: 'فيه كلام لسه ما اتسجلش — التحديث هيمسحه.', label: 'أيوه، حدّث', danger: true, yes: () => window.location.replace(window.location.pathname + '?v=' + encodeURIComponent(newVer) + '&r=' + Date.now() + window.location.hash) }); return; } window.location.replace(window.location.pathname + '?v=' + encodeURIComponent(newVer) + '&r=' + Date.now() + window.location.hash); }}>حدّث دلوقتي</button>
            <button type="button" className="boq-upd-dismiss" aria-label="إخفاء التنبيه مؤقتًا" onClick={() => setNewVer(null)}>×</button>
        </div>, document.body)}
        {(!net || netBackMsg) && createPortal(<div ref={offBarRef} className={`boq-offlinebar${net ? ' is-back' : ''}`} role="status">
            <span>{net ? netBackMsg : 'مفيش نت — كمّل شغلك عادي: كل تعديل بيتحفظ على جهازك، وأول ما الشبكة ترجع بيتزامن مع حسابك لوحده.'}</span>
        </div>, document.body)}
        {depSheet && createPortal(<div className="boq-modal-back" onClick={() => setDepSheet(null)}>
        <div className="boq-modal" role="dialog" aria-label={depSheet.title} onClick={(e) => e.stopPropagation()}>
            <div className="boq-modal-in" onClick={(e) => e.stopPropagation()}>
                <h3 className="boq-h3">{depSheet.title}</h3>
                <p className="boq-muted" style={{ fontSize: 13 }}>الأسماء كاملة — التاج في الجدول مختصر عشان ميقصّش.</p>
                <ul className="boq-issues is-scroll">{depSheet.rows.map((r, i) => <li key={i}><b>{i + 1}</b> — {r.name} <span className="boq-muted">({r.meta})</span></li>)}</ul>
                <button type="button" className="boq-btn is-primary" onClick={() => setDepSheet(null)}>اقفل</button>
            </div>
        </div>
        </div>, document.body)}
        {staleBlock && createPortal(<div className="boq-offlinebar is-back is-stale" role="alert">
            <span>تعديلك ما اتحفظش: تاب تاني عدّل نفس المشروع بعد ما فتحت الصفحة دي. اعمل ريفريش وكرّر التعديل — أو نزّل نسخة من شغلك الأول.</span>
            <button type="button" className="boq-linkbtn" style={{ marginInlineStart: 10, color: 'inherit', textDecoration: 'underline' }} onClick={() => window.location.reload()}>ريفريش</button>
        </div>, document.body)}
        {createPortal(<div className="boq-verbar">
            <span className="boq-ver" dir="ltr" title={`رقم البناء الكامل: ${typeof __BUILD__ !== "undefined" ? __BUILD__ : "dev"}`}>نسخة{"\u00A0"}{typeof __BUILD__ !== "undefined" ? __BUILD__ : "dev"}</span>
            <button type="button" className={`boq-verupd${newVer ? ' is-new' : ''}`} title="تحديث حقيقي: يمسح نسخة الكاش القديمة وينزّل آخر نسخة من السيرفر" onClick={() => {
                if (editPending) { askThen({ title: 'تحديث التطبيق', body: 'فيه كلام لسه ما اتسجلش — التحديث هيمسحه.', label: 'أيوه، حدّث', danger: true, yes: () => void hardUpdate() }); return; }
                void hardUpdate();
            }}>تحديث</button>
        </div>, document.body)}
        {screenPrint && createPortal(<div className="boq-printview is-screen" dir="rtl">
            <div className="boq-printview-bar">
                <button type="button" className="boq-btn is-primary" onClick={() => { try { window.print(); } catch (e) { void e; } }}>اطبع / احفظ PDF من المتصفح</button>
                <button type="button" className="boq-btn" onClick={() => setScreenPrint(false)}>اقفل المعاينة</button>
            </div>
            <div className="boq-printview-in"><div className="boq-screenprint" dangerouslySetInnerHTML={{ __html: screenPrintHtml() }} /></div>
        </div>, document.body)}
        {printSel && createPortal(<div className="boq-printview" dir="rtl">
            <div className="boq-printview-bar">
                <button type="button" className="boq-btn is-primary" onClick={() => { try { window.print(); } catch (e) { void e; } }}>اطبع / احفظ PDF من المتصفح</button>
                <button type="button" className="boq-btn" onClick={() => setPrintSel(null)}>اقفل المعاينة</button>
            </div>
            <div className="boq-printview-in"><PrintPages c={exportCtx} sections={printSel} /></div>
        </div>, document.body)}
    </div>;
}
