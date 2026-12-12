import puppeteer from 'puppeteer-core';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage();
await p.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true});
await p.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1');
await p.goto('http://127.0.0.1:8897/?r='+Date.now(),{waitUntil:'networkidle2'});await W(800);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(800);
await p.evaluate(()=>{[...document.querySelectorAll('button')].find(x=>/مشروع تجريبي/.test(x.textContent||''))?.click();});await W(2200);
const results = {};
for (const th of ['light','dark']) {
  await p.evaluate((t)=>localStorage.setItem('boq.theme.v1', t), th);
  await p.reload({waitUntil:'networkidle2'}); await W(2200);
  const m = await p.evaluate(()=>{
    const lum=(c)=>{const [r,g,b]=c.match(/\d+/g).map(Number).map(v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)});return 0.2126*r+0.7152*g+0.0722*b;};
    const bgOf=(el)=>{let e=el;while(e){const bg=getComputedStyle(e).backgroundColor;if(bg&&bg!=='rgba(0, 0, 0, 0)'&&bg!=='transparent')return bg;e=e.parentElement;}return 'rgb(255,255,255)';};
    const ratio=(el)=>{const fg=getComputedStyle(el).color;const bg=bgOf(el);const L1=lum(fg),L2=lum(bg);const r=(Math.max(L1,L2)+0.05)/(Math.min(L1,L2)+0.05);return {fg,bg,r:+r.toFixed(2)};};
    const pick=(sel)=>{const el=document.querySelector(sel);return el?ratio(el):null;};
    return {
      theme: document.documentElement.getAttribute('data-boq-theme'),
      kpiLabel: pick('.boq-kpi-label'),
      caption: pick('.boq-caption'),
      muted: pick('.boq-muted'),
      side: pick('.boq-side-note')||pick('.boq-sidecard p'),
      body: getComputedStyle(document.body).backgroundColor,
    };
  });
  results[th]=m;
  await p.screenshot({path:`/downloads/mobile/theme-${th}.png`});
}
console.log(JSON.stringify(results,null,1));
await b.close();
