import { test } from "node:test";
import assert from "node:assert/strict";
import {
  addDays, addMonths, daysBetween, councilBoard, privateBoard, rankGrounds,
  COUNCIL, PRIVATE, GROUNDS, SOURCES, TOWED_GROUNDS,
} from "../site/rules.js";

test("addDays is calendar-exact across month boundaries", () => {
  assert.equal(addDays("2026-01-28", 14), "2026-02-11");
  assert.equal(addDays("2026-12-18", 21), "2027-01-08");
  assert.equal(addDays("2028-02-24", 5), "2028-02-29"); // leap year
});

test("addMonths clamps to end of month", () => {
  assert.equal(addMonths("2026-01-31", 1), "2026-02-28");
  assert.equal(addMonths("2026-03-15", 12), "2027-03-15");
});

test("daysBetween counts calendar days", () => {
  assert.equal(daysBetween("2026-12-01", "2026-12-29"), 28);
  assert.equal(daysBetween("2026-12-29", "2026-12-01"), -28);
});

test("council board: 14-day discount for a hand-delivered PCN", () => {
  const b = councilBoard({ pcnIssued: "2026-12-01" });
  const disc = b.milestones.find((m) => m.key === "discount_expiry");
  assert.equal(disc.dueDate, "2026-12-15");
  const chal = b.milestones.find((m) => m.key === "challenge_window");
  assert.equal(chal.dueDate, "2026-12-29");
});

test("council board: 21-day discount for a postal PCN", () => {
  const b = councilBoard({ pcnIssued: "2026-12-01", pcnPostal: true });
  const disc = b.milestones.find((m) => m.key === "discount_expiry");
  assert.equal(disc.dueDate, "2026-12-22");
});

test("council board: NoR opens a 28-day appeal window", () => {
  const b = councilBoard({ pcnIssued: "2026-11-01", challengedOn: "2026-11-05",
    norReceivedOn: "2026-12-10" });
  const ap = b.milestones.find((m) => m.key === "appeal_deadline");
  assert.equal(ap.dueDate, "2027-01-07");
});

test("council board: representations get up to 56 days for a response", () => {
  const b = councilBoard({ pcnIssued: "2026-11-01", representationsMadeOn: "2026-12-01" });
  const resp = b.milestones.find((m) => m.key === "authority_response_by");
  assert.equal(resp.dueDate, "2027-01-26");
});

test("council board: dismissed appeal adds charge-certificate milestones", () => {
  const b = councilBoard({ pcnIssued: "2026-11-01", norReceivedOn: "2026-11-20",
    appealMadeOn: "2026-12-01", appealOutcome: "dismissed" });
  const cc = b.milestones.find((m) => m.key === "cc_after_loss");
  assert.equal(cc.dueDate, "2026-12-29");
  assert.equal(COUNCIL.ccUplift, 0.5);
  assert.equal(COUNCIL.ccPayDays, 14);
  assert.equal(COUNCIL.debtRegistrationFeePence, 800);
  assert.equal(COUNCIL.witnessStatementDays, 21);
});

test("private board BPA: operator appeal within 28 days, POPLA within 28 of NoR", () => {
  const b = privateBoard({ association: "bpa", pcnIssued: "2026-12-01",
    operatorRejectionOn: "2026-12-15" });
  const op = b.milestones.find((m) => m.key === "operator_appeal_by");
  assert.equal(op.dueDate, "2026-12-29");
  const popla = b.milestones.find((m) => m.key === "popla_deadline");
  assert.equal(popla.dueDate, "2027-01-12");
  assert.equal(PRIVATE.poplaDaysFromNoR, 28);
  assert.equal(PRIVATE.poplaPayAfterLossDays, 28);
});

test("private board IPC: IAS standard 28 days from rejection", () => {
  const b = privateBoard({ association: "ipc", pcnIssued: "2026-12-01",
    operatorRejectionOn: "2026-12-15" });
  const ias = b.milestones.find((m) => m.key === "ias_standard_deadline");
  assert.equal(ias.dueDate, "2027-01-12");
  const nonStd = b.milestones.find((m) => m.key === "ias_nonstandard_deadline");
  assert.equal(nonStd.dueDate, "2027-12-01");
});

test("private board: a paid charge closes the appeal route", () => {
  const b = privateBoard({ association: "bpa", pcnIssued: "2026-12-01", paidAlready: true });
  assert.equal(b.milestones.length, 1);
  assert.equal(b.milestones[0].key, "paid_no_appeal");
});

test("rankGrounds ranks matching grounds first and stays deterministic", () => {
  const facts = "I had a valid permit displayed on the dashboard and I have my bank record showing I already paid";
  const a = rankGrounds(facts);
  const b = rankGrounds(facts);
  assert.deepEqual(a, b); // deterministic
  assert.equal(a[0].id, "already-paid"); // two keyword hits outrank one
  assert.equal(a[0].score, 2);
  const contra = a.find((g) => g.id === "contravention-did-not-occur");
  assert.equal(contra.score, 1);
  assert.ok(a[0].score >= a[1].score);
});

test("rankGrounds puts a lone matching ground first", () => {
  const r = rankGrounds("the traffic regulation order for this bay was quashed on appeal");
  assert.equal(r[0].id, "tro-invalid");
  assert.ok(r[0].score > 0);
  assert.ok(r.slice(1).every((g) => g.score < r[0].score));
});

test("rankGrounds with no matching keywords returns all grounds with zero scores", () => {
  const r = rankGrounds("something entirely unrelated like weather in leeds");
  assert.equal(r.length, GROUNDS.length);
  assert.ok(r.every((g) => g.score === 0));
});

test("every engine constant carries a source entry", () => {
  for (const key of ["discount", "challengeWindow", "norAppeal", "authorityResponse",
    "chargeCertificate", "popla", "poplaOutcome", "ias"]) {
    assert.ok(SOURCES[key] && SOURCES[key].url && SOURCES[key].captured, `source missing: ${key}`);
  }
  for (const g of GROUNDS) {
    assert.ok(g.label && g.note, `ground incomplete: ${g.id}`);
  }
  assert.equal(TOWED_GROUNDS.length, 8);
});
