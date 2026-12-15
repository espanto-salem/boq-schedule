import puppeteer from 'puppeteer-core';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const run=async(theme, w, h, out)=>{
  const ctx=await b.createBrowserContext(); const p=await ctx.newPage(); const errs=[];
  p.on('pageerror',e=>errs.push('PAGEERROR '+e.message)); p.on('console',m=>{ if(m.type()==='error') errs.push('CONSOLE '+m.text().slice(0,120)); });
  await p.setViewport({width:w,height:h});
  await p.goto('http://localhost:8899/?r='+Date.now(),{waitUntil:'domcontentloaded',timeout:60000}); await W(2500);
  if(theme) await p.evaluate((t)=>{localStorage.setItem('boq.theme.v1',t);},theme);
  if(theme) await p.goto('http://localhost:8899/?r='+Date.now(),{waitUntil:'domcontentloaded',timeout:60000}); await W(2500);
  await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();}); await W(5500);
  const st=await p.evaluate(()=>({theme:document.documentElement.getAttribute('data-boq-theme'), body:getComputedStyle(document.body).backgroundColor, header:(()=>{const e=document.querySelector('.gd-top,header'); return e?getComputedStyle(e).backgroundColor:null;})(), text:document.body.innerText.replace(/\s+/g,' ').slice(0,90)}));
  await p.screenshot({path:out});
  await ctx.close();
  return {theme:theme||'(default)', w, errs:errs.slice(0,3), st};
};
console.log(JSON.stringify([await run(null,1280,950,'/downloads/v2-midnight-1280.png'), await run('light',1280,950,'/downloads/v2-light-1280.png'), await run('light',390,844,'/downloads/v2-light-390.png')]));
await b.close();
