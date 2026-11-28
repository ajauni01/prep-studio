import type { RoleFamilyId } from "./role-families";

export const rolePracticeSamples: Record<RoleFamilyId, { prompt: string; checks: [string, string, string] }> = {
  software: {
    prompt: "A customer says submitting a form twice creates duplicate records. How would you reproduce the bug, stop duplicates and verify your fix?",
    checks: ["Reproduce concurrent submissions and trace the writes.", "Enforce uniqueness or idempotency at the database boundary.", "Test retries, parallel requests and normal submissions."],
  },
  gis: {
    prompt: "Two map layers should cover the same area, but their features appear several hundred meters apart. How would you diagnose the mismatch?",
    checks: ["Check the source coordinate reference systems, datums and units.", "Distinguish defining a missing projection from reprojecting coordinates.", "Validate the result against known control points before publishing."],
  },
  devops: {
    prompt: "Error rates spike ten minutes after a deployment. How would you decide whether to roll back or keep investigating?",
    checks: ["Compare impact and timing with the deployment and recent changes.", "Set a rollback threshold and verify dependencies before acting.", "Monitor recovery and record the timeline for follow-up."],
  },
  cybersecurity: {
    prompt: "Your monitoring system flags an unusual sign-in to a staff account. What would you check before deciding how to respond?",
    checks: ["Review sign-in time, device, location context and recent account activity.", "Verify with the account owner through a trusted channel and preserve relevant logs.", "Escalate or contain according to policy, then document the evidence and outcome."],
  },
  data: {
    prompt: "A weekly dashboard shows revenue down 20%, but the finance team sees almost no change. How would you investigate the discrepancy?",
    checks: ["Align date ranges, currency, refund treatment and revenue definitions.", "Reconcile source records with each report and check pipeline freshness.", "Quantify the difference and explain which number should drive the decision."],
  },
  it: {
    prompt: "One employee suddenly cannot reach a shared drive that their teammates can open. Walk through your first three checks.",
    checks: ["Confirm whether the issue follows the user, device or network.", "Check the account, group membership and recorded permission changes.", "Resolve with the minimum access needed and verify with the employee."],
  },
  product: {
    prompt: "Two teams each say their request must go into the next release. How would you recommend which to prioritize?",
    checks: ["Gather comparable evidence about users, impact and deadlines.", "Compare effort, dependencies and the consequences of delaying each request.", "Explain the decision criteria and agree on what would change the priority."],
  },
  custom: {
    prompt: "Tell me about a time a plan changed unexpectedly. How did you decide what to do, and what happened as a result?",
    checks: ["Set the scene and explain your responsibility.", "Describe your action, the alternatives and the reason for your choice.", "Give a concrete outcome and explain what you learned."],
  },
};
