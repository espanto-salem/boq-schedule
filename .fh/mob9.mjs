import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage();
await p.setViewport({width:390,height:844,isMobile:true});
const seed=JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]});
await p.evaluateOnNewDocument((s)=>{try{localStorage.setItem('boq.projects.v1',s);}catch(e){}},seed);
await p.goto('http://127.0.0.1:8897/?r='+Date.now(),{waitUntil:'networkidle2'});await W(1000);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(1200);
await p.reload({waitUntil:'networkidle2'});await W(6000);
const out=await p.evaluate(()=>{
  const r=e=>e?Math.round(e.getBoundingClientRect().top):null, h=e=>e?Math.round(e.getBoundingClientRect().height):null;
  const pill=document.querySelector('.boq-sugpill'), wrap=document.querySelector('.boq-steps-wrap');
  const row=document.querySelector('.gm-row'); const nav=document.querySelector('.boq-tabbar,.boq-mobtab');
  const kp=document.querySelector('.boq-kpis, .boq-kpirow'); const card=[...document.querySelectorAll('.boq-kpi')].find(c=>/تاريخ الانتهاء/.test(c.textContent||''));
  return {kpisH:kp?Math.round(kp.getBoundingClientRect().height):null, endCard:card?{txt:card.innerText.replace(/\n/g,' | '), note:(card.querySelector('.boq-kpi-note')||{}).textContent, act:!!card.querySelector('.boq-kpi-fix')}:null, pillText:pill?pill.innerText.replace(/\n/g,' | '):null, pillH:h(pill), pillClip:pill?pill.scrollWidth>pill.clientWidth+1:null,
    stepsH:h(wrap), rowTop:r(row), navTop:r(nav), gap:(r(row)!=null&&r(nav)!=null)?Math.round(r(nav)-r(row)-(h(row)||0)):null};
});
console.log(JSON.stringify(out));
await p.screenshot({path:'/downloads/mob9.png'});
await b.close();
