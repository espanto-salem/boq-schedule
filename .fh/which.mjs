import puppeteer from 'puppeteer-core';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
const p = await (await b.createBrowserContext()).newPage();
await p.setViewport({ width: 768, height: 900 });
await p.goto('http://127.0.0.1:8802/?r=' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
await W(3500);
await p.evaluate(() => { [...document.querySelectorAll('button,a')].find((x) => /جرّب بدون حساب/.test(x.textContent || ''))?.click(); });
await W(5000);
await p.evaluate(() => { const c = [...document.querySelectorAll('button,a')].filter((x) => { const q = x.getBoundingClientRect(); return q.width > 15 && q.height > 10; }); c.find((x) => (x.textContent || '').trim() === 'الجدول')?.click(); });
await W(3000);
const out = await p.evaluate(() => {
    const clipped = (el) => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1;
    const g = document.querySelector('.boq-gantt');
    return [...g.querySelectorAll('*')].filter((el) => el.children.length === 0 && (el.textContent || '').trim().length > 2 && clipped(el))
        .map((el) => ({ cls: String(el.className).slice(0, 30), t: (el.textContent || '').trim().slice(0, 30), sw: el.scrollWidth, cw: el.clientWidth, sh: el.scrollHeight, ch: el.clientHeight, parent: String(el.parentElement?.className || '').slice(0, 30) }));
});
console.log(JSON.stringify(out));
await b.close();
