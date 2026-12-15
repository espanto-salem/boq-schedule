import puppeteer from 'puppeteer-core';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const ctx=await b.createBrowserContext(); const p=await ctx.newPage();
const errs=[]; p.on('pageerror',e=>errs.push(String(e).slice(0,120)));
await p.setViewport({width:390,height:844});
await p.goto('http://127.0.0.1:8791/',{waitUntil:'domcontentloaded',timeout:40000}); await W(3000);
const guest=await p.evaluate(()=>{const el=[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||'')); if(el){el.click(); return 1;} return 0;});
await W(4000);
const info=await p.evaluate(()=>({title:document.title, items:document.body.innerText.match(/(\d+)\s*بند/)?.[0]||'', rows:document.querySelectorAll('.boq-row,.boq-item').length}));
// لوحة السحابة كضيف
const opened=await p.evaluate(()=>{const el=[...document.querySelectorAll('button,a')].find(x=>/السحابة|حسابي|دخول/.test((x.textContent||'').trim())); if(el){el.click(); return (el.textContent||'').trim().slice(0,30);} return '';});
await W(2000);
const panel=await p.evaluate(()=>{const t=document.body.innerText; const i=t.indexOf('ضيف'); return i>=0?t.slice(Math.max(0,i-80),i+160).replace(/\s+/g,' '):'';});
await p.screenshot({path:'/downloads/branch-cloud-390.png'});
console.log(JSON.stringify({guest,info,opened,panel,errs}));
await b.close();
