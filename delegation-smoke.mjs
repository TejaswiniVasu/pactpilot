// A scripted model transport. All network graphs, consent dialogs and calls run in the real browser runtime.
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
const srv = spawn(process.execPath, ["server.js"], {
  cwd: new URL(".", import.meta.url),
  env: {
    ...process.env,
    PORT: "4710",
    TEST_MEMORY: "1",
    SITE: "",
    ORIGINS: "",
  },
});
let b;
try {
  b = await chromium.launch({ channel: "chrome" });
  const p = await b.newPage();
  p.setDefaultTimeout(8500);
  const agents = ["stay", "transit", "explore"];
  let calls = 0;
  const prompts = [];
  await p.route("**/*", async (r) => {
    const q = r.request();
    if (q.url().startsWith("http://127.0.0.1:")) return r.continue();
    if (!q.url().endsWith("/chat/completions")) return r.abort();
    const body = q.postDataJSON();
    const k = calls++;
    prompts.push(JSON.stringify(body.messages));
    const next = k < 6 && k % 2 === 0;
    const msg = {
      role: "assistant",
      content: next ? "" : k === 6 ? "All peers responded" : "Peer result " + k,
    };
    if (next)
      msg.tool_calls = [
        {
          index: 0,
          id: "test" + k,
          type: "function",
          function: {
            name: agents[k / 2],
            arguments: JSON.stringify({ request: "Goa offers for two" }),
          },
        },
      ];
    const chunk = (delta, finish_reason) =>
      "data: " +
      JSON.stringify({
        id: "chatcmpl-test",
        object: "chat.completion.chunk",
        model: body.model,
        choices: [{ index: 0, delta, finish_reason }],
      }) +
      "\n\n";
    await r.fulfill({
      contentType: "text/event-stream",
      body:
        chunk(msg, null) +
        chunk({}, next ? "tool_calls" : "stop") +
        "data: [DONE]\n\n",
    });
  });
  await p.goto("http://127.0.0.1:4710");
  await p.click("[data-id=assistant]");
  await p.waitForSelector("#ns-key", { state: "attached" });
  await p.evaluate(() =>
    document.querySelectorAll("details").forEach((d) => (d.open = true)),
  );
  await p.fill("#ns-key", "demo-test-value-only");
  await Promise.all([p.waitForEvent("load"), p.click("#ns-apply")]);
  await p.fill(".ns-input", "Compare three peer services");
  await p.click(".ns-send");
  for (let i = 0; i < 3; i++)
    await p.locator("[data-d=allow]:visible").last().click();
  await p.getByText("All peers responded", { exact: true }).first().waitFor();
  assert.equal(calls, 7);
  for (const [i, fact] of ["Palm Cove", "Return train", "Kayaking"].entries()) {
    assert.ok(prompts[i * 2 + 1].includes(fact));
    assert.ok(prompts[i * 2 + 2].includes("Peer result " + (i * 2 + 1)));
  }
  console.log(
    "Three consented peer delegations verified in seven scripted model calls",
  );
} finally {
  await b?.close();
  srv.kill();
}
