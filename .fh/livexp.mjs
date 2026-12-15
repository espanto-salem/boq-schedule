import puppeteer from 'puppeteer-core';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const dir=process.argv[2], file=process.argv[3]||'';
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const ctx=await b.createBrowserContext(); const p=await ctx.newPage();
const cdp=await p.createCDPSession(); await cdp.send('Page.setDownloadBehavior',{behavior:'allow',downloadPath:dir});
await p.setViewport({width:1280,height:950});
await p.goto('https://gadwal.web.app/?r='+Date.now(),{waitUntil:'domcontentloaded',timeout:60000}); await W(3500);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();}); await W(5000);
const sha=await p.evaluate(()=>document.querySelector('meta[name=boq-sha]')?.content);
if(file){
  await p.evaluate(()=>{const c=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.width>15&&q.height>10;}); c.find(x=>(x.textContent||'').trim()==='البنود')?.click();}); await W(2200);
  const xin=await p.$('input[accept=".xml,.xer"]'); await xin.uploadFile(file);
  await p.waitForFunction(()=>/راجع الملف قبل ما يتفتح/.test(document.querySelector('.boq-modal')?.textContent||''),{timeout:60000});
  await p.evaluate(()=>{[...document.querySelector('.boq-modal').querySelectorAll('button')].find(x=>/افتح الملف زي ما هو/.test(x.textContent||''))?.click();});
  await W(8000);
}
const open=async()=>{ await p.evaluate(()=>{ if(document.querySelector('.boq-modal')) return; [...document.querySelectorAll('button')].find(x=>/^⬇?\s*تصدير$/.test((x.textContent||'').trim()))?.click();}); await W(1500); };
const out={sha};
for(const [k,re] of [['xml',/MS Project \(XML\)/],['xer',/بريمافيرا \(XER\)/]]){
  await open();
  await p.evaluate((src)=>{[...document.querySelectorAll('button')].find(x=>new RegExp(src).test(x.textContent||''))?.click();}, re.source);
  await W(4000);
  out[k]=await p.evaluate(()=>{const t=document.body.innerText.replace(/\s+/g,' '); const m=t.match(/(اتنزّل الملف[^.]*|ما اتنزّلش[^.]*)/); return m?m[0].slice(0,160):'NONOTE';});
}
console.log(JSON.stringify(out));
await b.close();
