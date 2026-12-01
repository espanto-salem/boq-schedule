// t172.mjs
import puppeteer from "puppeteer-core";
import crypto from "crypto";
var sleep = (ms) => new Promise((r) => setTimeout(r, ms));
var b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox"] });
var p = await b.newPage();
await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
var errs = [];
p.on("pageerror", (e) => errs.push(String(e).slice(0, 200)));
p.on("console", (m) => {
  if (m.type() === "error") errs.push("CONSOLE " + m.text().slice(0, 160));
});
await p.goto("https://boq-schedule.web.app/", { waitUntil: "networkidle2", timeout: 6e4 });
var em = "qa-" + crypto.randomBytes(4).toString("hex") + "@example.com";
var pw = crypto.randomBytes(9).toString("base64url");
console.log("ACCOUNT", em);
await p.type("input[type=email]", em);
await p.type("input[type=password]", pw);
await p.evaluate(() => {
  const x = [...document.querySelectorAll("button")].find((x2) => x2.textContent.includes("\u062D\u0633\u0627\u0628 \u062C\u062F\u064A\u062F"));
  x && x.click();
});
await sleep(3600);
await p.evaluate(() => {
  const x = [...document.querySelectorAll(".boq-ob-choice")].find((x2) => /مشروع تجريبي/.test(x2.textContent));
  x && x.click();
});
await sleep(1600);
await p.evaluate(() => {
  const x = [...document.querySelectorAll("button")].find((x2) => /ابدأ المشروع/.test(x2.textContent));
  x && x.click();
});
await sleep(1500);
var tabItems = await p.evaluate(() => [...document.querySelectorAll(".boq-tabbar button")].map((x) => x.textContent.trim()));
console.log("TABBAR-ITEMS", JSON.stringify(tabItems));
console.log("ADMIN-ABSENT", !tabItems.some((t) => /الإدارة/.test(t)));
var ver = await p.evaluate(() => {
  const m = document.body.innerText.match(/v\d{12}/);
  return m ? m[0] : "";
});
console.log("VER-CHIP", ver);
await p.screenshot({ path: "/downloads/sec-final-mobile.png" });
console.log("PAGEERRS", JSON.stringify(errs.slice(0, 4)));
await b.close();
console.log("DONE");
