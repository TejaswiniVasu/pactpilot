import test from "node:test";
import assert from "node:assert/strict";
import { evaluate, scenarios } from "./public/core.js";
for (const result of scenarios())
  test(result.label, () => assert.ok(result.pass));
test("Deny invalid amounts and malformed policies", () => {
  const p = { origins: ["a"], limit: 10, spent: 0, expires: 100 };
  const r = { origin: "a", amount: 1, fields: [], action: "book" };
  for (const amount of [NaN, -1, 1.5, Infinity, "1"])
    assert.notEqual(evaluate(p, { ...r, amount }, 1), "confirm");
  for (const limit of [NaN, -1, Infinity, "10"])
    assert.notEqual(evaluate({ ...p, limit }, r, 1), "confirm");
});
test("Only allow email after confirmation when permitted", () => {
  const p = { origins: ["a"], limit: 10, spent: 0, expires: 100 };
  const r = { origin: "a", amount: 10, fields: ["email"], action: "book" };
  assert.equal(evaluate(p, r, 1), "private");
  assert.equal(evaluate({ ...p, email: true }, r, 1), "confirm");
  assert.equal(
    evaluate({ ...p, email: true }, { ...r, action: "search" }, 1),
    "invalid",
  );
});
