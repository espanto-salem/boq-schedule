import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/musong.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage();
await p.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true});
await p.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1');
await p.goto('http://127.0.0.1:8897/?r='+Date.now(),{waitUntil:'networkidle2'});await W(800);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(900);
await p.evaluate((proj)=>{localStorage.setItem('boq.projects.v1',JSON.stringify({current:'m1',list:[{id:'m1',name:'مصنع سونج',project:proj,savedAt:Date.now()}]}))},proj);
await p.reload({waitUntil:'networkidle2'});await W(3200);
await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>(x.textContent||'').trim()==='الجدول'); b&&b.click()});await W(2200);
const m=await p.evaluate(()=>{
  const q=s=>document.querySelector(s);
  const R=e=>e?{top:Math.round(e.getBoundingClientRect().top+scrollY),h:Math.round(e.getBoundingClientRect().height)}:null;
  const accs=[...document.querySelectorAll('.boq-mobacc')].map(e=>({open:e.open,h:Math.round(e.getBoundingClientRect().height),sum:(e.querySelector('summary')||{}).textContent}));
  return {kpis:R(q('.boq-kpis')), root:R(q('.gm-root,.boq-gantt')), firstRow:R(q('.gm-row,.boq-grow')),
    deadline:R(q('#boq-deadline')), accs, pageH:document.body.scrollHeight, sw:document.documentElement.scrollWidth, cw:document.documentElement.clientWidth,
    rowsInFirst: [...document.querySelectorAll('.gm-row,.boq-grow')].filter(e=>e.getBoundingClientRect().top<844).length};
});
console.log(JSON.stringify(m,null,1));
await p.screenshot({path:'/downloads/mobile/mob390-v3.png'});
await b.close();
