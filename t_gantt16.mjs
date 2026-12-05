import puppeteer from 'puppeteer-core';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'] });
const click = async (p, t) => p.evaluate((x)=>{const g=[...document.querySelectorAll('button')].find(b=>(b.textContent||'').trim().includes(x)); if(g){g.click();return true;} return false;}, t);
async function run(label, vw, vh, shot) {
  const p = await b.newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(String(e && e.message ? e.message : e).slice(0,160)));
  await p.setViewport({ width: vw, height: vh, isMobile: vw < 600, hasTouch: vw < 600 });
  await p.goto('http://localhost:8123/', { waitUntil:'load', timeout:60000 });
  await click(p, 'جرّب بدون حساب'); await wait(1200);
  await click(p, 'Demo'); await wait(2500);
  await click(p, 'البنود'); await wait(1200);
  await (await p.$('input[type=file][accept*=".xer"]')).uploadFile('/downloads/audit/real/Project_Schedule.xer');
  await wait(9000);
  await click(p, 'الجدول'); await wait(3500);
  const info = await p.evaluate(() => {
    const bars = [...document.querySelectorAll('.boq-bar')].slice(0, 4).map((x) => ({ l: x.style.left, w: x.style.width, t: (x.getAttribute('title')||'').slice(0,24) }));
    const months = [...document.querySelectorAll('.boq-month')].slice(0,3).map((m)=>m.textContent);
    const mobile = document.querySelectorAll('[class*=mbar],[class*=m-bar]').length;
    return { bars, months, mobile };
  });
  console.log(label, JSON.stringify(info));
  await p.evaluate(() => { const c = document.querySelector('.boq-gchart, .boq-gantt, [class*=gchart]'); if (c) c.scrollIntoView({ block: 'start' }); });
  await wait(700);
  await p.screenshot({ path: shot });
  console.log(label, 'errors', JSON.stringify(errs.slice(0,2)));
  await p.close();
}
await run('desktop', 1500, 1000, '/downloads/d16-gantt-desktop.png');
await run('mobile', 390, 844, '/downloads/d16-gantt-mobile.png');
await b.close();
