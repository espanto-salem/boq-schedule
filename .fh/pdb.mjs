import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width:390,height:844,isMobile:true,deviceScaleFactor:3});
await p.evaluateOnNewDocument((s)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); sessionStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1','light'); }catch(e){} }, JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
await p.goto('https://gadwal.web.app/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2200);
await p.evaluate(()=>{const c=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.top>innerHeight-140&&q.width>30&&q.height>30;}); const el=c.find(x=>(x.textContent||'').trim()==='التكلفة'); el&&el.click();}); await W(2000);
const found=await p.evaluate(()=>{
  const hits=[...document.querySelectorAll('summary,button,div,a')].filter(x=>/قاعدة الأسعار/.test((x.textContent||'').trim()) && (x.textContent||'').length<40);
  return hits.slice(0,4).map(x=>x.tagName+'.'+(typeof x.className==='string'?x.className.split(' ')[0]:'')+':'+(x.textContent||'').trim().slice(0,30));
});
await p.evaluate(()=>{const h=[...document.querySelectorAll('summary,button,div,a')].find(x=>/قاعدة الأسعار/.test((x.textContent||'').trim()) && (x.textContent||'').length<40); if(h){ if(h.tagName==='DETAILS'||h.tagName==='SUMMARY'){const d=h.closest('details'); if(d)d.open=true;} h.click(); }}); await W(1200);
await p.evaluate(()=>{document.querySelectorAll('details').forEach(d=>{d.open=true;});}); await W(800);
const del=await p.evaluate(()=>[...document.querySelectorAll('.boq-lpdel')].map(el=>{const r=el.getBoundingClientRect(); const cs=getComputedStyle(el); return {w:Math.round(r.width),h:Math.round(r.height),r:cs.borderTopLeftRadius,b:cs.borderTopColor};}));
const row=await p.$('.boq-pdbrow');
if(row){ try{ await row.screenshot({path:'/downloads/pricedb-row-390.png'}); }catch(e){ console.log('shotfail'); } }
console.log(JSON.stringify({found,del}));
await b.close();
