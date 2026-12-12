import puppeteer from 'puppeteer-core';
const W = (ms) => new Promise(r => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
for (const vp of [{w:390,h:844,m:true,tag:'390'},{w:1440,h:900,m:false,tag:'1440'}]) {
  const p = await b.newPage();
  await p.setViewport({ width: vp.w, height: vp.h, deviceScaleFactor: 2, isMobile: vp.m, hasTouch: vp.m });
  if (vp.m) await p.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1');
  await p.goto('http://127.0.0.1:8897/?r=' + Date.now(), { waitUntil: 'networkidle2' });
  await W(1000);
  await p.evaluate(() => { [...document.querySelectorAll('button,a')].find(x => /جرّب بدون حساب/.test(x.textContent||''))?.click(); });
  await W(1000);
  await p.evaluate(() => { [...document.querySelectorAll('button')].find(x => /مشروع تجريبي/.test(x.textContent||''))?.click(); });
  await W(1500);
  await p.evaluate(() => { const b=[...document.querySelectorAll('button')].find(x => (x.textContent||'').trim()==='الجدول'); b?.click(); });
  await W(1400);
  const opened = await p.evaluate(() => { const b=[...document.querySelectorAll('button')].find(x => /مدير العلاقات|تعديل العلاقات/.test(x.textContent||'')); b?.click(); return (b.textContent||'').trim(); });
  await W(1800);
  const res = await p.evaluate(() => {
    const sels=[...document.querySelectorAll('select')].filter(s=>/نوع العلاقة/.test(s.getAttribute('aria-label')||''));
    return sels.slice(0,6).map(s=>({w:Math.round(s.getBoundingClientRect().width), fits:s.scrollWidth<=s.clientWidth, txt:s.options[s.selectedIndex].textContent, cls:s.className}));
  });
  await p.evaluate(() => { const s=[...document.querySelectorAll('select')].find(s=>/نوع العلاقة/.test(s.getAttribute('aria-label')||'')); s?.scrollIntoView({block:'center'}); });
  await W(500);
  await p.screenshot({ path: `/downloads/mobile/rel-${vp.tag}.png` });
  console.log(vp.tag, JSON.stringify({opened, res}));
  await p.close();
}
await b.close();
