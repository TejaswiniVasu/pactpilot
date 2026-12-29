// Optional integration test. Install playwright-core and Google Chrome first.
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";
import assert from "node:assert/strict";
const server = spawn(process.execPath, ["server.js"], {
  cwd: new URL(".", import.meta.url),
  env: {
    ...process.env,
    PORT: "4510",
    SITE: "",
    ORIGINS: "",
    TEST_MEMORY: "1",
  },
  stdio: "inherit",
});
let browser;
try {
  browser = await chromium.launch({ channel: "chrome" });
  const page = await browser.newPage();
  page.setDefaultTimeout(7000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e));
  let writes = 0;
  page.on("request", (r) => {
    if (r.method() === "POST" && r.url().endsWith("/reservation")) writes++;
  });
  const click = (id) => page.locator('[data-id="' + id + '"]').click();
  const shows = (t) => page.getByText(t, { exact: false }).first().waitFor();
  await wait(300);
  assert.equal(server.exitCode, null);
  await page.goto("http://127.0.0.1:4510");
  await shows("Blocked phone request");
  await shows("₹16,900");
  await click("compare");
  for (const lang of ["hi","kn","ta","es","fr","en"]) {
    await page.selectOption("#language",lang);
    await page.waitForSelector('section[lang="'+lang+'"]');
    assert.match(await page.locator("dialog").innerText(),/₹1,100/);
  }
  await page.locator("dialog [data-id=tighten]").click();
  await shows("₹18,000");
  await page.waitForSelector('[data-id=review]');
  assert.equal((await page.evaluate(()=>window.pactSummary())).emailOnApproval,false);
  assert.equal(writes,0);  await click("assistant");
  await shows("Cognizant runtime connected");
  await page.keyboard.press("Escape");
  await click("review");
  await page.check("#lost");
  await click("approve");
  await shows("Automatic retry prevented");
  await page.reload();
  await click("check");
  await shows("Demo reservation confirmed");
  assert.equal(writes, 1);
  await click("new");
  await page.fill("#prompt", "Goa under ₹10,000. Deny email.");
  await click("parse");
  await page.locator("form button.primary").click();
  await shows("Combined itinerary exceeds budget");
  await click("revoke");
  await shows("Future actions disabled");
  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
  await click("Playground");
  await click("tests");
  assert.equal(await page.locator("#results .green").count(), 8);
  assert.deepEqual(errors, []);
  console.log("Browser smoke test passed");
} finally {
  await browser?.close();
  server.kill();
}

