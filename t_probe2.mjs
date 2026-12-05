import puppeteer from 'puppeteer-core';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'] });
const p = await b.newPage(); await p.setViewport({width:1500,height:1000});
const click = async (t) => p.evaluate((x)=>{const g=[...document.querySelectorAll('button')].find(b=>(b.textContent||'').trim().includes(x)); if(g){g.click();return true;} return false;}, t);
await p.goto('http://localhost:8123/', { waitUntil:'load', timeout:60000 });
await click('جرّب بدون حساب'); await wait(1200);
await click('Demo'); await wait(2500);
await click('البنود'); await wait(1200);
await (await p.$('input[type=file][accept*=".xer"]')).uploadFile('/downloads/audit/real/Project_Schedule.xer');
await wait(9000);
const out = await p.evaluate(() => {
  const res = [];
  for (let i = 0; i < localStorage.length; i += 1) {
    const k = localStorage.key(i); const v = localStorage.getItem(k) || '';
    res.push({ k, len: v.length, cals: v.includes('"calendars"'), hasCal: v.includes('"cal"'), startISO: v.includes('"startISO"') });
  }
  return res;
});
console.log(JSON.stringify(out, null, 1));
await b.close();
