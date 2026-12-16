import puppeteer from 'puppeteer-core';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const BASE = process.env.BASE || 'https://gadwal--ui-visual-6a72d7s7.web.app';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
const p = await b.newPage();
await p.setViewport({ width: 1280, height: 900 });
await p.goto(BASE + '/?cb=' + Date.now(), { waitUntil: 'networkidle2', timeout: 90000 });
await W(1500);
await p.evaluate(() => { const el = [...document.querySelectorAll('button, a')].find((e) => (e.textContent || '').includes('افتح مشروع تجريبي')); if (el) el.click(); });
await W(3200);
await p.evaluate(() => { const el = [...document.querySelectorAll('button')].find((e) => (e.textContent || '').trim() === 'المتابعة'); if (el) el.click(); });
await W(1400);
const openAsk = async () => { await p.evaluate(() => { const el = [...document.querySelectorAll('button')].find((e) => (e.textContent || '').trim() === 'اضبط الفعلي = المخطط'); if (el) el.click(); }); await W(500); };
const probe = () => p.evaluate(() => {
  const m = document.querySelector('.boq-modal.is-ask'); if (!m) return { open: false, theme: document.documentElement.dataset.boqTheme };
  const res = [];
  for (const btn of m.querySelectorAll('.boq-modal-acts button')) { const cs = getComputedStyle(btn); const r = btn.getBoundingClientRect(); res.push({ t: (btn.textContent || '').trim(), bg: cs.backgroundColor, bd: cs.borderColor, bw: cs.borderWidth, col: cs.color, box: { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) } }); }
  const act = document.activeElement;
  return { open: true, theme: document.documentElement.dataset.boqTheme, label: m.getAttribute('aria-label'), btns: res, activeIsDanger: !!(act && (act.className || '').includes('is-danger')), modal: (() => { const r = m.getBoundingClientRect(); return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }; })() };
});
await openAsk();
const mid = await probe();
await p.screenshot({ path: '/downloads/ask-midnight.png', clip: { x: mid.modal.x - 20, y: mid.modal.y - 20, width: mid.modal.w + 40, height: mid.modal.h + 40 } });
await p.evaluate(() => { const m = document.querySelector('.boq-modal.is-ask'); const c = [...m.querySelectorAll('button')].find((e) => (e.textContent || '').trim() === 'إلغاء'); c.click(); });
await W(400);
// switch to light theme
for (let i = 0; i < 6; i++) {
  const th = await p.evaluate(() => document.documentElement.dataset.boqTheme);
  if (th === 'light') break;
  await p.evaluate(() => { const el = [...document.querySelectorAll('button')].find((e) => (e.textContent || '').trim() === '☀'); if (el) el.click(); });
  await W(600);
}
await openAsk();
const lig = await probe();
await p.screenshot({ path: '/downloads/ask-light.png', clip: { x: lig.modal.x - 20, y: lig.modal.y - 20, width: lig.modal.w + 40, height: lig.modal.h + 40 } });
console.log('MIDNIGHT ' + JSON.stringify(mid));
console.log('LIGHT ' + JSON.stringify(lig));
await b.close();
