import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const mk=async(width,theme='light')=>{const p=await b.newPage(); await p.setViewport({width,height:900,isMobile:width<700,deviceScaleFactor:1});
 await p.evaluateOnNewDocument((s,t)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); sessionStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1',t); }catch(e){} }, JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}), theme);
 await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(700);
 await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2400); return p;};
const tab=async(p,t)=>{await p.evaluate((txt)=>{const c=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.top>innerHeight-120&&q.width>30&&q.height>30;}); const el=c.find(x=>(x.textContent||'').trim()===txt); el&&el.click();},t); await W(1500);};
for (const w of [390,360]) {
 const p=await mk(w); await tab(p,'الجدول');
 console.log('KPIS',w,JSON.stringify(await p.evaluate(()=>{const cs=document.querySelector('.boq-kpis'); const cards=[...cs.querySelectorAll('.boq-kpi')].map(c=>{const q=c.getBoundingClientRect(); return {w:Math.round(q.width),x:Math.round(q.x),right:Math.round(q.right),h:Math.round(q.height)};});
  return {cw:cs.clientWidth, sw:cs.scrollWidth, equal:cs.clientWidth===cs.scrollWidth, rows:new Set(cards.map(c=>c.h)).size, cards, allInside:cards.every(c=>c.x>=-1&&c.right<=innerWidth+1), pageOv:document.documentElement.scrollWidth>innerWidth+1};})));
 await p.screenshot({path:`/downloads/v5-kpis-${w}.png`,clip:{x:0,y:150,width:w,height:340}});
 const rail=await p.evaluate(()=>{const el=document.querySelector('.boq-railbtn'); if(!el) return null; const q=el.getBoundingClientRect(); return {w:Math.round(q.width),h:Math.round(q.height)};});
 const exp=await p.evaluate(()=>{const el=document.querySelector('.boq-top-export'); if(!el) return null; const cs=getComputedStyle(el); return {bg:cs.backgroundColor, border:cs.borderTopWidth+' '+cs.borderTopColor, color:cs.color, w:Math.round(el.getBoundingClientRect().width)};});
 console.log('RAIL'+w,JSON.stringify(rail),'EXPORT'+w,JSON.stringify(exp));
 await p.close();
}
const p=await mk(1280);
console.log('CONTRAST',JSON.stringify(await p.evaluate(()=>{
 const lum=(c)=>{const m=c.match(/\d+/g).map(Number).slice(0,3).map(v=>{v/=255; return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4);}); return 0.2126*m[0]+0.7152*m[1]+0.0722*m[2];};
 const ratio=(a,b)=>{const l1=lum(a),l2=lum(b); return +(((Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05)).toFixed(2));};
 const pick=(txt)=>{const el=[...document.querySelectorAll('*')].find(e=>e.children.length===0&&(e.textContent||'').trim()===txt); if(!el) return null; const cs=getComputedStyle(el); let bg='rgb(255,255,255)'; let n=el; while(n&&n!==document.body){const b=getComputedStyle(n).backgroundColor; if(b&&b!=='rgba(0, 0, 0, 0)'){bg=b;break;} n=n.parentElement;}
  return {txt, color:cs.color, bg, ratio:ratio(cs.color,bg)};};
 return [pick('المشروع الحالي'), pick('من المقايسة للجدول الزمني')].filter(Boolean);})));
const rail1280=await p.evaluate(()=>{const el=document.querySelector('.boq-railbtn'); if(!el) return null; const q=el.getBoundingClientRect(); return {w:Math.round(q.width),h:Math.round(q.height)};});
console.log('RAIL1280',JSON.stringify(rail1280));
await p.close(); await b.close();
