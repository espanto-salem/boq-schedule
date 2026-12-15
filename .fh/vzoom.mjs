import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const lib = readFileSync('/tmp/khosous-lib.json', 'utf8');
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
for (const width of [1440, 768]) {
    const p = await (await b.createBrowserContext()).newPage();
    await p.setViewport({ width, height: 900 });
    await p.goto('http://127.0.0.1:8852/?r=' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
    await W(900);
    await p.evaluate((j) => localStorage.setItem('boq.projects.v1', j), lib);
    await p.goto('http://127.0.0.1:8852/?r=q' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
    await W(2200);
    await p.evaluate(() => { [...document.querySelectorAll('button,a')].find((x) => /جرّب بدون حساب/.test(x.textContent || ''))?.click(); });
    await W(3000);
    await p.evaluate(() => { const c = [...document.querySelectorAll('button,a')].filter((x) => { const q = x.getBoundingClientRect(); return q.width > 15 && q.height > 10; }); c.find((x) => (x.textContent || '').trim() === 'الجدول')?.click(); });
    await W(4000);
    const info = await p.evaluate(() => {
        const z = document.querySelector('.boq-gvzoom');
        if (!z) return { found: false };
        z.scrollIntoView({ block: 'center' });
        const r = z.getBoundingClientRect();
        return { found: true, rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }, btns: [...z.querySelectorAll('button')].map((x) => x.textContent), val: (z.textContent || '').trim() };
    });
    console.log(width, JSON.stringify(info));
    await W(700);
    await p.screenshot({ path: `/downloads/vzoom-${width}.png` });
    await p.close();
}
await b.close();
