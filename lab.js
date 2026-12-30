// Conformance lab: self-audit of this desk's published agent surfaces.
//
// Every check runs in the visitor's browser and only reads this site's own files
// (same-origin fetches) or code already published here. No external network call
// participates in pass/fail, no key is read, no personal data exists on this page.
// The runtime integrity check compares each vendored runtime file against the
// SHA-256 manifest recorded when the site was built (runtime-manifest.json), which
// is how "reference runtime unchanged" stays verifiable after deployment.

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

async function fetchJson(path) {
  const res = await fetch(path, { cache: "no-store" });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${path}`);
  return { url: res.url, data: await res.json() };
}

async function sha256Hex(bytes) {
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function loadBridgeActions() {
  const defs = [];
  const registry = { register: (definition) => defs.push(definition) };
  const module_ = await import("./bridge/bridge-actions.js");
  module_.registerActions(registry);
  return defs;
}

const checks = [
  {
    name: "manifest_published",
    run: async (touched) => {
      const { url, data } = await fetchJson("./agent-manifest.json");
      touched.push(url);
      const net = (data.networks || [])[0] || {};
      if (data.brand !== "Parking Ticket Desk") throw new Error("brand mismatch");
      if (net.name !== "parking_ticket_desk" || !net.front_man) throw new Error("network/front_man missing");
      if (data.actions?.version !== 1 || data.actions?.module !== "./site-actions.js") throw new Error("actions module not published");
      if (!Array.isArray(data.actions.agentTools) || data.actions.agentTools.length !== 6) throw new Error("agentTools incomplete");
      if (data.actions.bridge !== "./bridge/action-bridge.html") throw new Error("bridge page not published");
      return "network parking_ticket_desk, 6 agent tools, bridge page published";
    },
  },
  {
    name: "fail_closed_peers",
    run: async (touched) => {
      const { url, data } = await fetchJson("./agent-manifest.json");
      touched.push(url);
      if (data.peer_policy?.mode !== "closed") throw new Error("peer policy not closed");
      if ((data.allowed_peers || []).length !== 0) throw new Error("allowed_peers not empty");
      if ((data.linking?.imports || []).length !== 0) throw new Error("linking imports not empty");
      if (data.agent_mcp?.available !== false) throw new Error("MCP facade must stay off a static bundle");
      return "no partner calls: peers closed, imports empty, no MCP facade";
    },
  },
  {
    name: "network_json",
    run: async (touched) => {
      const { url, data } = await fetchJson("./parking_ticket_desk.network.json");
      touched.push(url);
      if (!data.metadata?.description) throw new Error("network description missing");
      if (!data.llm_config?.model_name) throw new Error("model missing");
      if (!(Number(data.max_steps) > 0)) throw new Error("max_steps invalid");
      if (!Array.isArray(data.tools) || data.tools.length < 1) throw new Error("no tools");
      const front = data.tools.find((tool) => tool.name === "parking_desk_assistant");
      if (!front) throw new Error("front agent missing from tools");
      return `front agent parking_desk_assistant, ${data.tools.length} tools, model ${data.llm_config.model_name}`;
    },
  },
  {
    name: "wellknown_discovery",
    run: async (touched) => {
      const a = await fetchJson("./.well-known/nsdeploy.json");
      const b = await fetchJson("./.well-known/nsdeploy-agent.json");
      touched.push(a.url, b.url);
      if (a.data.protocol !== "nsdeploy-link/v1") throw new Error("link protocol missing");
      if (!(a.data.exports || []).length) throw new Error("no exports");
      return "nsdeploy-link/v1 exports published, agent discovery file reachable";
    },
  },
  {
    name: "bridge_module_live",
    run: async (touched) => {
      const { url } = await fetchJson("./bridge/agent-manifest.json");
      touched.push(url);
      const defs = await loadBridgeActions();
      const names = defs.map((d) => d.name).sort();
      if (names.join(",") !== "get_desk_capabilities,lookup_rule") throw new Error(`shared set wrong: ${names}`);
      for (const d of defs) {
        if (d.effect !== "read") throw new Error(`${d.name} is not read-only`);
        if (d.availability !== "bridge") throw new Error(`${d.name} not bridge-available`);
        if (JSON.stringify(d.callerOrigins) !== '["*"]') throw new Error(`${d.name} callerOrigins not open`);
        if (d.inputSchema?.type !== "object") throw new Error(`${d.name} schema not an object`);
      }
      return "2 shared reads: read-only, bridge availability, callerOrigins [*]";
    },
  },
  {
    name: "bridge_results_public",
    run: async () => {
      const defs = await loadBridgeActions();
      const caps = await defs.find((d) => d.name === "get_desk_capabilities").execute({});
      if (caps?.ok !== true) throw new Error("capabilities refused");
      const rule = await defs.find((d) => d.name === "lookup_rule").execute({ topic: "popla_window" });
      if (rule?.ok !== true || !String(rule.sourceUrl || "").startsWith("https://")) throw new Error("rule lookup failed or unsourced");
      for (const result of [caps, rule]) {
        if (hasPrivateKey(result)) throw new Error("private reference key leaked into a bridge result");
      }
      return "both shared reads answer and carry no private reference fields";
    },
  },
  {
    name: "sly_data_hygiene",
    run: async () => {
      const { App } = await import("./desk.js");
      const fresh = new (Object.getPrototypeOf(App.page).constructor)();
      const state = fresh.getState();
      for (const key of Object.keys(state)) {
        if (PRIVATE_KEYS.includes(key)) throw new Error(`getState exposes private key ${key}`);
      }
      if (hasPrivateKey(state)) throw new Error("private value nested in getState");
      return "desk state never carries reg, PCN number or location";
    },
  },
  {
    name: "byok_optional",
    run: async (touched) => {
      const { data } = await fetchJson("./agent-manifest.json");
      const router = data.llm_router?.byok_router;
      if (!router || !router.startsWith("https://")) throw new Error("BYOK router not an https URL");
      const res = await fetch("./runtime/byok.js", { cache: "no-store" });
      touched.push(res.url);
      if (!res.ok) throw new Error(`runtime BYOK module HTTP ${res.status}`);
      return `zero-key by default; optional BYOK router configured (${new URL(router).host})`;
    },
  },
  {
    name: "runtime_integrity",
    run: async (touched) => {
      const { url, data } = await fetchJson("./runtime-manifest.json");
      touched.push(url);
      const files = Object.entries(data.files || {});
      if (!files.length) throw new Error("runtime manifest empty");
      if (data.algorithm !== "sha256") throw new Error("unexpected hash algorithm");
      let verified = 0;
      for (const [path, expected] of files) {
        const res = await fetch(`./runtime/${path}`, { cache: "no-store" });
        touched.push(res.url);
        if (!res.ok) throw new Error(`runtime file missing: ${path}`);
        const actual = await sha256Hex(await res.arrayBuffer());
        if (actual !== expected) throw new Error(`runtime file changed: ${path}`);
        verified += 1;
      }
      return `all ${verified} vendored runtime files match the recorded build hashes`;
    },
  },
  {
    name: "same_origin_assets",
    run: async (touched) => {
      const here = location.origin;
      const foreign = touched.filter((u) => { try { return new URL(u).origin !== here; } catch { return true; } });
      if (foreign.length) throw new Error(`non-same-origin asset fetched: ${foreign[0]}`);
      return `all ${touched.length} fetched assets served from this site's origin`;
    },
  },
];

const rowsRoot = document.getElementById("rows");
const summary = document.getElementById("summary");

function renderRow(check) {
  const row = document.createElement("div");
  row.className = "row";
  const name = document.createElement("span");
  name.className = "name";
  name.textContent = check;
  const state = document.createElement("span");
  state.className = "state run";
  state.textContent = "run";
  const detail = document.createElement("span");
  detail.className = "detail";
  detail.textContent = "waiting";
  row.append(name, state, detail);
  rowsRoot.append(row);
  return { state, detail };
}

(async () => {
  const touched = [];
  let passed = 0;
  for (const check of checks) {
    const ui = renderRow(check.name);
    try {
      const note = await check.run(touched);
      ui.state.textContent = "pass";
      ui.state.className = "state pass";
      ui.detail.textContent = note;
      passed += 1;
    } catch (error) {
      ui.state.textContent = "fail";
      ui.state.className = "state fail";
      ui.detail.textContent = String(error && error.message ? error.message : error);
    }
  }
  summary.textContent = `${passed}/${checks.length} checks passed${passed === checks.length ? " - desk surfaces conform" : " - a published surface does not match its policy"}`;
})();
