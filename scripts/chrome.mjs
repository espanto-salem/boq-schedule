// مساعد فحوص المتصفح: يلاقي Chrome الحقيقي أو يعلن SKIP صريح (exit 77) —
// ممنوع PASS وهمي لما المتصفح مش موجود أو شاشة الدخول حاجبة التطبيق.
import { existsSync, readdirSync } from 'node:fs';

export function resolveChrome(name) {
    const candidates = [
        process.env.CHROME_PATH,
        '/usr/bin/google-chrome',
        '/usr/bin/google-chrome-stable',
        '/usr/bin/chromium',
        '/usr/bin/chromium-browser',
    ].filter(Boolean);
    try {
        for (const v of readdirSync('/tmp/chrome-headless-shell')) {
            candidates.push(`/tmp/chrome-headless-shell/${v}/chrome-headless-shell-linux64/chrome-headless-shell`);
        }
    } catch { /* مفيش نسخة محلية */ }
    const found = candidates.find((p) => existsSync(p));
    if (!found) {
        console.log(`SKIP ${name}: Chrome مش موجود (حط CHROME_PATH) — الفحص ما اتعملش`);
        process.exit(77);
    }
    return found;
}

// الدخول بجوجل بس (من غير ضيف): لو الفحص واقف على صفحة الدخول ومفيش واجهة تطبيق،
// ده SKIP معلن بسبب واضح، مش عيب في التطبيق ومش PASS.
export async function skipIfAuthWall(page, name) {
    const wall = await page.evaluate(() => {
        const inApp = !!document.querySelector('.gd-kpi, .gm-planbar, .boq-tabbar');
        const signIn = [...document.querySelectorAll('button')].some((b) => (b.textContent || '').includes('سجّل الدخول بجوجل'));
        return !inApp && signIn;
    }).catch(() => false);
    if (wall) {
        console.log(`SKIP ${name}: التطبيق ورا دخول جوجل (مفيش ضيف) — الفحص محتاج جلسة مسجلة، ما اتعملش`);
        process.exit(77);
    }
}
