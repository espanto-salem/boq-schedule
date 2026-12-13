import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const out={};
// (أ) مفيش شغل غير محفوظ → ريلود مرة واحدة
{
  const p=await b.newPage(); await p.setViewport({width:390,height:844,isMobile:true});
  await p.setRequestInterception(true);
  let navs=0;
  p.on('request',(r)=>{ if(/version\.json/.test(r.url())) r.respond({status:200,contentType:'application/json',body:'{"v":"v999999999999","sha":"deadbeef"}'}); else r.continue(); });
  p.on('framenavigated',(f)=>{ if(f===p.mainFrame()) navs++; });
  await p.evaluateOnNewDocument((s)=>{try{ localStorage.setItem('boq.projects.v1',s);}catch(e){}},JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
  await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});
  await W(900);
  await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});
  await W(2500);
  out.clean={url:p.url().slice(0,120), navs, reloaded:/[?&]u=/.test(p.url())};
  await p.close();
}
// (ب) فيه تعديل غير محفوظ → شريط، بدون ريلود
{
  const p=await b.newPage(); await p.setViewport({width:390,height:844,isMobile:true});
  await p.evaluateOnNewDocument((s)=>{try{ localStorage.setItem('boq.projects.v1',s);}catch(e){}},JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
  await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
  await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2200);
  await p.evaluate(()=>{const t=[...document.querySelectorAll('.boq-tabbar button')].find(b=>(b.textContent||'').trim()==='التكلفة'); t&&t.click();});await W(2500);
  // اكتب في أول حقل سعر → editPending
  const typed=await p.evaluate(()=>{const i=document.querySelector('.boq-cellsug input'); if(!i) return false; i.focus(); i.value='1234'; i.dispatchEvent(new Event('input',{bubbles:true})); i.dispatchEvent(new Event('change',{bubbles:true})); return true;});
  await W(1500);
  const urlBefore=p.url();
  await p.evaluate(()=>window.dispatchEvent(new CustomEvent('boq:newversion',{detail:'v999999999999'})));
  await W(2000);
  const bar=await p.evaluate(()=>{const e=document.querySelector('.boq-updatebar'); return e?(e.innerText||'').replace(/\s+/g,' ').slice(0,90):null;});
  out.dirty={typed, urlSame:p.url()===urlBefore, bar};
  await p.close();
}
console.log(JSON.stringify(out,null,1));
await b.close();
