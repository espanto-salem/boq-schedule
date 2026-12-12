import puppeteer from 'puppeteer-core';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
const p = await b.newPage();
await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await p.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1');
await p.goto('http://127.0.0.1:8897/?r=' + Date.now(), { waitUntil: 'networkidle2' });
await W(1200);
await p.evaluate(() => { [...document.querySelectorAll('button,a')].find((x) => /جرّب بدون حساب/.test(x.textContent || ''))?.click(); });
await W(1200);
await p.evaluate(() => { [...document.querySelectorAll('button')].find((x) => /مشروع تجريبي/.test(x.textContent || ''))?.click(); });
await W(800);
await p.evaluate(() => { [...document.querySelectorAll('button')].find((x) => (x.textContent || '').trim() === 'افتح')?.click(); });
await W(2000);
// مفيش نسخ قديمة: البلوك ما يظهرش
const absent = await p.evaluate(() => document.body.innerText.includes('بيانات نسخ احتياطي قديمة'));
// نزرع نسخ قديمة زي اللي في جهازه
const seeded = await p.evaluate(() => {
  localStorage.setItem('boq.backup.versions', 'x'.repeat(1100 * 1024));
  localStorage.setItem('boq.backup.del', 'x'.repeat(700 * 1024));
  localStorage.setItem('boq.backup.projects2', 'x'.repeat(600 * 1024));
  return true;
});
await p.reload({ waitUntil: 'networkidle2' });
await W(2500);
await p.evaluate(() => { const el = [...document.querySelectorAll('strong')].find((x) => /بيانات نسخ احتياطي قديمة/.test(x.textContent || '')); el?.scrollIntoView({ block: 'center' }); });
await W(500);
const shown = await p.evaluate(() => {
  const box = [...document.querySelectorAll('.boq-callout')].find((x) => /بيانات نسخ احتياطي قديمة/.test(x.textContent || ''));
  return { found: !!box, text: box ? box.innerText.replace(/\n+/g, ' | ').slice(0, 220) : null, btn: box ? [...box.querySelectorAll('button')].map((b2) => b2.textContent.trim()) : [] };
});
await p.screenshot({ path: '/downloads/mobile/91-old-backups.png' });
// نسأل قبل المسح: أول ضغطة تسأل، والملفات لسه موجودة
await p.evaluate(() => { const box = [...document.querySelectorAll('.boq-callout')].find((x) => /بيانات نسخ احتياطي قديمة/.test(x.textContent || '')); [...box.querySelectorAll('button')].find((b2) => /امسح البيانات القديمة/.test(b2.textContent))?.click(); });
await W(500);
const asked = await p.evaluate(() => {
  const box = [...document.querySelectorAll('.boq-callout')].find((x) => /بيانات نسخ احتياطي قديمة/.test(x.textContent || ''));
  return { stillThere: !!localStorage.getItem('boq.backup.versions'), text: box ? box.innerText.replace(/\n+/g, ' | ').slice(0, 220) : null, btns: box ? [...box.querySelectorAll('button')].map((b2) => b2.textContent.trim()) : [] };
});
await p.screenshot({ path: '/downloads/mobile/92-old-backups-ask.png' });
// التأكيد: بتمسح وتختفي
await p.evaluate(() => { const box = [...document.querySelectorAll('.boq-callout')].find((x) => /بيانات نسخ احتياطي قديمة/.test(x.textContent || '')); [...box.querySelectorAll('button')].find((b2) => /أيوه، امسحها/.test(b2.textContent))?.click(); });
await W(700);
const after = await p.evaluate(() => ({
  left: ['boq.backup.versions', 'boq.backup.del', 'boq.backup.projects2'].map((k) => !!localStorage.getItem(k)),
  gone: !document.body.innerText.includes('بيانات نسخ احتياطي قديمة'),
  toast: document.querySelector('.boq-toast')?.textContent?.trim(),
  projectOk: document.querySelectorAll('.boq-irow:not(.is-head)').length,
}));
await p.screenshot({ path: '/downloads/mobile/93-old-backups-cleared.png' });
console.log(JSON.stringify({ absentWhenNone: absent, seeded, shown, asked, after }, null, 1));
await b.close();
