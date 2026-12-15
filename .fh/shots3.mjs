import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const lib=readFileSync('/tmp/khosous-lib.json','utf8');
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
for (const width of [1440,1280,768]) {
  const p=await (await b.createBrowserContext()).newPage();
  await p.setViewport({width,height:1000});
  await p.goto('http://127.0.0.1:8861/?r='+Date.now(),{waitUntil:'domcontentloaded',timeout:60000});
  await W(1500);
  await p.evaluate((j)=>localStorage.setItem('boq.projects.v1',j), lib);
  await p.goto('http://127.0.0.1:8861/?r=y'+Date.now(),{waitUntil:'domcontentloaded',timeout:60000});
  await W(3500);
  await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});
  await W(4500);
  await p.evaluate(()=>{const c=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.width>15&&q.height>10;}); c.find(x=>(x.textContent||'').trim()==='الجدول')?.click();});
  await W(4000);
  const kpi=await p.evaluate(()=>{const g=document.querySelector('.boq-gantt'); if(!g) return null;
    const cards=[...g.querySelectorAll('.boq-gkpi')].map(c=>c.innerText.replace(/\s+/g,' ').trim());
    const clipped=(el)=>el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1;
    const names=[...g.querySelectorAll('.boq-gbody .boq-glabel.is-item .boq-gname')].filter(el=>(el.getAttribute('title')||'').length);
    const short=names.filter(el=>(el.textContent||'').trim()!==(el.getAttribute('title')||'').trim()).length;
    return {cards, names:names.length, short, full:names.length-short, clipped:names.filter(clipped).length};});
  await p.evaluate(()=>document.querySelector('.boq-gantt')?.scrollIntoView({block:'start'}));
  await W(400);
  await p.screenshot({path:`/downloads/gantt2-${width}.png`});
  console.log(JSON.stringify({width,...kpi}));
}
await b.close();
