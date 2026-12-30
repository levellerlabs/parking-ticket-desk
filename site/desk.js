// Parking Ticket Desk page object: the one module both the page UI and the agent
// actions call, so they share one set of rules. Deterministic; the only clock use
// is todayISO(). Private docket fields (reg, pcnNumber, location) live here and
// never leave this module through getState(), action results or letter previews:
// the letter shows [REG], [PCN NUMBER] and [LOCATION] placeholders instead, and the
// page fills them in at render time.
import {
  SOURCES, COUNCIL, PRIVATE, GROUNDS, TOWED_GROUNDS,
  parseISO, councilBoard, privateBoard, rankGrounds,
} from "./rules.js";

const PRIVATE_FIELDS = ["reg", "pcnNumber", "location"];
const GROUND_IDS = GROUNDS.map((g) => g.id);
const LANES = ["council", "private_bpa", "private_ipc"];
const TODAY = () => new Date().toISOString().slice(0, 10);

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// Sourced rules library. Each entry quotes the captured source note; nothing here is
// invented. Section refs live in RULES_SOURCES.md.
const RULES_LIBRARY = {
  discount_window: {
    title: "Council PCN: 50% discount period",
    text: `Pay the penalty at 50% within ${COUNCIL.discountDays} days for a hand-delivered PCN, or ${COUNCIL.discountDaysPostal} days for a postal PCN. The discount holds while an informal challenge is open, counted from the challenge date.`,
    source: SOURCES.discount,
  },
  challenge_window: {
    title: "Council PCN: informal challenge window",
    text: `Make an informal challenge as soon as possible and within ${COUNCIL.challengeDays} days of service.`,
    source: SOURCES.challengeWindow,
  },
  representations_response: {
    title: "Council PCN: authority response time after representations",
    text: `After formal representations the authority may take up to ${COUNCIL.authorityResponseDays} days to respond.`,
    source: SOURCES.authorityResponse,
  },
  nor_appeal_window: {
    title: "Council PCN: appeal window after a Notice of Rejection",
    text: `Once the authority rejects your representations you have ${COUNCIL.norAppealDays} days to pay or appeal to the traffic penalty tribunal.`,
    source: SOURCES.norAppeal,
  },
  charge_certificate: {
    title: "Council PCN: charge certificate",
    text: `If a penalty stays unactioned past its stage deadline, the authority may issue a charge certificate after ${COUNCIL.ccTriggerDays} days, increasing the penalty by ${COUNCIL.ccUplift * 100}%. You then have ${COUNCIL.ccPayDays} days to pay the increased amount; after that the authority can register the debt (an ${COUNCIL.debtRegistrationFeePence / 100} GBP fee is added) and request an Order for Recovery.`,
    source: SOURCES.chargeCertificate,
  },
  witness_statement: {
    title: "Council PCN: witness statement at the Traffic Enforcement Centre",
    text: `You have ${COUNCIL.witnessStatementDays} days from the Order for Recovery to file a witness statement at the Traffic Enforcement Centre, but only on one of four limited grounds (the debt process was not followed, the penalty was paid before the order, the authority did not follow the correct process for the contravention, or the vehicle was stolen or sold before).`,
    source: SOURCES.chargeCertificate,
  },
  popla_operator_appeal: {
    title: "Private land: appeal to the operator first",
    text: `Appeal to the operator within ${PRIVATE.operatorAppealDays} days of receiving the PCN. The POPLA verification code is only issued if you appealed to the operator in time.`,
    source: SOURCES.popla,
  },
  popla_window: {
    title: "Private land: POPLA window",
    text: `POPLA must receive the appeal within ${PRIVATE.poplaDaysFromNoR} days from the date of the operator's notice of rejection.`,
    source: SOURCES.popla,
  },
  popla_after_loss: {
    title: "Private land: after a lost POPLA appeal",
    text: `If the POPLA appeal is unsuccessful the operator expects payment; delaying beyond ${PRIVATE.poplaPayAfterLossDays} days lets the operator add charges or refer the case to debt collection.`,
    source: SOURCES.poplaOutcome,
  },
  ias_standard: {
    title: "Private land: IAS standard appeal",
    text: `A standard IAS appeal must be lodged within ${PRIVATE.iasStandardDaysFromRejection} days of the operator rejecting your appeal. It is free and enforcement is suspended while it is considered.`,
    source: SOURCES.ias,
  },
  ias_nonstandard: {
    title: "Private land: IAS non-standard appeal",
    text: `A non-standard IAS appeal can be requested via the operator up to ${PRIVATE.iasNonStandardMonthsFromIssue} months from the charge issue date. It costs ${PRIVATE.iasNonStandardFeePence / 100} GBP, is non-refundable and binding, and the operator must agree to it.`,
    source: SOURCES.ias,
  },
  paid_no_appeal: {
    title: "Private land: paid charges cannot be appealed",
    text: "Once a parking charge has been paid it cannot be appealed to the IAS. POPLA mirrors this in practice; the operator may still reconsider as goodwill.",
    source: SOURCES.ias,
  },
  grounds_council: {
    title: "Council lane: statutory grounds of appeal",
    text: "The traffic penalty tribunal lists the statutory grounds for parking appeals. The desk ranks these grounds from what you tell it; the full word-for-word list is on the TPT grounds page.",
    source: { url: "https://www.tpt.gov.uk/parking-grounds-of-appeal/", captured: "2026-12-29", note: "9 statutory grounds for parking cases; a separate list of 8 grounds covers towed-away cases." },
  },
  grounds_towed: {
    title: "Council lane: grounds for towed-away cases",
    text: "Towed-away cases have their own grounds list, including no power to remove, excessive release or storage charges, and compelling reasons. Compelling reasons is a recommendation-only category: the tribunal cannot overturn on it, but can recommend.",
    source: { url: "https://www.tpt.gov.uk/parking-grounds-of-appeal/", captured: "2026-12-29", note: "8 towed-away grounds captured word-for-word in RULES_SOURCES.md." },
  },
  london_note: {
    title: "London authorities",
    text: "London authorities (including TfL, congestion charge and LEZ) follow the same windows but appeals go to London Tribunals instead of the Traffic Penalty Tribunal. This desk applies the shared windows; always check your notice for the named adjudicator.",
    source: SOURCES.norAppeal,
  },
  code_layers: {
    title: "Private land: the codes that govern",
    text: "Private parking is governed by the BPA and IPC Approved Operator Scheme codes of practice. The joint BPA/IPC code (version 1.1, 13 April 2026) is the operational assessor code today, and the Government Private Parking Code laid on 20 October 2026 is the incoming statutory layer.",
    source: { url: "https://www.gov.uk/government/publications/private-parking-code-of-practice", captured: "2026-12-29", note: "Both layers captured in RULES_SOURCES.md." },
  },
};

