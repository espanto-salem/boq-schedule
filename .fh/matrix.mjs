import puppeteer from 'puppeteer-core';
import { readFileSync, writeFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const widths=JSON.parse(process.argv[2]||'[390]'), themes=JSON.parse(process.argv[3]||'["light"]');
const tabs=['البنود','الجدول','التكلفة','الإنتاجية','المتابعة'];
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const log=[];
for (const width of widths) for (const theme of themes) {
  const p=await b.newPage(); await p.setViewport({width,height:900,isMobile:width<700,deviceScaleFactor:1});
  const errs=[]; p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,110));}); p.on('pageerror',e=>errs.push('PE:'+String(e).slice(0,110)));
  await p.evaluateOnNewDocument((s,t)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); sessionStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1',t); }catch(e){} }, JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}), theme);
  await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(700);
  await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2300);
  const snap=async(screen)=>{const d=await p.evaluate(()=>{
    const clipped=[...document.querySelectorAll('h1,h2,h3,strong,span,p,button,label,td,th')].filter(el=>{const cs=getComputedStyle(el); if(cs.display==='none'||cs.visibility==='hidden') return false; const q=el.getBoundingClientRect(); if(q.width<8||q.height<4) return false; return el.scrollWidth>el.clientWidth+2 && cs.overflow!=='visible';}).slice(0,12).map(el=>({t:(el.textContent||'').trim().slice(0,28), sw:el.scrollWidth, cw:el.clientWidth, cls:el.className.toString().slice(0,26)}));
    return {overflowX:document.documentElement.scrollWidth>innerWidth+1, sw:document.documentElement.scrollWidth, clipped};
  });
  log.push({width,theme,screen,...d,errs:[...errs]}); errs.length=0;
  await p.screenshot({path:`/downloads/mx-${width}-${theme}-${screen}.png`,fullPage:false});};
  for (const t of tabs) { const ok=await p.evaluate((txt)=>{const c=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.top>innerHeight-120&&q.width>30&&q.height>30;}); const el=c.find(x=>(x.textContent||'').trim()===txt); if(!el) return false; el.click(); return true;},t); await W(1500); await snap(t+(ok?'':'!noNav')); }
  await p.close();
}
writeFileSync('/tmp/mx.json',JSON.stringify(log,null,1));
console.log('rows',log.length);
for (const r of log) console.log(r.width,r.theme,r.screen,'ovX='+r.overflowX,'clip='+r.clipped.length,'errs='+r.errs.length, r.errs[0]?('ERR:'+r.errs[0].slice(0,60)):'', r.clipped.slice(0,2).map(c=>c.t+'('+c.sw+'>'+c.cw+')').join(' '));
await b.close();
