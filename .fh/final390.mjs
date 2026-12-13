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
// افتح كل الأكورديونات عشان المسح يشوف كل حاجة
await p.evaluate(()=>{document.querySelectorAll('details').forEach(d=>{d.open=true;});}); await W(800);
const del=await p.evaluate(()=>[...document.querySelectorAll('.boq-lpdel')].map(el=>{const r=el.getBoundingClientRect(); const cs=getComputedStyle(el); return {w:Math.round(r.width),h:Math.round(r.height),r:cs.borderTopLeftRadius,b:cs.borderTopColor};}));
const sha=await p.evaluate(()=>document.querySelector('meta[name=boq-sha]')?.content||'');
const el=await p.$('.boq-pdbrow');
if(el){ try{ await el.screenshot({path:'/downloads/pricedb-row-390.png'}); }catch(e){ console.log('shot fail',String(e).slice(0,80)); } }
// مسح أهداف اللمس في كل التابات على 390 مع فتح الأكورديونات
const TABS=['البنود','التكلفة','الإنتاجية','الجدول','المتابعة','الأطقم والتكلفة','التحليل'];
const sweep={};
for(const t of TABS){
  await p.evaluate((t)=>{const c=[...document.querySelectorAll('button,a,div[role=button]')].filter(x=>{const q=x.getBoundingClientRect(); return q.width>20&&q.height>15;}); const el=c.find(x=>(x.textContent||'').trim()===t); el&&el.click();},t);
  await W(1400);
  await p.evaluate(()=>{document.querySelectorAll('details').forEach(d=>{d.open=true;});}); await W(600);
  const small=await p.evaluate(()=>{const out=[];document.querySelectorAll('button,a,select,input[type=checkbox],input[type=radio]').forEach(el=>{const q=el.getBoundingClientRect();const cs=getComputedStyle(el);if(cs.display==='none'||cs.visibility==='hidden'||q.width===0)return;if(q.width<44||q.height<44)out.push((el.textContent||'').trim().slice(0,18)+' '+Math.round(q.width)+'x'+Math.round(q.height));});return out;});
  sweep[t]=small;
}
console.log(JSON.stringify({sha,del,sweep},null,1));
await b.close();
