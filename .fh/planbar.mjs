import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const lib = readFileSync('/tmp/khosous-lib.json', 'utf8');
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
async function open(width, height, mobile) {
    const p = await (await b.createBrowserContext()).newPage();
    await p.setViewport({ width, height, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 2 : 1 });
    await p.goto('http://127.0.0.1:8852/?r=' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
    await W(900);
    await p.evaluate((j) => localStorage.setItem('boq.projects.v1', j), lib);
    await p.goto('http://127.0.0.1:8852/?r=q' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
    await W(2200);
    await p.evaluate(() => { [...document.querySelectorAll('button,a')].find((x) => /جرّب بدون حساب/.test(x.textContent || ''))?.click(); });
    await W(3200);
    await p.evaluate(() => { const c = [...document.querySelectorAll('button,a')].filter((x) => { const q = x.getBoundingClientRect(); return q.width > 15 && q.height > 10; }); c.find((x) => (x.textContent || '').trim() === 'الجدول')?.click(); });
    await W(3800);
    return p;
}
const geo = (sel) => [...document.querySelectorAll(sel)].map((x) => { const q = x.getBoundingClientRect(); return { t: (x.textContent || '').trim().slice(0, 24), h: Math.round(q.height), w: Math.round(q.width), r: Math.round(q.right), inView: q.right <= innerWidth + 1 && q.left >= -1 }; });
for (const [w, h, mob, sel] of [[1440, 1000, false, '.boq-gplanbtn'], [768, 1024, false, '.boq-gplanbtn'], [390, 844, true, '.gm-planbtn']]) {
    const p = await open(w, h, mob);
    const g = await p.evaluate(geo, sel);
    console.log(w, 'count', g.length, JSON.stringify(g));
    await p.evaluate((s) => { const x = document.querySelector(s); if (x) x.scrollIntoView({ block: 'center' }); }, sel);
    await W(500);
    await p.screenshot({ path: `/downloads/planbar-${w}.png` });
    const steps = [];
    for (const label of ['حفظ الخطة', 'إعادة حساب CPM', 'تحليل']) {
        const before = await p.evaluate(() => ({ toast: (document.querySelector('.boq-toast') || {}).textContent || '', gantt: !!document.querySelector('.boq-gantt') }));
        await p.evaluate((lb) => { const b2 = [...document.querySelectorAll('.boq-gplanbtn,.gm-planbtn')].find((x) => (x.textContent || '').trim() === lb); b2 && b2.click(); }, label);
        await W(1200);
        const after = await p.evaluate(() => ({ toast: ((document.querySelector('.boq-toast') || {}).textContent || '').slice(0, 60), gantt: !!document.querySelector('.boq-gantt') }));
        steps.push({ label, toast: after.toast, ganttBefore: before.gantt, ganttAfter: after.gantt });
        if (label === 'تحليل') break;
    }
    console.log(w, 'clicks', JSON.stringify(steps));
    await p.close();
}
await b.close();
