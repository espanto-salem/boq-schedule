import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const lib = readFileSync('/tmp/khosous-lib.json', 'utf8');
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
for (const width of [1440, 1280, 768]) {
    const p = await (await b.createBrowserContext()).newPage();
    await p.setViewport({ width, height: 1000 });
    await p.goto('http://127.0.0.1:8852/?r=' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
    await W(1000);
    await p.evaluate((j) => localStorage.setItem('boq.projects.v1', j), lib);
    await p.goto('http://127.0.0.1:8852/?r=q' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
    await W(2500);
    await p.evaluate(() => { [...document.querySelectorAll('button,a')].find((x) => /جرّب بدون حساب/.test(x.textContent || ''))?.click(); });
    await W(3500);
    await p.evaluate(() => { const c = [...document.querySelectorAll('button,a')].filter((x) => { const q = x.getBoundingClientRect(); return q.width > 15 && q.height > 10; }); c.find((x) => (x.textContent || '').trim() === 'الجدول')?.click(); });
    await W(4500);
    // صفّر أي سكرول داخلي وخلي الكروت في وسط الشاشة
    await p.evaluate(() => { const g = document.querySelector('.boq-gcards'); if (g) g.scrollIntoView({ block: 'center' }); });
    await W(800);
    await p.screenshot({ path: `/downloads/cards-${width}.png` });
    const info = await p.evaluate(() => {
        const g = document.querySelector('.boq-gcards');
        const cards = g ? [...g.querySelectorAll('.boq-gcard')] : [];
        const r = g ? g.getBoundingClientRect() : null;
        return { n: cards.length, rect: r ? { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) } : null, widths: cards.map((c) => Math.round(c.getBoundingClientRect().width)) };
    });
    console.log(width, JSON.stringify(info));
    await p.close();
}
await b.close();
