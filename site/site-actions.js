// Registers the Parking Ticket Desk's operations with the agent runtime.
// agent-manifest.json loads this module through "actions.module". Only the names in
// "actions.agentTools" become model tools, called website_<name>.
//
// Every action wraps the desk page object (desk.js), so the assistant and the page's
// own buttons share one set of rules. Operations return {ok: false, reason, field}
// when they refuse input, before changing anything, and throw only on unexpected
// failures (a throw is reported as "unknown"). The desk has no irreversible action:
// nothing here files, sends or pays anything; letters and dockets are page-local
// drafts the visitor can clear at any time.
import { App } from "./desk.js";

const LANES = ["council", "private_bpa", "private_ipc"];

class SiteActions {
  static registerActions(actions) {
    actions.register(SiteActions.getCapabilitiesAction());
    actions.register(SiteActions.calculateDeadlinesAction());
    actions.register(SiteActions.lookupRuleAction());
    actions.register(SiteActions.rankGroundsAction());
    actions.register(SiteActions.saveDocketAction());
    actions.register(SiteActions.draftLetterAction());
  }

  static getCapabilitiesAction() {
    return {
      name: "get_desk_capabilities",
      description: "Read what this desk can and cannot do, the lanes it covers, the rule topics available, the letter recipients, and today's date with rules capture dates. Call it first when the lane or the visitor's stage is unclear, and again in each turn that needs today's date: results from earlier turns are not kept.",
      effect: "read",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: SiteActions.getCapabilities,
    };
  }

  static getCapabilities() {
    const s = App.page.getState();
    return {
      ok: true,
      today: s.today,
      covers: "England and Wales parking penalties: council PCNs (including London and TfL with the same windows) and private-land Parking Charge Notices under BPA (POPLA) or IPC (IAS) operators.",
      lanes: s.lanes,
      laneMeaning: {
        council: "Council, TfL or London authority Penalty Charge Notice",
        private_bpa: "Private land, operator is a British Parking Association member: appeals go through POPLA",
        private_ipc: "Private land, operator is an International Parking Community member: appeals go through the IAS",
      },
      letterRecipients: s.recipients,
      ruleTopics: s.ruleTopics,
      groundIds: s.groundIds,
      rulesCaptured: s.rulesVersion,
      cannotDo: [
        "file, submit or send any appeal, representation or payment",
        "access council, TfL, POPLA, IAS or tribunal systems",
        "review photos, CCTV or other evidence files",
        "cover Scotland or Northern Ireland (different systems entirely)",
        "predict how an authority, operator or adjudicator will decide",
        "give legal advice: it drafts sourced, general information and starting-point letters",
      ],
      privacyNote: "The registration, PCN number and location typed into the page's docket form never reach the assistant's model; the desk's letter drafts show placeholders that the page fills in.",
    };
  }

