import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
for (const theme of ['blue','earth']) {
 for (const width of [390,1280]) {
  const p=await b.newPage(); await p.setViewport({width,height:844,isMobile:width<700,deviceScaleFactor:2});
  await p.evaluateOnNewDocument((s)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); sessionStorage.setItem('seeded','1'); } }catch(e){} }, JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
  await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(700);
  await p.evaluate((t)=>{localStorage.setItem('boq.theme.v1',t);},theme);
  await p.reload({waitUntil:'networkidle2'});await W(900);
  await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2600);
  const info=await p.evaluate(()=>{const h=document.querySelector('.boq-top-acts button.boq-theme-toggle'); const cs=getComputedStyle(document.documentElement); return {attr:document.documentElement.getAttribute('data-boq-theme'), bg:getComputedStyle(document.body).backgroundColor, ink:cs.getPropertyValue('--ds-ink').trim(), toggle:h?h.textContent.trim():null};});
  console.log(theme,width,JSON.stringify(info));
  await p.screenshot({path:`/downloads/th-${width}-${theme}.png`,fullPage:false});
  await p.close();
 }
}
await b.close();
