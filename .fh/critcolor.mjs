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
{
    const p = await open(1440, 1000, false);
    const out = await p.evaluate(() => {
        const bar = document.querySelector('.boq-gbody .boq-bar.is-critical');
        return bar ? { bg: getComputedStyle(bar).backgroundImage.slice(0, 90), outline: getComputedStyle(bar).outlineColor, legend: [...document.querySelectorAll('.boq-legend span')].slice(0, 2).map((x) => x.textContent.trim()) } : null;
    });
    console.log('1440', JSON.stringify(out));
    await p.evaluate(() => { const g = document.querySelector('.boq-gchartrow'); if (g) g.scrollIntoView({ block: 'center' }); });
    await W(600);
    await p.screenshot({ path: '/downloads/crit-1440.png' });
    await p.close();
}
{
    const p = await open(390, 844, true);
    const out = await p.evaluate(() => {
        const bar = document.querySelector('.gm-bar.is-crit');
        return bar ? { bg: getComputedStyle(bar).backgroundColor, outline: getComputedStyle(bar).outlineColor, key: (() => { const k = document.querySelector('.gm-key.is-crit'); return k ? getComputedStyle(k).backgroundColor : null; })(), legend: (document.querySelector('.gm-legend') || {}).textContent } : null;
    });
    console.log('390', JSON.stringify(out));
    await p.evaluate(() => { const bx = document.querySelector('.gm-box'); if (bx) bx.scrollIntoView({ block: 'center' }); });
    await W(600);
    await p.screenshot({ path: '/downloads/crit-390.png' });
    await p.close();
}
await b.close();
