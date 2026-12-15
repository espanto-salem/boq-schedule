import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const lib = readFileSync('/tmp/khosous-lib.json', 'utf8');
const boqCount = (() => { const j = JSON.parse(lib); const p = j.list[0].project; return p.items.length; })();
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
for (const width of [1440, 768]) {
    const p = await (await b.createBrowserContext()).newPage();
    await p.setViewport({ width, height: 1000 });
    await p.goto('http://127.0.0.1:8852/?r=' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
    await W(900);
    await p.evaluate((j) => localStorage.setItem('boq.projects.v1', j), lib);
    await p.goto('http://127.0.0.1:8852/?r=q' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
    await W(2200);
    await p.evaluate(() => { [...document.querySelectorAll('button,a')].find((x) => /جرّب بدون حساب/.test(x.textContent || ''))?.click(); });
    await W(3000);
    await p.evaluate(() => { const c = [...document.querySelectorAll('button,a')].filter((x) => { const q = x.getBoundingClientRect(); return q.width > 15 && q.height > 10; }); c.find((x) => (x.textContent || '').trim() === 'الجدول')?.click(); });
    await W(4000);
    const out = await p.evaluate(() => {
        const labels = [...document.querySelectorAll('.boq-gbody .boq-glabel')];
        const itemRows = labels.filter((l) => l.classList.contains('is-item')).length;
        const groupRows = labels.filter((l) => l.classList.contains('is-group')).length;
        const mileRows = labels.filter((l) => l.classList.contains('is-mile')).length;
        const texts = labels.map((l) => (l.textContent || '').trim());
        const synth = texts.filter((t) => /بداية المشروع|تسليم المشروع|نهاية المشروع/.test(t));
        const kpis = [...document.querySelectorAll('.boq-gkpi')].map((k) => (k.textContent || '').replace(/\s+/g, ' ').trim());
        const cards = [...document.querySelectorAll('.boq-gcards .boq-gcard')].map((c) => (c.textContent || '').replace(/\s+/g, ' ').trim());
        const listRows = document.querySelectorAll('.boq-gbody .boq-grow, .boq-gbody .boq-glabel').length;
        return { itemRows, groupRows, mileRows, synth, kpis, cpm: cards[1], net: cards[0], total: labels.length, listRows };
    });
    console.log(width, 'boqItems=' + boqCount, JSON.stringify(out));
    await p.screenshot({ path: `/downloads/rows-${width}.png` });
    await p.close();
}
await b.close();
