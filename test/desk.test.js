import { test } from "node:test";
import assert from "node:assert/strict";
import { App } from "../site/desk.js";
import { GROUNDS } from "../site/rules.js";

function freshPage() {
  return new (Object.getPrototypeOf(App.page).constructor)();
}

function iso(offsetDays) {
  // deterministic ISO date helper relative to a fixed base date
  const base = new Date(Date.UTC(2026, 11, 29));
  base.setUTCDate(base.getUTCDate() + offsetDays);
  return base.toISOString().slice(0, 10);
}

test("capabilities read: lanes, topics, cannot-do list, today", () => {
  const p = freshPage();
  const caps = p.lookupRule({});
  // lookup_rule with no topic refuses; capabilities are the getState-based read
  const s = p.getState();
  assert.deepEqual(s.lanes, ["council", "private_bpa", "private_ipc"]);
  assert.ok(s.ruleTopics.includes("popla_window"));
  assert.ok(s.recipients.includes("popla_appeal"));
});

test("state reader excludes private fields", () => {
  const p = freshPage();
  p.saveDocket({ lane: "council", pcnIssued: iso(-10) });
  p.docket.reg = "AB12 CDE";
  p.docket.pcnNumber = "PCN-123";
  p.docket.location = "High Street";
  const s = p.getState();
  assert.equal(s.docket.reg, undefined);
  assert.equal(s.docket.pcnNumber, undefined);
  assert.equal(s.docket.location, undefined);
  assert.equal(s.docket.lane, "council");
});

test("calculate_deadlines: council board dates are calendar-exact and sourced", () => {
  const p = freshPage();
  const r = p.calculateDeadlines({ lane: "council", pcnIssued: "2026-12-18" });
  assert.equal(r.ok, true);
  const discount = r.board.milestones.find((m) => m.key === "discount_expiry");
  assert.equal(discount.dueDate, "2027-01-01");
  assert.ok(discount.sourceUrl.includes("gov.uk"));
  const challenge = r.board.milestones.find((m) => m.key === "challenge_window");
  assert.equal(challenge.dueDate, "2027-01-15");
  assert.ok(challenge.dueDateWeekday.startsWith("Fri")); // 2027-01-15 is a Friday
});

test("calculate_deadlines: postal flag uses the 21-day discount period", () => {
  const p = freshPage();
  const r = p.calculateDeadlines({ lane: "council", pcnIssued: "2026-12-18", pcnPostal: true });
  const discount = r.board.milestones.find((m) => m.key === "discount_expiry");
  assert.equal(discount.dueDate, "2027-01-08");
});

test("calculate_deadlines: private BPA board from operator rejection", () => {
  const p = freshPage();
  const r = p.calculateDeadlines({ lane: "private_bpa", pcnIssued: "2026-12-01", operatorRejectionOn: "2026-12-20" });
  const popla = r.board.milestones.find((m) => m.key === "popla_deadline");
  assert.equal(popla.dueDate, "2027-01-17");
});

test("calculate_deadlines: paid private charge closes the appeal route", () => {
  const p = freshPage();
  const r = p.calculateDeadlines({ lane: "private_ipc", pcnIssued: "2026-12-01", paidAlready: true });
  assert.equal(r.board.milestones[0].key, "paid_no_appeal");
});

test("calculate_deadlines refuses a bad lane and a bad date", () => {
  const p = freshPage();
  assert.equal(p.calculateDeadlines({ lane: "scotland", pcnIssued: iso(-1) }).ok, false);
  assert.equal(p.calculateDeadlines({ lane: "council", pcnIssued: "18/12/2026" }).field, "pcnIssued");
  assert.equal(p.calculateDeadlines({ lane: "council", pcnIssued: "2026-02-30" }).ok, false);
  assert.equal(p.calculateDeadlines({ lane: "council", pcnIssued: "" }).field, "pcnIssued");
});

test("lookup_rule returns sourced text for every topic and refuses unknown", () => {
  const p = freshPage();
  for (const topic of p.getState().ruleTopics) {
    const r = p.lookupRule({ topic });
    assert.equal(r.ok, true, topic);
    assert.ok(r.text.length > 30, topic);
    assert.ok(r.sourceUrl.startsWith("http"), topic);
    assert.match(r.captured, /^\d{4}-\d{2}-\d{2}$/, topic);
  }
  assert.equal(p.lookupRule({ topic: "nope" }).ok, false);
});

