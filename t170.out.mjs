// t170.mjs
import puppeteer from "puppeteer-core";
import crypto from "crypto";
var sleep = (ms) => new Promise((r) => setTimeout(r, ms));
var b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox"] });
var p = await b.newPage();
await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
var errs = [];
p.on("pageerror", (e) => errs.push(String(e).slice(0, 200)));
p.on("console", (m) => {
  if (m.type() === "error") errs.push("CONSOLE " + m.text().slice(0, 200));
});
await p.goto("https://boq-schedule.web.app/", { waitUntil: "networkidle2", timeout: 6e4 });
var em = "qa-" + crypto.randomBytes(4).toString("hex") + "@example.com";
var pw = crypto.randomBytes(9).toString("base64url");
console.log("ACCOUNT", em, pw);
await p.type("input[type=email]", em);
await p.type("input[type=password]", pw);
await p.evaluate(() => {
  const x = [...document.querySelectorAll("button")].find((x2) => x2.textContent.includes("\u062D\u0633\u0627\u0628 \u062C\u062F\u064A\u062F"));
  x && x.click();
});
await sleep(3600);
var navTxt = await p.evaluate(() => document.body.innerText);
console.log("ADMIN-NAV-ABSENT-QA", !/الإدارة/.test(navTxt));
await p.evaluate(() => {
  const x = [...document.querySelectorAll(".boq-ob-choice")].find((x2) => /مشروع تجريبي/.test(x2.textContent));
  x && x.click();
});
await sleep(1700);
await p.evaluate(() => {
  const x = [...document.querySelectorAll("button")].find((x2) => /ابدأ المشروع/.test(x2.textContent));
  x && x.click();
});
await sleep(1400);
var banner1 = await p.evaluate(() => {
  const c = [...document.querySelectorAll(".boq-callout")].map((x) => x.textContent);
  return c.find((t) => /قواعد الجدولة اتجددت/.test(t)) ? "YES" : "NO";
});
console.log("RULES-BANNER-ON-SAMPLE", banner1);
await p.screenshot({ path: "/downloads/sec-banner-sample.png" });
if (banner1 === "YES") {
  await p.evaluate(() => {
    const x = [...document.querySelectorAll("button")].find((x2) => /حدّث الجدول بالقواعد الجديدة/.test(x2.textContent));
    x && x.click();
  });
  await sleep(2500);
  const banner2 = await p.evaluate(() => {
    const c = [...document.querySelectorAll(".boq-callout")].map((x) => x.textContent);
    return c.find((t) => /قواعد الجدولة اتجددت/.test(t)) ? "YES" : "NO";
  });
  console.log("BANNER-AFTER-UPDATE", banner2, "(NO expected)");
  await p.screenshot({ path: "/downloads/sec-banner-after.png" });
}
await p.evaluate(() => {
  const es = [...document.querySelectorAll("button,a")].filter((e) => e.textContent.trim().endsWith("\u0627\u0644\u0628\u0646\u0648\u062F"));
  if (es.length) es[es.length - 1].click();
});
await sleep(1200);
var inp = await p.$("input[type=file][accept*=xlsx]");
await inp.uploadFile("/downloads/file-0e2ac117.xlsx");
await sleep(5e3);
if (await p.$(".boq-imp")) {
  await p.evaluate(() => {
    const x = [...document.querySelectorAll(".boq-imp button")].find((x2) => /مشروع جديد/.test(x2.textContent));
    x && x.click();
  });
  await sleep(2500);
}
var banner3 = await p.evaluate(() => {
  const c = [...document.querySelectorAll(".boq-callout")].map((x) => x.textContent);
  return c.find((t) => /قواعد الجدولة اتجددت/.test(t)) ? "YES" : "NO";
});
console.log("BANNER-AFTER-IMPORT", banner3, "(NO expected)");
await p.evaluate(() => {
  const es = [...document.querySelectorAll("button,a")].filter((e) => e.textContent.trim().endsWith("\u0627\u0644\u062C\u062F\u0648\u0644"));
  if (es.length) es[es.length - 1].click();
});
await sleep(1400);
var kpi = await p.evaluate(() => {
  const txt = document.body.innerText;
  const grab = (re) => {
    const m = txt.match(re);
    return m ? m[0].replace(/\s+/g, " ") : "";
  };
  return { dur: grab(/\d+\s*يوم عمل/), end: grab(/\d{1,2}\/\d{1,2}\s*20\d\d/), crit: grab(/\d+\s*من\s*\d+\s*بند/) || grab(/أنشطة حرجة\s*\d+/) };
});
console.log("KPI-AFTER-IMPORT", JSON.stringify(kpi));
await p.screenshot({ path: "/downloads/sec-kpi.png" });
await p.evaluate(() => {
  const es = [...document.querySelectorAll("button,a")].filter((e) => e.textContent.trim().endsWith("\u0627\u0644\u0625\u0639\u062F\u0627\u062F\u0627\u062A"));
  if (es.length) es[es.length - 1].click();
});
await sleep(1400);
await p.evaluate(() => {
  const x = [...document.querySelectorAll("button")].find((x2) => /احفظ المشروع ده في السحابة/.test(x2.textContent));
  if (x) {
    x.scrollIntoView({ block: "center" });
    x.click();
  }
});
await sleep(5e3);
var syncState = await p.evaluate(() => {
  const t = document.body.innerText;
  return { saved: /اتحفظ في السحابة|متزامن/.test(t), msg: (document.querySelector(".boq-note") ? document.querySelector(".boq-note").textContent : "").slice(0, 120) };
});
console.log("CLOUD-SYNC", JSON.stringify(syncState));
await p.screenshot({ path: "/downloads/sec-cloud.png" });
console.log("PAGEERRS", JSON.stringify(errs.slice(0, 6)));
await b.close();
console.log("DONE");
