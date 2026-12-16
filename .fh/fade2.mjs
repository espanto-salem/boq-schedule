import puppeteer from 'puppeteer-core';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
const p = await b.newPage();
await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await p.goto('http://127.0.0.1:8857/?cb=' + Date.now(), { waitUntil: 'networkidle2', timeout: 90000 });
await W(1300);
await p.evaluate(() => { const el = [...document.querySelectorAll('button, a')].find((e) => (e.textContent || '').includes('افتح مشروع تجريبي')); if (el) el.click(); });
await W(3200);
await p.evaluate(() => { const el = [...document.querySelectorAll('button, a')].find((e) => (e.textContent || '').trim() === 'الجدول'); if (el) el.click(); });
await W(1400);
await p.evaluate(() => { const d = document.querySelector('details.gm-adv'); if (d && !d.open) { d.open = true; d.dispatchEvent(new Event('toggle')); } });
await W(900);
const chain = await p.evaluate(() => {
  const row = document.querySelector('.gm-toolrow'); const out = [];
  let el = row;
  for (let i = 0; i < 6 && el; i++) { const cs = getComputedStyle(el); out.push({ tag: el.tagName, cls: (el.className || '').toString().slice(0, 40), cw: el.clientWidth, sw: el.scrollWidth, ox: cs.overflowX, dir: cs.direction, sl: Math.round(el.scrollLeft) }); el = el.parentElement; }
  const cs = getComputedStyle(row);
  return { chain: out, pos: cs.position, disp: cs.display, flexWrap: cs.flexWrap, scrollSnap: cs.scrollSnapType, touchAction: cs.touchAction };
});
console.log('CHAIN ' + JSON.stringify(chain, null, 1));
const sc = await p.evaluate(() => {
  const row = document.querySelector('.gm-toolrow');
  const tries = {};
  row.scrollLeft = -200; tries.setNeg = Math.round(row.scrollLeft);
  row.scrollLeft = 200; tries.setPos = Math.round(row.scrollLeft);
  row.scrollTo({ left: -200, behavior: 'instant' }); tries.scrollTo = Math.round(row.scrollLeft);
  row.scrollBy(-200, 0); tries.scrollBy = Math.round(row.scrollLeft);
  return tries;
});
console.log('SCROLL ' + JSON.stringify(sc));
await p.mouse.move(200, 300);
await p.evaluate(() => { const row = document.querySelector('.gm-toolrow'); const r = row.getBoundingClientRect(); window.__y = Math.round(r.top + r.height / 2); window.__x = Math.round(r.left + r.width / 2); });
const pt = await p.evaluate(() => ({ x: window.__x, y: window.__y }));
await p.mouse.move(pt.x, pt.y);
await p.mouse.wheel({ deltaX: 120 });
await W(400);
console.log('AFTER WHEEL ' + JSON.stringify(await p.evaluate(() => { const row = document.querySelector('.gm-toolrow'); return { sl: Math.round(row.scrollLeft), cls: row.className }; })));
await b.close();
