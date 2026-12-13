import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
for (const theme of ['light','dark']) {
 const p=await b.newPage(); await p.setViewport({width:1280,height:844});
 await p.evaluateOnNewDocument((s,t)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); localStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1',t); }catch(e){} }, JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}), theme);
 await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(1200);
 console.log(theme, JSON.stringify(await p.evaluate(()=>({htmlAttr:[...document.documentElement.attributes].map(a=>a.name+'='+a.value).slice(0,6), bodyCls:document.body.className, bodyBg:getComputedStyle(document.body).backgroundColor, toolsBg:(()=>{const t=document.querySelector('.boq-gtools'); return t?getComputedStyle(t).backgroundColor:null;})(), ink:getComputedStyle(document.documentElement).getPropertyValue('--ds-ink'), bg1:getComputedStyle(document.documentElement).getPropertyValue('--ds-bg1'), ink2:getComputedStyle(document.documentElement).getPropertyValue('--ds-ink-2')}))));
 await p.close();
}
await b.close();
