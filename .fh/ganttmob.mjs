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
  await p.evaluate(()=>{const k='boq.projects.v1';const o=JSON.parse(localStorage.getItem(k)||'{}');const r=(o.list||[])[0];const base=r.project.items.filter(x=>!x.adjust);const out=[];for(let i=0;i<34;i++){const s=structuredClone(base[i%base.length]);s.id='G'+i;s.code='G'+String(i+1).padStart(2,'0');s.name=s.name+' — أعمال تنفيذية ومواصفات';out.push(s)}r.project.items=out;r.project.demoSeed=undefined;r.project.log=[{at:Date.now(),kind:'edit'}];localStorage.setItem(k,JSON.stringify(o))});
  await p.reload({waitUntil:'networkidle2'});await W(3200);
  const nav=await p.evaluate(()=>{const b=[...document.querySelectorAll('button,a')].find(x=>/^الجدول/.test((x.textContent||'').trim()));if(b){b.click();return true}return false;});
  await W(2500);
  const m=await p.evaluate(()=>{
    const rows=[...document.querySelectorAll('.boq-grow, .boq-glabel.is-item, .boq-gm-row, [class*=boq-g]')];
    const labels=[...document.querySelectorAll('.boq-glabel')];
    const txt=document.body.innerText;
    return {nav2:true,labels:labels.length,labelSample:labels.slice(0,3).map(l=>(l.innerText||'').replace(/\n+/g,' | ').slice(0,120)),
      hasDates:txt.includes('/2026')||txt.includes('/2027'), rowsLike:rows.length,
      sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth};
  });
  m.clicked=nav;
  console.log('W'+w, JSON.stringify(m));
  await p.evaluate(()=>window.scrollTo(0,950));await W(900);
  const m2=await p.evaluate(()=>{const rows=[...document.querySelectorAll('.boq-gm-row, .boq-gm-item, .boq-grow')];return {gmRows:rows.length,first:rows[0]?(rows[0].innerText||'').replace(/\n+/g,' | ').slice(0,140):'',cls:[...new Set([...document.querySelectorAll('[class*=boq-g]')].map(x=>x.className))].slice(0,12)};});
  console.log('W'+w+'2', JSON.stringify(m2));
  await p.screenshot({path:`/downloads/mobile/gantt-${w}.png`});
  await p.close();
}
await b.close();
