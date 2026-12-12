import puppeteer from 'puppeteer-core';
const W = (ms) => new Promise(r => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
const p = await b.newPage();
await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await p.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1');
await p.goto('http://127.0.0.1:8897/?r=' + Date.now(), { waitUntil: 'networkidle2' });
await W(900);
await p.evaluate(() => { [...document.querySelectorAll('button,a')].find(x => /جرّب بدون حساب/.test(x.textContent||''))?.click(); });
await W(900);
await p.evaluate(() => { [...document.querySelectorAll('button')].find(x => /مشروع تجريبي/.test(x.textContent||''))?.click(); });
await W(1600);
await p.evaluate(() => { const b=[...document.querySelectorAll('button')].find(y => (y.textContent||'').trim()==='الجدول'); b?.click(); });
await W(2200);
const el = await p.$('.gm-root');
await el.evaluate(e => e.scrollIntoView({ block: 'center' }));
await W(600);
await el.screenshot({ path: '/downloads/mobile/gm-390-gantt.png' });
const m = await p.evaluate(() => {
  const rows = [...document.querySelectorAll('.gm-row')].slice(0,4).map(r => {
    const t = r.querySelector('.gm-name-t'); const cs = getComputedStyle(t);
    return { txt: t.textContent.slice(0,18), w: Math.round(t.getBoundingClientRect().width), h: Math.round(t.getBoundingClientRect().height), clamp: cs.webkitLineClamp, fs: cs.fontSize };
  });
  const ticks = [...document.querySelectorAll('.gm-tick')].map(x => x.textContent + '@' + x.style.left);
  return { rows, ticks, dayW: (document.querySelector('.gm-track')?.style.width) };
});
console.log(JSON.stringify(m, null, 1));
await b.close();
