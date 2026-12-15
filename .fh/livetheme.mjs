import puppeteer from 'puppeteer-core';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const ctx=await b.createBrowserContext();
const p=await ctx.newPage(); const errs=[];
p.on('pageerror',e=>errs.push('PAGEERROR '+e.message));
await p.setViewport({width:1280,height:950});
await p.goto('https://gadwal.web.app/?r='+Date.now(),{waitUntil:'domcontentloaded',timeout:60000}); await W(4000);
const pre=await p.evaluate(()=>({keys:Object.keys(localStorage), themeAttr:document.documentElement.getAttribute('data-boq-theme'), bodyBg:getComputedStyle(document.body).backgroundColor}));
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();}); await W(6000);
const post=await p.evaluate(()=>{
  const cs=(sel)=>{const e=document.querySelector(sel); return e?getComputedStyle(e).backgroundColor:null;};
  return {url:location.href, themeAttr:document.documentElement.getAttribute('data-boq-theme'),
    stored:localStorage.getItem('boq.theme.v1'), keys:Object.keys(localStorage).slice(0,8),
    bodyBg:getComputedStyle(document.body).backgroundColor, appBg:cs('.boq-app'), sideBg:cs('.boq-side'), headerBg:cs('.gd-top, .boq-top, header'),
    text:document.body.innerText.replace(/\s+/g,' ').slice(0,120)};
});
await p.screenshot({path:'/downloads/live-theme-clean-1280.png'});
console.log(JSON.stringify({errs:errs.slice(0,3), pre, post}));
await b.close();
