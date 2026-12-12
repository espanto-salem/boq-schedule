import puppeteer from 'puppeteer-core';
const W = (ms) => new Promise(r => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
const p = await b.newPage();
await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
await p.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1');
await p.goto('http://127.0.0.1:8897/?r=' + Date.now(), { waitUntil: 'networkidle2' });
await W(900);
await p.evaluate(() => { [...document.querySelectorAll('button,a')].find(x => /جرّب بدون حساب/.test(x.textContent||''))?.click(); });
await W(900);
await p.evaluate(() => { [...document.querySelectorAll('button')].find(x => /مشروع تجريبي/.test(x.textContent||''))?.click(); });
await W(1600);
await p.evaluate(() => { const b=[...document.querySelectorAll('button')].find(y => (y.textContent||'').trim()==='الجدول'); b?.click(); });
await W(2000);
const m = await p.evaluate(() => {
  const name = document.querySelector('.gm-name');
  const row = document.querySelector('.gm-row');
  const t = document.querySelector('.gm-name-t');
  const ticks = [...document.querySelectorAll('.gm-tick')].map(x => ({ t: x.textContent, left: x.style.left, top: getComputedStyle(x).top }));
  const box = document.querySelector('.gm-box');
  return {
    hasGm: !!document.querySelector('.gm-root'),
    nameW: name?.getBoundingClientRect().width, rowH: row?.getBoundingClientRect().height,
    tW: t?.getBoundingClientRect().width, tH: t?.getBoundingClientRect().height,
    tTxt: t?.textContent?.slice(0,20),
    boxW: box?.clientWidth, boxScrollW: box?.scrollWidth,
    ticks: ticks.slice(0,12), tickCount: ticks.length,
  };
});
console.log(JSON.stringify(m, null, 1));
await p.screenshot({ path: '/downloads/mobile/gm-390-before.png' });
await b.close();
