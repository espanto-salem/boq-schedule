import puppeteer from 'puppeteer-core';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage();
await p.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true});
await p.goto('http://127.0.0.1:8897/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(1000);
await p.evaluate(()=>{[...document.querySelectorAll('button')].find(x=>/مشروع تجريبي/.test(x.textContent||''))?.click();});await W(2500);
const m=await p.evaluate(()=>{
  const k=document.querySelector('.boq-kpis'); if(!k) return {none:true};
  const r=k.getBoundingClientRect();
  const kids=[...k.children].map(c=>{const b=c.getBoundingClientRect();return {cls:c.className,left:Math.round(b.left-r.left),w:Math.round(b.width),sw:c.scrollWidth,sh:c.scrollHeight}});
  return {w:Math.round(r.width),sw:k.scrollWidth,sh:k.scrollHeight,kids,css:getComputedStyle(k).gridTemplateColumns+' | '+getComputedStyle(k).display};
});
console.log(JSON.stringify(m,null,1));
await b.close();
