import puppeteer from 'puppeteer-core';
import crypto from 'crypto';
import fs from 'fs';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const URL0 = 'https://boq-schedule.web.app/';
const DL = '/tmp/dl'; fs.rmSync(DL, { recursive: true, force: true }); fs.mkdirSync(DL, { recursive: true });
let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => { if (cond) { pass++; console.log('PASS', name, extra); } else { fail++; console.log('FAIL', name, extra); } };

const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });

async function newTab(mobile, slow) {
    const p = await b.newPage();
    await p.setViewport(mobile ? { width: 390, height: 844, isMobile: true, hasTouch: true } : { width: 1440, height: 900 });
    const cdp = await p.createCDPSession();
    await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: DL });
    if (slow) await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 400, downloadThroughput: 400 * 1024, uploadThroughput: 200 * 1024 });
    p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
    await hookBlobs(p);
    await p.goto(URL0, { waitUntil: 'networkidle2', timeout: 60000 });
    const em = 'qa-' + crypto.randomBytes(4).toString('hex') + '@example.com', pw = crypto.randomBytes(9).toString('base64url');
    await p.type('input[type=email]', em); await p.type('input[type=password]', pw);
    await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find(b => b.textContent.includes('حساب جديد')); x && x.click(); });
    await sleep(3500);
    await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find(b => b.textContent.includes('مشروع تجريبي')); x && x.click(); });
    await sleep(1200);
    return p;
}
const clickBtn = (p, re, scope = 'document') => p.evaluate((reS, scopeS) => {
    const r = new RegExp(reS); const root = scopeS === 'modal' ? (document.querySelector('.boq-modal') || document) : document;
    const x = [...root.querySelectorAll('button')].find(b => r.test(b.textContent)); if (x) { x.click(); return 1 } return 0;
}, re.source, scope);
async function pickGanttCpm(p) {
    await clickBtn(p, /تصدير تقرير/); await sleep(600);
    await clickBtn(p, /إلغاء الكل/, 'modal'); await sleep(200);
    await p.evaluate(() => {
        for (const lab of [...document.querySelectorAll('.boq-modal .boq-checks label')]) {
            if (/مخطط جانت|الجدول الزمني التفصيلي/.test(lab.textContent)) lab.querySelector('input').click();
        }
    }); await sleep(200);
}
const waitExportDone = async (p, timeout = 120000) => {
    const t0 = Date.now();
    const r = await p.waitForFunction(() => {
        const m = document.querySelector('.boq-export-msg');
        return (!document.querySelector('.boq-modal') && document.querySelector('.boq-toast')) || (m && m.className.includes('is-err'));
    }, { timeout }).catch(() => null);
    return { done: !!r, ms: Date.now() - t0, msg: await p.evaluate(() => document.querySelector('.boq-export-msg')?.innerText || document.querySelector('.boq-toast')?.innerText || '') };
};
const hookBlobs = p => p.evaluateOnNewDocument(() => {
    window.__dl = [];
    const oc = URL.createObjectURL.bind(URL);
    URL.createObjectURL = (b) => { if (b instanceof Blob) window.__dl.push(b); return oc(b); };
});
const lastBlob = p => p.evaluate(async () => {
    const b = (window.__dl || [])[window.__dl.length - 1];
    if (!b) return null;
    const buf = new Uint8Array(await b.slice(0, 5).arrayBuffer());
    return { size: b.size, type: b.type, head: String.fromCharCode(...buf) };
});

// ---------- A: desktop, his exact repro (Gantt + CPM) ----------
{
    const p = await newTab(false, false);
    await pickGanttCpm(p);
    const stale = await p.evaluate(() => !!document.querySelector('.boq-export-msg.is-err'));
    ok('A1 no stale warning on fresh tab', !stale);
    await clickBtn(p, /تنزيل PDF/, 'modal');
    const r = await waitExportDone(p);
    ok('A2 PDF export completes', r.done && /تم التنزيل/.test(r.msg), `${(r.ms / 1000).toFixed(1)}s msg=${r.msg.slice(0, 60)}`);
    await sleep(1500);
    const bl = await lastBlob(p);
    ok('A3 PDF blob created', !!bl, bl ? `${Math.round(bl.size / 1024)}KB ${bl.type}` : 'none');
    if (bl) { ok('A4 valid %PDF header', bl.head === '%PDF-', bl.head); ok('A5 PDF size > 50KB', bl.size > 50 * 1024); }
    ok('A6 no page errors', p.errs.length === 0, p.errs.join('|').slice(0, 120));
    await p.close();
}

// ---------- B: mobile emulation + slow 3G ----------
{
    const p = await newTab(true, true);
    fs.readdirSync(DL).forEach(x => fs.unlinkSync(DL + '/' + x));
    await pickGanttCpm(p);
    await clickBtn(p, /تنزيل PDF/, 'modal');
    const r = await waitExportDone(p, 240000);
    ok('B1 mobile slow-3G PDF completes', r.done && /تم التنزيل/.test(r.msg), `${(r.ms / 1000).toFixed(1)}s msg=${r.msg.slice(0, 60)}`);
    ok('B2 no page errors', p.errs.length === 0, p.errs.join('|').slice(0, 120));
    await p.close();
}

// ---------- C: chunk load fails, same version (flaky net) -> Arabic error + print fallback ----------
{
    const p = await newTab(false, false);
    let abortPdf = true;
    await p.setRequestInterception(true);
    p.on('request', req => { if (abortPdf && req.url().includes('/chunks/jspdf')) req.abort(); else req.continue(); });
    await p.evaluate(() => { window.__printed = 0; const op = window.print; window.print = () => { window.__printed++; }; });
    await pickGanttCpm(p);
    await clickBtn(p, /تنزيل PDF/, 'modal');
    const r = await waitExportDone(p, 90000);
    ok('C1 export fails gracefully', r.done && /مكتبات التصدير/.test(r.msg), r.msg.slice(0, 90));
    ok('C2 no English technical text', !/Failed to fetch|dynamically imported|module/i.test(r.msg));
    ok('C3 error mentions print fallback', /معاينة للطباعة/.test(r.msg));
    await clickBtn(p, /معاينة للطباعة/, 'modal');
    await sleep(1500);
    const pv = await p.evaluate(() => ({ view: !!document.querySelector('.boq-printview'), pages: document.querySelectorAll('.boq-printpage').length, printed: window.__printed }));
    ok('C4 print view opens with pages', pv.view && pv.pages >= 2, `pages=${pv.pages}`);
    ok('C5 window.print auto-called', pv.printed >= 1, `printed=${pv.printed}`);
    await clickBtn(p, /اقفل المعاينة/); await sleep(400);
    ok('C6 print view closes', await p.evaluate(() => !document.querySelector('.boq-printview')));
    // recovery: stop intercepting, export succeeds without reload
    abortPdf = false;
    await clickBtn(p, /تصدير تقرير/); await sleep(500);
    await clickBtn(p, /تنزيل PDF/, 'modal');
    const r2 = await waitExportDone(p);
    ok('C7 export recovers after network back', r2.done && /تم التنزيل/.test(r2.msg), r2.msg.slice(0, 60));
    await p.close();
}

console.log(`\n== t47: ${pass} pass / ${fail} fail ==`);
await b.close();
process.exit(fail ? 1 : 0);
