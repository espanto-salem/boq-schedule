import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
async function run(tag, vp, mobile) {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.log(tag, 'pageerror', e.message));
  await page.setViewport({ ...vp, isMobile: mobile, hasTouch: mobile });
  await page.goto('http://localhost:8777/', { waitUntil: 'networkidle0' });
  const linkCount = () => page.evaluate(() => (document.querySelector('.boq-lktable') ? document.querySelectorAll('.boq-lktable tbody tr').length : -1));
  const capt = async () => page.evaluate(() => (document.body.innerText.match(/(\d+) علاقة في المشروع/) || [])[1]);
  const c0 = await capt(); console.log(tag, 'links at start', c0);
  await page.evaluate(() => [...document.querySelectorAll('button')].find(b => b.textContent.includes('وضع الربط')).click());
  await sleep(300);
  // drag bar of row A to row B using real mouse (desktop) or touch
  const pos = await page.evaluate(() => { const rows = [...document.querySelectorAll('.boq-gtrack[data-row-id]')]; const bars = rows.map(r => r.querySelector('.boq-bar')); const a = bars[0].getBoundingClientRect(), b = rows[3].getBoundingClientRect(); window.scrollTo(0, a.top + scrollY - 200); const a2 = bars[0].getBoundingClientRect(), b2 = rows[3].getBoundingClientRect(); return { ax: a2.left + a2.width / 2, ay: a2.top + a2.height / 2, bx: b2.left + b2.width / 2, by: b2.top + b2.height / 2, id: rows[3].dataset.rowId }; });
  if (!mobile) { await page.mouse.move(pos.ax, pos.ay); await page.mouse.down(); await page.mouse.move(pos.bx, pos.by, { steps: 8 }); await page.screenshot({ path: `/downloads/t4-${tag}-drag.png` }); await page.mouse.up(); }
  else { const cdp = await page.createCDPSession(); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: pos.ax, y: pos.ay }] }); for (let i = 1; i <= 8; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: pos.ax + (pos.bx - pos.ax) * i / 8, y: pos.ay + (pos.by - pos.ay) * i / 8 }] }); await page.screenshot({ path: `/downloads/t4-${tag}-drag.png` }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
  await sleep(400);
  console.log(tag, 'msg after drag:', await page.evaluate(() => document.querySelector('.boq-linkbar .boq-export-msg')?.textContent), '| links', await capt());
  // multi-select 3 rows by tapping labels then chain
  await page.evaluate(() => { const l = [...document.querySelectorAll('.boq-glabel[data-row-id]')]; [5, 6, 7].forEach(i => l[i].click()); });
  await sleep(200);
  await page.evaluate(() => [...document.querySelectorAll('.boq-linkbar button')].find(b => b.textContent.includes('سلسلة')).click());
  await sleep(300);
  console.log(tag, 'chain msg:', await page.evaluate(() => document.querySelector('.boq-linkbar .boq-export-msg')?.textContent), '| links', await capt());
  await page.evaluate(() => document.querySelector('.boq-linkbar').scrollIntoView());
  await page.screenshot({ path: `/downloads/t4-${tag}-multi.png` });
  // manager: reverse first and delete first, change lag
  const before = await capt();
  await page.evaluate(() => { const t = document.querySelector('.boq-lktable'); t.scrollIntoView(); });
  await page.evaluate(() => [...document.querySelectorAll('.boq-lktable tbody tr')][0].querySelectorAll('button')[0].click());
  await sleep(300);
  console.log(tag, 'reverse msg:', await page.evaluate(() => document.querySelector('.boq-linkbar .boq-export-msg')?.textContent));
  await page.evaluate(() => [...document.querySelectorAll('.boq-lktable tbody tr')][0].querySelectorAll('button')[1].click());
  await sleep(300);
  console.log(tag, 'after delete', before, '->', await capt());
  await page.screenshot({ path: `/downloads/t4-${tag}-mgr.png` });
  // library page
  await page.evaluate(() => [...document.querySelectorAll('.boq-tabbar button, .boq-side button, nav button')].find(b => b.textContent.includes('الإنتاجية') && b.offsetParent).click());
  await sleep(400);
  await page.screenshot({ path: `/downloads/t4-${tag}-prod.png` });
  await page.close();
}
await run('desk', { width: 1366, height: 860 }, false);
await run('mob', { width: 390, height: 800 }, true);
await browser.close();
