import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width:390,height:844,isMobile:true,deviceScaleFactor:2});
await p.evaluateOnNewDocument((s)=>{try{ localStorage.setItem('boq.projects.v1',s);}catch(e){}},JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2200);
await p.evaluate(()=>{const t=[...document.querySelectorAll('.boq-tabbar button')].find(b=>(b.textContent||'').trim()==='البنود'); t&&t.click();});await W(2800);
const r=await p.evaluate(()=>{
  const main=document.querySelector('.boq-main');
  const kids=[...main.children].map((c,i)=>({i,c:(c.className||c.tagName).toString().slice(0,30),y:Math.round(c.getBoundingClientRect().top),h:Math.round(c.getBoundingClientRect().height),order:getComputedStyle(c).order,t:(c.textContent||'').trim().slice(0,26)})).filter(o=>o.h>0);
  return {mainCls:main.className, kids:kids.slice(0,10)};
});
await p.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));await W(600);
const vb=await p.evaluate(()=>{const v=document.querySelector('.boq-verbar'); const nav=document.querySelector('.boq-tabbar').getBoundingClientRect(); const vr=v.getBoundingClientRect(); const u=v.querySelector('.boq-verupd').getBoundingClientRect(); return {top:Math.round(vr.top),bottom:Math.round(vr.bottom),navTop:Math.round(nav.top),ok:vr.bottom<=nav.top-8,btn:{w:Math.round(u.width),h:Math.round(u.height)}};});
console.log(JSON.stringify({r,vb},null,1));
await b.close();
