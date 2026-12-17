// t219 — تعديل خانة رقم (سعر/حجم طقم) وتبديل المشروع في نفس اللحظة.
// العيب اللي الاختبار ده بيحرسه: خانة الرقم بتستنى ٣٠٠ مللي قبل ما تبعت، وكانت القيمة بتتكتب على
// المشروع اللي مفتوح وقت التنفيذ مش وقت الكتابة — فتعديل مشروع كان بيتطبّق على مشروع تاني بمحتواه.
// التشغيل: node build.mjs && node tests/t219-switch-project-input.mjs
import puppeteer from 'puppeteer-core';
import http from 'http';
import fs from 'fs';
import path from 'path';

const DIST = path.resolve('dist');
const PORT = Number(process.env.PORT || 8199);
// BASE: بيسمح بتشغيل نفس الاختبار على بيلد منشور (T219_BASE=https://...) — الافتراضي dist المحلي
const BASE = process.env.T219_BASE || `http://127.0.0.1:${PORT}`;
const RATE_SEL = 'input[aria-label="تكلفة طقم أعمال مدنية"]';
const PICK_SEL = 'select[aria-label="اختار المشروع"]';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let pass = 0;
let fail = 0;
const ok = (name, cond, extra = '') => {
    if (cond) { pass++; console.log('PASS', name, extra); } else { fail++; console.log('FAIL', name, extra); }
};

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml' };
function serve() {
    const server = http.createServer((req, res) => {
        const url = decodeURIComponent((req.url || '/').split('?')[0]);
        let file = path.join(DIST, url === '/' ? 'index.html' : url);
        if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(DIST, 'index.html');
        res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
        fs.createReadStream(file).pipe(res);
    });
    return new Promise((resolve) => server.listen(PORT, '127.0.0.1', () => resolve(server)));
}

async function clickText(page, text) {
    const hit = await page.evaluate((t) => {
        const els = [...document.querySelectorAll('button, a, [role="button"]')];
        const el = els.find((e) => (e.textContent || '').replace(/\s+/g, ' ').trim().includes(t));
        if (!el) return false;
        el.click();
        return true;
    }, text);
    if (!hit) throw new Error('no element with text: ' + text);
}

const read = (page) => page.evaluate(() => {
    const lib = JSON.parse(localStorage.getItem('boq.projects.v1') || '{}');
    const cur = (lib.list || []).find((x) => x.id === lib.current) || {};
    const rateInput = document.querySelector('input[aria-label="تكلفة طقم أعمال مدنية"]');
    return {
        current: cur.name,
        projects: (lib.list || []).map((p) => ({
            name: p.name,
            items: ((p.project && p.project.items) || []).length,
            firstItem: ((p.project && p.project.items) || [])[0] && p.project.items[0].name,
            civilRate: p.project && p.project.crewRates ? p.project.crewRates.civil : null,
        })),
        rateField: rateInput ? rateInput.value : null,
    };
});

// مشروعين مختلفين: «مشروع تجريبي» (23 بند، سعر مدني 5000) و«مشروع ب» (21 بند، أول بند باسمه، من غير سعر)
async function setup(page) {
    await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => localStorage.clear());
    await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
    await sleep(1300);
    if (!(await page.evaluate(() => [...document.querySelectorAll('button')].some((b) => (b.textContent || '').includes('افتح المشروع التجريبي'))))) {
        await clickText(page, 'جرّب بدون حساب');
        await sleep(1400);
    }
    await clickText(page, 'افتح المشروع التجريبي');
    await sleep(1700);
    await clickText(page, '+ مشروع جديد');
    await sleep(800);
    const tagged = await page.evaluate(() => {
        const inp = [...document.querySelectorAll('input')].filter((i) => i.offsetParent && (i.type === 'text' || !i.type)).find((i) => !i.value);
        if (!inp) return false;
        inp.setAttribute('data-tmp-name', '1');
        return true;
    });
    if (!tagged) throw new Error('no name field in the new-project wizard');
    await page.click('input[data-tmp-name="1"]');
    await page.keyboard.type('مشروع ب', { delay: 15 });
    await clickText(page, 'ابدأ المشروع');
    await sleep(1700);
    const ids = await page.evaluate(() => {
        const lib = JSON.parse(localStorage.getItem('boq.projects.v1') || '{}');
        const demo = lib.list.find((x) => x.name === 'مشروع تجريبي');
        const other = lib.list.find((x) => x.id === lib.current);
        other.project = JSON.parse(JSON.stringify(demo.project));
        other.project.name = other.name;
        delete other.project.demoSeed;
        demo.project.crewRates = { civil: 5000, arch: 1900, plumbing: 1850, electrical: 2100, mech: 2300 };
        other.project.crewRates = undefined;
        other.project.crewSizes = undefined;
        // «مشروع ب» محتواه مختلف بوضوح: بند أقل واسم أول بند مختلف
        other.project.items = other.project.items.slice(0, 21);
        other.project.items[0] = { ...other.project.items[0], name: 'بند خاص بمشروع ب' };
        localStorage.setItem('boq.projects.v1', JSON.stringify(lib));
        return { demoId: demo.id, otherId: other.id };
    });
    await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
    await sleep(1900);
    await clickText(page, 'الأطقم والتكلفة');
    await sleep(1600);
    return ids;
}

