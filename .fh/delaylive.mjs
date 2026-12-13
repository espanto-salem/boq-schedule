import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const out={};
for(const w of [1024,1280]){
  const p=await b.newPage(); await p.setViewport({width:w,height:900,deviceScaleFactor:2});
  await p.evaluateOnNewDocument((s)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); sessionStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1','light'); }catch(e){} }, JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
  await p.goto('https://gadwal.web.app/?r='+Date.now()+w,{waitUntil:'networkidle2'});await W(900);
  await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2500);
  await p.evaluate(()=>{const c=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.width>30&&q.height>20&&q.top>=0;}); const el=c.find(x=>(x.textContent||'').trim()==='المتابعة'); el&&el.click();}); await W(2500);
  await p.evaluate(()=>{const f=document.querySelector('.boq-delay-add'); if(f) f.scrollIntoView({block:'center'});}); await W(800);
  const m=await p.evaluate(()=>{
    const f=document.querySelector('.boq-delay-add'); if(!f) return {none:true};
    const kids=[...f.querySelectorAll('input,select,button,.boq-datef')].map(el=>{const r=el.getBoundingClientRect(); const cs=getComputedStyle(el);
      return {tag:el.tagName.toLowerCase(), cls:(typeof el.className==='string'?el.className:''), aria:el.getAttribute('aria-label')||'', txt:(el.textContent||'').trim().slice(0,12), w:Math.round(r.width), h:Math.round(r.height), radius:cs.borderTopLeftRadius, border:cs.borderTopColor+' '+cs.borderTopWidth};});
    const fr=f.getBoundingClientRect();
    return {kids, form:{w:Math.round(fr.width),h:Math.round(fr.height),cols:getComputedStyle(f).gridTemplateColumns}};
  });
  out[w]=m;
  out[w].meta=await p.evaluate(()=>document.querySelector('meta[name=boq-sha]')?.content||'');
  const h=await p.evaluateHandle(()=>{const sub=[...document.querySelectorAll('.boq-sub')].find(e=>/سجل التأخيرات/.test(e.textContent||'')); if(!sub) return null; let el=sub; for(let i=0;i<4;i++){ if(!el.parentElement) break; el=el.parentElement; const r=el.getBoundingClientRect(); if(r.height>80 && r.height<420) return el; } return sub.parentElement;});
  const el=h.asElement();
  if(el){ const bb=await el.boundingBox(); await el.screenshot({path:`/downloads/live-delay-${w}.png`}); out[w].shot={w:Math.round(bb.width),h:Math.round(bb.height)}; }
  await p.close();
}
for(const w of Object.keys(out)){const m=out[w]; if(m.none){console.log(w,'NO FORM');continue;}
 console.log(w, 'cols='+m.form.cols);
 m.kids.forEach(k=>console.log('   ',k.tag+'.'+k.cls, 'aria='+k.aria, k.w+'x'+k.h, 'r='+k.radius, 'b='+k.border));}
await b.close();
