import puppeteer from 'puppeteer-core';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox']});
const p=await b.newPage(); await p.setViewport({width:1366,height:900});
await p.goto('https://boq-schedule.web.app/',{waitUntil:'networkidle0'});
const clickT=async t=>{await p.evaluate(t=>{const x=[...document.querySelectorAll('button')].find(b=>b.textContent.includes(t));if(x)x.click()},t);await sleep(900)};
await clickT('ادخل كضيف'); await clickT('مشروع تجريبي'); await sleep(1200);
await p.evaluate(()=>{const l=JSON.parse(localStorage.getItem('boq.projects.v1'));l.list[0].project.items[0].qty=99999999999999;localStorage.setItem('boq.projects.v1',JSON.stringify(l));});
const cdp=await p.createCDPSession();
await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval',{interval:500}); await cdp.send('Profiler.start');
const t0=Date.now();
await p.reload({waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>document.body.innerText.includes('البنود')&&document.body.innerText.length>400,{timeout:100000}).catch(()=>console.log('TIMEOUT'));
console.log('ms:',Date.now()-t0);
const {profile}=await cdp.send('Profiler.stop');
const self=new Map();
const nodes=new Map(profile.nodes.map(n=>[n.id,n]));
for(const n of profile.nodes) self.set(n.id,(n.hitCount||0));
// aggregate by function name
const agg=new Map();
for(const [id,hit] of self){const n=nodes.get(id);const f=n.callFrame;const key=`${f.functionName||'(anon)'} ${f.url.split('/').pop()}:${f.lineNumber}`;agg.set(key,(agg.get(key)||0)+hit)}
[...agg.entries()].sort((x,y)=>y[1]-x[1]).slice(0,15).forEach(([k,v])=>console.log((v*0.5).toFixed(1)+'ms',k));
await b.close();
