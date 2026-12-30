# Parking Ticket Desk

A browser-native UK parking-ticket deadline and appeal-letter desk: enter your ticket
facts, see every dated deadline, pick the grounds of appeal that fit your case, and get
a drafted letter you send yourself. Deterministic rules engine, zero key required;
bring your own key only if you want the assistant's free-text explanations.

**This is general information, not legal advice.** Every rule quoted in the desk was
captured from an official source (listed below) on a recorded date. Rules change and
deadlines are strict: check the live source before you rely on any date. The desk
covers England and Wales only. Scotland and Northern Ireland have different systems.

## Use it

Open `index.html` on the deployed site. The page works with no key and no account:

1. Pick your lane: council PCN (including London and TfL) or private land
   (BPA-member operators appeal to POPLA, IPC-member operators to the IAS).
2. Enter when the PCN was issued or served (and when the authority rejected your
   challenge, if it did). The deadline board updates with dated milestones.
3. Tick what happened in your case. The grounds checker ranks the statutory grounds
   that fit.
4. Draft the letter for your stage. Optional reference details (registration, PCN
   number, location) stay in your browser and appear only in your local letter view;
   the assistant never sees them.
5. The desk files nothing, sends nothing and pays nothing. You stay the sender.

## Privacy

- The registration, PCN number and location fields never leave your browser. They are
  held by the page, shown in letters as placeholders, and excluded from desk state
  (enforced by tests and re-checked on the conformance lab).
- No analytics, no cookies, no account.
- The assistant needs no key. If you enable BYOK, your key goes from your browser
  direct to the router you name; it is not stored by the site.

## For agent developers

This site is an agentified website:

- Discovery: `/.well-known/nsdeploy.json` and `/.well-known/nsdeploy-agent.json`.
- Network: `parking_ticket_desk.network.json` (Neuro SAN data model, front agent
  `parking_desk_assistant`), manifest at `agent-manifest.json`.
- Shared action bridge: `bridge/action-bridge.html` exposes exactly two read-only
  actions to other agent sites, with `callerOrigins: ["*"]`:
  - `get_desk_capabilities` - what the desk covers and refuses,
  - `lookup_rule` - one sourced rule by topic (text, source URL, capture date).
  Write-class actions stay local to the visitor's session by design.
- Conformance lab: `lab.html` re-verifies the published surfaces in the browser -
  manifest and discovery files, network JSON, the bridge module and its results,
  state privacy, BYOK configuration, and every vendored runtime file against the
  recorded SHA-256 build manifest (`runtime-manifest.json`).

## Rules sources

The desk's rules and every letter reference the captured source. Key pages:

- Challenging a council penalty: https://www.gov.uk/parking-tickets/challenging-a-ticket
- Appeal a PCN to the tribunal: https://www.gov.uk/appeal-against-a-penalty-charge-notice
- Traffic Penalty Tribunal process: https://www.tpt.gov.uk/parking-pcn-and-appeal-process
- TPT grounds of appeal: https://www.tpt.gov.uk/parking-grounds-of-appeal
- TPT charge certificates: https://www.tpt.gov.uk/charge-certificates
- POPLA (BPA operators): https://www.popla.co.uk/
- IAS (IPC operators): https://www.theias.org/before-you-appeal
- BPA and IPC approved operator scheme rules: BPA-IPC joint code v1.1 (13 April 2026)
- Government private parking code (laid 20 October 2026): https://www.gov.uk/government/collections/private-parking-code-of-practice

Capture dates for each quoted rule live in `rules.js` (`SOURCES`) and are summarised
in `RULES_SOURCES.md`.

## Runtime notice

The `runtime/` folder is the unmodified reference runtime vendored from the
agentic-web skill (upstream Apache-2.0, github.com/cognizant-ai-labs/agentic-web,
vendored at upstream commit c1083748806d7c1d84fea06e85142630c39f73cb of 2026-12-28).
Its integrity after deployment is verified by the conformance lab against
`runtime-manifest.json`. Everything outside `runtime/` is original code for this
desk, licensed MIT.

## License

MIT - see `LICENSE`.
