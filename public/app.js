import { languages } from "./languages.js";
import { comparePrivacy } from "./core.js";
let lang = localStorage.getItem("pact-language");
if (!Object.hasOwn(languages,lang)) lang = "en";
let words = languages[lang];
function languagePicker() {
  return '<select aria-label="Consent language" id="language">' +
    Object.entries(languages).map(([key,row]) =>
      '<option value="'+key+'" '+(key===lang?'selected':'')+'>'+row[0]+'</option>').join("")+'</select>';
}
function compare() {
  const options = s.comparison || [];
  const room = n => s.limit - s.spent - n;
  popup(words[1], languagePicker() + '<section lang="'+lang+'"><p>'+words[4]+'</p>'+
    options.map(o => '<article class="choice"><div class="metric"><b>'+
      words[o.fields.length?2:3]+'</b><strong>'+money(o.amount)+'</strong></div><small>'+
      o.titles.map(esc).join(' · ')+'</small><div class="metric">'+
      chip(words[room(o.amount)<0?6:5]+' · '+money(Math.abs(room(o.amount))),room(o.amount)<0?'red':'green')+
      '</div></article>').join("")+
    (options.length===2?'<p>'+words[13]+' · <b>'+money(options[1].amount-options[0].amount)+'</b></p>':'')+
    '<div class="actions">'+(options[1]?.decision==='confirm' && options[0].fields.length ? btn("tighten",words[7],"shield-check"):"")+
    (s.state==="Review"?btn("compare-review",words[8],null,"primary"):"")+'</div><p>'+words[12]+'</p></section>');
  $("#language").onchange = e => {
    lang = e.target.value;
    words = languages[lang];
    localStorage.setItem("pact-language",lang);
    render();
    compare();
    $("#language").focus();
  };
}
import { evaluate, scenarios, load, specialist } from "./core.js";
const $ = (s) => document.querySelector(s),
  modal = $("#modal"),
  model = $("#model");
const esc = (x) =>
  String(x)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const icon = (n) => '<i data-lucide="' + n + '"></i>',
  icons = () => {
    lucide.createIcons({ root: document.querySelector("#app") });
  };
const btn = (id, t, i, c = "") =>
  '<button class="' +
  c +
  '" data-id="' +
  id +
  '">' +
  (i ? icon(i) : "") +
  t +
  "</button>";
const money = (n) => "₹" + n.toLocaleString("en-IN");
const chip = (t, c = "") =>
  '<span class="chip ' + c + '">' + esc(t) + "</span>";
const roles = ["coordinator", "stay", "transit", "explore"],
  labels = ["Coordinator", "StayAgent", "TransitAgent", "ExploreAgent"],
  symbols = ["shield-check", "bed-double", "plane", "compass"];
const manifest = await load("./agent-manifest.json"),
  role = manifest.networks[0].name;
let page = "Workspace",
  history = JSON.parse(localStorage.getItem("pact-v1") || "[]"),
  s = history[0],
  busy = false,
  embedded = false;
const base = new URL("./", location.href).href,
  hosted = !!manifest.pactpilot_bases,
  bases = manifest.pactpilot_bases || manifest.allowed_peers;
const links = bases.map((o, k) => o + "/" + roles[k + 1]);
const fresh = (limit = 20000, email = true, minutes = 30) => ({
  id: crypto.randomUUID(),
  limit,
  email,
  origins: bases,
  expires: Date.now() + minutes * 60000,
  spent: 0,
  events: [],
  offers: [],
  state: "Ready",
  date: new Date().toLocaleString(),
});
function save() {
  localStorage.setItem("pact-v1", JSON.stringify(history));
}
function log(agent, text, result) {
  s.events.unshift({
    agent,
    text,
    result,
    time: new Date().toLocaleTimeString(),
  });
  save();
  render();
}
function total(x = s) {
  return x.offers.reduce((a, b) => a + b.amount, 0);
}
function inactive() {
  return s.revoked || Date.now() >= s.expires;
}
window.pactSummary = () =>
  s
    ? {
        limitINR: s.limit,
        emailOnApproval: s.email,
        phone: false,
        status: inactive() ? "Inactive" : s.state,
        selected: s.offers.map((o) => o.title),
      }
    : { status: "No pact" };
