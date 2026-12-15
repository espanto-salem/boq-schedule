import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const lib=readFileSync('/tmp/khosous-lib.json','utf8');
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
for (const width of [768,1280]) {
  const p=await (await b.createBrowserContext()).newPage();
  await p.setViewport({width,height:950});
  await p.goto('http://127.0.0.1:8825/?r='+Date.now(),{waitUntil:'domcontentloaded',timeout:60000});
  await W(1500);
  await p.evaluate((j)=>localStorage.setItem('boq.projects.v1',j), lib);
  await p.goto('http://127.0.0.1:8825/?r=x'+Date.now(),{waitUntil:'domcontentloaded',timeout:60000});
  await W(3500);
  await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});
  await W(4500);
  await p.evaluate(()=>{const c=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.width>15&&q.height>10;}); c.find(x=>(x.textContent||'').trim()==='الجدول')?.click();});
  await W(4000);
  const n=await p.evaluate(()=>{const g=document.querySelector('.boq-gantt'); if(!g) return {gantt:false};
    const svg=g.querySelectorAll('svg path, svg line, .boq-glink').length;
    const body=g.querySelector('.boq-gbody'); const rects=body?body.querySelectorAll('svg path, svg line').length:0;
    return {gantt:true, arrows:rects, svgAll:svg};});
  await p.evaluate(()=>document.querySelector('.boq-gantt')?.scrollIntoView({block:'start'}));
  await W(400);
  await p.screenshot({path:`/downloads/arrows-${width}.png`});
  console.log(JSON.stringify({width,...n}));
}
await b.close();
