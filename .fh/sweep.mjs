import puppeteer from 'puppeteer-core';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
const p = await (await b.createBrowserContext()).newPage();
await p.setViewport({ width: 1280, height: 900 });
await p.goto('http://127.0.0.1:8815/?r=' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
await W(3500);
await p.evaluate(() => { [...document.querySelectorAll('button,a')].find((x) => /جرّب بدون حساب/.test(x.textContent || ''))?.click(); });
await W(5000);
const tabs = await p.evaluate(() => [...document.querySelectorAll('button,a')].map((x) => (x.textContent || '').trim()).filter((t) => t.length > 1 && t.length < 18).slice(0, 40));
const found = [];
for (const t of tabs) {
    const ok = await p.evaluate((label) => {
        const el = [...document.querySelectorAll('button,a')].find((x) => (x.textContent || '').trim() === label);
        if (!el) return null;
        el.click();
        return true;
    }, t);
    if (!ok) continue;
    await W(700);
    const n = await p.evaluate(() => document.querySelectorAll('input[type=file]').length);
    if (n) found.push({ tab: t, inputs: n });
}
console.log(JSON.stringify({ tabs: tabs.slice(0, 12), found }));
await b.close();
