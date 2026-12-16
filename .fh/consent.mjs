import puppeteer from 'puppeteer-core';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const BASE = process.env.BASE || 'http://127.0.0.1:8857';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
const p = await b.newPage();
await p.setViewport({ width: 1280, height: 900 });
await p.goto(BASE + '/?cb=' + Date.now(), { waitUntil: 'networkidle2', timeout: 90000 });
await W(1400);
await p.evaluate(() => { const el = [...document.querySelectorAll('button, a')].find((e) => (e.textContent || '').includes('افتح مشروع تجريبي')); if (el) el.click(); });
await W(3200);
const cands = [['الجدول', 'اقترح بدائل'], ['المتابعة', 'مستشار التعافي: احسب أثر التأخير وشوف الحلول المقترحة'], ['التحليل', '✦ صلح كل الملاحظات']];
let clicked = false;
for (const [tab, btn] of cands) {
  await p.evaluate((t) => { const el = [...document.querySelectorAll('button')].find((e) => (e.textContent || '').trim() === t); if (el) el.click(); }, tab);
  await W(1500);
  clicked = await p.evaluate((t) => { const el = [...document.querySelectorAll('button')].find((e) => (e.textContent || '').trim() === t); if (!el) return false; el.click(); return true; }, btn);
  await W(900);
  const has = await p.evaluate(() => !!document.querySelector('.boq-modal.is-ask'));
  console.log('TRY ' + tab + ' / ' + btn + ' clicked=' + clicked + ' modal=' + has);
  if (has) break;
}
const probe = () => p.evaluate(() => {
  const m = document.querySelector('.boq-modal.is-ask'); if (!m) return { open: false };
  return { open: true, blocking: m.className.includes('is-blocking'), label: m.getAttribute('aria-label'), body: (m.querySelector('.boq-p') || {}).textContent.slice(0, 60), x: !!m.querySelector('.boq-x'),
    btns: [...m.querySelectorAll('.boq-modal-acts button')].map((e) => ({ t: (e.textContent || '').trim(), cls: e.className, bg: getComputedStyle(e).backgroundColor })) };
});
const m1 = await probe();
await p.keyboard.press('Escape'); await W(300);
const afterEsc = await probe();
await p.mouse.click(6, 6); await W(300);
const afterBackdrop = await probe();
await p.screenshot({ path: '/downloads/consent-modal.png' });
const cancel = await p.evaluate(() => { const m = document.querySelector('.boq-modal.is-ask'); if (!m) return false; const c = [...m.querySelectorAll('button')].find((e) => (e.textContent || '').trim() === 'مش موافق'); if (!c) return false; c.click(); return true; });
await W(500);
const closed = await p.evaluate(() => !document.querySelector('.boq-modal.is-ask'));
const consent = await p.evaluate(() => localStorage.getItem('boq.aiConsent'));
console.log(JSON.stringify({ clickedAudit: clicked, modal: m1, escKeptOpen: afterEsc.open === true, backdropKeptOpen: afterBackdrop.open === true, cancelClicked: cancel, closedAfterCancel: closed, consentStored: consent }, null, 1));
await b.close();
