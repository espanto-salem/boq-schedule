import puppeteer from 'puppeteer-core';
const W = (ms) => new Promise(r => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
const p = await b.newPage();
await p.setViewport({ width: 1440, height: 900 });
await p.goto('http://127.0.0.1:8897/?r=' + Date.now(), { waitUntil: 'networkidle2' });
await W(900);
await p.evaluate(() => { [...document.querySelectorAll('button,a')].find(x => /جرّب بدون حساب/.test(x.textContent||''))?.click(); });
await W(900);
await p.evaluate(() => { [...document.querySelectorAll('button')].find(x => /مشروع تجريبي/.test(x.textContent||''))?.click(); });
await W(1500);
const out = [];
for (const pg of ['الجدول','الإنتاجية','التكلفة']) {
  await p.evaluate((x) => { const b=[...document.querySelectorAll('button')].find(y => (y.textContent||'').trim()===x); b?.click(); }, pg);
  await W(1500);
  const rows = await p.evaluate((pg) => {
    const els=[...document.querySelectorAll('.boq-muted, .boq-caption')].slice(0,6);
    return els.map(el=>{const cs=getComputedStyle(el);return {pg, txt:(el.textContent||'').trim().slice(0,24), color:cs.color, size:cs.fontSize};});
  }, pg);
  out.push(...rows);
}
console.log(JSON.stringify(out, null, 1));
await b.close();
