import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const DB=[{name:'خرسانة مسلحة للأسقف',unit:'م3',rate:3200,date:'2026-11-01',src:'user'},{name:'حديد تسليح 400',unit:'طن',rate:41500,date:'2026-11-01',src:'user'},{name:'مبانٍ طوب طفلي',unit:'م3',rate:1450,date:'2026-11-01',src:'user'}];
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width:390,height:844,isMobile:true,deviceScaleFactor:3});
await p.evaluateOnNewDocument((s,db)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); localStorage.setItem('boq-pricedb-v1',db); sessionStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1','light'); }catch(e){} }, JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}), JSON.stringify(DB));
await p.goto('https://gadwal.web.app/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2200);
await p.evaluate(()=>{const c=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.top>innerHeight-140&&q.width>30&&q.height>30;}); const el=c.find(x=>(x.textContent||'').trim()==='التكلفة'); el&&el.click();}); await W(2000);
await p.evaluate(()=>{const d=document.querySelector('#boq-pricedb'); if(d){d.open=true;}}); await W(900);
const del=await p.evaluate(()=>[...document.querySelectorAll('.boq-lpdel')].map(el=>{const r=el.getBoundingClientRect(); const cs=getComputedStyle(el); return {w:Math.round(r.width),h:Math.round(r.height),r:cs.borderTopLeftRadius,b:cs.borderTopColor};}));
const sha=await p.evaluate(()=>document.querySelector('meta[name=boq-sha]')?.content||'');
const row=await p.$('.boq-pdbrow');
if(row){ const bb=await row.boundingBox(); if(bb) await p.screenshot({path:'/downloads/pricedb-row-390.png', clip:{x:Math.max(0,bb.x-8),y:Math.max(0,bb.y-8),width:Math.min(390-bb.x+8,bb.width+16),height:bb.height+16}}); }
console.log(JSON.stringify({sha,del}));
await b.close();
