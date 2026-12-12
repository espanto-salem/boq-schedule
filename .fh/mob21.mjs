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
await W(2200);
const probe = async (tag) => p.evaluate((tag) => {
  const stick = [];
  for (const el of document.querySelectorAll('*')) {
    const s = getComputedStyle(el);
    if (s.position !== 'sticky' && s.position !== 'fixed') continue;
    const r = el.getBoundingClientRect();
    if (r.height <= 0 || r.width <= 0) continue;
    if (r.top > 60 || r.bottom < 0) continue;
    stick.push({ tag: el.tagName, cls: (el.className || '').toString().slice(0, 40), pos: s.position, top: Math.round(r.top), bottom: Math.round(r.bottom), bg: s.backgroundColor, img: s.backgroundImage.slice(0, 40) });
  }
  const at8 = document.elementFromPoint(195, 8);
  const at20 = document.elementFromPoint(195, 20);
  const nav = document.querySelector('.boq-nav');
  const nr = nav?.getBoundingClientRect();
  return { tag, y: Math.round(window.scrollY), stick, at8: at8 && (at8.className || at8.tagName).toString().slice(0, 40), at20: at20 && (at20.className || at20.tagName).toString().slice(0, 40), nav: nr ? { top: Math.round(nr.top), bottom: Math.round(nr.bottom), bg: getComputedStyle(nav).backgroundImage.slice(0, 50) } : null };
}, tag);
const out = [];
for (const y of [0, 300, 900, 1600]) {
  await p.evaluate((y) => window.scrollTo(0, y), y);
  await W(400);
  out.push(await probe('items'));
}
await p.evaluate(() => window.scrollTo(0, 1600));
await W(400);
await p.screenshot({ path: '/downloads/mobile/86-import-scrolled.png' });
// الشريط الزمني في «سلاحك السري»: العنصر البرتقالي اللي بيتقطع في أول الشاشة
await p.evaluate(() => { [...document.querySelectorAll('button')].find((x) => (x.textContent || '').trim() === 'سلاحك السري')?.click(); });
await W(1400);
const sim = await p.evaluate(() => {
  const cands = [...document.querySelectorAll('.boq-sim-ruler, .boq-sim-track, .boq-sim-today, .boq-sim-tick')];
  const today = [...document.querySelectorAll('*')].filter((e) => (e.textContent || '').trim() === 'ديسمبر' && e.children.length === 0);
  const t = today[0];
  const tr = t?.getBoundingClientRect();
  let host = t?.parentElement, chain = [];
  for (let i = 0; i < 4 && host; i++, host = host.parentElement) { const s = getComputedStyle(host); const r = host.getBoundingClientRect(); chain.push({ cls: (host.className || '').toString().slice(0, 40), overflow: s.overflow, top: Math.round(r.top), bottom: Math.round(r.bottom), pos: s.position }); }
  return { rulerCls: cands.map((e) => (e.className || '').toString().slice(0, 40)).slice(0, 8), decTop: tr ? Math.round(tr.top) : null, decH: tr ? Math.round(tr.height) : null, chain };
});
await p.evaluate(() => { const t = [...document.querySelectorAll('*')].find((e) => (e.textContent || '').trim() === 'ديسمبر' && e.children.length === 0); t?.scrollIntoView({ block: 'start' }); });
await W(500);
await p.screenshot({ path: '/downloads/mobile/87-sim-top.png' });
const after = await p.evaluate(() => { const t = [...document.querySelectorAll('*')].find((e) => (e.textContent || '').trim() === 'ديسمبر' && e.children.length === 0); const r = t?.getBoundingClientRect(); return { decTop: r ? Math.round(r.top) : null, scrollY: Math.round(window.scrollY) }; });
console.log(JSON.stringify({ out, sim, after }, null, 1));
await b.close();
