import puppeteer from 'puppeteer-core';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage();
await p.setViewport({width:390,height:844});
await p.goto('http://localhost:8899/?r='+Date.now(),{waitUntil:'domcontentloaded',timeout:60000}); await W(3000);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();}); await W(5000);
await p.evaluate(()=>{const c=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.width>15&&q.height>10;}); const el=c.find(x=>(x.textContent||'').trim()==='البنود'); el&&el.click();}); await W(2500);
const det=await p.evaluate(()=>{
  const flagged=[];
  [...document.querySelectorAll('*')].forEach(e=>{const bg=getComputedStyle(e).backgroundColor; const m=bg.match(/rgba?\((\d+), (\d+), (\d+)/); if(!m) return; const [r,g,bb]=[+m[1],+m[2],+m[3]]; if(r>230&&g>230&&bb>230&&e.getBoundingClientRect().height>40) flagged.push({tag:e.tagName, cls:(e.className||'').toString().slice(0,40), bg, h:Math.round(e.getBoundingClientRect().height), txt:(e.textContent||'').replace(/\s+/g,' ').slice(0,30)});});
  const small=[];
  [...document.querySelectorAll('button,a,input,select,[role=button]')].forEach(e=>{const r=e.getBoundingClientRect(); const cs=getComputedStyle(e); if(cs.display==='none'||cs.visibility==='hidden'||r.width===0) return; if(r.height<44&&r.width<44) small.push({tag:e.tagName, cls:(e.className||'').toString().slice(0,30), w:Math.round(r.width), h:Math.round(r.height), txt:(e.textContent||e.getAttribute('aria-label')||'').trim().slice(0,26)});});
  return {flagged:flagged.slice(0,4), small:small.slice(0,4)};
});
console.log(JSON.stringify(det));
await b.close();
