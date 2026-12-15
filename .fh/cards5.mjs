import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const lib = readFileSync('/tmp/khosous-lib.json', 'utf8');
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
for (const width of [1440, 1280, 768]) {
    const p = await (await b.createBrowserContext()).newPage();
    await p.setViewport({ width, height: 1100 });
    await p.goto('http://127.0.0.1:8852/?r=' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
    await W(1000);
    await p.evaluate((j) => localStorage.setItem('boq.projects.v1', j), lib);
    await p.goto('http://127.0.0.1:8852/?r=q' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
    await W(2500);
    await p.evaluate(() => { [...document.querySelectorAll('button,a')].find((x) => /جرّب بدون حساب/.test(x.textContent || ''))?.click(); });
    await W(3500);
    await p.evaluate(() => { const c = [...document.querySelectorAll('button,a')].filter((x) => { const q = x.getBoundingClientRect(); return q.width > 15 && q.height > 10; }); c.find((x) => (x.textContent || '').trim() === 'الجدول')?.click(); });
    await W(4000);
    const info = await p.evaluate(() => {
        const cards = [...document.querySelectorAll('.boq-gcards .boq-gcard')];
        const clipped = (el) => el.scrollWidth > el.clientWidth + 1;
        const nameCells = [...document.querySelectorAll('.boq-gbody .boq-gname')].filter((el) => (el.getAttribute('title') || '').length);
        return {
            cards: cards.map((c) => ({ w: Math.round(c.getBoundingClientRect().width), h: Math.round(c.getBoundingClientRect().height), text: (c.textContent || '').replace(/\s+/g, ' ').trim() })),
            names: nameCells.length,
            clippedNames: nameCells.filter(clipped).length,
            svg: cards[0] ? cards[0].querySelectorAll('svg rect').length : 0,
        };
    });
    console.log(width, JSON.stringify(info));
    await p.screenshot({ path: `/downloads/cards-${width}.png`, fullPage: true });
    const el = await p.$('.boq-gcards');
    if (el) { await W(400); await el.screenshot({ path: `/downloads/cards-${width}-zoom.png` }); }
    await p.close();
}
await b.close();
