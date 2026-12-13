import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
for (const width of [360,390,600,768,1024]) {
 const p=await b.newPage(); await p.setViewport({width,height:900,isMobile:width<700,deviceScaleFactor:1});
 const errs=[]; p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,60));});
 await p.evaluateOnNewDocument((s)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); sessionStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1','light'); }catch(e){} }, JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
 await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(700);
 await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2400);
 await p.evaluate(()=>{const c=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.top>innerHeight-120&&q.width>30&&q.height>30;}); const el=c.find(x=>(x.textContent||'').trim()==='المتابعة'); el&&el.click();}); await W(1600);
 const d=await p.evaluate(()=>{const el=document.querySelector('.boq-delay-add'); if(!el) return {none:true}; const q=el.getBoundingClientRect();
  const kids=[...el.querySelectorAll('input,select,textarea,button,.boq-datef')].map(k=>{const r=k.getBoundingClientRect(); return {tag:k.tagName,w:Math.round(r.width),x:Math.round(r.x),right:Math.round(r.right)};});
  const btn=[...el.querySelectorAll('button')].find(x=>/سجّل التأخير/.test(x.textContent||''));
  const bq=btn?btn.getBoundingClientRect():null;
  return {formW:Math.round(q.width),formX:Math.round(q.x),cw:el.clientWidth,sw:el.scrollWidth,eq:el.clientWidth===el.scrollWidth,vw:innerWidth,pageOv:document.documentElement.scrollWidth>innerWidth+1,
   btn: bq?{w:Math.round(bq.width),x:Math.round(bq.x),right:Math.round(bq.right)}:null, bad:kids.filter(k=>k.x<0||k.right>innerWidth+1).length, minW:Math.min(...kids.map(k=>k.w))};});
 console.log(width, JSON.stringify(d), 'errs='+errs.length);
 await p.screenshot({path:`/downloads/v8-delay-${width}.png`,clip:{x:0,y:0,width,height:900}});
 await p.close();
}
await b.close();
