import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const base = JSON.parse(readFileSync('/tmp/khosous-lib.json', 'utf8'));
const variants = {
    'بدون أي إدخال': (it) => { const c = { ...it }; delete c.progress; return c; },
    'صفر مسجّل': (it) => ({ ...it, progress: 0 }),
    'جزئي 40%': (it) => ({ ...it, progress: 40 }),
    'كامل 100%': (it) => ({ ...it, progress: 100 }),
};
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
const out = [];
for (const [name, fn] of Object.entries(variants)) {
    const lib = structuredClone(base);
    lib.list[0].project.items = lib.list[0].project.items.map(fn);
    const p = await (await b.createBrowserContext()).newPage();
    await p.setViewport({ width: 1280, height: 900 });
    await p.goto('http://127.0.0.1:8846/?r=' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
    await W(1200);
    await p.evaluate((j) => localStorage.setItem('boq.projects.v1', j), JSON.stringify(lib));
    await p.goto('http://127.0.0.1:8846/?r=v' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
    await W(3000);
    await p.evaluate(() => { [...document.querySelectorAll('button,a')].find((x) => /جرّب بدون حساب/.test(x.textContent || ''))?.click(); });
    await W(4000);
    await p.evaluate(() => { const c = [...document.querySelectorAll('button,a')].filter((x) => { const q = x.getBoundingClientRect(); return q.width > 15 && q.height > 10; }); c.find((x) => (x.textContent || '').trim() === 'الجدول')?.click(); });
    await W(3500);
    const kpi = await p.evaluate(() => { const g = document.querySelector('.boq-gantt'); if (!g) return null; const c = [...g.querySelectorAll('.boq-gkpi')][1]; return c ? c.innerText.replace(/\s+/g, ' ').trim() : null; });
    out.push({ state: name, kpi });
    await p.close();
}
console.log(JSON.stringify(out));
await b.close();
