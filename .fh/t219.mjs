import puppeteer from 'puppeteer-core';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const BASE = process.env.BASE || 'https://gadwal--ui-visual-6a72d7s7.web.app';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
const p = await b.newPage();
const errs = [];
p.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
await p.setViewport({ width: 1280, height: 900 });
const clickText = (t, exact = true) => p.evaluate((tt, ex) => { const el = [...document.querySelectorAll('button,a,[role=menuitem],li,div')].find((e) => { const s = (e.textContent || '').trim(); return ex ? s === tt : s.includes(tt); }); if (!el) return false; el.click(); return true; }, t, exact);
const lib = () => p.evaluate(() => { const raw = localStorage.getItem('boq.projects.v1'); const j = raw ? JSON.parse(raw) : null; const out = {}; (j && j.list || []).forEach((e) => { out[e.name] = { id: e.id, items: (e.project.items || []).length, rates: e.project.crewRates || null, first: (e.project.items || [])[0] ? e.project.items[0].name : null }; }); return { current: j && j.current, projects: out }; });
const res = { checks: [], fail: 0, pass: 0 };
const check = (name, ok, detail) => { res.checks.push({ name, ok, detail }); ok ? res.pass++ : res.fail++; };

await p.goto(BASE + '/?cb=' + Date.now(), { waitUntil: 'networkidle2', timeout: 90000 });
await W(2000);
await clickText('جرّب بدون حساب', false);
await W(3500);
let s1 = await lib();
check('demo project has 23 items', (s1.projects['مشروع تجريبي'] || {}).items === 23, s1.projects['مشروع تجريبي']);

// create project B
await clickText('+ مشروع جديد', false);
await W(1200);
await p.evaluate(() => { const i = document.querySelectorAll('input')[0]; if (!i) return; const d = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value'); d.set.call(i, 'مشروع ب'); i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); });
await W(500);
await clickText('ابدأ المشروع', false);
await W(2500);
let s2 = await lib();
check('project B created with 0 items', (s2.projects['مشروع ب'] || {}).items === 0, s2.projects['مشروع ب']);

// back to the demo project
await clickText('مشروع تجريبي', true);
await W(2200);
let s3 = await lib();
check('switched back to the 23-item project', s3.current === (s3.projects['مشروع تجريبي'] || {}).id, s3.current);

// crew tab + rate entry, then an immediate switch
await clickText('الأطقم والتكلفة', true);
await W(1800);
const typed = await p.evaluate(() => {
  const i = [...document.querySelectorAll('input')].find((x) => (x.getAttribute('aria-label') || '').startsWith('تكلفة طقم'));
  if (!i) return null;
  i.focus();
  const d = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value');
  d.set.call(i, '6100'); i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true }));
  return i.getAttribute('aria-label');
});
check('found a crew rate input', !!typed, typed);
// switch project immediately (well under 300ms after the edit)
await p.evaluate(() => { const el = [...document.querySelectorAll('button,a,li,div')].find((e) => (e.textContent || '').trim() === 'مشروع ب'); if (el) el.click(); });
await W(1500);
const s4 = await lib();
const B = s4.projects['مشروع ب'] || {};
check('B still has 0 items (no leak of A items)', B.items === 0, B);
check('B did not receive the 6100 rate', !(B.rates && Object.values(B.rates).includes(6100)), B.rates);
check('B first item is not A first item', B.first !== (s3.projects['مشروع تجريبي'] || {}).first, { Bfirst: B.first, Afirst: (s3.projects['مشروع تجريبي'] || {}).first });

console.log(JSON.stringify({ base: BASE, checks: res.checks, pass: res.pass, fail: res.fail, pageErrors: errs.slice(0, 3) }, null, 1));
await b.close();
