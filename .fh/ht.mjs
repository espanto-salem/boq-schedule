import puppeteer from 'puppeteer-core';
const W = (ms) => new Promise(r => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
const p = await b.newPage();
await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
await p.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1');
await p.goto('http://127.0.0.1:8897/?r=' + Date.now(), { waitUntil: 'networkidle2' });
await W(900);
await p.evaluate(() => { [...document.querySelectorAll('button,a')].find(x => /جرّب بدون حساب/.test(x.textContent||''))?.click(); });
await W(900);
await p.evaluate(() => { [...document.querySelectorAll('button')].find(x => /مشروع تجريبي/.test(x.textContent||''))?.click(); });
await W(2000);
const m = await p.evaluate(() => {
  const counts = {};
  document.querySelectorAll('[class]').forEach(el => {
    const c = (el.className||'').toString().split(/\s+/).filter(Boolean)[0];
    if (!c) return;
    const r = el.getBoundingClientRect();
    counts[c] = counts[c] || { n: 0, h: 0 };
    counts[c].n += 1; counts[c].h += r.height;
  });
  const top = Object.entries(counts).sort((a,b)=>b[1].h-a[1].h).slice(0,6).map(([c,v])=>({c, n:v.n, total:Math.round(v.h), avg:Math.round(v.h/v.n)}));
  return { pageH: document.documentElement.scrollHeight, top };
});
console.log(JSON.stringify(m, null, 1));
await b.close();
