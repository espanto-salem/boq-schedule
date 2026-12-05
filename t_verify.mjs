import fs from 'node:fs';
import puppeteer from 'puppeteer-core';
const exp = JSON.parse(fs.readFileSync('/downloads/boq-web/expected.json', 'utf8'));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'] });
const click = async (p, t) => p.evaluate((x)=>{const g=[...document.querySelectorAll('button')].find(b=>(b.textContent||'').trim().includes(x)); if(g){g.click();return true;} return false;}, t);
async function run(file, vw, vh, shot) {
  const p = await b.newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(String(e && e.message ? e.message : e).slice(0,160)));
  await p.setViewport({ width: vw, height: vh, isMobile: vw < 600, hasTouch: vw < 600 });
  await p.goto('http://localhost:8123/', { waitUntil:'load', timeout:60000 });
  await click(p, 'جرّب بدون حساب'); await wait(1200);
  await click(p, 'Demo'); await wait(2500);
  await click(p, 'البنود'); await wait(1200);
  await (await p.$('input[type=file][accept*=".xer"]')).uploadFile('/downloads/audit/real/'+file);
  await wait(9000);
  await click(p, 'الجدول'); await wait(3500);
  const dom = await p.evaluate(() => {
    const d = [...document.querySelectorAll('.boq-bar')].map(x=>({ l: parseFloat(x.style.left), w: parseFloat(x.style.width), t:(x.getAttribute('title')||'') }));
    const m = [...document.querySelectorAll('.gm-bar')].map(x=>({ l: parseFloat(x.style.left), w: parseFloat(x.style.width) }));
    const monthSegs = [...document.querySelectorAll('.boq-month')].map(x=>x.textContent);
    return { d, m, monthSegs };
  });
  const rows = exp[file].rows;
  const label = `${file} ${vw<600?'موبايل':'ديسكتوب'}`;
  if (dom.d.length) {
    // span من أول بند (es معروف): left% = (es+padB)/span و padB = max(5,min(21,round(total*.07)))
    const total = exp[file].total;
    const padB = Math.max(5, Math.min(21, Math.round(total * 0.07)));
    const padA = padB + Math.max(6, Math.round(total * 0.04));
    const span = total + padB + padA;
    const bad = [];
    rows.forEach((r) => {
      const hit = dom.d.find((x) => x.t.includes(r.code));
      if (!hit) return;
      const esCalc = Math.round((hit.l / 100) * span - padB);
      const spanCalc = Math.round((hit.w / 100) * span);
      if (Math.abs(esCalc - r.es) > 1 || Math.abs(spanCalc - r.span) > 1) bad.push(`${r.code}: متوقع بداية ${r.es} وطول ${r.span} — الشريط ${esCalc}/${spanCalc}`);
    });
    console.log(`${label}: أشرطة=${dom.d.length} فحص=${rows.length} مشاكل=${bad.length} ${bad.slice(0,3).join(' | ')}`);
  } else if (dom.m.length) {
    const dayW = (() => { const r = rows.find((x)=>x.span>0); const hit = dom.m[rows.indexOf(r)]; return hit ? hit.w / r.span : 0; })();
    const bad = [];
    rows.forEach((r, i) => {
      const hit = dom.m[i]; if (!hit || !dayW) return;
      const esCalc = Math.round(hit.l / dayW), spanCalc = Math.round(hit.w / dayW);
      if (Math.abs(esCalc - r.es) > 1 || Math.abs(spanCalc - r.span) > 1) bad.push(`${r.code}: متوقع ${r.es}/${r.span} — الشريط ${esCalc}/${spanCalc}`);
    });
    console.log(`${label}: أشرطة=${dom.m.length} يوم=${dayW}px مشاكل=${bad.length} ${bad.slice(0,3).join(' | ')}`);
  } else console.log(`${label}: مفيش أشرطة`);
  await p.evaluate(() => { const c = document.querySelector('.boq-gchart, [class*=mchart], [class*=gm-chart]'); if (c) c.scrollIntoView({ block: 'center' }); window.scrollBy(0, 120); });
  await wait(700);
  await p.screenshot({ path: shot });
  if (errs.length) console.log(label, 'errors', JSON.stringify(errs.slice(0,2)));
  await p.close();
}
await run('Project_Schedule.xer', 1500, 1000, '/downloads/d16-gantt-desktop.png');
await run('MDL4D.xer', 1500, 1000, '/downloads/d16-gantt-mdl-desktop.png');
await run('Project_Schedule.xer', 390, 844, '/downloads/d16-gantt-mobile.png');
await run('MDL4D.xer', 390, 844, '/downloads/d16-gantt-mdl-mobile.png');
await b.close();
