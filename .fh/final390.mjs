import puppeteer from 'puppeteer-core';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
for(const w of [390,600]){
  const p=await b.newPage();
  await p.setViewport({width:w,height:844,deviceScaleFactor:2,isMobile:w<700,hasTouch:true});
  await p.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1');
  await p.goto('http://127.0.0.1:8897/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
  await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(1000);
  await p.evaluate(()=>{[...document.querySelectorAll('button')].find(x=>/مشروع تجريبي/.test(x.textContent||''))?.click();});await W(2500);
  await p.evaluate(()=>{const k='boq.projects.v1';const o=JSON.parse(localStorage.getItem(k)||'{}');const r=(o.list||[])[0];const base=r.project.items.filter(x=>!x.adjust);const out=[];for(let i=0;i<119;i++){const s=structuredClone(base[i%base.length]);s.id='Z'+i;s.code='Z'+String(i+1).padStart(3,'0');s.name=s.name+' — تفاصيل تنفيذية ومواصفات فنية واعتمادات ومقاسات وكميات إضافية للبند رقم '+(i+1);out.push(s)}r.project.items=out;r.project.demoSeed=undefined;r.project.log=[{at:Date.now(),kind:'edit'}];localStorage.setItem(k,JSON.stringify(o))});
  await p.reload({waitUntil:'networkidle2'});await W(3200);
  await p.evaluate(()=>{const b=[...document.querySelectorAll('button,a')].find(x=>/^البنود/.test((x.textContent||'').trim()));b?.click()});await W(2200);
  await p.evaluate(()=>{const r=[...document.querySelectorAll('.boq-irow')].find(x=>!x.classList.contains('is-head'));r?.scrollIntoView({block:'start'});window.scrollBy(0,-70)});await W(700);
  await p.screenshot({path:`/downloads/mobile/fix-items-${w}.png`});
  await p.evaluate(()=>window.scrollTo(0,0));await W(500);
  await p.screenshot({path:`/downloads/mobile/fix-kpis-${w}.png`});
  await p.close();
}
await b.close();
