import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
for (const width of [390,1280]) {
 const p=await b.newPage(); await p.setViewport({width,height:900,isMobile:width<700,deviceScaleFactor:2});
 await p.evaluateOnNewDocument((s)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); sessionStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1','light'); }catch(e){} }, JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
 await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(800);
 await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2400);
 await p.evaluate(()=>window.dispatchEvent(new Event('boq:writeblocked'))); await W(600);
 console.log(width, JSON.stringify(await p.evaluate(()=>{const b=document.querySelector('.boq-offlinebar.is-stale'); const q=b.getBoundingClientRect(); return {y:Math.round(q.y),h:Math.round(q.height),top:getComputedStyle(b).top,btn:[...b.querySelectorAll('button')].map(x=>x.textContent.trim())};})));
 await p.screenshot({path:`/downloads/v14-stale-${width}.png`,clip:{x:0,y:0,width,height:240}});
 await p.close();
}
await b.close();
