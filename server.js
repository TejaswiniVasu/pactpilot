import { mkdirSync, cpSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { readFileSync, appendFileSync, existsSync } from "node:fs";
import { join, extname } from "node:path";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("./public/", import.meta.url));
const names = ["coordinator", "stay", "transit", "explore"];
const port = Number(process.env.PORT || 4310);
const origins = (
  process.env.ORIGINS ||
  names.map((_, i) => "http://127.0.0.1:" + (port + i)).join(",")
).split(",");
const offers = [
  [],
  [
    ["Palm Cove", 7200, "phone"],
    ["Casa Mar • Panjim", 8000, "email"],
    ["Miramar Inn", 9100],
  ],
  [
    ["Return train • Mumbai", 6400],
    ["Overnight coach", 6800],
  ],
  [
    ["Kayaking & heritage walk", 2500],
    ["Old Goa cycling tour", 2800],
  ],
].map((list) =>
  list.map(([title, amount, field]) => ({
    title,
    amount,
    fields: field ? [field] : [],
  })),
);
const journal = fileURLToPath(
  new URL("./reservations.ndjson", import.meta.url),
);
const records = new Map(
  (!process.env.TEST_MEMORY && existsSync(journal)
    ? readFileSync(journal, "utf8").trim().split("\n").filter(Boolean)
    : []
  ).map((l) => {
    let r = JSON.parse(l);
    return [r.id, r];
  }),
);
for (const [i, name] of names.entries()) {
  if (process.env.SITE && process.env.SITE !== name) continue;
  const front = name + "_assistant",
    peers = i ? [] : origins.slice(1),
    links = peers.map((p, k) => p + "/" + names[k + 1]);
  const description = i
    ? "Compare Goa " + name + " offers for two guests, January 9–11, 2027."
    : "Plan a Goa weekend using three independent agents. Read the pact before proposing options.";
  const metadata = {
    description,
    sample_queries: [
      i
        ? "What are your offers?"
        : "Compare the three Goa services under my current pact.",
    ],
  };
  const manifest = {
    brand: "PactPilot · " + name,
    networks: [
      {
        name,
        front_man: front,
        hocon: "./" + name + ".network.json",
        ...metadata,
        tags: ["agentified-website"],
      },
    ],
    allowed_peers: peers,
    peer_policy: { mode: "closed", deny_origins: [] },
    llm_router: {
      base_url: "https://api.otari.ai/api/v1",
      byok_router: "https://api.otari.ai/api/v1",
      mock: false,
    },
    linking: {
      protocol: "nsdeploy-link/v1",
      exports: [
        { network: name, front_man: front, aliases: [name, front], url: name },
      ],
      imports: [],
      link_updates: { mode: "browser-local" },
    },
    theme: { primary: "#6244dc" },
    ...(i
      ? {}
      : {
          actions: {
            version: 1,
            module: "./site-actions.js",
            agentTools: ["read_pact"],
          },
        }),
  };
  const network = {
    metadata,
    llm_config: { model_name: "alibaba/qwen3.8-flash" },
    max_steps: 12,
    link_labels: Object.fromEntries(links.map((l, k) => [l, names[k + 1]])),
    tools: [
      {
        name: front,
        function: {
          description,
          parameters: {
            type: "object",
            properties: {
              request: { type: "string", description: "Travel question" },
            },
            required: ["request"],
          },
        },
        instructions:
          description +
          (i
            ? " Use only this demonstration inventory in INR. Report mandatory fields and alternatives. " +
              JSON.stringify(offers[i])
            : " Call website_read_pact first. Ask each linked specialist once with only Goa, dates and party size, never personal information. Compare totals in INR. Exclude phone and prohibited fields. If a peer fails report that. Direct users to the workspace to approve simulated reservations. Never claim a booking."),
        tools: i ? [] : ["website_read_pact", ...links],
      },
      ...(i
        ? []
        : [{ name: "website_read_pact", toolbox: "website_read_pact" }]),
    ],
  };
  if (process.env.PAGES_OUTPUT) {
    const dir = join(process.env.PAGES_OUTPUT, i ? name : "");
    mkdirSync(dir, { recursive: true });
    if (!i) {
      cpSync(root, dir, { recursive: true });
      writeFileSync(join(dir, ".nojekyll"), "");
    } else
      writeFileSync(
        join(dir, "index.html"),
        readFileSync(join(root, "index.html"), "utf8").replaceAll(
          '="./',
          '="../',
        ),
      );
    manifest.pactpilot_bases = peers;
    manifest.allowed_peers = [...new Set(peers.map((p) => new URL(p).origin))];
    for (const [file, value] of Object.entries({
      "agent-manifest.json": manifest,
      [name + ".network.json"]: network,
      "offers.json": offers[i],
      "links.json": { version: 1, networks: { [name]: {} } },
    }))
      writeFileSync(join(dir, file), JSON.stringify(value, null, 2));
    continue;
  }
  createServer(async (req, res) => {
    const path = new URL(req.url, "http://local").pathname;
    const json = (v, status = 200) => {
      res.writeHead(status, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      });
      res.end(JSON.stringify(v));
    };
    try {
      if (path === "/links.json") {
        res.setHeader("Access-Control-Allow-Origin", "*");
        return json({ version: 1, networks: { [name]: {} } });
      }
      if (
        path === "/agent-manifest.json" ||
        path === "/" + name + ".network.json" ||
        path === "/offers.json"
      ) {
        res.setHeader("Access-Control-Allow-Origin", "*");
        return json(
          path.includes("manifest")
            ? manifest
            : path.includes("offers")
              ? offers[i]
              : network,
        );
      }
      if (!i && path === "/reservation") {
        if (req.method === "GET")
          return json(
            records.get(
              new URL(req.url, "http://local").searchParams.get("id"),
            ) || { status: "unknown" },
          );
        if (
          req.method !== "POST" ||
          req.headers.origin !== origins[0] ||
          req.headers["content-type"] !== "application/json"
        )
          return json({}, 403);
        let body = "";
        for await (const chunk of req) {
          body += chunk;
          if (body.length > 4096) return json({}, 413);
        }
        const { id, items, lost } = JSON.parse(body);
        if (
          !/^[a-f0-9-]{36}$/.test(id) ||
          !Array.isArray(items) ||
          items.length !== 3 ||
          items.some(
            (t, k) =>
              !offers[k + 1].some(
                (o) => o.title === t && !o.fields.includes("phone"),
              ),
          )
        )
          return json({}, 400);
        if (!records.has(id)) {
          let record = { id, items, status: "confirmed" };
          if (!process.env.TEST_MEMORY)
            appendFileSync(journal, JSON.stringify(record) + "\n");
          records.set(id, record);
        }
        if (lost) return res.destroy();
        return json(records.get(id));
      }
      const f =
        path === "/" || path === "/" + name ? "index.html" : path.slice(1);
      if (!/^[\w./-]+$/.test(f) || f.includes("..")) return json({}, 404);
      const data = readFileSync(join(root, f));
      res.setHeader(
        "Content-Type",
        {
          ".html": "text/html; charset=utf-8",
          ".js": "text/javascript",
          ".mjs": "text/javascript",
          ".woff2": "font/woff2",
          ".css": "text/css",
        }[extname(f)] || "application/octet-stream",
      );
      res.end(data);
    } catch {
      return json({}, 404);
    }
  }).listen(
    process.env.SITE ? port : port + i,
    process.env.HOST || "127.0.0.1",
    () => console.log(name, origins[i]),
  );
}