  static calculateDeadlinesAction() {
    return {
      name: "calculate_deadlines",
      description: "Compute the dated deadline board for one ticket from real dates the visitor gave. Ask for any missing date first, then call it with every date the visitor mentioned in one call. Returns dated milestones with their source pages. Never quote a deadline that this tool did not return. It changes nothing: call it again in any later turn that needs it.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["lane", "pcnIssued"],
        properties: {
          lane: { type: "string", enum: LANES, description: "council, private_bpa (BPA member, POPLA) or private_ipc (IPC member, IAS). Ask the visitor or check the notice when unclear." },
          pcnIssued: { type: "string", format: "date", description: "The date the PCN was issued or served, as yyyy-mm-dd. Ask the visitor if unknown." },
          pcnPostal: { type: "boolean", description: "Council lane only: true when the PCN was served by post (21-day discount period instead of 14)." },
          challengedOn: { type: "string", format: "date", description: "Council lane: the date the visitor made an informal challenge, if they did." },
          representationsMadeOn: { type: "string", format: "date", description: "Council lane: the date formal representations were made after a Notice to Owner, if they were." },
          norReceivedOn: { type: "string", format: "date", description: "Council lane: the date the Notice of Rejection was received, if it was." },
          appealMadeOn: { type: "string", format: "date", description: "Council lane: the date the tribunal appeal was filed, if it was." },
          appealOutcome: { type: "string", enum: ["pending", "allowed", "dismissed"], description: "Council lane: state of the tribunal appeal. Only pass dismissed once the visitor says the appeal was lost." },
          operatorAppealedOn: { type: "string", format: "date", description: "Private lane: the date the visitor appealed to the operator, if they did." },
          operatorRejectionOn: { type: "string", format: "date", description: "Private lane: the date the operator rejected the visitor's appeal, if it did." },
          paidAlready: { type: "boolean", description: "Private lane: true when the charge has already been paid (paid charges cannot be appealed)." },
        },
      },
      execute: SiteActions.calculateDeadlines,
    };
  }

  static calculateDeadlines(args) {
    return App.page.calculateDeadlines(args);
  }

  static lookupRuleAction() {
    return {
      name: "lookup_rule",
      description: "Return one sourced rule (text, source page and capture date) by topic. Use it whenever a question is about a rule rather than this visitor's dates: the text is quoted from the captured source, so quote it and give the source URL rather than rephrasing from memory. Call it in the same turn as calculate_deadlines when both are needed: results from earlier turns are not kept.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["topic"],
        properties: {
          topic: {
            type: "string",
            enum: App.page.getState().ruleTopics,
            description: "Which rule to return, for example discount_window, popla_window, ias_standard, charge_certificate, grounds_council, code_layers.",
          },
        },
      },
      execute: SiteActions.lookupRule,
    };
  }

  static lookupRule(args) {
    return App.page.lookupRule(args);
  }

  static rankGroundsAction() {
    return {
      name: "rank_grounds",
      description: "Council lane: rank the statutory grounds of appeal against the visitor's own description of what happened, with the matched phrases and each ground's note. Private lane: returns the code-based starting points instead (there is no statutory list there). Pass the visitor's own words where possible; say plainly that a zero score means no keyword matched, not that no ground exists.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["lane", "facts"],
        properties: {
          lane: { type: "string", enum: LANES, description: "Which lane the ticket is in." },
          facts: { type: "string", minLength: 10, maxLength: 2000, description: "What the visitor says happened, in their own words. Do not invent details." },
        },
      },
      execute: SiteActions.rankGroundsFor,
    };
  }

  static rankGroundsFor(args) {
    return App.page.rankGroundsFor(args);
  }

  static saveDocketAction() {
    return {
      name: "save_docket",
      description: "Call only when the visitor asks to save the case details, or asks you to note their details. Stores the case facts on the page (browser-local, private to the visitor) so the deadline board and letter keep them. Registration, PCN number and location are never stored from chat: they live in the page's docket form only. Returns the saved docket without any private fields.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          lane: { type: "string", enum: LANES, description: "Which lane the ticket is in." },
          pcnPostal: { type: "boolean", description: "Council lane: served by post." },
          paidAlready: { type: "boolean", description: "Private lane: charge already paid." },
          appealOutcome: { type: "string", enum: ["pending", "allowed", "dismissed"], description: "Council lane: tribunal appeal state." },
          pcnIssued: { type: "string", format: "date", description: "yyyy-mm-dd the PCN was issued or served." },
          challengedOn: { type: "string", format: "date", description: "yyyy-mm-dd the informal challenge was made." },
          representationsMadeOn: { type: "string", format: "date", description: "yyyy-mm-dd formal representations were made." },
          norReceivedOn: { type: "string", format: "date", description: "yyyy-mm-dd the Notice of Rejection arrived." },
          appealMadeOn: { type: "string", format: "date", description: "yyyy-mm-dd the tribunal appeal was filed." },
          operatorAppealedOn: { type: "string", format: "date", description: "yyyy-mm-dd the operator appeal was made." },
          operatorRejectionOn: { type: "string", format: "date", description: "yyyy-mm-dd the operator rejected the appeal." },
        },
      },
      execute: SiteActions.saveDocket,
    };
  }

  static saveDocket(args) {
    return App.page.saveDocket(args);
  }

  static draftLetterAction() {
    return {
      name: "draft_letter",
      description: "Fill the letter panel with a draft appeal or representations letter: council_representations, tribunal_appeal (after a Notice of Rejection), operator_appeal, popla_appeal or ias_appeal. Call website_rank_grounds first for a council letter so the ground ids come from the ranking. The draft keeps registration, PCN number and location as placeholders the page fills in from the docket form, so never ask the visitor to type them into chat. It is a starting-point draft for the visitor to edit and send themselves; the desk never sends anything.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["recipient", "lane", "addressee", "factsSummary"],
        properties: {
          recipient: { type: "string", enum: ["council_representations", "tribunal_appeal", "operator_appeal", "popla_appeal", "ias_appeal"], description: "Which letter to draft." },
          lane: { type: "string", enum: LANES, description: "The ticket's lane; council letters need the council lane, POPLA needs private_bpa, IAS needs private_ipc, operator_appeal accepts any private lane." },
          addressee: { type: "string", minLength: 2, maxLength: 120, description: "Who the letter is to: the authority, the operator, POPLA or the IAS, as the visitor's notice names them." },
          factsSummary: { type: "string", minLength: 10, maxLength: 2000, description: "The visitor's grounds and account in their own words, worked into short letter prose. Keep to facts the visitor gave." },
          groundIds: { type: "array", items: { type: "string" }, maxItems: 9, description: "Council letters: ground ids from website_rank_grounds, required at least one. Private letters: leave empty." },
        },
      },
      execute: SiteActions.draftLetter,
    };
  }

  static draftLetter(args) {
    return App.page.draftLetter(args);
  }
}

export const registerActions = SiteActions.registerActions;
// Re-exported for the shared action bridge (bridge/bridge-actions.js), which wraps the
// same read-only actions with bridge availability and open callerOrigins. One source of
// truth for action behaviour: the site's own buttons, the site assistant and peer agent
// bridges all execute the identical code paths above.
export const SiteActionsClass = SiteActions;
