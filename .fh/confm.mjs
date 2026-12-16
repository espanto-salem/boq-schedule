import puppeteer from 'puppeteer-core';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const BASE = process.env.BASE || 'http://127.0.0.1:8857';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
const p = await b.newPage();
await p.setViewport({ width: 1280, height: 900, deviceScaleFactor: 1 });
await p.goto(BASE + '/?cb=' + Date.now(), { waitUntil: 'networkidle2', timeout: 90000 });
await W(1500);
await p.evaluate(() => { const el = [...document.querySelectorAll('button, a')].find((e) => (e.textContent || '').includes('افتح مشروع تجريبي')); if (el) el.click(); });
await W(3500);
await p.evaluate(() => { const el = [...document.querySelectorAll('button')].find((e) => (e.textContent || '').trim() === 'المتابعة'); if (el) el.click(); });
await W(1200);
await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { if (!d.open) { d.open = true; d.dispatchEvent(new Event('toggle')); } }); });
await W(900);
const sha = await p.evaluate(() => (document.querySelector('meta[name="boq-sha"]') || {}).content || null);
const ver = await p.evaluate(async () => (await fetch('/version.json?cb=' + Date.now())).json());
console.log('PAGE ' + JSON.stringify({ sha, ver }));
const probe = () => p.evaluate(() => {
  const back = document.querySelector('.boq-modal-back');
  if (!back) return { open: false };
  const m = back.querySelector('.boq-modal');
  const btns = [...m.querySelectorAll('button')].map((e) => ({ t: (e.textContent || '').trim().slice(0, 24), cls: e.className }));
  const act = document.activeElement;
  return {
    open: true,
    label: m.getAttribute('aria-label'), ariaModal: m.getAttribute('aria-modal'),
    title: (m.querySelector('h2') || {}).textContent,
    body: (m.querySelector('.boq-p') || {}).textContent,
    btns,
    active: act ? (act.tagName + '|' + (act.className || '') + '|' + (act.textContent || '').trim().slice(0, 20)) : null,
    dangerIsDefault: !!(act && act.className && act.className.includes('is-danger')),
  };
});
const tryBtn = async (text) => {
  const found = await p.evaluate((t) => {
    const el = [...document.querySelectorAll('button')].find((e) => (e.textContent || '').trim() === t);
    if (!el) return false;
    el.scrollIntoView({ block: 'center' }); el.click(); return true;
  }, text);
  if (!found) return { trigger: text, found: false };
  await W(500);
  const d1 = await probe();
  if (!d1.open) return { trigger: text, found: true, modal: 'NOT OPEN' };
  await p.screenshot({ path: '/downloads/confirm-' + text.replace(/\s+/g, '_').slice(0, 20) + '.png' });
  await p.keyboard.press('Enter');
  await W(350);
  const afterEnter = await probe();
  const cancel = await p.evaluate(() => { const m = document.querySelector('.boq-modal'); if (!m) return null; const c = [...m.querySelectorAll('button')].find((e) => (e.textContent || '').trim() === 'إلغاء'); if (!c) return null; c.click(); return true; });
  await W(400);
  const closed = await p.evaluate(() => !document.querySelector('.boq-modal-back'));
  return { trigger: text, found: true, modal: d1, enterKeptOpen: afterEnter.open === true, cancelClicked: cancel, closedAfterCancel: closed };
};
const snap = () => p.evaluate(() => { let raw = ''; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/boq/i.test(k)) raw += k + '=' + localStorage.getItem(k) + ';'; } return raw.length + ':' + raw.slice(0, 0) + btoa(unescape(encodeURIComponent(raw))).slice(-40); });
const before = await snap();
const out = [];
for (const t of ['اضبط الفعلي = المخطط']) out.push(await tryBtn(t));
const after = await snap();
console.log('DATA_UNCHANGED ' + (before === after) + ' ' + before + ' -> ' + after);
console.log(JSON.stringify(out, null, 1));
await b.close();
