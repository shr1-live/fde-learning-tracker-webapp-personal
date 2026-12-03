const { chromium } = require("playwright");
const fs = require("fs");
const axeSrc = fs.readFileSync(__dirname + "/node_modules/axe-core/axe.min.js", "utf8");
const OUT = process.argv[2]; const BASE = process.argv[3] || "http://localhost:5188";
fs.mkdirSync(OUT, { recursive: true });
const results = [];
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  for (const [w, h] of [[375, 812], [1280, 800]]) for (const scheme of ["light", "dark"]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: scheme });
    const page = await ctx.newPage();
    const errs = []; const reqs = [];
    page.on("pageerror", e => errs.push(String(e))); page.on("console", m => { if (m.type() === "error") errs.push(m.text()); });
    page.on("requestfailed", r => errs.push("requestfailed " + r.url() + " " + (r.failure() || {}).errorText));
    page.on("response", r => { if (r.url().includes(":8100")) reqs.push(r.request().method() + " " + r.url().replace("http://localhost:8100", "") + " " + r.status()); });
    await page.goto(BASE + "/"); await page.evaluate(() => localStorage.clear());
    await page.goto(BASE + "/"); await page.waitForSelector("h1");
    await page.fill('input[type=email]', "tester@fiftyfivetech.io"); await page.press('input[type=email]', 'Enter');
    await page.waitForSelector("nav", { state: "attached" }); await page.waitForTimeout(500);
    await page.goto(BASE + "/lab?tab=mcp"); await page.waitForSelector("#mcp-how");
    const states = []; const timings = {};
    const snap = async (name) => {
      await page.waitForTimeout(250);
      await page.screenshot({ path: `${OUT}/${name}-${w}-${scheme}.png`, fullPage: true });
      const sw = await page.evaluate(() => [document.scrollingElement.scrollWidth, innerWidth]);
      await page.evaluate(src => { if (!window.axe) (0, eval)(src); }, axeSrc);
      const ax = await page.evaluate(async () => (await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a","wcag2aa","wcag21a","wcag21aa","wcag22aa","best-practice"] } })).violations.map(v => ({ id: v.id, n: v.nodes.length, t: v.nodes.slice(0,2).map(n => n.target.join(" ")) })));
      states.push({ name, scrollW: sw[0], innerW: sw[1], overflow: sw[0] > sw[1], axe: ax });
    };
    const timed = async (label, click, waitFor) => {
      const t0 = Date.now(); await click(); await page.waitForSelector(waitFor, { timeout: 150000 }); timings[label] = Date.now() - t0;
    };
    await snap("1-initial");
    // discover (the first one in this run is a cold start of the MCP child)
    const t0 = Date.now();
    await page.click("button:has-text('Discover tools')");
    await Promise.race([page.waitForSelector("text=Starting the MCP server", { timeout: 150000 }), page.waitForSelector("text=Connected", { timeout: 150000 })]);
    const slowShown = await page.locator("text=Starting the MCP server").count() > 0;
    if (slowShown) await snap("1b-slow-hint");
    await page.waitForSelector("text=Connected", { timeout: 150000 }); timings.discover = Date.now() - t0; timings.slowHintShown = slowShown;
    await page.locator("details.mini summary", { hasText: "Input schema" }).first().click();
    await snap("2-discovered");
    // search
    await page.fill("#mcp-f-query", "Can I work from home?"); await page.fill("#mcp-f-top_k", "4");
    await timed("search", () => page.click("button:has-text('Call the tool')"), "text=Call succeeded");
    const chunkCount = await page.locator("text=/rank|Remote work/i").count();
    await page.locator("summary", { hasText: "The raw request" }).click();
    await snap("3-search-result");
    const searchText = await page.locator("section[aria-labelledby], main").first().innerText();
    // ask, cited
    await page.selectOption("#mcp-tool", "ask_documents");
    await page.fill("#mcp-f-question", "How many days of paid annual leave do I get?");
    await timed("ask_cited", () => page.click("button:has-text('Call the tool')"), "text=Call succeeded");
    const askOk = await page.locator("main").innerText();
    await snap("4-ask-cited");
    // ask, refused
    await page.fill("#mcp-f-question", "What is the airspeed velocity of an unladen swallow?");
    await timed("ask_refused", () => page.click("button:has-text('Call the tool')"), "text=Refused: not enough evidence");
    await snap("5-ask-refused");
    // unsafe
    await page.selectOption("#mcp-tool", "search_documents");
    await timed("unsafe", () => page.click("button:has-text('Try an unsafe call')"), "text=Refused by the server");
    await snap("6-unsafe-refused");
    // offline
    await page.fill("#mcp-url", "http://localhost:9"); await page.click("button:has-text('Discover tools')"); await page.waitForSelector("text=Cannot reach");
    await snap("7-offline");
    results.push({ w, scheme, timings, states, errs, reqs: reqs.slice(0, 12), cited: /Sources|cites|\[1\]/.test(askOk), chunkCount });
    await ctx.close();
  }
  fs.writeFileSync(OUT + "/results.json", JSON.stringify(results, null, 1));
  await browser.close();
  for (const r of results) console.log(r.w, r.scheme, JSON.stringify(r.timings), r.states.map(s => `${s.name}:${s.scrollW}/${s.innerW}:axe${s.axe.length}`).join(" "), "errs", r.errs.length, r.errs.slice(0,3));
})().catch(e => { console.error("FAIL", e); process.exit(1); });