function popup(title, html) {
  modal.innerHTML =
    '<div class="head"><h2>' +
    esc(title) +
    "</h2>" +
    btn("close", "×") +
    "</div>" +
    html;
  modal.showModal();
}
let preparing;
function assistant() {
  embedded = false;
  model.classList.remove("embedded");
  model.hidden = false;
  $("#app").hidden = true;
  scrollTo(0, 0);
  return (preparing ??= prepareAssistant());
}
async function prepareAssistant() {
  try {
    const { boot } = await import("./runtime/index.js");
    await boot("#agent-app", {
      originUrl: base,
      sandboxWorkerUrl: new URL("./runtime/sandbox-worker.js", import.meta.url)
        .href,
    });
    for (const [selector, mark] of Object.entries({
      "#ns-key": "key",
      "#ns-apply": "key-save",
      "#ns-input": "input",
      "#ns-send": "send",
    })) {
      const element = model.querySelector(selector);
      if (element) element.dataset.agentCheck = mark;
    }

    $("#status").textContent =
      "Cognizant runtime connected · Configure a provider in AI model settings.";
  } catch (e) {
    $("#status").textContent = e.message;
    preparing = null;
    console.error(e);
  }
}
function events(x) {
  return (
    x.events
      .map(
        (e) =>
          '<div class="item"><span class="tile">' +
          icon(symbols[roles.indexOf(e.agent)]) +
          "</span><div><b>" +
          esc(e.text) +
          "</b><small>" +
          labels[roles.indexOf(e.agent)] +
          "</small></div>" +
          chip(
            e.result,
            e.result === "Blocked"
              ? "red"
              : e.result === "Selected" || e.result === "Confirmed"
                ? "green"
                : "",
          ) +
          "<time>" +
          esc(e.time) +
          "</time></div>",
      )
      .join("") || "<p>No activity yet.</p>"
  );
}
function receipt(x) {
  return (
    '<div class="card"><div class="head"><h2>Goa weekend · ' +
    x.id.slice(0, 8) +
    "</h2>" +
    chip(x.state) +
    "</div><p>" +
    x.date +
    " · " +
    money(x.spent) +
    " committed · " +
    x.events.filter((e) => e.result === "Blocked").length +
    " blocked</p>" +
    btn("export" + x.id, "Download JSON", "download") +
    " " +
    btn("print", "Print / PDF", "printer") +
    events(x) +
    "</div>"
  );
}
function render() {
  const menu = [
    ["Workspace", "layout-dashboard"],
    ["Agents", "network"],
    ["Receipts", "files"],
    ["Playground", "flask-conical"],
    ["Developers", "code-xml"],
  ];
  const inner =
    page === "Workspace"
      ? dashboard()
      : page === "Receipts"
        ? history.map(receipt).join("")
        : page === "Agents"
          ? roles
              .map(
                (r, k) =>
                  '<div class="card head"><div class="row">' +
                  icon(symbols[k]) +
                  "<div><h2>" +
                  labels[k] +
                  "</h2><small>" +
                  esc(k ? links[k - 1] : base) +
                  "</small></div></div>" +
                  btn("agent" + k, "Capabilities", "arrow-up-right") +
                  "</div>",
              )
              .join("")
          : page === "Playground"
            ? '<div class="card"><h2>Policy test suite</h2><p>Run eight isolated checks against the same policy engine used in the workspace.</p>' +
              btn("tests", "Run all scenarios", "play", "primary") +
              '<div id="results"></div></div>'
            : developer();
  $("#app").innerHTML =
    '<aside><div class="brand"><span class="logo">' +
    icon("shield-check") +
    "</span>PactPilot</div><nav>" +
    menu
      .map(
        ([n, i], k) =>
          (k === 0 || k === 3
            ? '<div class="eyebrow">' +
              (k ? "Developer" : "Overview") +
              "</div>"
            : "") + btn(n, n, i, page === n ? "active" : ""),
      )
      .join("") +
    '</nav><div class="foot row"><span class="avatar">PP</span><div><b>Local profile</b><small>Demo workspace</small></div></div></aside><main><header><div class="row">' +
    icon("panels-top-left") +
    '<span class="muted">PactPilot &nbsp; / </span><b>' +
    page +
    "</b></div>" +
    btn("assistant", "AI assistant", "sparkles") +
    '</header><section class="wrap">' +
    inner +
    "</section></main>";
  icons();
}
function dashboard() {
  const t = total(),
    remaining = Math.max(0, Math.ceil((s.expires - Date.now()) / 60000));
  const state = s.pending
    ? "Unknown outcome"
    : inactive() && !s.spent
      ? "Inactive"
      : s.state;
  const next = s.pending
    ? btn("check", "Check reservation status", "refresh-cw", "primary")
    : inactive() || s.spent
      ? ""
      : busy
        ? "<button disabled>Contacting agents…</button>"
        : s.state === "Review"
          ? btn("review", words[8], "arrow-right", "primary")
          : btn("run", "Run agents", "play", "primary");
  return (
    '<div class="head"><div><h1>Goa weekend getaway</h1><p class="row">' +
    icon("calendar-days") +
    ' Jan 9–11, 2027 &nbsp; · &nbsp; 2 travelers &nbsp; · &nbsp; Demo trip</p></div><div class="actions">' +
    (busy || s.pending ? "" : btn("new", "New pact", "plus")) +
    (!busy && !s.pending && !s.spent && !inactive() && s.comparison?.length && ["Review","Stopped"].includes(s.state) ? btn("compare",words[1],"languages") : "") +
    next +
    '</div></div><div class="grid"><div class="card network"><div class="head"><h2>Agent network</h2>' +
    chip(state) +
    '</div><div class="graph"><svg class="paths" viewBox="0 0 600 280" preserveAspectRatio="none"><path d="M300 88V116 Q300 140 270 140 H130 Q96 140 96 173 V198 M300 88 V198 M300 88V116 Q300 140 330 140 H470 Q504 140 504 173 V198"/></svg>' +
    roles
      .map(
        (r, k) =>
          '<button class="node" data-id="agent' +
          k +
          '" style="left:' +
          [50, 16, 50, 84][k] +
          "%;top:" +
          (k ? 77 : 24) +
          '%"><span style="color:' +
          ["white", "#b9a3ff", "#77deff", "#ffbd8e"][k] +
          '">' +
          icon(symbols[k]) +
          "</span>" +
          labels[k] +
          (k
            ? "<small>" +
              (s.offers.find((o) => o.role === r)
                ? money(s.offers.find((o) => o.role === r).amount)
                : busy
                  ? "Searching…"
                  : inactive()
                    ? "Inactive"
                    : "View details") +
              "</small>"
            : "") +
          "</button>",
      )
      .join("") +
    '</div><div class="legend"><span>4 agents &nbsp; · &nbsp; 3 peer sites</span><span>' +
    s.events.filter((e) => e.result === "Blocked").length +
    ' blocked</span></div></div><div class="card"><div class="head"><h2 class="row">' +
    icon("shield-check") +
    " Trip pact</h2>" +
    chip(
      s.revoked ? "Revoked" : remaining ? remaining + " min left" : "Expired",
      inactive() ? "red" : "green",
    ) +
    '</div><div class="rule"></div><small>' +
    (s.spent ? "Committed" : "Planned") +
    ' budget</small><div class="row"><span class="amount">' +
    money(t) +
    '</span><span class="muted">/ ' +
    money(s.limit) +
    '</span></div><div class="bar"><div style="width:' +
    Math.min(100, (100 * t) / s.limit) +
    '%"></div></div><small>' +
    money(Math.abs(s.limit - t)) +
    (t > s.limit ? " over budget" : " remaining") +
    '</small><div class="rule"></div>' +
    [
      ["phone", "Phone number", "Deny"],
      ["mail", "Email address", s.email ? "Ask first" : "Deny"],
      ["ticket", "Reservations", "Ask first"],
    ]
      .map(
        ([i, n, t]) =>
          '<div class="metric"><div class="row">' +
          icon(i) +
          n +
          "</div>" +
          chip(t, t === "Deny" ? "red" : "") +
          "</div>",
      )
      .join("") +
    (!s.revoked && !s.spent
      ? btn("revoke", "Revoke pact", "ban", "wide danger")
      : btn("Receipts", "View receipts", "files", "wide")) +
    '</div></div><div class="card"><div class="head"><h2>Live activity</h2>' +
    btn("Receipts", "All receipts →", null, "link") +
    "</div>" +
    (s.events.some((e) => e.text === "Blocked phone request")
      ? "<div class=notice>" +
        icon("shield-check") +
        "<div><b>Phone number protected</b><small>StayAgent skipped Palm Cove because it required a phone number.</small></div>" +
        btn("explain", "Explain locally", "sparkles") +
        "</div>"
      : "") +
    events(s) +
    "</div>"
  );
}
function developer() {
  return '<div class="card"><h2>Build with PactPilot</h2><p>Import the browser module. Pass only validated requests and enforce the returned decision before dispatch. A confirm decision requires a separate exact-action review.</p><a href="./core.js" download>Download SDK</a> · <a href="./agent-manifest.json">Manifest</a> · <a href="./coordinator.network.json">Network</a><pre>import { evaluate } from "./core.js"\nconst pact = { limit: 20000, spent: 0,\n  expires: Date.now()+60000, email: false,\n  origins: ["https://stay.example"] }\nevaluate(pact, {origin:pact.origins[0],\n  fields:[], action:"book", amount:8000})\n// confirm</pre><p>The workspace runs local rules on three peer catalogs. The AI assistant separately loads Cognizant’s runtime for live, read-only model conversations. No real payments or account information are used.</p></div>';
}
async function run() {
  if (busy || s.pending || s.spent || inactive()) return;
  busy = true;
  s.offers = [];
  s.comparison = [];
  const catalogs = [];
  s.state = "Searching";
  log("coordinator", "Reading peer manifests and comparing offers", "Started");
  try {
    const graph = await load("./coordinator.network.json");
    const imports = graph.tools[0].tools.slice(1);
    if (imports.length !== 3 || imports.some((l, i) => l !== links[i]))
      throw Error("Unrecognized network");
    const results = await Promise.allSettled(
      imports.map((l, i) =>
        specialist(l, roles[i + 1], s, (...a) => {
          if (!inactive()) log(...a);
        }, offers => catalogs[i] = offers),
      ),
    );
    if (inactive()) return;
    const failure = results.find((r) => r.status === "rejected");
    if (failure) throw failure.reason;
    s.comparison = comparePrivacy(s, catalogs);
    s.offers = results.map((r) => r.value);
    if (total() > s.limit)
      throw Error("Combined itinerary exceeds budget. Create a new pact.");
    s.state = "Review";
    log("coordinator", "Itinerary ready for your approval", "Review");
  } catch (e) {
    s.state = "Stopped";
    log("coordinator", e.message, "Blocked");
  } finally {
    busy = false;
    save();
    render();
  }
}
function payload() {
  return {
    id: s.id,
    items: s.offers.map((o) => o.title),
    amount: total(),
    fields: [...new Set(s.offers.flatMap((o) => o.fields))],
  };
}
let reviewed;
function review() {
  reviewed = JSON.stringify(payload());
  popup(
    words[9],
    languagePicker() + s.offers
      .map(
        (o) =>
          '<div class="metric"><b>' +
          esc(o.title) +
          "</b>" +
          money(o.amount) +
          "</div>",
      )
      .join("") +
      '<div class="rule"></div><h2>' +
      money(total()) +
      "</h2><p>" +
      words[4] + " · " + words[payload().fields.length?2:3] + "<br>" + words[12] + "<br>" +
      (hosted
        ? "Browser sandbox · local storage"
        : "POST " + location.origin + "/reservation") +
      "<br>Reference " +
      s.id +
      "<br>Fields requested: " +
      (payload().fields.join(", ") || "none") +
      '.</p><label><input type="checkbox" style="display:inline;width:auto" id="lost"> Simulate lost confirmation</label><div class="head">' +
      btn("reject", words[10]) +
      btn("approve", words[11], null, "primary") +
      "</div>",
  );
  $("#language").onchange = e => {
    const lost = $("#lost").checked;
    lang = e.target.value;
    words = languages[lang];
    localStorage.setItem("pact-language",lang);
    render();
    review();
    $("#lost").checked = lost;
  };
}
function localReservation(data, check) {
  const key = "reservation-" + data.id;
  if (!check && !localStorage.getItem(key))
    localStorage.setItem(
      key,
      JSON.stringify({ id: data.id, items: data.items, status: "confirmed" }),
    );
  if (!check && data.lost) throw Error("Simulated lost response");
  return JSON.parse(localStorage.getItem(key));
}
async function transaction(check) {
  if (busy) return;
  const data = payload();
  if (!check) {
    if (
      s.state !== "Review" ||
      reviewed !== JSON.stringify(data) ||
      s.offers.length !== 3 ||
      s.offers.some(
        (o) =>
          evaluate(s, { ...o, action: "book", amount: total() }) !== "confirm",
      )
    ) {
      modal.close();
      return log("coordinator", "Approval no longer valid", "Blocked");
    }
    data.lost = $("#lost").checked;
    modal.close();
    s.pending = true;
    s.state = "Unknown";
    s.approval = {
      data,
      at: new Date().toISOString(),
      destination: hosted
        ? "browser storage"
        : location.origin + "/reservation",
    };
  } else if (!s.pending) return;
  busy = true;
  log(
    "coordinator",
    check
      ? "Looking up existing reservation"
      : "Approved exact itinerary · " + money(data.amount),
    check ? "Lookup" : "Approved",
  );
  try {
    const result = hosted
      ? localReservation(data, check)
      : check
        ? await load("./reservation?id=" + s.id)
        : await (
            await fetch("/reservation", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(data),
              signal: AbortSignal.timeout(6000),
              redirect: "error",
            })
          ).json();
    if (
      result.id !== s.id ||
      result.status !== "confirmed" ||
      JSON.stringify(result.items) !== JSON.stringify(data.items)
    )
      throw Error();
    s.pending = false;
    s.state = "Confirmed";
    s.spent = data.amount;
    log(
      "coordinator",
      "Demo reservation confirmed · " + money(s.spent),
      "Confirmed",
    );
  } catch {
    log(
      "coordinator",
      "Outcome unknown. Automatic retry prevented.",
      "Unknown",
    );
  } finally {
    busy = false;
    save();
    render();
  }
}
function builder() {
  popup(
    "Create a trip pact",
    '<p>Goa weekend for two · Jan 9–11. This demo supports INR budgets, email restrictions and time limits. Phone sharing is always denied.</p><textarea id="prompt">Plan Goa under ₹20,000. Ask before sharing email. Expire in 30 minutes.</textarea>' +
      btn("parse", "Apply instructions") +
      '<form><label>Budget in INR<input required type="number" min="1" max="1000000" id="limit" value="20000"></label><label>Email<select id="email"><option>Ask first</option><option>Deny</option></select></label><label>Duration in minutes<input required type="number" min="1" max="120" id="mins" value="30"></label><button class="primary wide">Confirm pact & run agents</button></form>',
  );
  modal.querySelector("form").onsubmit = (e) => {
    e.preventDefault();
    if (busy || s.pending) return;
    modal.close();
    s = fresh(
      +$("#limit").value,
      !$("#email").selectedIndex,
      +$("#mins").value,
    );
    history.unshift(s);
    save();
    run();
  };
}
document.addEventListener("click", async (e) => {
  const id = e.target.closest("[data-id]")?.dataset.id;
  if (!id) return;
  if (id === "explain") {
    popup(
      "Why was this offer blocked?",
      '<p>Run SmolLM2 135M in this browser. The first run downloads about 140 MB from Hugging Face plus the inference runtime. The model extracts a contact field from Palm Cove’s demo requirement. The result is checked before display.</p><div id="answer" aria-live="polite"></div><button class="primary" id="generate">Run local model</button><small>AI extraction only. The policy engine makes the decision.</small>',
    );
    const box = $("#answer"),
      button = $("#generate");
    button.onclick = async () => {
      button.disabled = true;
      box.textContent = "Preparing local model…";
      const worker = new Worker(new URL("./explain.js", import.meta.url), {
        type: "module",
      });
      modal.addEventListener("close", () => worker.terminate(), { once: true });
      function finish(message) {
        box.textContent = message;
        box.dataset.done = "true";
        button.disabled = false;
        worker.terminate();
      }
      worker.onerror = () =>
        finish(
          "The model could not start. Check browser support and connectivity.",
        );
      let offer;
      try {
        offer = (await load(bases[0] + "/offers.json")).find(
          (o) => o.title === "Palm Cove",
        );
        if (
          offer.fields.length !== 1 ||
          !["phone", "email"].includes(offer.fields[0])
        )
          throw Error();
      } catch {
        return finish("The offer could not be verified.");
      }
      worker.postMessage({
        requirement:
          offer.title +
          " requires " +
          (offer.fields[0] === "phone"
            ? "a phone number"
            : "an email address") +
          " for reservations.",
      });
      worker.onmessage = ({ data }) => {
        if (data.status) box.textContent = data.status;
        else if (data.error) finish("Model unavailable: " + data.error);
        else if (
          offer.fields[0] === "phone" &&
          /^phone\b/i.test(data.text) &&
          !/email/i.test(data.text)
        )
          finish(
            "Model extracted “phone”. Verified against the offer. Your pact forbids phone sharing, so StayAgent skipped Palm Cove.",
          );
        else
          finish(
            "Unverified extraction. The policy log confirms that phone sharing was blocked.",
          );
      };
    };
    return;
  }
  if (id === "assistant") return assistant();
  if (id === "close") return modal.close();
  if (id === "run") return run();
  if (id === "new") return builder();
  if (id === "parse") {
    const t = $("#prompt").value.toLowerCase().replaceAll(",", "");
    $("#limit").value =
      t.match(/(?:₹|inr|under|budget |below|max)\s*(\d+)/)?.[1] || 20000;
    $("#mins").value = t.match(/(\d+)\s*min/)?.[1] || 30;
    $("#email").selectedIndex = Number(
      /(?:deny|no |never|don.t|block|without)[^.]*email/.test(t),
    );
    return;
  }
  if (id === "compare") return compare();
  if (id === "tighten") {
    modal.close();
    if (busy || inactive() || s.pending || s.spent || s.state !== "Review" ||
        s.comparison?.[1]?.decision !== "confirm") return;
    s.email = false;
    reviewed = null;
    log("coordinator", "Email permission removed before a fresh search", "Updated");
    return run();
  }
  if (id === "review" || id === "compare-review") return review();
  if (id === "approve") return transaction(false);
  if (id === "check") return transaction(true);
  if (id === "reject") {
    modal.close();
    s.state = "Rejected";
    return log("coordinator", "Reservation declined", "Rejected");
  }
  if (id === "revoke") {
    s.revoked = true;
    return log("coordinator", "Future actions disabled", "Revoked");
  }
  if (id === "tests") {
    $("#results").innerHTML = scenarios()
      .map(
        (r) =>
          '<div class="metric">' +
          r.label +
          chip(
            r.pass ? "Passed · " + r.want : "Failed",
            r.pass ? "green" : "red",
          ) +
          "</div>",
      )
      .join("");
    return;
  }
  if (id.startsWith("agent")) {
    const k = +id.slice(-1);
    return popup(
      labels[k],
      "<p>" +
        esc(k ? links[k - 1] : base) +
        "</p><h3>Capabilities</h3><p>" +
        (k
          ? "Read demo inventory and propose offers. Cannot reserve or pay."
          : "Coordinate three peers and request a single reviewed reservation.") +
        '</p><h3>Permitted input</h3><p>Goa, dates, traveler count. No personal values.</p><a href="' +
        esc(k ? s.origins[k - 1] : base.slice(0, -1)) +
        '/agent-manifest.json" target="_blank">Inspect manifest ↗</a>',
    );
  }
  if (id === "print") return window.print();
  if (id.startsWith("export")) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob(
        [
          JSON.stringify(
            history.find((x) => x.id === id.slice(6)),
            null,
            2,
          ),
        ],
        { type: "application/json" },
      ),
    );
    a.download = id + ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    return;
  }
  page = id;
  render();
  scrollTo(0, 0);
});
if (role !== "coordinator") {
  $("#app").innerHTML =
    '<div class="wrap"><h1>' +
    labels[roles.indexOf(role)] +
    "</h1><p>Goa weekend · Independent demo network</p>" +
    (await load("./offers.json"))
      .map(
        (o) =>
          '<div class="card metric">' +
          esc(o.title) +
          money(o.amount) +
          "</div>",
      )
      .join("") +
    btn("assistant", "Ask this agent", "sparkles", "primary") +
    "</div>";
  icons();
} else {
  if (!s) {
    s = fresh();
    history.push(s);
    save();
    run();
  } else {
    if (s.state === "Searching") s.state = "Interrupted";
    render();
  }
  setInterval(() => {
    if (page === "Workspace" && !busy) render();
  }, 30000);
}

document.addEventListener(
  "click",
  (event) => {
    if (event.target.closest("#ns-apply"))
      sessionStorage.setItem("reopen-assistant", "1");
  },
  true,
);
$("#back").onclick = () => {
  model.hidden = true;
  $("#app").hidden = false;
  if (location.search.includes("assistant"))
    window.history.replaceState(null, "", location.pathname);
  model.dispatchEvent(new Event("close"));
};
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !model.hidden && !embedded) $("#back").click();
});
model.addEventListener("close", () =>
  sessionStorage.removeItem("reopen-assistant"),
);
if (
  new URLSearchParams(location.search).has("assistant") ||
  sessionStorage.getItem("reopen-assistant")
) {
  sessionStorage.removeItem("reopen-assistant");
  assistant();
} else if (hosted && role === "coordinator") {
  embedded = true;
  model.classList.add("embedded");
  model.hidden = false;
  preparing = prepareAssistant();
}


