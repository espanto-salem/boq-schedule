import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const lib = readFileSync('/tmp/khosous-lib.json', 'utf8');
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
const p = await (await b.createBrowserContext()).newPage();
await p.setViewport({ width: 768, height: 1000 });
await p.goto('http://127.0.0.1:8852/?r=' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
await W(1200);
await p.evaluate((j) => localStorage.setItem('boq.projects.v1', j), lib);
await p.goto('http://127.0.0.1:8852/?r=q' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
await W(3000);
await p.evaluate(() => { [...document.querySelectorAll('button,a')].find((x) => /جرّب بدون حساب/.test(x.textContent || ''))?.click(); });
await W(4000);
await p.evaluate(() => { const c = [...document.querySelectorAll('button,a')].filter((x) => { const q = x.getBoundingClientRect(); return q.width > 15 && q.height > 10; }); c.find((x) => (x.textContent || '').trim() === 'الجدول')?.click(); });
await W(3500);
const out = await p.evaluate(() => {
    const clipped = (el) => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1;
    const cells = [...document.querySelectorAll('.boq-gbody .boq-gname')];
    const bad = cells.filter((el) => (el.getAttribute('title') || '').length && clipped(el));
    const head = document.querySelector('.boq-ghead .boq-gname');
    const item = document.querySelector('.boq-gbody .boq-glabel.is-item .boq-gname');
    return {
        total: cells.length,
        headW: head ? head.getBoundingClientRect().width : 0,
        itemW: item ? item.getBoundingClientRect().width : 0,
        bad: bad.map((el) => ({ text: (el.textContent || ''), title: el.getAttribute('title'), sw: el.scrollWidth, cw: el.clientWidth, html: el.innerHTML.slice(0, 220), fs: getComputedStyle(el).fontSize, ls: getComputedStyle(el).letterSpacing }))
    };
});
console.log(JSON.stringify(out, null, 1));
await b.close();
