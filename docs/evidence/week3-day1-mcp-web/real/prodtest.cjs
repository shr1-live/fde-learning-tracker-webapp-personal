const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch({ channel: "chrome" }); const page = await (await b.newContext()).newPage();
  const msgs = []; page.on("console", m => msgs.push(m.type() + ": " + m.text().slice(0, 200))); page.on("pageerror", e => msgs.push("pageerror " + e));
  await page.goto("http://localhost:4173/"); await page.waitForSelector("h1");
  const csp = await (await page.request.get("http://localhost:4173/")).headers()["content-security-policy"];
  console.log("csp has localhost:8100:", /connect-src[^;]*http:\/\/localhost:8100/.test(csp));
  const hasEmail = await page.locator("input[type=email]").count(); console.log("email login in production build:", hasEmail);
  if (hasEmail) {
    await page.fill("input[type=email]", "tester@fiftyfivetech.io"); await page.press("input[type=email]", "Enter");
    await page.waitForTimeout(2500); console.log("url after login", page.url());
    await page.goto("http://localhost:4173/lab?tab=mcp"); await page.waitForTimeout(2000);
    console.log("mcp page present:", await page.locator("#mcp-how").count());
    if (await page.locator("#mcp-how").count()) { await page.click("button:has-text('Discover tools')"); await page.waitForSelector("text=Connected", { timeout: 60000 }).then(() => console.log("connected under production CSP"), () => console.log("not connected")); }
  }
  console.log(msgs.filter(m => /Content Security|CSP|Refused to connect|CORS/i.test(m)));
  console.log("all console:", msgs.slice(0, 6));
  await b.close();
})();
