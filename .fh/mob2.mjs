import puppeteer from 'puppeteer-core';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
const p = await b.newPage();
await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await p.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1');
await p.goto('http://127.0.0.1:8897/?r=' + Date.now(), { waitUntil: 'networkidle2' });
await W(1400);
await p.evaluate(() => { [...document.querySelectorAll('button,a')].find((x) => /جرّب بدون حساب/.test(x.textContent || ''))?.click(); });
await W(1500);
await p.evaluate(() => { [...document.querySelectorAll('button')].find((x) => /مشروع تجريبي/.test(x.textContent || ''))?.click(); });
await W(1800);
const s1 = await p.evaluate(() => ({ h1: document.querySelector('h1')?.textContent?.trim(), sw: document.documentElement.scrollWidth, iw: innerWidth, txt: document.body.innerText.slice(0, 400) }));
await p.screenshot({ path: '/downloads/mobile/01-pick.png' });
// افتح
await p.evaluate(() => { [...document.querySelectorAll('button')].find((x) => (x.textContent || '').trim() === 'افتح')?.click(); });
await W(2500);
const s2 = await p.evaluate(() => ({
    h1: document.querySelector('h1')?.textContent?.trim(),
    sw: document.documentElement.scrollWidth, iw: innerWidth,
    labels: [...document.querySelectorAll('button,a')].map((x) => (x.textContent || '').trim()).filter(Boolean).slice(0, 45),
    navKind: { nav: !!document.querySelector('nav'), side: !!document.querySelector('.boq-side'), rail: !!document.querySelector('.boq-rail'), tabbar: !!document.querySelector('.boq-tabbar') },
}));
await p.screenshot({ path: '/downloads/mobile/02-demo.png' });
console.log(JSON.stringify({ s1, s2 }, null, 1));
await b.close();
