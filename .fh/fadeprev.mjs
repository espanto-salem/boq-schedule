import puppeteer from 'puppeteer-core';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
const p = await b.newPage();
await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await p.goto((process.env.BASE || 'http://127.0.0.1:8857') + '/?cb=' + Date.now(), { waitUntil: 'networkidle2', timeout: 90000 });
await W(1300);
await p.evaluate(() => { const el = [...document.querySelectorAll('button, a')].find((e) => (e.textContent || '').includes('افتح مشروع تجريبي')); if (el) el.click(); });
await W(3200);
await p.evaluate(() => { const el = [...document.querySelectorAll('button, a')].find((e) => (e.textContent || '').trim() === 'الجدول'); if (el) el.click(); });
await W(1400);
await p.evaluate(() => { const d = document.querySelector('details.gm-adv'); if (d && !d.open) { d.open = true; d.dispatchEvent(new Event('toggle')); } });
await W(900);
await p.evaluate(() => { const el = [...document.querySelectorAll('.gm-zooms button')].find((e) => (e.textContent || '').trim() === 'شهر'); if (el) el.click(); });
await W(900);
const probe = () => p.evaluate(() => {
  const row = document.querySelector('.gm-toolrow');
  if (!row) return { err: 'no .gm-toolrow' };
  const cs = getComputedStyle(row);
  const r = row.getBoundingClientRect();
  const kids = [...row.querySelectorAll('button')].map((e) => { const bb = e.getBoundingClientRect(); return { t: (e.textContent || '').trim().slice(0, 14), x: Math.round(bb.left), r: Math.round(bb.right), inside: bb.left >= r.left - 0.5 && bb.right <= r.right + 0.5 }; });
  return {
    theme: document.documentElement.dataset.boqTheme || document.documentElement.getAttribute('data-theme'),
    cls: row.className,
    clientW: row.clientWidth, scrollW: row.scrollWidth, scrollLeft: Math.round(row.scrollLeft),
    overflow: row.scrollWidth - row.clientWidth,
    mask: (cs.maskImage || cs.webkitMaskImage || 'none').slice(0, 60),
    rowRect: { x: Math.round(r.left), w: Math.round(r.width) },
    outside: kids.filter((k) => !k.inside),
    allArrows: kids.find((k) => k.t === 'كل الأسهم') || null,
  };
});
const m1 = await probe();
const rect = await p.evaluate(() => { const r = document.querySelector('.gm-toolrow').getBoundingClientRect(); return { x: 0, y: Math.max(0, Math.round(r.top) - 8), width: 390, height: Math.round(r.height) + 16 }; });
await p.screenshot({ path: '/downloads/fadeprev-390-edge.png', clip: rect });
await p.screenshot({ path: '/downloads/fadeprev-390-edge-full.png' });
await p.evaluate(() => { const row = document.querySelector('.gm-toolrow'); row.scrollLeft = row.scrollWidth; row.dispatchEvent(new Event('scroll')); });
await W(500);
const m2 = await probe();
await p.screenshot({ path: '/downloads/fadeprev-390-end.png', clip: rect });
await p.screenshot({ path: '/downloads/fadeprev-390-end-full.png' });
const full = await p.screenshot({ path: '/downloads/fadeprev-390-full.png' });
console.log('EDGE ' + JSON.stringify(m1));
console.log('END  ' + JSON.stringify(m2));
await b.close();
