import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const port=process.argv[2], tag=process.argv[3];
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width:390,height:844,isMobile:true,deviceScaleFactor:2});
await p.evaluateOnNewDocument((s)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); sessionStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1','light'); }catch(e){} }, JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
await p.goto(`http://127.0.0.1:${port}/?r=`+Date.now(),{waitUntil:'networkidle2'});await W(800);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2500);
await p.evaluate(()=>{const c=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.top>innerHeight-120&&q.width>30&&q.height>30;}); const el=c.find(x=>(x.textContent||'').trim()==='البنود'); el&&el.click();}); await W(1800);
const r=await p.evaluate(()=>{
 const deep=(txt)=>{const els=[...document.querySelectorAll('*')].filter(x=>x.children.length<=6 && (x.textContent||'').includes(txt)); return els[els.length-1]||null;};
 const a=deep('قواعد الجدولة'), c=deep('الحساب كله على جهازك');
 const info=(el)=>{if(!el) return null; const q=el.getBoundingClientRect(); return {tag:el.tagName, cls:el.className.toString().slice(0,40), top:Math.round(q.top), bottom:Math.round(q.bottom), h:Math.round(q.height), txt:(el.textContent||'').trim().slice(0,40)};};
 const ai=info(a), ci=info(c);
 // also: any element with big empty height between them
 let spacer=null;
 if(a&&c){ const ar=a.getBoundingClientRect(), cr=c.getBoundingClientRect();
   const mid=document.elementsFromPoint(innerWidth/2, (ar.bottom+cr.top)/2).map(x=>x.tagName+'.'+x.className.toString().slice(0,30));
   spacer={gap:Math.round(cr.top-ar.bottom), mid};
 }
 return {a:ai, c:ci, spacer, sh:document.documentElement.scrollHeight};
});
console.log(tag, JSON.stringify(r));
await p.screenshot({path:`/downloads/gap-${tag}.png`,fullPage:false});
await b.close();
