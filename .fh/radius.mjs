import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const TABS=['البنود','التكلفة','الإنتاجية','الجدول','المتابعة','الأطقم والتكلفة','التحليل'];
for(const vw of [1280,1024]){
 const p=await b.newPage(); await p.setViewport({width:vw,height:950,deviceScaleFactor:1});
 await p.evaluateOnNewDocument((s)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); sessionStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1','light'); }catch(e){} }, JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
 await p.goto('http://127.0.0.1:8899/?r='+Date.now()+vw,{waitUntil:'networkidle2'});await W(900);
 await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2200);
 for(const t of TABS){
   const ok=await p.evaluate((t)=>{const c=[...document.querySelectorAll('button,a,div[role=button]')].filter(x=>{const q=x.getBoundingClientRect(); return q.width>20&&q.height>15;}); const el=c.find(x=>(x.textContent||'').trim()===t); if(el){el.click(); return true;} return false;},t);
   await W(1600);
   const rows=await p.evaluate(()=>{
     const out=[];
     document.querySelectorAll('input,select,textarea,button').forEach(el=>{
       const r=el.getBoundingClientRect(); if(r.width<24||r.height<18) return;
       const cs=getComputedStyle(el); if(cs.display==='none'||cs.visibility==='hidden') return;
       const cls=(typeof el.className==='string'?el.className:'');
       if(!/boq-input|boq-btn|boq-row|boq-pill|boq-map-f|boq-gtool|boq-linkbtn|boq-datef|boq-adv|boq-itemtools|boq-delay|boq-field/.test(cls) && el.tagName!=='SELECT' && el.tagName!=='INPUT' && el.tagName!=='TEXTAREA') return;
       const par=el.parentElement; const pcls=(typeof par?.className==='string'?par.className:'').split(' ').slice(0,2).join('.');
       out.push({tag:el.tagName.toLowerCase(), cls:cls.split(' ').slice(0,3).join('.'), p:pcls, aria:(el.getAttribute('aria-label')||el.getAttribute('placeholder')||'').slice(0,18), r:cs.borderTopLeftRadius, h:Math.round(r.height), w:Math.round(r.width), b:cs.borderTopColor, bw:cs.borderTopWidth});
     });
     return out;});
   const by={};
   rows.forEach(x=>{const k=x.r+'|'+x.h+'|'+x.b+'|'+x.bw;(by[k]=by[k]||[]).push(x);});
   const keys=Object.keys(by).sort((a,b2)=>by[b2].length-by[a].length);
   console.log(`== ${vw} ${t} (${ok?'ok':'NO TAB'}) controls=${rows.length} groups=${keys.length}`);
   keys.forEach(k=>{const g=by[k]; const ex=g.slice(0,3).map(x=>x.tag+'.'+x.cls+(x.aria?'['+x.aria+']':'')+'@'+x.p).join(' , ');
     console.log(`   r=${k}  n=${g.length}  ex: ${ex}`);});
   await p.evaluate(()=>window.scrollTo(0,0));
 }
 await p.close();
}
await b.close();
