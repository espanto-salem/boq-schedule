import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const lib = readFileSync('/tmp/khosous-lib.json', 'utf8');
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
const p = await (await b.createBrowserContext()).newPage();
await p.setViewport({ width: 768, height: 1000 });
await p.goto('http://127.0.0.1:8836/?r=' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
await W(1500);
await p.evaluate((j) => localStorage.setItem('boq.projects.v1', j), lib);
await p.goto('http://127.0.0.1:8836/?r=k' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
await W(3500);
await p.evaluate(() => { [...document.querySelectorAll('button,a')].find((x) => /جرّب بدون حساب/.test(x.textContent || ''))?.click(); });
await W(4500);
await p.evaluate(() => { const c = [...document.querySelectorAll('button,a')].filter((x) => { const q = x.getBoundingClientRect(); return q.width > 15 && q.height > 10; }); c.find((x) => (x.textContent || '').trim() === 'الجدول')?.click(); });
await W(4000);
const out = await p.evaluate(() => {
    const g = document.querySelector('.boq-gantt');
    const head = g.querySelector('.boq-glabel.is-head');
    const row = g.querySelector('.boq-gbody .boq-glabel.is-item');
    const box = (el) => el ? { x: Math.round(el.getBoundingClientRect().x), w: Math.round(el.getBoundingClientRect().width) } : null;
    const hName = head?.querySelector('.boq-gname');
    const rName = row?.querySelector('.boq-gname');
    return {
        headTpl: head ? getComputedStyle(head).gridTemplateColumns : null,
        rowTpl: row ? getComputedStyle(row).gridTemplateColumns : null,
        headName: box(hName), rowName: box(rName),
        headNameText: hName ? hName.textContent : null,
        rowChildren: row ? [...row.children].map((c) => ({ cls: String(c.className).slice(0, 18), gc: c.style.gridColumn, ...box(c) })).slice(0, 6) : null,
    };
});
console.log(JSON.stringify(out));
await b.close();
