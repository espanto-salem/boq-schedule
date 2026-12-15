import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const lib = readFileSync('/tmp/khosous-lib.json', 'utf8');
const base = process.argv[2];
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
const rows = [];
for (const width of [768, 1280]) {
    const ctx = await b.createBrowserContext();
    const p = await ctx.newPage();
    await p.setViewport({ width, height: 950 });
    await p.goto(base + '?r=' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
    await W(2000);
    await p.evaluate((json) => { localStorage.setItem('boq.projects.v1', json); }, lib);
    await p.goto(base + '?r=' + Date.now() + 'b', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await W(4000);
    await p.evaluate(() => { [...document.querySelectorAll('button,a')].find((x) => /جرّب بدون حساب/.test(x.textContent || ''))?.click(); });
    await W(5000);
    await p.evaluate(() => { const c = [...document.querySelectorAll('button,a')].filter((x) => { const q = x.getBoundingClientRect(); return q.width > 15 && q.height > 10; }); c.find((x) => (x.textContent || '').trim() === 'الجدول')?.click(); });
    await W(4000);
    const res = await p.evaluate(() => {
        const g = document.querySelector('.boq-gantt');
        if (!g) return { gantt: false };
        const clipped = (el) => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1;
        const cells = [...g.querySelectorAll('.boq-gbody .boq-glabel.is-item .boq-gname')];
        const named = cells.filter((el) => (el.getAttribute('title') || '').trim().length > 0);
        const shortOnes = named.filter((el) => (el.textContent || '').trim() !== (el.getAttribute('title') || '').trim());
        const clippedOnes = named.filter(clipped);
        const lens = shortOnes.map((el) => (el.textContent || '').trim().length);
        return { gantt: true, items: named.length, short: shortOnes.length, full: named.length - shortOnes.length, clipped: clippedOnes.length,
            avgShortChars: lens.length ? Math.round(lens.reduce((a, b) => a + b, 0) / lens.length) : 0,
            cellW: named[0] ? Math.round(named[0].getBoundingClientRect().width) : 0, namewAttr: g.getAttribute('data-namew'),
            sample: shortOnes.slice(0, 3).map((el) => ({ shown: (el.textContent || '').trim().slice(0, 30), full: (el.getAttribute('title') || '').slice(0, 30) })) };
    });
    await p.evaluate(() => document.querySelector('.boq-gantt')?.scrollIntoView({ block: 'start' }));
    await W(500);
    await p.screenshot({ path: `/downloads/khosous-${width}.png` });
    rows.push({ width, ...res });
    await ctx.close();
}
console.log(JSON.stringify(rows));
await b.close();
