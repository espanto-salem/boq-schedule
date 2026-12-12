import puppeteer from 'puppeteer-core';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
const p = await b.newPage();
await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await p.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1');
await p.goto('http://127.0.0.1:8897/?r=' + Date.now(), { waitUntil: 'networkidle2' });
await W(1500);
const start = await p.evaluate(() => ({ h: document.body.innerText.slice(0, 300), buttons: [...document.querySelectorAll('button,a')].map((x) => (x.textContent || '').trim()).filter(Boolean).slice(0, 25) }));
await p.evaluate(() => { [...document.querySelectorAll('button,a')].find((x) => /جرّب بدون حساب/.test(x.textContent || ''))?.click(); });
await W(2000);
const after = await p.evaluate(() => ({
    url: location.href,
    h1: document.querySelector('h1')?.textContent?.trim(),
    sw: document.documentElement.scrollWidth, iw: window.innerWidth,
    nav: [...document.querySelectorAll('nav button, nav a, .boq-rail button, .boq-side button')].map((x) => (x.textContent || '').trim()).filter(Boolean).slice(0, 30),
    all: [...document.querySelectorAll('button,a')].map((x) => (x.textContent || '').trim()).filter(Boolean).slice(0, 40),
}));
await p.screenshot({ path: '/downloads/mobile/00-start.png', fullPage: false });
console.log(JSON.stringify({ start, after }, null, 1));
await b.close();
