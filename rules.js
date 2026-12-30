// UK parking-ticket deadline engine. Pure, deterministic, no clock access.
// Every constant cites a source in ../RULES_SOURCES.md (section refs inline).
// Dates are ISO yyyy-mm-dd strings; all arithmetic is calendar-day exact.

export const SOURCES = {
  discount: {
    url: "https://www.gov.uk/parking-tickets/challenging-a-ticket",
    captured: "2026-12-28",
    note: "50% discount holds while a challenge is open; pay the discounted rate within 14 days (21 for postal PCNs per TPT wording).",
  },
  challengeWindow: {
    url: "https://tpt.gov.uk/parking-pcn-and-appeal-process/",
    captured: "2026-12-28",
    note: "Informal challenge as soon as possible and within 28 days; the discount hold applies from the challenge date.",
  },
  norAppeal: {
    url: "https://www.gov.uk/appeal-against-a-penalty-charge-notice",
    captured: "2026-12-28",
    note: "After a Notice of Rejection you have 28 days to pay or appeal to the tribunal.",
  },
  authorityResponse: {
    url: "https://tpt.gov.uk/parking-pcn-and-appeal-process/",
    captured: "2026-12-28",
    note: "The authority may take up to 56 days to respond to representations after a Notice to Owner.",
  },
  chargeCertificate: {
    url: "https://www.tpt.gov.uk/charge-certificates-and-orders-for-recovery/",
    captured: "2026-12-29",
    note: "28 days after an unactioned NtO / NoR / lost-appeal decision the authority may issue a charge certificate increasing the penalty by 50%; 14 days to pay; then the debt can be registered with an 8 GBP fee and an Order for Recovery; 21 days to file a witness statement on one of four grounds.",
  },
  popla: {
    url: "https://appealform.popla.co.uk/",
    captured: "2026-12-29",
    note: "POPLA must receive the appeal within 28 days from the date of the operator's notice of rejection; the POPLA verification code is only available if you appealed to the operator within 28 days of receiving the PCN.",
  },
  poplaOutcome: {
    url: "https://www.popla.co.uk/",
    captured: "2026-12-29",
    note: "If the appeal is unsuccessful the operator expects payment; delaying beyond 28 days lets the operator add charges or refer the case to debt collection.",
  },
  ias: {
    url: "https://www.theias.org/before-you-appeal",
    captured: "2026-12-29",
    note: "IAS standard appeal: 28 days from the date the operator rejects your appeal, free, enforcement suspended while considered. Non-standard: request via the operator up to 12 months from issue, 15 GBP non-refundable, binding. A paid charge cannot be appealed.",
  },
};

// Council lane constants (England outside London + Wales; London authorities mirror
// the same windows with London Tribunals as the adjudicator - see RULES_SOURCES.md).
export const COUNCIL = {
  lane: "council",
  discountRate: 0.5,
  discountDays: 14,          // discount period for a standard (hand-delivered) PCN
  discountDaysPostal: 21,    // discount period for a postal PCN (TPT wording)
  challengeDays: 28,         // informal challenge window from PCN service
  authorityResponseDays: 56, // max days for the authority to answer representations
  norAppealDays: 28,         // tribunal appeal window from Notice of Rejection
  ccTriggerDays: 28,         // unactioned stage -> charge certificate may issue
  ccUplift: 0.5,             // charge certificate increases the penalty by 50%
  ccPayDays: 14,             // pay the increased amount within 14 days
  debtRegistrationFeePence: 800, // 8 GBP added when the debt is registered
  witnessStatementDays: 21,  // window to file a witness statement at the TEC
};

// Private land lane constants. BPA-member operators appeal via POPLA,
// IPC-member operators via the IAS.
export const PRIVATE = {
  lane: "private",
  operatorAppealDays: 28,        // appeal to the operator within 28 days of the PCN
  poplaDaysFromNoR: 28,          // POPLA window from the operator's notice of rejection
  poplaPayAfterLossDays: 28,     // pay after a lost POPLA appeal before extra charges
  iasStandardDaysFromRejection: 28,
  iasNonStandardMonthsFromIssue: 12,
  iasNonStandardFeePence: 1500,
};

