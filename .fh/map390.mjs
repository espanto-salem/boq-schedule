import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/musong.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage();
await p.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true});
await p.goto('http://127.0.0.1:8897/?r='+Date.now(),{waitUntil:'networkidle2'});await W(800);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(900);
await p.evaluate((proj)=>{localStorage.setItem('boq.projects.v1',JSON.stringify({current:'m1',list:[{id:'m1',name:'مصنع سونج',project:proj,savedAt:Date.now()}]}))},proj);
await p.reload({waitUntil:'networkidle2'});await W(3000);
await p.evaluate(()=>{const b=[...document.querySelectorAll('button,a')].find(x=>(x.textContent||'').trim()==='الجدول'); b&&b.click()});await W(2200);
const m=await p.evaluate(()=>{
  const out=[];
  const walk=(el,d)=>{
    for(const c of el.children){
      const r=c.getBoundingClientRect();
      if(r.height>0 && r.top+window.scrollY < 1900) out.push({d,cls:(c.className||'').toString().slice(0,46),top:Math.round(r.top+window.scrollY),h:Math.round(r.height),txt:(c.textContent||'').trim().slice(0,40)});
      if(d<3) walk(c,d+1);
    }
  };
  walk(document.body,0);
  return out.filter(x=>x.h>40);
});
console.log(m.map(x=>`${x.d} ${x.top} h${x.h} [${x.cls}] ${x.txt}`).join('\n'));
await b.close();