const RULE_TOPICS = Object.keys(RULES_LIBRARY);

// Letter skeletons. The body never contains private values: [REG], [PCN NUMBER],
// [LOCATION] are filled by the page at render time from the docket form.
const LETTERS = {
  council_representations: {
    lanes: ["council"],
    subject: "Formal representations against Penalty Charge Notice [PCN NUMBER]",
    intro: `I am making formal representations against the above Penalty Charge Notice issued on [DATE OF PCN] at [LOCATION] (vehicle registration [REG]). I believe the penalty should be cancelled for the reasons set out below.`,
    closing: `I ask you to consider these representations and cancel the penalty charge. If you reject them, please confirm the date of rejection in writing so that any further deadline can be calculated from it. I understand that if the representations are rejected I will have 28 days from that notice to pay or appeal to the traffic penalty tribunal.`,
  },
  tribunal_appeal: {
    lanes: ["council"],
    subject: "Appeal to the Traffic Penalty Tribunal against PCN [PCN NUMBER]",
    intro: `I am appealing to the tribunal against the Notice of Rejection for the above Penalty Charge Notice issued on [DATE OF PCN] at [LOCATION] (vehicle registration [REG]). The authority rejected my representations and this appeal is filed within 28 days of that notice.`,
    closing: `I request that the tribunal allow this appeal and direct the authority to cancel the penalty charge notice. I will supply the Notice of Rejection and the PIN code issued with it.`,
  },
  operator_appeal: {
    lanes: ["private_bpa", "private_ipc"],
    subject: "Informal appeal against Parking Charge Notice [PCN NUMBER]",
    intro: `I am appealing the above Parking Charge Notice issued on [DATE OF PCN] at [LOCATION] (vehicle registration [REG]). I set out my grounds below and ask you to cancel the charge.`,
    closing: `If you reject this appeal, please confirm the date of rejection in writing and provide the independent appeals service verification code, so that any further deadline can be calculated from it.`,
  },
  popla_appeal: {
    lanes: ["private_bpa"],
    subject: "POPLA appeal against PCN [PCN NUMBER] (verification code [POPLA CODE])",
    intro: `I am appealing to POPLA against the operator's rejection of my appeal for the above Parking Charge Notice issued on [DATE OF PCN] at [LOCATION] (vehicle registration [REG]). This appeal is lodged within 28 days of the notice of rejection.`,
    closing: `I ask POPLA to allow the appeal on the grounds above, assessed against the relevant law and the operator's Approved Operator Scheme code of practice.`,
  },
  ias_appeal: {
    lanes: ["private_ipc"],
    subject: "IAS appeal against PCN [PCN NUMBER]",
    intro: `I am appealing to the Independent Appeals Service against the operator's rejection of my appeal for the above Parking Charge Notice issued on [DATE OF PCN] at [LOCATION] (vehicle registration [REG]). This is a standard appeal lodged within 28 days of the notice of rejection.`,
    closing: `I ask the assessor to allow the appeal on the grounds above. I understand enforcement is suspended while this appeal is considered.`,
  },
};