// TPT statutory grounds of appeal (parking, England outside London + Wales),
// worded from https://www.tpt.gov.uk/parking-grounds-of-appeal/ (captured 2026-12-29).
// Keywords drive the deterministic ranking in rankGrounds().
export const GROUNDS = [
  {
    id: "contravention-did-not-occur",
    label: "The contravention did not occur",
    keywords: ["did not happen", "entitled to park", "loading", "unloading",
      "boarding", "alighting", "ticket displayed", "permit displayed", "signage", "sign"],
    note: "Examples the TPT lists: wrong details, events alleged did not happen, vehicle entitled to park, loading or unloading, passenger boarding or alighting, valid ticket or permit displayed.",
  },
  {
    id: "not-owner",
    label: "You did not own the vehicle when the alleged contravention occurred",
    keywords: ["sold", "bought", "never the keeper", "leased", "hire purchase", "transferred"],
    note: "The TPT usually requires the name and address of who you bought the vehicle from or sold it to.",
  },
  {
    id: "taken-without-consent",
    label: "The vehicle was taken without the owner's consent",
    keywords: ["stolen", "crime reference", "joy rid", "taken without"],
    note: "Covers stolen vehicles and use without consent; supply a police crime reference number where possible.",
  },
  {
    id: "hire-firm",
    label: "The owner is a vehicle hire firm",
    keywords: ["hire firm", "rental", "hire agreement"],
    note: "Applies to qualifying formal hire agreements where the hirer signed an acceptance of liability.",
  },
  {
    id: "penalty-exceeded",
    label: "The penalty exceeded the amount that applied in the circumstances",
    keywords: ["too much", "exceeded", "wrong amount", "wrong penalty", "overcharged"],
    note: "The authority asked for more than the relevant order allows.",
  },
  {
    id: "procedural-impropriety",
    label: "There has been a procedural impropriety by the authority",
    keywords: ["no response", "late response", "wrong information", "not served", "defective", "missing information"],
    note: "Examples: the PCN or another document did not give required information; the authority did not respond, or responded too late.",
  },
  {
    id: "tro-invalid",
    label: "The relevant Traffic Regulation Order is invalid",
    keywords: ["tro", "traffic regulation order", "invalid order", "order invalid", "bylaw"],
    note: "The TRO must be invalid or illegal, not merely a restriction you disagree with.",
  },
  {
    id: "served-by-post-incorrectly",
    label: "The PCN was served by post, but should not have been",
    keywords: ["served by post", "posted pcn", "could have been fixed", "handed to"],
    note: "Applies where the civil enforcement officer could have served the PCN directly.",
  },
  {
    id: "already-paid",
    label: "The penalty has already been paid",
    keywords: ["already paid", "paid in full", "bank record", "payment made"],
    note: "Provide a copy of your bank payment record to prove the date of payment.",
  },
];

// Separate TPT grounds list for towed-away cases (captured 2026-12-29).
export const TOWED_GROUNDS = [
  "The contravention did not occur",
  "The authority has no power to remove the vehicle",
  "The penalty, vehicle release or storage charge exceeded the amount that applied",
  "There has been a procedural impropriety by the authority",
  "The vehicle was taken without the owner's consent",
  "The authority do not have the right to issue penalties where the vehicle was parked",
  "If the vehicle was removed, no PCN was fixed to the vehicle or handed to the driver",
  "Compelling reasons",
];

// --- date helpers (ISO strings, calendar-exact) -----------------------------

export function parseISO(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) throw new Error(`bad ISO date: ${s}`);
  const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
  const dt = new Date(Date.UTC(y, mo - 1, d));
  // guard against JS Date rollover: 2026-02-30 must be rejected, not shifted
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) {
    throw new Error(`impossible calendar date: ${s}`);
  }
  return dt;
}

export function toISO(d) {
  return d.toISOString().slice(0, 10);
}

