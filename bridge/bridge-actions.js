// Shared action bridge for other agentified sites.
//
// bridge/action-bridge.html loads this module through bridge/agent-manifest.json
// ("actions.module"). It exposes exactly two read-only, public-data actions to peer
// agent sites: get_desk_capabilities and lookup_rule. Both execute the SAME code the
// site's own assistant and page buttons use (imported from ../site-actions.js), so a
// peer agent can never see a different desk than the visitor does.
//
// Policy per action: effect "read" (no confirmation window needed), availability
// "bridge" (runs inside the hidden bridge frame), callerOrigins ["*"] (any agentified
// site may call). Write-class actions (calculate_deadlines on the visitor's docket,
// rank_grounds, save_docket, draft_letter) stay local-only on purpose: they belong to
// the visitor's own session, not to a remote caller.
//
// Privacy: the desk's private reference fields (reg, pcnNumber, location) never leave
// ../desk.js, and these two actions return only public desk metadata and sourced rules.
// Nothing here files, sends, pays or mutates anything.
import { SiteActionsClass } from "../site-actions.js";

const SHARED = ["get_desk_capabilities", "lookup_rule"];
const BRIDGE_POLICY = { availability: "bridge", callerOrigins: ["*"] };

export function registerActions(actions) {
  const all = [];
  const collect = { register: (definition) => all.push(definition) };
  SiteActionsClass.registerActions(collect);
  const shared = all.filter((d) => SHARED.includes(d.name));
  if (shared.length !== SHARED.length) {
    throw new Error("Bridge share list does not match the desk's read actions.");
  }
  for (const definition of shared) {
    actions.register({ ...definition, ...BRIDGE_POLICY });
  }
}
