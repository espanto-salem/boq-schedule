import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width:390,height:844,isMobile:true});
await p.evaluateOnNewDocument((s)=>{try{ if(!localStorage.getItem('__sd')){ localStorage.setItem('boq.projects.v1',s); localStorage.setItem('__sd','1'); } }catch(e){}},JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
await p.goto('http://127.0.0.1:8897/?r='+Date.now(),{waitUntil:'networkidle2'});await W(1000);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(1800);
const pages=['schedule','analysis','items','cost','prod','progress','crews'];
const out=[];
for(const pg of pages){
  const nav=await p.evaluate((id)=>{const b=[...document.querySelectorAll('button')].find(x=>x.getAttribute('aria-label')===id||x.textContent.trim()===id); if(b){b.click(); return true} 
    const more=[...document.querySelectorAll('button')].find(x=>/المزيد/.test(x.textContent||'')); if(more) more.click(); return false;}, pg);
  if(!nav){ await W(700);
    await p.evaluate((id)=>{const map={schedule:'الجدول',analysis:'التحليل',items:'البنود',cost:'التكلفة',prod:'الإنتاجية',progress:'المتابعة',crews:'الأطقم والتكلفة'}; const b=[...document.querySelectorAll('button,a,li')].find(x=>(x.textContent||'').trim()===map[id]); if(b) b.click();}, pg);
  }
  await W(2500);
  const m=await p.evaluate(()=>{
    const vw=innerWidth; const doc=document.documentElement;
    const wide=[...document.querySelectorAll('.boq-main *')].filter(e=>{const r=e.getBoundingClientRect(); return r.width>vw+1 && r.height>4;})
      .slice(0,4).map(e=>({c:(e.className||e.tagName).toString().slice(0,26), w:Math.round(e.getBoundingClientRect().width)}));
    const clipped=[...document.querySelectorAll('.boq-main td, .boq-main .boq-lkname, .boq-main .gm-name-t, .boq-main .boq-kpi-value')]
      .filter(e=>e.scrollWidth>e.clientWidth+2).slice(0,4).map(e=>({c:(e.className||e.tagName).toString().slice(0,20), sw:e.scrollWidth, cw:e.clientWidth, t:(e.textContent||'').trim().slice(0,18)}));
    return {page:document.querySelector('.boq-main')?.className.replace('boq-main boq-pg-',''), hScroll:doc.scrollWidth>vw+1, docW:doc.scrollWidth, vw, wide, clipped};
  });
  out.push(m);
}
console.log(JSON.stringify(out,null,1));
await b.close();