export function addDays(iso, n) {
  const d = parseISO(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return toISO(d);
}

export function addMonths(iso, n) {
  const d = parseISO(iso);
  const day = d.getUTCDate();
  d.setUTCMonth(d.getUTCMonth() + n);
  if (d.getUTCDate() < day) d.setUTCDate(0); // clamp to end of month
  return toISO(d);
}

export function daysBetween(a, b) {
  return Math.round((parseISO(b) - parseISO(a)) / 86400000);
}

function mk(key, label, due, source, note) {
  return { key, label, dueDate: due, source, note };
}

// --- council lane deadline board -------------------------------------------
// inputs: pcnIssued, pcnPostal (bool), challengedOn?, representationsMadeOn?,
//         norReceivedOn?, appealMadeOn?, appealOutcome ("pending"|"allowed"|"dismissed")
export function councilBoard(input) {
  const { pcnIssued, pcnPostal = false, challengedOn = null, representationsMadeOn = null,
    norReceivedOn = null, appealMadeOn = null, appealOutcome = "pending" } = input;
  const discountDays = pcnPostal ? COUNCIL.discountDaysPostal : COUNCIL.discountDays;
  const milestones = [];

  milestones.push(mk("discount_expiry", "Pay the discounted rate by",
    addDays(pcnIssued, discountDays), SOURCES.discount,
    `50% discount period for ${pcnPostal ? "a postal PCN (21 days)" : "a hand-delivered PCN (14 days)"}.`));

  milestones.push(mk("challenge_window", "Challenge the PCN by",
    addDays(pcnIssued, COUNCIL.challengeDays), SOURCES.challengeWindow,
    "Informal challenges should be made as soon as possible and within 28 days."));

  if (challengedOn) {
    milestones.push(mk("discount_hold_start", "Discount held from", challengedOn,
      SOURCES.discount, "The discount holds while an informal challenge is open."));
  }
  if (representationsMadeOn) {
    milestones.push(mk("authority_response_by", "Authority response expected by",
      addDays(representationsMadeOn, COUNCIL.authorityResponseDays), SOURCES.authorityResponse,
      "The authority may take up to 56 days to respond to representations."));
  }
  if (norReceivedOn) {
    milestones.push(mk("appeal_deadline", "Appeal to the tribunal or pay by",
      addDays(norReceivedOn, COUNCIL.norAppealDays), SOURCES.norAppeal,
      "28 days from the Notice of Rejection to pay or appeal."));
  }
  if (appealOutcome === "dismissed") {
    if (appealMadeOn) {
      milestones.push(mk("cc_after_loss", "Charge certificate may issue from",
        addDays(appealMadeOn, COUNCIL.ccTriggerDays), SOURCES.chargeCertificate,
        "28 days after a lost-appeal decision with no payment."));
    }
    milestones.push(mk("cc_uplift", "Charge certificate increases the penalty by",
      COUNCIL.ccUplift, SOURCES.chargeCertificate, "Penalty owed increases by 50%."));
    milestones.push(mk("cc_pay_deadline", "Pay the increased amount within",
      `${COUNCIL.ccPayDays} days of the charge certificate`, SOURCES.chargeCertificate,
      "14 days after receiving the charge certificate."));
    milestones.push(mk("debt_registration", "Debt registration fee if unpaid",
      COUNCIL.debtRegistrationFeePence, SOURCES.chargeCertificate,
      "After 14 days the authority can register the debt; an 8 GBP fee is added."));
    milestones.push(mk("witness_statement_window", "Witness statement window",
      `${COUNCIL.witnessStatementDays} days`, SOURCES.chargeCertificate,
      "21 days to file a witness statement at the Traffic Enforcement Centre on one of four grounds."));
  } else if (!challengedOn && !norReceivedOn) {
    milestones.push(mk("cc_after_noto", "Charge certificate risk after",
      `${COUNCIL.ccTriggerDays} days past the next enforcement stage`, SOURCES.chargeCertificate,
      "28 days after an unactioned NtO or postal PCN the authority may issue a charge certificate."));
  }
  return { lane: "council", milestones };
}

// --- private lane deadline board -------------------------------------------
// association: "bpa" (POPLA) or "ipc" (IAS)
export function privateBoard(input) {
  const { association, pcnIssued, operatorRejectionOn = null, paidAlready = false,
    operatorAppealedOn = null } = input;
  const milestones = [];

  if (paidAlready) {
    milestones.push(mk("paid_no_appeal", "No appeal available",
      "n/a", SOURCES.ias, "Once a parking charge has been paid it cannot be appealed (IAS rule; POPLA mirrors this in practice - the operator may still reconsider as goodwill)."));
    return { lane: "private", association, milestones };
  }

  milestones.push(mk("operator_appeal_by", "Appeal to the operator by",
    addDays(pcnIssued, PRIVATE.operatorAppealDays), SOURCES.popla,
    "The POPLA code is only issued if you appealed to the operator within 28 days of receiving the PCN; the IAS likewise requires the operator to consider the appeal first."));

  if (operatorAppealedOn) {
    milestones.push(mk("operator_appeal_made", "Operator appeal made on", operatorAppealedOn,
      SOURCES.ias, "Enforcement is suspended while an IAS appeal is considered."));
  }
  if (operatorRejectionOn) {
    if (association === "bpa") {
      milestones.push(mk("popla_deadline", "Appeal to POPLA by",
        addDays(operatorRejectionOn, PRIVATE.poplaDaysFromNoR), SOURCES.popla,
        "POPLA must receive the appeal within 28 days from the date of the operator's notice of rejection."));
      milestones.push(mk("popla_pay_after_loss", "If the POPLA appeal fails, pay within",
        `${PRIVATE.poplaPayAfterLossDays} days`, SOURCES.poplaOutcome,
        "Delaying beyond 28 days lets the operator add charges or refer the case to debt collection."));
    } else {
      milestones.push(mk("ias_standard_deadline", "Standard IAS appeal by",
        addDays(operatorRejectionOn, PRIVATE.iasStandardDaysFromRejection), SOURCES.ias,
        "28 days from the date the operator rejects your appeal; free; enforcement suspended."));
      milestones.push(mk("ias_nonstandard_deadline", "Non-standard IAS appeal request until",
        addMonths(pcnIssued, PRIVATE.iasNonStandardMonthsFromIssue), SOURCES.ias,
        "Up to 12 months from issue, 15 GBP non-refundable, binding, operator must agree."));
    }
  }
  return { lane: "private", association, milestones };
}

// --- deterministic grounds ranking ------------------------------------------
// facts: free-text user description. Lowercase substring matching only; no clock,
// no randomness. Score = number of distinct keyword hits; ties keep list order.
export function rankGrounds(facts) {
  const text = (facts || "").toLowerCase();
  return GROUNDS
    .map((g, idx) => {
      const hits = g.keywords.filter((k) => text.includes(k));
      return { id: g.id, label: g.label, note: g.note, score: hits.length, matched: hits, order: idx };
    })
    .sort((a, b) => (b.score - a.score) || (a.order - b.order))
    .map(({ order, ...rest }) => rest);
}
