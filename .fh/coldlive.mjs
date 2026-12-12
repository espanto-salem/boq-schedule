import puppeteer from 'puppeteer-core';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const throttle = process.argv[2]==='slow';
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage();
await p.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true});
await p.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1');
await p.setCacheEnabled(false);
if (throttle) {
  const cdp = await p.createCDPSession();
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline:false, latency:40, downloadThroughput: 10*1024*1024/8, uploadThroughput: 3*1024*1024/8 });
}
let navs=0; p.on('framenavigated', f=>{ if(f===p.mainFrame()) navs++; });
const t0 = Date.now();
await p.goto('https://gadwal.web.app/?r='+Date.now(), { waitUntil:'domcontentloaded' });
const tDom = Date.now()-t0;
// راقب ظهور «بنفتح المشروع» واختفاءه وظهور الأرقام
let tLoading=null, tReady=null, tLanding=null;
for (let i=0;i<600;i++) {
  const st = await p.evaluate(()=>({txt:document.body.innerText.slice(0,4000)}));
  const has = (s)=>st.txt.includes(s);
  if (tLoading===null && has('بنفتح المشروع')) tLoading = Date.now()-t0;
  if (tLanding===null && (has('جرّب بدون حساب')||has('سجّل الدخول'))) tLanding = Date.now()-t0;
  if (tReady===null && has('إجمالي التكلفة')) tReady = Date.now()-t0;
  if (tReady!==null) break;
  await W(100);
}
const perf = await p.evaluate(()=>{
  const paints = performance.getEntriesByType('paint').map(e=>({n:e.name,t:Math.round(e.startTime)}));
  const nav = performance.getEntriesByType('navigation')[0] || {};
  const res = performance.getEntriesByType('resource').map(e=>({n:e.name.split('/').pop().slice(0,40), d:Math.round(e.duration), s:Math.round(e.startTime)}));
  const byType = {};
  res.forEach(r=>{ const k=(r.n.split('.').pop()||'other'); byType[k]=(byType[k]||0)+r.d; });
  const slow = res.sort((a,b)=>b.d-a.d).slice(0,8);
  return {paints, domContentLoaded:Math.round(nav.domContentLoadedEventEnd||0), load:Math.round(nav.loadEventEnd||0), slow, byType, resCount:res.length};
});
console.log(JSON.stringify({throttle, navs, tDom, tLanding, tLoading, tReady, fcp: perf.paints.find(x=>x.n==='first-contentful-paint')?.t, slowest: perf.slow.slice(0,3)}, null, 1));
await b.close();
