import puppeteer from 'puppeteer-core';
const W = (ms) => new Promise(r => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
const p = await b.newPage();
await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await p.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1');
await p.goto('http://127.0.0.1:8897/?r=' + Date.now(), { waitUntil: 'networkidle2' });
await W(1100);
await p.evaluate(() => { [...document.querySelectorAll('button,a')].find(x => /جرّب بدون حساب/.test(x.textContent||''))?.click(); });
await W(1100);
await p.evaluate(() => { [...document.querySelectorAll('button')].find(x => /مشروع تجريبي/.test(x.textContent||''))?.click(); });
await W(1800);
const info = await p.evaluate(() => {
  const k=document.querySelector('.boq-kpis');
  if(!k) return {exists:false};
  const cs=getComputedStyle(k); const r=k.getBoundingClientRect();
  const parent=k.parentElement; const pcs=parent?getComputedStyle(parent):null;
  return {exists:true, display:cs.display, visibility:cs.visibility, opacity:cs.opacity, overflow:cs.overflow,
    w:Math.round(r.width), h:Math.round(r.height), top:Math.round(r.top), cards:k.children.length,
    parentCls:parent?parent.className:null, parentDisplay:pcs?pcs.display:null, parentOverflow:pcs?pcs.overflow:null,
    scrollW:k.scrollWidth, clientW:k.clientWidth};
});
console.log(JSON.stringify(info));
await b.close();
