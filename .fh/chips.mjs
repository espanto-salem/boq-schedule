import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const port=process.argv[2], width=Number(process.argv[3]||390), theme=process.argv[4]||'light', tag=process.argv[5]||'x';
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width,height:844,isMobile:width<700,deviceScaleFactor:2});
await p.evaluateOnNewDocument((s,t)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); sessionStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1',t); }catch(e){} }, JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}), theme);
await p.goto(`http://127.0.0.1:${port}/?r=`+Date.now(),{waitUntil:'networkidle2'});await W(800);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2600);
await p.evaluate(()=>{const cands=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.top>innerHeight-120 && q.width>30 && q.height>30;}); const el=cands.find(x=>(x.textContent||'').trim()==='الجدول'); el&&el.click();}); await W(1800);
const d=await p.evaluate(()=>{const cs=document.querySelector('.boq-kpis'); const main=document.querySelector('.boq-main');
 return {main:main.className, kpis:{h:Math.round(cs.getBoundingClientRect().height), maxH:getComputedStyle(cs).maxHeight, w:Math.round(cs.getBoundingClientRect().width)},
  cards:[...cs.querySelectorAll('.boq-kpi')].slice(0,3).map(c=>{const q=c.getBoundingClientRect(); const cs2=getComputedStyle(c);
   return {w:Math.round(q.width), h:Math.round(q.height), maxH:cs2.maxHeight, minH:cs2.minHeight, pad:cs2.padding, disp:cs2.display, flex:cs2.flexWrap, dir:cs2.flexDirection, over:c.scrollHeight-c.clientHeight,
    kids:[...c.querySelectorAll('*')].map(k=>{const r=k.getBoundingClientRect(); const s=getComputedStyle(k); if(!k.textContent.trim()&&k.tagName!=='svg') return null; return {tag:k.tagName, cls:k.className.toString().slice(0,26), txt:(k.textContent||'').trim().slice(0,14), t:Math.round(r.top-q.top), b:Math.round(r.bottom-q.top), h:Math.round(r.height), fs:s.fontSize, lh:s.lineHeight, disp:s.display, pos:s.position};}).filter(Boolean)};})};});
console.log(tag, JSON.stringify(d,null,0).slice(0,2600));
await p.screenshot({path:`/downloads/ch-${tag}-${width}-${theme}.png`,clip:{x:0,y:180,width:width,height:260}});
await b.close();
