import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
for (const width of [390,1280]) {
 for (const theme of ['light','blue','dark','earth']) {
  const p=await b.newPage(); await p.setViewport({width,height:844,isMobile:width<700,deviceScaleFactor:2});
  const errs=[]; p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,90));}); p.on('pageerror',e=>errs.push('PE:'+String(e).slice(0,90)));
  await p.evaluateOnNewDocument((s,t)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); sessionStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1',t); }catch(e){} }, JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}), theme);
  await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(800);
  await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2600);
  const info=await p.evaluate(()=>{const cs=getComputedStyle(document.documentElement); return {attr:document.documentElement.getAttribute('data-boq-theme'), page:getComputedStyle(document.body).backgroundColor, accent:cs.getPropertyValue('--ds-accent').trim(), ink:cs.getPropertyValue('--ds-ink').trim(), sw:document.documentElement.scrollWidth, vw:innerWidth};});
  console.log(width, theme, JSON.stringify(info), 'errs='+errs.length, errs.slice(0,2).join(' | '));
  await p.screenshot({path:`/downloads/tv-${width}-${theme}.png`});
  await p.close();
 }
}
// toggle cycle test: blue -> dark -> blue
const p=await b.newPage(); await p.setViewport({width:1280,height:844});
await p.evaluateOnNewDocument((s)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); sessionStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1','blue'); }catch(e){} }, JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(800);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2600);
const seq=[];
const cur=()=>p.evaluate(()=>document.documentElement.getAttribute('data-boq-theme')+'|'+localStorage.getItem('boq.theme.v1'));
seq.push(await cur());
const click=async()=>{await p.evaluate(()=>document.querySelector('button.boq-theme-toggle')?.click());await W(500);seq.push(await cur());};
await click(); await click();
// settings list shows the same selection?
const settings=await p.evaluate(()=>{const on=document.querySelector('.boq-theme-opt.is-on'); return on?on.textContent.trim():null;});
console.log('TOGGLE blue->dark->?', JSON.stringify(seq), 'settingsOn='+settings);
await b.close();
