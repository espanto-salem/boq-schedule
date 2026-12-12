import puppeteer from 'puppeteer-core';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage();
await p.setViewport({width:390,height:844,deviceScaleFactor:1,isMobile:true,hasTouch:true});
await p.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1');
await p.goto('http://127.0.0.1:8897/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button')].find(x=>/مشروع تجريبي/.test(x.textContent||''))?.click();});await W(2000);
const m=await p.evaluate(()=>{
 const rows=[...document.querySelectorAll('.boq-irow:not(.is-head)')].slice(0,3);
 return rows.map(r=>({h:Math.round(r.getBoundingClientRect().height), cells:[...r.querySelectorAll('.boq-icell')].map(c=>({l:c.getAttribute('data-label'), w:Math.round(c.getBoundingClientRect().width), h:Math.round(c.getBoundingClientRect().height), t:(c.textContent||'').slice(0,22)}))}));
});
console.log(JSON.stringify(m,null,1));
await b.close();
