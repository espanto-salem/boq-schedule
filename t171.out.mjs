// t171.mjs
import puppeteer from "puppeteer-core";
var sleep = (ms) => new Promise((r) => setTimeout(r, ms));
var b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox"] });
var p = await b.newPage();
await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
var errs = [];
p.on("pageerror", (e) => errs.push(String(e).slice(0, 200)));
await p.goto("https://boq-schedule.web.app/", { waitUntil: "networkidle2", timeout: 6e4 });
await p.type("input[type=email]", "qa-cd4ffceb@example.com");
await p.type("input[type=password]", "r2I_FmmNkeGX");
await p.evaluate(() => {
  const x = [...document.querySelectorAll("button")].find((x2) => x2.textContent.includes("\u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u062F\u062E\u0648\u0644") || x2.textContent.includes("\u062F\u062E\u0648\u0644"));
  x && x.click();
});
await sleep(3800);
await p.evaluate(() => {
  const x = [...document.querySelectorAll("button")].find((x2) => x2.textContent.trim() === "\u0627\u0641\u062A\u062D");
  x && x.click();
});
await sleep(2500);
var navHas = await p.evaluate(() => [...document.querySelectorAll("button,a")].some((e) => e.textContent.trim() === "\u0627\u0644\u0625\u062F\u0627\u0631\u0629" || e.textContent.trim().endsWith("\u0627\u0644\u0625\u062F\u0627\u0631\u0629")));
console.log("ADMIN-NAV-VISIBLE", navHas);
await p.evaluate(() => {
  const es = [...document.querySelectorAll("button,a")].filter((e) => e.textContent.trim().endsWith("\u0627\u0644\u0625\u062F\u0627\u0631\u0629"));
  if (es.length) es[es.length - 1].click();
});
await sleep(3500);
var txt = await p.evaluate(() => document.body.innerText.replace(/\s+/g, " ").slice(0, 700));
console.log("PANEL-TEXT", txt);
await p.screenshot({ path: "/downloads/sec-admin-panel.png", fullPage: true });
console.log("PAGEERRS", JSON.stringify(errs.slice(0, 4)));
await b.close();
console.log("DONE");
