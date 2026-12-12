import puppeteer from 'puppeteer-core';
const W = (ms) => new Promise(r => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
for (const vp of [{w:390,h:844,m:true,tag:'390'},{w:1440,h:900,m:false,tag:'1440'}]) {
  const p = await b.newPage();
  await p.setViewport({ width: vp.w, height: vp.h, deviceScaleFactor: 2, isMobile: vp.m, hasTouch: vp.m });
  await p.goto('http://127.0.0.1:8897/?r=' + Date.now(), { waitUntil: 'networkidle2' });
  await W(900);
  await p.evaluate(() => { [...document.querySelectorAll('button,a')].find(x => /جرّب بدون حساب/.test(x.textContent||''))?.click(); });
  await W(900);
  await p.evaluate(() => { [...document.querySelectorAll('button')].find(x => /مشروع تجريبي/.test(x.textContent||''))?.click(); });
  await W(1500);
  const clicked = await p.evaluate(() => { const b=[...document.querySelectorAll('button')].find(x => /^تعديل علاقات/.test(x.getAttribute('aria-label')||'')); b?.click(); return !!b; });
  await W(1600);
  const res = await p.evaluate(() => {
    const cv=document.createElement('canvas').getContext('2d');
    const sels=[...document.querySelectorAll('select.boq-reltype')];
    return sels.slice(0,4).map(s=>{
      const cs=getComputedStyle(s); cv.font=`${cs.fontSize} ${cs.fontFamily}`;
      const txt=s.options[s.selectedIndex].textContent;
      const need=Math.ceil(cv.measureText(txt).width);
      const avail=Math.round(s.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 22);
      return {txt, need, avail, fits: need<=avail, w:Math.round(s.getBoundingClientRect().width)};
    });
  });
  await p.evaluate(() => { const s=document.querySelector('select.boq-reltype'); s?.scrollIntoView({block:'center'}); });
  await W(500);
  await p.screenshot({ path: `/downloads/mobile/relmgr-${vp.tag}.png` });
  console.log(vp.tag, JSON.stringify({clicked, res}));
  await p.close();
}
await b.close();
