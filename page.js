// Parking Ticket Desk page UI. Wires the docket form, deadline board, grounds checker,
// letter drafting and rules library to the same desk.js page object the assistant actions
// use, so the buttons and the assistant can never disagree about a rule.
// Private reference details (reg, PCN number, location, POPLA code) live ONLY here and in
// localStorage; they are used to fill letter placeholders at copy time and are never passed
// to desk.js, the assistant, or any network call.
import { App } from "./desk.js";

const $ = (sel) => document.querySelector(sel);

const LETTER_LANE = {
  council_representations: ["council"],
  tribunal_appeal: ["council"],
  operator_appeal: ["private_bpa", "private_ipc"],
  popla_appeal: ["private_bpa"],
  ias_appeal: ["private_ipc"],
};

const PRIVATE_STORE_KEY = "ptd-private-v1";

// --- private reference details: local only ---
function loadPrivate() {
  try {
    const raw = localStorage.getItem(PRIVATE_STORE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (e) {
    return {};
  }
}

function savePrivate(next) {
  try {
    localStorage.setItem(PRIVATE_STORE_KEY, JSON.stringify(next));
  } catch (e) {
    // Storage can be unavailable (private mode); the page works with in-memory values.
  }
}

function privateValues() {
  return {
    reg: $("#p-reg").value.trim(),
    pcnNumber: $("#p-pcn").value.trim(),
    location: $("#p-location").value.trim(),
    poplaCode: $("#p-popla").value.trim(),
  };
}

// --- lane switching ---
function currentLane() {
  return document.querySelector('input[name="lane"]:checked').value;
}

function applyLaneVisibility() {
  const lane = currentLane();
  const council = lane === "council";
  document.querySelectorAll(".council-only").forEach((el) => (el.hidden = !council));
  document.querySelectorAll(".private-only").forEach((el) => (el.hidden = council));
  $("#paid-hint").hidden = $("#f-paid").value !== "yes";
  refreshRecipientOptions();
}

function laneLabel(lane) {
  return { council: "council PCN", private_bpa: "private land (BPA / POPLA)", private_ipc: "private land (IPC / IAS)" }[lane];
}

// --- deadline board ---
function readForm() {
  const lane = currentLane();
  const val = (id) => {
    const v = $(id).value;
    return v ? v : null;
  };
  const input = { lane, pcnIssued: val("#f-pcn-issued") };
  if (lane === "council") {
    input.pcnPostal = $("#f-pcn-postal").value === "yes";
    input.challengedOn = val("#f-challenged");
    input.representationsMadeOn = val("#f-reps");
    input.norReceivedOn = val("#f-nor");
    input.appealMadeOn = val("#f-appeal-made");
    input.appealOutcome = $("#f-appeal-outcome").value;
  } else {
    input.operatorRejectionOn = val("#f-op-rejection");
    input.operatorAppealedOn = val("#f-op-appealed");
    input.paidAlready = $("#f-paid").value === "yes";
  }
  // Drop nulls so the desk sees only what happened.
  return Object.fromEntries(Object.entries(input).filter(([, v]) => v !== null));
}

function statusFor(dueDate) {
  // Note-based milestones (e.g. the charge-certificate risk) carry a text dueDate, not a
  // calendar date: there is nothing to count down until the next stage happens.
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) return { cls: "na", label: "not dated yet" };
  const today = new Date().toISOString().slice(0, 10);
  if (dueDate < today) return { cls: "past", label: "passed" };
  if (dueDate === today) return { cls: "today", label: "due today" };
  const days = Math.round((new Date(dueDate) - new Date(today)) / 86400000);
  return { cls: "open", label: `${days} day${days === 1 ? "" : "s"} left` };
}

function renderBoard(result) {
  const tbody = $("#board-body");
  tbody.textContent = "";
  for (const m of result.board.milestones) {
    const tr = document.createElement("tr");
    const st = statusFor(m.dueDate);
    tr.className = st.cls;
    const tdStage = document.createElement("td");
    tdStage.textContent = m.label;
    const tdDue = document.createElement("td");
    if (/^\d{4}-\d{2}-\d{2}$/.test(m.dueDate)) {
      const link = document.createElement("a");
      link.href = m.sourceUrl;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = `${m.dueDate} (${m.dueDateWeekday})`;
      tdDue.appendChild(link);
    } else {
      tdDue.textContent = m.dueDate;
    }
    const tdStatus = document.createElement("td");
    tdStatus.textContent = st.label;
    const tdNote = document.createElement("td");
    tdNote.textContent = m.note || "";
    tr.append(tdStage, tdDue, tdStatus, tdNote);
    tbody.appendChild(tr);
  }
  $("#board-meta").textContent =
    `${laneLabel(result.board.lane)} - board built today, ${result.today}. Save this page's date against your own notice.`;
  $("#step-board").hidden = false;
  $("#step-board").scrollIntoView({ behavior: "smooth", block: "start" });
}

// --- grounds ---
function renderRanking(r) {
  const box = $("#grounds-result");
  box.textContent = "";
  box.hidden = false;
  if (r.lane !== "council") {
    const p = document.createElement("p");
    p.textContent = r.note;
    box.appendChild(p);
    $("#letter-grounds-picker").hidden = true;
    return;
  }
  const note = document.createElement("p");
  note.className = "hint";
  note.textContent = r.note;
  box.appendChild(note);
  if (!r.ranked.length) {
    const p = document.createElement("p");
    p.textContent = "No keyword matched. That is not a dead end: read the full grounds list on the source page.";
    const a = document.createElement("a");
    a.href = r.sourceUrl;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.textContent = "Traffic Penalty Tribunal: grounds of appeal";
    p.appendChild(document.createElement("br"));
    p.appendChild(a);
    box.appendChild(p);
  }
  const list = document.createElement("ol");
  for (const g of r.ranked) {
    const li = document.createElement("li");
    li.textContent = `${g.label} - matched ${g.score} phrase${g.score === 1 ? "" : "s"}`;
    const small = document.createElement("p");
    small.className = "hint";
    small.textContent = g.note;
    li.appendChild(small);
    list.appendChild(li);
  }
  box.appendChild(list);
}

// --- letters ---
function refreshRecipientOptions() {
  const lane = currentLane();
  const sel = $("#letter-recipient");
  sel.textContent = "";
  for (const [recipient, lanes] of Object.entries(LETTER_LANE)) {
    if (!lanes.includes(lane)) continue;
    const opt = document.createElement("option");
    opt.value = recipient;
    opt.textContent = {
      council_representations: "Formal representations to the authority",
      tribunal_appeal: "Appeal to the Traffic Penalty Tribunal (after rejection)",
      operator_appeal: "Informal appeal to the operator",
      popla_appeal: "POPLA appeal (after operator rejection, BPA lane)",
      ias_appeal: "IAS appeal (after operator rejection, IPC lane)",
    }[recipient];
    sel.appendChild(opt);
  }
}

function fillPlaceholders(text) {
  const p = privateValues();
  const map = {
    "[REG]": p.reg,
    "[PCN NUMBER]": p.pcnNumber,
    "[LOCATION]": p.location,
    "[POPLA CODE]": p.poplaCode,
    "[DATE OF PCN]": $("#f-pcn-issued").value || "[DATE OF PCN]",
  };
  let out = text;
  for (const [ph, v] of Object.entries(map)) {
    out = out.split(ph).join(v || ph);
  }
  return out;
}

function renderLetter(letter) {
  const parts = [
    fillPlaceholders(letter.subject),
    "",
    letter.date,
    "",
    fillPlaceholders(letter.refLine),
    "",
    fillPlaceholders(letter.body),
    "",
    "Yours faithfully,",
    "[FULL NAME]",
    "[ADDRESS]",
    "",
    fillPlaceholders(letter.closing),
  ];
  const pre = $("#letter-preview");
  pre.textContent = parts.join("\n");
  $("#letter-privacy-note").textContent = letter.privacyNote +
    (privateValues().reg || privateValues().pcnNumber || privateValues().location
      ? " Placeholders above are already filled from this browser's local store."
      : " Your reference details are still placeholders; fill them in section 6 or by hand.");
  $("#letter-result").hidden = false;
  $("#letter-result").scrollIntoView({ behavior: "smooth", block: "start" });
}

function currentGroundIds() {
  return Array.from(document.querySelectorAll("#ground-checkboxes input:checked")).map((el) => el.value);
}

function renderGroundPicker() {
  const state = App.page.getState();
  const box = $("#ground-checkboxes");
  box.textContent = "";
  const ranked = state.latestRanking;
  const ids = ranked && ranked.lane === "council" ? ranked.ranked.map((g) => g.id) : [];
  for (const id of ids) {
    const label = document.createElement("label");
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.value = id;
    cb.checked = true;
    label.appendChild(cb);
    label.appendChild(document.createTextNode(" " + id));
    box.appendChild(label);
  }
  $("#letter-grounds-picker").hidden = ids.length === 0;
}

// --- rules library ---
function renderRule(r) {
  const box = $("#rule-result");
  box.textContent = "";
  box.hidden = false;
  const h = document.createElement("h3");
  h.textContent = r.title;
  const p = document.createElement("p");
  p.textContent = r.text;
  const a = document.createElement("a");
  a.href = r.sourceUrl;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  a.textContent = `Source (captured ${r.captured}): ${r.sourceUrl}`;
  const note = document.createElement("p");
  note.className = "hint";
  note.textContent = r.sourceNote || "";
  box.append(h, p, a, note);
}

// --- wiring ---
function showError(sel, message) {
  const el = $(sel);
  el.textContent = message;
  el.hidden = false;
}

function hideError(sel) {
  $(sel).hidden = true;
}

function boot() {
  // restore private reference details
  const saved = loadPrivate();
  $("#p-reg").value = saved.reg || "";
  $("#p-pcn").value = saved.pcnNumber || "";
  $("#p-location").value = saved.location || "";
  $("#p-popla").value = saved.poplaCode || "";
  for (const id of ["p-reg", "p-pcn", "p-location", "p-popla"]) {
    $(`#${id}`).addEventListener("input", () => savePrivate(privateValues()));
  }

  for (const radio of document.querySelectorAll('input[name="lane"]')) {
    radio.addEventListener("change", applyLaneVisibility);
  }
  $("#f-paid").addEventListener("change", applyLaneVisibility);
  applyLaneVisibility();

  const state = App.page.getState();
  const topicSel = $("#rule-topic");
  for (const t of state.ruleTopics) {
    const opt = document.createElement("option");
    opt.value = t;
    opt.textContent = t.replaceAll("_", " ");
    topicSel.appendChild(opt);
  }
  topicSel.addEventListener("change", () => {
    hideError("#grounds-error");
    const r = App.page.lookupRule({ topic: topicSel.value });
    if (r.ok) renderRule(r);
  });
  topicSel.dispatchEvent(new Event("change"));

  $("#docket-form").addEventListener("submit", (ev) => {
    ev.preventDefault();
    hideError("#board-error");
    const fields = readForm();
    const saved = App.page.saveDocket(fields);
    if (!saved.ok) return showError("#board-error", `${saved.field}: ${saved.reason}`);
    const result = App.page.calculateDeadlines(fields);
    if (!result.ok) return showError("#board-error", `${result.field}: ${result.reason}`);
    renderBoard(result);
  });

  $("#rank-grounds").addEventListener("click", () => {
    hideError("#grounds-error");
    const r = App.page.rankGroundsFor({ lane: currentLane(), facts: $("#facts").value });
    if (!r.ok) return showError("#grounds-error", `${r.field}: ${r.reason}`);
    renderRanking(r);
    renderGroundPicker();
  });

  $("#draft-letter").addEventListener("click", () => {
    hideError("#letter-error");
    const r = App.page.draftLetter({
      recipient: $("#letter-recipient").value,
      lane: currentLane(),
      addressee: $("#letter-addressee").value,
      factsSummary: $("#letter-summary").value,
      groundIds: currentGroundIds(),
    });
    if (!r.ok) return showError("#letter-error", `${r.field}: ${r.reason}`);
    renderLetter(r.letter);
  });

  $("#copy-letter").addEventListener("click", async () => {
    const text = $("#letter-preview").textContent;
    try {
      await navigator.clipboard.writeText(text);
      $("#copy-letter").textContent = "Copied";
      setTimeout(() => ($("#copy-letter").textContent = "Copy letter text"), 1500);
    } catch (e) {
      // Clipboard can be blocked; select the text so the visitor can copy manually.
      const range = document.createRange();
      range.selectNodeContents($("#letter-preview"));
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
    }
  });

  $("#clear-letter").addEventListener("click", () => {
    App.page.clearLetter();
    $("#letter-result").hidden = true;
  });

  $("#clear-docket").addEventListener("click", () => {
    App.page.clearDocket();
    $("#docket-form").reset();
    $("#letter-summary").value = "";
    $("#facts").value = "";
    $("#grounds-result").hidden = true;
    $("#step-board").hidden = true;
    $("#letter-result").hidden = true;
    applyLaneVisibility();
    savePrivate(privateValues());
  });
}

// Boot only in a browser; Node tests import this file for structure checks.
if (typeof document !== "undefined" && document.querySelector("#docket-form")) {
  boot();
}
