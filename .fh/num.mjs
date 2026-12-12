import puppeteer from 'puppeteer-core';
const W = (ms) => new Promise(r => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
const p = await b.newPage();
await p.setViewport({ width: 1440, height: 900 });
await p.goto('http://127.0.0.1:8897/?r=' + Date.now(), { waitUntil: 'networkidle2' });
await W(1000);
await p.evaluate(() => { [...document.querySelectorAll('button,a')].find(x => /جرّب بدون حساب/.test(x.textContent||''))?.click(); });
await W(1000);
await p.evaluate(() => { [...document.querySelectorAll('button')].find(x => /مشروع تجريبي/.test(x.textContent||''))?.click(); });
await W(1600);
for (const page of ['الإنتاجية','الجدول','إعدادات المشروع']) {
  await p.evaluate((pg) => { const b=[...document.querySelectorAll('button')].find(x => (x.textContent||'').trim()===pg); b?.click(); }, page);
  await W(1500);
  const info = await p.evaluate(() => {
    const hs=[...document.querySelectorAll('.boq-sec h2')];
    return hs.slice(0,6).map(h=>{ const cs=getComputedStyle(h,'::before'); return {t:h.textContent.trim().slice(0,22), before:cs.content}; });
  });
  console.log(page, JSON.stringify(info));
}
await b.close();
