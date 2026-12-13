import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const seed=async(p,proj)=>{await p.evaluateOnNewDocument((s)=>{try{ localStorage.setItem('boq.projects.v1',s);}catch(e){}},JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));};
const boot=async(p)=>{await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
  await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2300);
  await p.evaluate(()=>{const t=[...document.querySelectorAll('.boq-tabbar button')].find(b=>(b.textContent||'').trim()==='البنود'); t&&t.click();});await W(2500);};
const links=(p)=>p.evaluate(()=>{const j=JSON.parse(localStorage.getItem('boq.projects.v1')); const pr=j.list.find(x=>x.id==='l1').project; return pr.items.reduce((s,i)=>s+(i.preds||[]).length,0);});
const out={};
// (1) المودال بيقول الرقم — على نسخة الـ266
{
  const p=await b.newPage(); await p.setViewport({width:390,height:844,isMobile:true,deviceScaleFactor:2});
  await seed(p,JSON.parse(readFileSync('/tmp/p266.json','utf8'))); await boot(p);
  await p.evaluate(()=>{[...document.querySelectorAll('button')].find(b=>/اقترح العلاقات بس/.test(b.textContent||''))?.click();});await W(2500);
  out.modal266=await p.evaluate(()=>{const m=document.querySelector('.boq-modal[aria-label="اقترح العلاقات بس"]'); return m?(m.innerText||'').replace(/\s+/g,' ').slice(0,200):null;});
  await p.screenshot({path:'/downloads/v390-20-modal266.png'});
  await p.close();
}
// (2) دورة التراجع على نسخة من مشروعه (119 بند / 362 رابط)
{
  const p=await b.newPage(); await p.setViewport({width:390,height:844,isMobile:true,deviceScaleFactor:2});
  await seed(p,JSON.parse(readFileSync('/tmp/live_proj.json','utf8'))); await boot(p);
  const n0=await links(p);
  await p.evaluate(()=>{[...document.querySelectorAll('button')].find(b=>/اقترح العلاقات بس/.test(b.textContent||''))?.click();});await W(2200);
  const modalTxt=await p.evaluate(()=>{const m=document.querySelector('.boq-modal[aria-label="اقترح العلاقات بس"]'); return m?(m.innerText||'').replace(/\s+/g,' '):null;});
  await p.screenshot({path:'/downloads/v390-21-cycle-before.png'});
  await p.evaluate(()=>{[...document.querySelectorAll('.boq-modal[aria-label="اقترح العلاقات بس"] button')].find(b=>/أيوه/.test(b.textContent||''))?.click();});await W(2600);
  const n1=await links(p);
  const note1=await p.evaluate(()=>{const n=[...document.querySelectorAll('.boq-note')].find(e=>/اتكتب/.test(e.innerText||'')); return n?(n.innerText||'').replace(/\s+/g,' '):null;});
  await p.screenshot({path:'/downloads/v390-22-cycle-after.png'});
  await p.evaluate(()=>{[...document.querySelectorAll('button')].find(b=>/تراجع عن الدفعة/.test(b.textContent||''))?.click();});await W(1800);
  const n2=await links(p);
  const note2=await p.evaluate(()=>{const n=[...document.querySelectorAll('.boq-note')].find(e=>/اتلغت الدفعة/.test(e.innerText||'')); return n?(n.innerText||'').replace(/\s+/g,' '):null;});
  const undoBtnGone=await p.evaluate(()=>![...document.querySelectorAll('button')].some(b=>/تراجع عن الدفعة/.test(b.textContent||'')));
  await p.screenshot({path:'/downloads/v390-23-cycle-undo.png'});
  out.cycle={n0,n1,n2,modalTxt:modalTxt?modalTxt.slice(0,170):null,note1,note2,undoBtnGone};
  await p.close();
}
// (3) حماية التابين: تاب B يعدّل، وتاب A بيعدّل بعده
{
  const pA=await b.newPage(); await pA.setViewport({width:390,height:844,isMobile:true});
  await seed(pA,JSON.parse(readFileSync('/tmp/live_proj.json','utf8'))); await boot(pA);
  const pB=await b.newPage(); await pB.setViewport({width:390,height:844,isMobile:true});
  await boot(pB);
  const nameOf=(p,i)=>p.evaluate((idx)=>{const j=JSON.parse(localStorage.getItem('boq.projects.v1')); return j.list.find(x=>x.id==='l1').project.items[idx].name;},i);
  // B يعدّل بند رقم 3
  const rename=async(p,rowIdx,newName)=>{await p.evaluate((idx)=>{const rows=[...document.querySelectorAll('.boq-irow')].filter(r=>r.getBoundingClientRect().height>0); const c=rows[idx]?.querySelector('.boq-icell.is-name'); c&&c.click();},rowIdx);await W(900);
    await p.evaluate(()=>{const bt=document.querySelector('.boq-idetail .boq-tools button'); bt&&bt.click();});await W(700);
    return p.evaluate((nm)=>{const inp=[...document.querySelectorAll('.boq-idetail input')].find(i=>i.value&&i.value.length>2&&!i.type.match(/number/i)); if(!inp) return false; inp.value=nm; inp.dispatchEvent(new Event('input',{bubbles:true})); inp.dispatchEvent(new Event('change',{bubbles:true})); return true;},newName);};
  const okB=await rename(pB,2,'تعديل من التاب التاني');
  await W(2000);
  const afterB=await nameOf(pB,2);
  const okA=await rename(pA,1,'تعديل من التاب الأول');
  await W(2200);
  const finalB=await nameOf(pA,2), finalA=await nameOf(pA,1);
  const conflict=await pA.evaluate(()=>{const t=document.body.innerText; const m=t.match(/تاب تاني[^\n]{0,80}/); return m?m[0]:null;});
  out.tabs={okB,okA,afterB,finalB,finalA,conflict};
  await pA.close(); await pB.close();
}
console.log(JSON.stringify(out,null,1));
await b.close();
