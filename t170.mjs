import puppeteer from 'puppeteer-core';
import crypto from 'crypto';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
const errs = [];
p.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
p.on('console', (m) => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text().slice(0, 200)); });
await p.goto('https://boq-schedule.web.app/', { waitUntil: 'networkidle2', timeout: 60000 });
const em = 'qa-' + crypto.randomBytes(4).toString('hex') + '@example.com';
const pw = crypto.randomBytes(9).toString('base64url');
console.log('ACCOUNT', em, pw);
await p.type('input[type=email]', em);
await p.type('input[type=password]', pw);
await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('حساب جديد')); x && x.click(); });
await sleep(3600);
// check admin nav absent for qa (bottom nav + sidebar)
const navTxt = await p.evaluate(() => document.body.innerText);
console.log('ADMIN-NAV-ABSENT-QA', !/الإدارة/.test(navTxt));
// onboarding: sample project (has no rulesV -> banner expected)
await p.evaluate(() => { const x = [...document.querySelectorAll('.boq-ob-choice')].find((x) => /مشروع تجريبي/.test(x.textContent)); x && x.click(); });
await sleep(1700);
await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find((x) => /ابدأ المشروع/.test(x.textContent)); x && x.click(); });
await sleep(1400);
const banner1 = await p.evaluate(() => { const c = [...document.querySelectorAll('.boq-callout')].map((x) => x.textContent); return c.find((t) => /قواعد الجدولة اتجددت/.test(t)) ? 'YES' : 'NO'; });
console.log('RULES-BANNER-ON-SAMPLE', banner1);
await p.screenshot({ path: '/downloads/sec-banner-sample.png' });
if (banner1 === 'YES') {
    await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find((x) => /حدّث الجدول بالقواعد الجديدة/.test(x.textContent)); x && x.click(); });
    await sleep(2500);
    const banner2 = await p.evaluate(() => { const c = [...document.querySelectorAll('.boq-callout')].map((x) => x.textContent); return c.find((t) => /قواعد الجدولة اتجددت/.test(t)) ? 'YES' : 'NO'; });
    console.log('BANNER-AFTER-UPDATE', banner2, '(NO expected)');
    await p.screenshot({ path: '/downloads/sec-banner-after.png' });
}
// import his BOQ into a NEW project (banner must NOT appear after import)
await p.evaluate(() => { const es = [...document.querySelectorAll('button,a')].filter((e) => e.textContent.trim().endsWith('البنود')); if (es.length) es[es.length - 1].click(); });
await sleep(1200);
const inp = await p.$('input[type=file][accept*=xlsx]');
await inp.uploadFile('/downloads/file-0e2ac117.xlsx');
await sleep(5000);
if (await p.$('.boq-imp')) { await p.evaluate(() => { const x = [...document.querySelectorAll('.boq-imp button')].find((x) => /مشروع جديد/.test(x.textContent)); x && x.click(); }); await sleep(2500); }
const banner3 = await p.evaluate(() => { const c = [...document.querySelectorAll('.boq-callout')].map((x) => x.textContent); return c.find((t) => /قواعد الجدولة اتجددت/.test(t)) ? 'YES' : 'NO'; });
console.log('BANNER-AFTER-IMPORT', banner3, '(NO expected)');
// KPI regression
await p.evaluate(() => { const es = [...document.querySelectorAll('button,a')].filter((e) => e.textContent.trim().endsWith('الجدول')); if (es.length) es[es.length - 1].click(); });
await sleep(1400);
const kpi = await p.evaluate(() => {
    const txt = document.body.innerText;
    const grab = (re) => { const m = txt.match(re); return m ? m[0].replace(/\s+/g, ' ') : ''; };
    return { dur: grab(/\d+\s*يوم عمل/), end: grab(/\d{1,2}\/\d{1,2}\s*20\d\d/), crit: grab(/\d+\s*من\s*\d+\s*بند/) || grab(/أنشطة حرجة\s*\d+/) };
});
console.log('KPI-AFTER-IMPORT', JSON.stringify(kpi));
await p.screenshot({ path: '/downloads/sec-kpi.png' });
// cloud sync
await p.evaluate(() => { const es = [...document.querySelectorAll('button,a')].filter((e) => e.textContent.trim().endsWith('الإعدادات')); if (es.length) es[es.length - 1].click(); });
await sleep(1400);
await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find((x) => /احفظ المشروع ده في السحابة/.test(x.textContent)); if (x) { x.scrollIntoView({ block: 'center' }); x.click(); } });
await sleep(5000);
const syncState = await p.evaluate(() => { const t = document.body.innerText; return { saved: /اتحفظ في السحابة|متزامن/.test(t), msg: (document.querySelector('.boq-note') ? document.querySelector('.boq-note').textContent : '').slice(0, 120) }; });
console.log('CLOUD-SYNC', JSON.stringify(syncState));
await p.screenshot({ path: '/downloads/sec-cloud.png' });
console.log('PAGEERRS', JSON.stringify(errs.slice(0, 6)));
await b.close();
console.log('DONE');
