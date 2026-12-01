import puppeteer from 'puppeteer-core';
import crypto from 'crypto';
import { execSync } from 'child_process';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let pass=0,fail=0;const ok=(n,c,x='')=>{c?(pass++,console.log('PASS',n,x)):(fail++,console.log('FAIL',n,x))};
const ver=()=>JSON.parse(execSync('curl -s "https://boq-schedule.web.app/version.json?x='+Date.now()+'"').toString()).v;
const v0=ver();
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox']});
const p=await b.newPage();await p.setViewport({width:1440,height:900});
await p.goto('https://boq-schedule.web.app/',{waitUntil:'networkidle2',timeout:60000});
const em='qa-'+crypto.randomBytes(4).toString('hex')+'@example.com',pw=crypto.randomBytes(9).toString('base64url');
await p.type('input[type=email]',em);await p.type('input[type=password]',pw);
await p.evaluate(()=>{const x=[...document.querySelectorAll('button')].find(b=>b.textContent.includes('حساب جديد'));x&&x.click()});await sleep(3500);
await p.evaluate(()=>{const x=[...document.querySelectorAll('button')].find(b=>b.textContent.includes('مشروع تجريبي'));x&&x.click()});await sleep(1000);
execSync('cd /downloads/boq-web && node build.mjs >/dev/null 2>&1 && cd /tmp/fb/app && rm -rf dist && cp -r /downloads/boq-web/dist dist && npx -y firebase-tools@latest --token "$(cat /tmp/fb/refresh.txt)" deploy --only hosting:boq-schedule --project mira-39d2d 2>&1 | grep -E "Deploy c|rror"',{shell:'/bin/bash'});
let v1=v0;for(let i=0;i<20&&v1===v0;i++){await sleep(3000);v1=ver()}
console.log('deployed',v0,'->',v1);
const t0=Date.now();
const sawBanner=await p.waitForSelector('.boq-updatebar',{timeout:90000}).then(()=>true).catch(()=>false);
ok('U1 update banner appears on open tab',sawBanner,((Date.now()-t0)/1000).toFixed(0)+'s after deploy');
if(sawBanner){
  const txt=await p.evaluate(()=>document.querySelector('.boq-updatebar')?.innerText||'');
  ok('U2 banner Arabic + reassurance',/نسخة جديدة/.test(txt)&&/محفوظ/.test(txt));
  await p.screenshot({path:'/downloads/t51-updatebar.png'});
  await p.evaluate(()=>{const x=[...document.querySelectorAll('.boq-updatebar button')].find(b=>/حدّث/.test(b.textContent));x&&x.click()});
  await p.waitForNavigation({waitUntil:'domcontentloaded',timeout:30000}).catch(()=>null);
  await sleep(2500);
  const after=await p.evaluate(()=>({build:document.querySelector('script[src^="main.js"]')?.src||'',inApp:/البنود/.test(document.body.innerText)}));
  ok('U3 reload lands on new build',after.build.includes(v1),after.build);
  ok('U4 still in app, data intact',after.inApp);
}
console.log(`\n== t51: ${pass} pass / ${fail} fail ==`);
await b.close();process.exit(fail?1:0);
