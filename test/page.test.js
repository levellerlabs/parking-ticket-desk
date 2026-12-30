// M4 structural checks: the page, its modules and the assistant mount stay consistent,
// the page keeps working when the assistant fails to boot, and nothing in the page layer
// opens a network connection with the visitor's reference details.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "site");

const read = (name) => readFileSync(join(ROOT, name), "utf8");

test("index.html exists and references the real files", () => {
  const html = read("index.html");
  for (const ref of ["page.css", "assistant.css", "page.js", "site.js"]) {
    assert.ok(html.includes(ref), `index.html must reference ${ref}`);
    read(ref); // throws when missing
  }
});

test("assistant mount markup keeps the ids site.js and the runtime need", () => {
  const html = read("index.html");
  for (const marker of ['id="assistant-status"', 'id="agent-app"', 'data-ns-slot="chat"',
    'data-ns-slot="agents"', 'data-ns-slot="settings"', 'data-ns-slot="header"']) {
    assert.ok(html.includes(marker), `missing mount marker ${marker}`);
  }
});

test("no TODO or placeholder text remains in shipped page files", () => {
  for (const name of ["index.html", "page.js", "site.js", "page.css", "assistant.css"]) {
    const text = read(name);
    assert.ok(!text.includes("TODO"), `${name} still contains a TODO`);
    assert.ok(!text.includes("<Site name>"), `${name} still contains the template site-name placeholder`);
  }
});

test("site.js greeting is written and defines no irreversible actions", async () => {
  const mod = await import(join(ROOT, "site.js"));
  assert.ok(mod.AssistantMount.GREETING.length > 40, "greeting too short");
  assert.ok(!mod.AssistantMount.GREETING.includes("TODO"), "greeting not filled in");
  assert.deepEqual(mod.AssistantMount.DIALOGS, {}, "the desk has no irreversible actions");
});

test("page.js opens no network connection of its own", () => {
  const src = read("page.js");
  for (const banned of ["fetch(", "XMLHttpRequest", "WebSocket", "navigator.sendBeacon", "import("]) {
    assert.ok(!src.includes(banned), `page.js must not use ${banned}`);
  }
});

test("private reference details never reach the desk state", async () => {
  const { App } = await import(join(ROOT, "desk.js"));
  App.page.saveDocket({ lane: "council", pcnIssued: "2026-12-01" });
  const dumped = JSON.stringify(App.page.getState());
  for (const secret of ["reg", "pcnNumber", "location", "poplaCode"]) {
    assert.ok(!dumped.includes(`"${secret}"`), `getState leaks ${secret}`);
  }
});

test("page covers every letter recipient the desk can draft", async () => {
  const { App } = await import(join(ROOT, "desk.js"));
  const state = App.page.getState();
  const pageSrc = read("page.js");
  for (const recipient of state.recipients) {
    assert.ok(new RegExp(`["']?${recipient}["']?\\s*:`).test(pageSrc),
      `page.js has no entry for recipient ${recipient}`);
  }
});

test("index.html keeps the no-key fallback message for a failed assistant boot", () => {
  const html = read("index.html");
  const mount = read("site.js");
  assert.ok(html.includes("You can still use the page directly"), "fallback status text missing");
  assert.ok(mount.includes("could not load"), "boot-failure path must rewrite the status line");
});