async function typeRate(page, text) {
    const box = await page.evaluate((sel) => {
        const inp = document.querySelector(sel);
        if (!inp) return null;
        inp.scrollIntoView({ block: 'center' });
        const r = inp.getBoundingClientRect();
        return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    }, RATE_SEL);
    if (!box) throw new Error('rate field not on screen');
    await page.mouse.click(box.x, box.y);
    await page.keyboard.down('Control');
    await page.keyboard.press('KeyA');
    await page.keyboard.up('Control');
    await page.keyboard.type(text, { delay: 10 });
}

const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const server = await serve();
try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1440, height: 900 });
    const pageErrors = [];
    page.on('pageerror', (e) => pageErrors.push(String(e && e.message)));

    // 1) كتابة سعر ثم تبديل المشروع في نفس اللحظة: مفيش كتابة على أي مشروع
    {
        const ids = await setup(page);
        const before = await read(page);
        await page.select(PICK_SEL, ids.demoId);
        await sleep(1500);
        await typeRate(page, '6100');
        await page.select(PICK_SEL, ids.otherId); // التبديل قبل ما الـ300 مللي تخلص
        await sleep(1800);
        const after = await read(page);
        const demo = after.projects.find((p) => p.name === 'مشروع تجريبي');
        const other = after.projects.find((p) => p.name === 'مشروع ب');
        const demoBefore = before.projects.find((p) => p.name === 'مشروع تجريبي');
        const otherBefore = before.projects.find((p) => p.name === 'مشروع ب');
        ok('switch: مشروع ب فضل بنفس بنوده', other.items === otherBefore.items && other.firstItem === otherBefore.firstItem, `${otherBefore.items}->${other.items}, first="${other.firstItem}"`);
        ok('switch: مفيش سعر اتكتب على مشروع ب', other.civilRate === null, JSON.stringify(other.civilRate));
        ok('switch: مشروع تجريبي زي ما هو', demo.civilRate === demoBefore.civilRate && demo.items === demoBefore.items, `rate ${demoBefore.civilRate}->${demo.civilRate}`);
        ok('switch: الخانة بتعرض سعر مشروع ب', after.rateField === '4500', String(after.rateField));
    }

    // 2) تبديل من غير كتابة: مفيش أي تغيير في أي مشروع
    {
        const ids = await setup(page);
        const before = await read(page);
        await page.select(PICK_SEL, ids.demoId);
        await sleep(1400);
        await page.select(PICK_SEL, ids.otherId);
        await sleep(1400);
        const after = await read(page);
        ok('switch only: مفيش تغيير', JSON.stringify(after.projects) === JSON.stringify(before.projects), JSON.stringify(after.projects));
    }

    // 3) كتابة عادية على مشروع مستقر: بتتحفظ على المشروع الصح
    {
        await setup(page);
        const before = await read(page);
        await typeRate(page, '6100');
        await sleep(900);
        const after = await read(page);
        const other = after.projects.find((p) => p.name === 'مشروع ب');
        const demo = after.projects.find((p) => p.name === 'مشروع تجريبي');
        ok('settled: السعر اتحفظ على المشروع المفتوح', other.civilRate === 6100, JSON.stringify(other.civilRate));
        ok('settled: المشروع التاني ما اتلمسش', demo.civilRate === before.projects.find((p) => p.name === 'مشروع تجريبي').civilRate, String(demo.civilRate));
        ok('settled: الخانة فضلت 6100', after.rateField === '6100', String(after.rateField));
    }

    ok('no page errors', pageErrors.length === 0, pageErrors.slice(0, 2).join(' | '));
} catch (e) {
    fail++;
    console.log('FAIL threw:', (e && e.message) || e);
} finally {
    await browser.close();
    server.close();
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
