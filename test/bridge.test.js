import { test } from "node:test";
import assert from "node:assert/strict";
import { registerActions } from "../site/bridge/bridge-actions.js";

const PRIVATE_KEYS = ["reg", "pcnNumber", "location"];

function hasPrivateKey(value) {
  if (Array.isArray(value)) return value.some(hasPrivateKey);
  if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) {
      if (PRIVATE_KEYS.includes(k) || hasPrivateKey(v)) return true;
    }
  }
  return false;
}

function mockRegistry() {
  const defs = [];
  return { defs, register: (definition) => defs.push(definition) };
}

test("bridge shares exactly the two read-only public actions", () => {
  const reg = mockRegistry();
  registerActions(reg);
  const names = reg.defs.map((d) => d.name).sort();
  assert.deepEqual(names, ["get_desk_capabilities", "lookup_rule"]);
  for (const d of reg.defs) {
    assert.equal(d.effect, "read", `${d.name} must be read-only`);
    assert.equal(d.availability, "bridge", `${d.name} must be bridge-available`);
    assert.deepEqual(d.callerOrigins, ["*"], `${d.name} must be shared with any caller origin`);
    assert.equal(d.inputSchema?.type, "object");
    assert.equal(typeof d.execute, "function");
  }
});

test("bridge capabilities result is public data", async () => {
  const reg = mockRegistry();
  registerActions(reg);
  const caps = await reg.defs.find((d) => d.name === "get_desk_capabilities").execute({});
  assert.equal(caps.ok, true);
  assert.ok(Array.isArray(caps.lanes) && caps.lanes.length === 3);
  assert.ok(!hasPrivateKey(caps), "capabilities must not carry private reference keys");
});

test("bridge rule lookup returns a sourced rule and refuses unknown topics", async () => {
  const reg = mockRegistry();
  registerActions(reg);
  const lookup = reg.defs.find((d) => d.name === "lookup_rule");
  const rule = await lookup.execute({ topic: "popla_window" });
  assert.equal(rule.ok, true);
  assert.match(rule.sourceUrl, /^https:/);
  assert.ok(rule.text.length > 40);
  assert.ok(!hasPrivateKey(rule));
  const refused = await lookup.execute({ topic: "not_a_topic" });
  assert.equal(refused.ok, false);
  assert.ok(!hasPrivateKey(refused));
});

test("bridge module keeps write-class desk actions local-only", () => {
  // The full local action set stays in site-actions.js; the bridge must not re-expose it.
  const localDefs = [];
  const localReg = { register: (d) => localDefs.push(d) };
  return import("../site/site-actions.js").then((site) => {
    site.registerActions(localReg);
    const localNames = localDefs.map((d) => d.name);
    const reg = mockRegistry();
    registerActions(reg);
    for (const d of reg.defs) {
      assert.ok(!["calculate_deadlines", "rank_grounds", "save_docket", "draft_letter"].includes(d.name),
        `${d.name} must not cross the bridge`);
    }
    assert.equal(localNames.length, 6);
    assert.equal(reg.defs.length, 2);
  });
});
