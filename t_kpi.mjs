import puppeteer from 'puppeteer-core';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'] });
const click = async (p, t) => p.evaluate((x)=>{const g=[...document.querySelectorAll('button')].find(b=>(b.textContent||'').trim().includes(x)); if(g){g.click();return true;} return false;}, t);
for (const file of ['Project_Schedule.xer','MDL4D.xer']) {
  const p = await b.newPage();
  await p.setViewport({width:1500,height:1000});
  await p.goto('http://localhost:8123/', { waitUntil:'load', timeout:60000 });
  await click(p, 'جرّب بدون حساب'); await wait(1200);
  await click(p, 'Demo'); await wait(2500);
  await click(p, 'البنود'); await wait(1200);
  await (await p.$('input[type=file][accept*=".xer"]')).uploadFile('/downloads/audit/real/'+file);
  await wait(9000);
  const kpi = await p.evaluate(() => [...document.querySelectorAll('.boq-stat, .boq-kpi')].map(x=>(x.textContent||'').replace(/\s+/g,' ').trim()).slice(0,5));
  console.log(file, JSON.stringify(kpi));
  await p.close();
}
await b.close();