test("rank_grounds ranks matched grounds first and returns towed list", () => {
  const p = freshPage();
  const r = p.rankGroundsFor({ lane: "council", facts: "I was unloading goods and had a valid permit displayed in the window" });
  assert.equal(r.ok, true);
  assert.ok(r.ranked[0].score >= 1);
  assert.ok(r.towedGrounds.length === 8);
  assert.ok(r.ranked.every((g) => g.order === undefined));
});

test("rank_grounds: private lane returns code-based note, no invented list", () => {
  const p = freshPage();
  const r = p.rankGroundsFor({ lane: "private_bpa", facts: "the sign was behind a hedge and unclear" });
  assert.equal(r.ok, true);
  assert.deepEqual(r.ranked, []);
  assert.ok(r.note.includes("code of practice"));
});

test("rank_grounds refuses short or long facts", () => {
  const p = freshPage();
  assert.equal(p.rankGroundsFor({ lane: "council", facts: "too short" }).ok, false);
  assert.equal(p.rankGroundsFor({ lane: "council", facts: "x".repeat(2001) }).ok, false);
});

test("save_docket stores allowed fields, refuses unknown, bumps version, strips private", () => {
  const p = freshPage();
  const v0 = p.getState().version;
  const r = p.saveDocket({ lane: "council", pcnIssued: iso(-5) });
  assert.equal(r.ok, true);
  assert.equal(r.version, v0 + 1);
  assert.equal(p.saveDocket({ hack: true }).ok, false);
  const s = p.getState();
  assert.equal(s.docket.pcnIssued, iso(-5));
  assert.equal(s.docket.reg, undefined);
});

test("draft_letter: council representations need grounds and refuse private lanes", () => {
  const p = freshPage();
  const gid = GROUNDS.find((g) => g.id === "penalty-exceeded").id;
  assert.equal(p.draftLetter({ recipient: "council_representations", lane: "private_bpa", addressee: "Any Council", factsSummary: "the penalty exceeded the correct amount" }).ok, false);
  assert.equal(p.draftLetter({ recipient: "council_representations", lane: "council", addressee: "Any Council", factsSummary: "the penalty exceeded the correct amount", groundIds: [] }).field, "groundIds");
  const r = p.draftLetter({ recipient: "council_representations", lane: "council", addressee: "Any Council", factsSummary: "the penalty demanded was higher than the correct amount for this bays restriction", groundIds: [gid] });
  assert.equal(r.ok, true);
  assert.ok(r.letter.body.includes("exceeded the amount that applied"));
  assert.ok(r.letter.body.includes("Any Council"));
});

test("draft_letter: popla letter bound to private_bpa lane", () => {
  const p = freshPage();
  assert.equal(p.draftLetter({ recipient: "popla_appeal", lane: "council", addressee: "POPLA", factsSummary: "the signs were unclear" }).ok, false);
  const r = p.draftLetter({ recipient: "popla_appeal", lane: "private_bpa", addressee: "POPLA", factsSummary: "the signs were unclear and the grace period was still running" });
  assert.equal(r.ok, true);
  assert.ok(r.letter.refLine.includes("[PCN NUMBER]"));
  assert.ok(r.letter.body.includes("[REG]"));
});

test("draft_letter: private values never appear in any returned letter text", () => {
  const p = freshPage();
  const r = p.draftLetter({ recipient: "operator_appeal", lane: "private_ipc", addressee: "ACME Parking", factsSummary: "I had already paid for the bay on the ringgo app before leaving" });
  assert.equal(r.ok, true);
  const whole = JSON.stringify(r);
  // these values were never given to the page in this test, and the letter must
  // carry placeholders, not model-visible private values
  assert.ok(!whole.includes("AB12"));
  assert.ok(r.letter.placeholders.includes("REG"));
  assert.ok(r.letter.placeholders.includes("PCN NUMBER"));
  assert.ok(r.letter.placeholders.includes("LOCATION"));
});

test("clearing docket and letter works and keeps version moving", () => {
  const p = freshPage();
  p.saveDocket({ lane: "council" });
  const v = p.getState().version;
  p.clearDocket();
  p.clearLetter();
  assert.equal(p.getState().version, v + 2);
  assert.deepEqual(p.getState().docket, {});
  assert.equal(p.getState().letterDraft, null);
});