const RECIPIENTS = Object.keys(LETTERS);

function stripPrivate(docket) {
  const out = {};
  for (const [k, v] of Object.entries(docket)) {
    if (!PRIVATE_FIELDS.includes(k)) out[k] = v;
  }
  return out;
}

function withWeekday(iso) {
  try {
    const d = parseISO(iso);
    return `${WEEKDAYS[d.getUTCDay()]}, ${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
  } catch (e) {
    return null;
  }
}

function bad(field, reason) {
  return { ok: false, reason, field };
}

class DeskPage {
  constructor() {
    this.version = 0;
    this.docket = {};
    this.latestBoard = null;
    this.latestRanking = null;
    this.letter = null;
  }

  // Plain-JSON state for the page and the agent read action. Private fields and the
  // raw docket never appear here.
  getState() {
    return {
      today: TODAY(),
      lanes: LANES,
      recipients: RECIPIENTS,
      ruleTopics: RULE_TOPICS,
      groundIds: GROUND_IDS,
      rulesVersion: { council: "2026-12-29 captures", private: "2026-12-29 captures" },
      docket: stripPrivate(this.docket),
      version: this.version,
      latestBoard: this.latestBoard,
      latestRanking: this.latestRanking,
      letterDraft: this.letter ? { recipient: this.letter.recipient, subject: this.letter.subject, preview: this.letter.preview } : null,
    };
  }

  // --- operations (each validates fully, then changes state) ---

  calculateDeadlines(input) {
    const lane = input.lane;
    if (!LANES.includes(lane)) return bad("lane", `lane must be one of ${LANES.join(", ")}`);
    for (const dateField of ["pcnIssued", "challengedOn", "representationsMadeOn", "norReceivedOn", "appealMadeOn", "operatorRejectionOn", "operatorAppealedOn"]) {
      const v = input[dateField];
      if (v === undefined || v === null) continue;
      if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return bad(dateField, "dates must be ISO yyyy-mm-dd strings");
      try { parseISO(v); } catch (e) { return bad(dateField, `not a real calendar date: ${v}`); }
    }
    if (!input.pcnIssued) return bad("pcnIssued", "pcnIssued (the date the PCN was issued or served) is required");
    if (input.appealOutcome !== undefined && !["pending", "allowed", "dismissed"].includes(input.appealOutcome)) {
      return bad("appealOutcome", "appealOutcome must be pending, allowed or dismissed");
    }

    let board;
    if (lane === "council") {
      board = councilBoard({
        pcnIssued: input.pcnIssued,
        pcnPostal: Boolean(input.pcnPostal),
        challengedOn: input.challengedOn || null,
        representationsMadeOn: input.representationsMadeOn || null,
        norReceivedOn: input.norReceivedOn || null,
        appealMadeOn: input.appealMadeOn || null,
        appealOutcome: input.appealOutcome || "pending",
      });
    } else {
      const association = lane === "private_bpa" ? "bpa" : "ipc";
      board = privateBoard({
        association,
        pcnIssued: input.pcnIssued,
        operatorRejectionOn: input.operatorRejectionOn || null,
        paidAlready: Boolean(input.paidAlready),
        operatorAppealedOn: input.operatorAppealedOn || null,
      });
    }

    const milestones = board.milestones.map((m) => ({
      key: m.key,
      label: m.label,
      dueDate: typeof m.dueDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(m.dueDate) ? m.dueDate : m.dueDate,
      dueDateWeekday: withWeekday(m.dueDate),
      note: m.note,
      sourceUrl: m.source.url,
    }));

    this.latestBoard = { lane: board.lane, association: board.association || null, today: TODAY(), milestones };
    this.version += 1;
    return { ok: true, today: TODAY(), board: this.latestBoard, docket: stripPrivate(this.docket) };
  }

  rankGroundsFor(input) {
    const lane = input.lane;
    if (!LANES.includes(lane)) return bad("lane", `lane must be one of ${LANES.join(", ")}`);
    const facts = input.facts;
    if (typeof facts !== "string" || facts.trim().length < 10) return bad("facts", "describe what happened in at least 10 characters");
    if (facts.length > 2000) return bad("facts", "keep the description under 2000 characters");

    if (lane !== "council") {
      // No statutory grounds list for the private lane: grounds come from the
      // operator's code of practice. Point at the sourced rules instead of
      // inventing a list.
      const result = {
        ok: true,
        lane,
        today: TODAY(),
        ranked: [],
        note: "Private-land appeals are assessed against the operator's Approved Operator Scheme code of practice (BPA for POPLA, IPC for IAS), not against a statutory grounds list. Common starting points are: no valid breach of the terms (for example the sign was unclear or missing, or you were still within the grace period), the keeper was not properly notified, the charge exceeds the code maximum, or the amount was already paid. Check the grounds section of the rejection letter and ask website_lookup_rule for the governing codes.",
      };
      this.latestRanking = result;
      this.version += 1;
      return result;
    }

    const ranked = rankGrounds(facts);
    const result = {
      ok: true,
      lane,
      today: TODAY(),
      ranked,
      towedGrounds: TOWED_GROUNDS,
      sourceUrl: "https://www.tpt.gov.uk/parking-grounds-of-appeal/",
      note: "Ranked by keyword match against the TPT statutory grounds; score is the number of matched phrases and ties keep the statutory list order. A zero score means no keyword matched, not that no ground exists: read the full list on the source page.",
    };
    this.latestRanking = result;
    this.version += 1;
    return result;
  }

  lookupRule(input) {
    const topic = input.topic;
    if (!RULE_TOPICS.includes(topic)) return bad("topic", `topic must be one of: ${RULE_TOPICS.join(", ")}`);
    const entry = RULES_LIBRARY[topic];
    return {
      ok: true,
      today: TODAY(),
      topic,
      title: entry.title,
      text: entry.text,
      sourceUrl: entry.source.url,
      captured: entry.source.captured,
      sourceNote: entry.source.note,
    };
  }

  saveDocket(input) {
    const allowed = ["lane", "pcnPostal", "paidAlready", "appealOutcome", "pcnIssued", "challengedOn", "representationsMadeOn", "norReceivedOn", "appealMadeOn", "operatorRejectionOn", "operatorAppealedOn"];
    for (const [k, v] of Object.entries(input)) {
      if (!allowed.includes(k)) return bad(k, `${k} is not a docket field the desk accepts`);
      if (v !== null && typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v)) {
        try { parseISO(v); } catch (e) { return bad(k, `not a real calendar date: ${v}`); }
      }
    }
    if (input.lane !== undefined && !LANES.includes(input.lane)) return bad("lane", `lane must be one of ${LANES.join(", ")}`);
    for (const [k, v] of Object.entries(input)) this.docket[k] = v;
    this.version += 1;
    return { ok: true, version: this.version, docket: stripPrivate(this.docket), today: TODAY() };
  }

  draftLetter(input) {
    const recipient = input.recipient;
    if (!RECIPIENTS.includes(recipient)) return bad("recipient", `recipient must be one of: ${RECIPIENTS.join(", ")}`);
    const spec = LETTERS[recipient];
    const lane = input.lane;
    if (!LANES.includes(lane)) return bad("lane", `lane must be one of ${LANES.join(", ")}`);
    if (!spec.lanes.includes(lane)) return bad("lane", `the ${recipient} letter belongs to the ${spec.lanes.join(" or ")} lane; this desk drafts it only for that lane`);
    const addressee = (input.addressee || "").trim();
    if (addressee.length < 2 || addressee.length > 120) return bad("addressee", "addressee (the authority, operator or appeals service name) is required, between 2 and 120 characters");
    const factsSummary = (input.factsSummary || "").trim();
    if (factsSummary.length < 10) return bad("factsSummary", "describe the grounds in at least 10 characters");
    if (factsSummary.length > 2000) return bad("factsSummary", "keep the grounds summary under 2000 characters");
    let groundIds = input.groundIds || [];
    if (!Array.isArray(groundIds)) return bad("groundIds", "groundIds must be an array of ground ids");
    if (groundIds.length > 9) return bad("groundIds", "choose at most 9 grounds");
    if (spec.lanes[0] === "council" && groundIds.length === 0) return bad("groundIds", "choose at least one ground id for a council letter: get them from website_rank_grounds");
    for (const gid of groundIds) {
      if (!GROUND_IDS.includes(gid)) return bad("groundIds", `unknown ground id: ${gid}`);
    }

    const groundBlocks = groundIds.map((gid) => {
      const g = GROUNDS.find((x) => x.id === gid);
      return `${g.label}. ${g.note}`;
    });

    const bodyParts = [
      spec.intro,
      `To: ${addressee}`,
      "",
      "My grounds:",
      ...groundBlocks.map((b, i) => `${i + 1}. ${b}`),
      factsSummary ? "" : null,
      factsSummary,
    ].filter((x) => x !== null);

    const letter = {
      recipient,
      lane,
      date: TODAY(),
      to: addressee,
      from: "[FULL NAME], [ADDRESS]",
      subject: spec.subject,
      refLine: "Reference: [PCN NUMBER], vehicle [REG]",
      body: bodyParts.join("\n"),
      closing: spec.closing,
      placeholders: ["FULL NAME", "ADDRESS", "REG", "PCN NUMBER", "LOCATION", "DATE OF PCN", "POPLA CODE"],
      privacyNote: "The letter keeps your registration, PCN number and location as placeholders; the page fills them in from the docket form and they are never sent to the assistant's model.",
    };
    this.letter = letter;
    this.version += 1;
    return {
      ok: true,
      letter: { recipient, lane: letter.lane, subject: letter.subject, refLine: letter.refLine, body: letter.body, closing: letter.closing, placeholders: letter.placeholders },
      today: TODAY(),
    };
  }

  clearDocket() {
    this.docket = {};
    this.version += 1;
    return { ok: true, version: this.version };
  }

  clearLetter() {
    this.letter = null;
    this.version += 1;
    return { ok: true, version: this.version };
  }
}

export const App = { page: new DeskPage() };
