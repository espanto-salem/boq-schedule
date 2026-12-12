import puppeteer from 'puppeteer-core';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
const p = await b.newPage();
await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await p.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1');
await p.goto('http://127.0.0.1:8897/?r=' + Date.now(), { waitUntil: 'networkidle2' });
await W(1300);
await p.evaluate(() => { [...document.querySelectorAll('button,a')].find((x) => /جرّب بدون حساب/.test(x.textContent || ''))?.click(); });
await W(1300);
await p.evaluate(() => { [...document.querySelectorAll('button')].find((x) => /مشروع تجريبي/.test(x.textContent || ''))?.click(); });
await W(900);
await p.evaluate(() => { [...document.querySelectorAll('button')].find((x) => (x.textContent || '').trim() === 'افتح')?.click(); });
await W(2400);
const m = await p.evaluate(() => {
  const side = document.querySelector('.boq-side');
  const main = document.querySelector('.boq-main');
  const btn = [...document.querySelectorAll('.boq-trial .boq-btn')][0];
  const cs = btn ? getComputedStyle(btn) : null;
  const mr = main?.getBoundingClientRect(); const sr = side?.getBoundingClientRect();
  return {
    btn: cs ? { color: cs.color, bg: cs.backgroundColor, border: cs.borderTopColor, h: Math.round(btn.getBoundingClientRect().height) } : null,
    mainBottom: mr ? Math.round(mr.bottom + window.scrollY) : null,
    sideTop: sr ? Math.round(sr.top + window.scrollY) : null,
    gap: mr && sr ? Math.round(sr.top - mr.bottom) : null,
    sidePadTop: side ? getComputedStyle(side).paddingTop : null,
    mainPadBottom: main ? getComputedStyle(main).paddingBottom : null,
  };
});
await p.evaluate(() => { const el = [...document.querySelectorAll('.boq-trial .boq-btn')][0]; el?.scrollIntoView({ block: 'center' }); });
await W(500);
await p.screenshot({ path: '/downloads/mobile/390-guest-login.png' });
console.log(JSON.stringify(m));
await b.close();
