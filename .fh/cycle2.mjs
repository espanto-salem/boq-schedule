import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const seed=async(p,proj)=>{await p.evaluateOnNewDocument((s)=>{try{ localStorage.setItem('boq.projects.v1',s);}catch(e){}},JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));};
const boot=async(p)=>{await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
  await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2300);
  await p.evaluate(()=>{const t=[...document.querySelectorAll('.boq-tabbar button')].find(b=>(b.textContent||'').trim()==='البنود'); t&&t.click();});await W(2500);};
const out={};
// المودال: النص الكامل
{
  const p=await b.newPage(); await p.setViewport({width:390,height:844,isMobile:true,deviceScaleFactor:2});
  await seed(p,JSON.parse(readFileSync('/tmp/p266.json','utf8'))); await boot(p);
  await p.evaluate(()=>{[...document.querySelectorAll('button')].find(b=>/اقترح العلاقات بس/.test(b.textContent||''))?.click();});await W(2600);
  out.modalFull=await p.evaluate(()=>{const m=document.querySelector('.boq-modal[aria-label="اقترح العلاقات بس"]'); return m?(m.innerText||'').replace(/\s+/g,' '):null;});
  await p.screenshot({path:'/downloads/v390-20-modal266.png'});
  await p.close();
}
// حماية التابين مع الكتابة الحقيقية (native setter)
{
  const pA=await b.newPage(); await pA.setViewport({width:390,height:844,isMobile:true});
  await seed(pA,JSON.parse(readFileSync('/tmp/live_proj.json','utf8'))); await boot(pA);
  const pB=await b.newPage(); await pB.setViewport({width:390,height:844,isMobile:true});
  await boot(pB);
  const st=(p)=>p.evaluate(()=>{const j=JSON.parse(localStorage.getItem('boq.projects.v1')); const pr=j.list.find(x=>x.id==='l1').project;
    return {items:pr.items.length, links:pr.items.reduce((s,i)=>s+(i.preds||[]).length,0), name2:pr.items[2].name.slice(0,26), name1:pr.items[1].name.slice(0,26)};});
  const rename=async(p,rowIdx,newName)=>{
    await p.evaluate((idx)=>{const rows=[...document.querySelectorAll('.boq-irow')].filter(r=>r.getBoundingClientRect().height>0); const c=rows[idx]?.querySelector('.boq-icell.is-name'); c&&c.click();},rowIdx);await W(900);
    await p.evaluate(()=>{const bt=document.querySelector('.boq-idetail .boq-tools button'); bt&&bt.click();});await W(800);
    return p.evaluate((nm)=>{
      const inp=[...document.querySelectorAll('.boq-idetail input[type=text]')].find(i=>(i.value||'').length>5);
      if(!inp) return 'no-input';
      const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;
      set.call(inp,nm); inp.dispatchEvent(new Event('input',{bubbles:true}));
      return 'typed';
    },newName);
  };
  const before=await st(pA);
  const rB=await rename(pB,2,'تعديل-من-التاب-التاني');
  await W(2200);
  const afterB=await st(pB);
  const rA=await rename(pA,1,'تعديل-من-التاب-الاول');
  await W(2500);
  const afterA=await st(pA);
  const conflictMsg=await pA.evaluate(()=>{const t=document.body.innerText.replace(/\s+/g,' '); const i=t.indexOf('تاب تاني'); return i>=0?t.slice(i-40,i+140):null;});
  out.tabs={before,rB,afterB,rA,afterA,conflictMsg};
  await pA.close(); await pB.close();
}
console.log(JSON.stringify(out,null,1));
await b.close();
