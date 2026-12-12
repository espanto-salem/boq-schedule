import puppeteer from 'puppeteer-core';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage();
await p.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true});
await p.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1');
await p.goto('http://127.0.0.1:8897/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button')].find(x=>/مشروع تجريبي/.test(x.textContent||''))?.click();});await W(1800);
await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(y=>(y.textContent||'').trim()==='المتابعة');b?.click();});await W(1800);
const found = await p.evaluate(()=>{
  const out=[];
  document.querySelectorAll('.boq-proprec').forEach(e=>{out.push({badge:e.textContent, parent:(e.parentElement?.textContent||'').slice(0,40)});});
  const el=[...document.querySelectorAll('*')].find(x=>x.children.length===0 && /المتوازنالمقترح/.test(x.textContent||''));
  return {out, glued: el?el.outerHTML.slice(0,200):null};
});
console.log(JSON.stringify(found,null,1).slice(0,900));
const t=await p.$('.boq-prop');
if(t){await t.evaluate(e=>e.scrollIntoView({block:'start'}));await W(300);}
await p.screenshot({path:'/downloads/mobile/alt-390.png'});
await b.close();
