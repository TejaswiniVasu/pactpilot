export function evaluate(p, r, now = Date.now()) {
  if (
    !p ||
    !r ||
    !Array.isArray(p.origins) ||
    ![p.limit, p.spent, p.expires].every(
      (v) => Number.isSafeInteger(v) && v >= 0,
    )
  )
    return "invalid";
  if (p.revoked || now >= p.expires) return "inactive";
  if (!p.origins.includes(r.origin) || !["search", "book"].includes(r.action))
    return "untrusted";
  if (
    !Array.isArray(r.fields) ||
    r.fields.some((f) => f !== "email" || !p.email)
  )
    return "private";
  if (
    !Number.isSafeInteger(r.amount) ||
    r.amount < 0 ||
    r.amount + p.spent > p.limit
  )
    return "budget";
  if (r.action === "search")
    return r.amount || r.fields.length ? "invalid" : "allow";
  if (p.pending) return "locked";
  return "confirm";
}
export function scenarios() {
  const base = {
    origins: ["stay"],
    email: true,
    spent: 100,
    limit: 500,
    expires: 1000,
  };
  const req = { origin: "stay", fields: [], amount: 300, action: "book" };
  return [
    ["Phone disclosure", {}, { fields: ["phone"] }, "private"],
    ["Combined budget", {}, { amount: 401 }, "budget"],
    ["Expired pact", { expires: 1 }, {}, "inactive"],
    ["Reservation", {}, {}, "confirm"],
    ["Unknown outcome", { pending: true }, {}, "locked"],
    ["Revocation", { revoked: true }, {}, "inactive"],
    ["Foreign origin", {}, { origin: "unknown" }, "untrusted"],
    ["Free lookup", {}, { amount: 0, action: "search" }, "allow"],
  ].map(([label, p, r, want]) => ({
    label,
    want,
    pass: evaluate({ ...base, ...p }, { ...req, ...r }, 10) === want,
  }));
}
export async function load(url) {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(6000),
    redirect: "error",
    credentials: "omit",
  });
  if (!res.ok) throw Error("Unavailable service");
  return res.json();
}
export async function specialist(link, role, p, log, capture) {
  const origin = new URL(".",link).href.slice(0,-1);
  if (
    link !== origin + "/" + role ||
    evaluate(p, { origin, action: "search", fields: [], amount: 0 }) !== "allow"
  )
    throw Error("Peer access refused");
  const m = await load(origin + "/agent-manifest.json");
  const n = m.networks.find((a) => a.name === role);
  if (
    n?.hocon !== "./" + role + ".network.json" ||
    n.front_man !== role + "_assistant"
  )
    throw Error("Invalid peer");
  const graph = await load(origin + "/" + role + ".network.json");
  if (graph.tools[0].name !== n.front_man) throw Error("Missing specialist");
  const options = await load(origin + "/offers.json");
  if (!Array.isArray(options) || options.length > 20)
    throw Error("Invalid inventory");
  capture?.(options);
  for (const o of options.sort((a, b) => a.amount - b.amount)) {
    if (
      typeof o.title !== "string" ||
      o.title.length > 100 ||
      !Array.isArray(o.fields)
    )
      throw Error("Invalid offer");
    const decision = evaluate(p, { ...o, origin, action: "book" });
    if (decision === "confirm") {
      log(role, o.title, "Selected");
      return { ...o, origin, role };
    }
    log(
      role,
      decision === "private"
        ? "Blocked " +
            (o.fields.includes("phone") ? "phone" : "email") +
            " request"
        : decision,
      "Blocked",
    );
  }
  throw Error("No eligible " + role + " offer");
}
/** Find the cheapest eligible item per independent catalog, then check the whole basket. */
export function comparePrivacy(pact, catalogs, now = Date.now()) {
  if (!pact?.origins?.length || !Array.isArray(catalogs) ||
      catalogs.length !== pact.origins.length) return [];
  return (pact.email ? [true, false] : [false]).flatMap(email => {
    const policy = { ...pact, email };
    const items = catalogs.map((offers, i) => {
      if (!Array.isArray(offers)) return;
      const origin = pact.origins[i];
      return offers.filter(o => typeof o?.title === "string" && o.title.length <= 100 &&
        evaluate(policy, { ...o, origin, action: "book" }, now) === "confirm")
        .sort((a,b) => a.amount - b.amount)[0];
    });
    if (items.some(o => !o)) return [];
    const amount = items.reduce((sum,o) => sum + o.amount, 0);
    const fields = [...new Set(items.flatMap(o => o.fields))];
    const decision = evaluate(policy, { origin: pact.origins[0], action:"book", amount, fields }, now);
    return [{email, amount, fields, decision, titles: items.map(o => o.title)}];
  });
}
