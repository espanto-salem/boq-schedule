import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
async function run(w,h,label){
  const p=await b.newPage();
  await p.setViewport({width:w,height:h,isMobile:w<600});
  await p.goto('http://127.0.0.1:8897/?r='+Date.now(),{waitUntil:'networkidle2'});await W(800);
  await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(900);
  await p.evaluate((x)=>{localStorage.setItem('boq.projects.v1',JSON.stringify({current:'l1',list:[{id:'l1',name:'مقايسة',project:x}]}))},proj);
  await p.reload({waitUntil:'networkidle2'});await W(4200);
  await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>(x.textContent||'').trim()==='الجدول'); b&&b.click()});await W(2600);
  let bar=null;
  for(let i=0;i<4;i++){ try{ bar=await p.evaluate(()=>{const t=document.body.innerText; return (t.match(/فاضل \d+ قرار[^\n]{0,90}/)||[])[0];}); break; }catch(e){ await W(1500); } }
  let link=null;
  if(w>600){
    await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>/تعديل العلاقات/.test(x.textContent||'')); b&&b.click()});await W(2000);
    await p.evaluate(()=>{const d=[...document.querySelectorAll('details')].find(x=>/تعديل العلاقات الموجودة/.test(x.textContent||'')); if(d) d.open=true});await W(1500);
    link=await p.evaluate(()=>{const rows=[...document.querySelectorAll('.boq-linkedit-row')]; const r=rows[1]||rows[0]; if(!r) return {noRows:rows.length, where:location.hash, bodyTxt:document.body.innerText.slice(0,80)};
      const sel=r.querySelector('select'), src=r.querySelector('.boq-linkedit-src');
      const rb=r.getBoundingClientRect(); r.scrollIntoView({block:'center'});
      return {selText:sel.options[sel.selectedIndex].textContent, selTitle:sel.title, sw:sel.scrollWidth, cw:sel.clientWidth, box:Math.round(sel.getBoundingClientRect().width), src:src.textContent.trim(), rowH:Math.round(rb.height)};});
    await W(500);
    await p.screenshot({path:`/downloads/fix4-links-${w}.png`});
  }
  const gantt=await p.evaluate(()=>{const n=document.querySelector('.gm-name'); const t=document.querySelector('.gm-name-t');
    return n?{nameW:Math.round(n.getBoundingClientRect().width), textW:t?Math.round(t.getBoundingClientRect().width):null, h:t?Math.round(t.getBoundingClientRect().height):null, clip:t?getComputedStyle(t).webkitLineClamp:null, text:t?t.textContent.trim().slice(0,40):null, scrollH:t?t.scrollHeight:null}:null;});
  if(w<600){ await p.evaluate(()=>{document.querySelector('.gm-name')?.scrollIntoView({block:'center'})}); await W(500); await p.screenshot({path:`/downloads/fix4-mobile-${w}.png`}); }
  console.log(label+' '+JSON.stringify({bar,link,gantt}));
  await p.close();
}
await run(1280,900,'W1280');
await run(1512,900,'W1512');
await run(390,844,'W390');
await b.close();
