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
await W(1500);
await p.evaluate(() => { const b=[...document.querySelectorAll('button')].find(x => (x.textContent||'').trim()==='إعدادات المشروع'); b?.click(); });
await W(1500);
const heads = await p.evaluate(() => [...document.querySelectorAll('.boq-gnum, .boq-h2')].map(e=>({cls:e.className,t:(e.textContent||'').trim().slice(0,40)})).slice(0,14));
await p.evaluate(() => { const b=[...document.querySelectorAll('button')].find(x => (x.textContent||'').trim()==='مكتبة المشاريع'); b?.click(); });
await W(1400);
const lib = await p.evaluate(() => {
  const m=document.querySelector('.boq-modal'); if(!m) return {open:false};
  const wrap=m.querySelector('.boq-table-wrap');
  return {open:true, mh:Math.round(m.getBoundingClientRect().height), sh:m.scrollHeight,
    wrap: wrap?{h:Math.round(wrap.getBoundingClientRect().height), sh:wrap.scrollHeight}:null,
    rows:m.querySelectorAll('tr').length, text:m.innerText.replace(/\n/g,' | ').slice(0,200)};
});
await p.screenshot({ path: '/downloads/mobile/desk-lib.png' });
console.log(JSON.stringify({heads, lib}, null, 1));
await b.close();
