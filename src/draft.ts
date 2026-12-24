import type { Email, Report } from "./report.js";
import type { VerifiedWeaknesses } from "./verify.js";

export type DraftDecision =
  { ok: true; draft: Email } | { ok: false; reason: string };

/** Keeps the agent's email only if the code can stand behind it. */
export function decideDraft(
  report: Report,
  { confirmed, rejected }: VerifiedWeaknesses,
  demoUrl: string,
): DraftDecision {
  if (!report.email) {
    return { ok: false, reason: "the agent wrote no email" };
  }
  if (rejected.length > 0) {
    return { ok: false, reason: "some quotes were not found on the pages" };
  }
  if (!confirmed.some((weakness) => weakness.kind === "stated")) {
    return {
      ok: false,
      reason: "no weakness is proven by the website's own words",
    };
  }
  // The model may drop the final slash, and that is still the same link.
  if (demoUrl && !report.email.body.includes(demoUrl.replace(/\/$/, ""))) {
    return { ok: false, reason: "the email does not contain the demo link" };
  }
  return { ok: true, draft: report.email };
}
