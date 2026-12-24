import { runAgent } from "./agent.js";
import { decideDraft } from "./draft.js";
import type { Notebook } from "./fetch-page-tool.js";
import type { Email } from "./report.js";
import { formatReport, saveReport } from "./save-report.js";
import { settings } from "./settings.js";
import { verifyWeaknesses } from "./verify.js";

export type AuditResult = {
  path: string;
  confirmed: number;
  rejected: number;
  emails: string[];
  /** Present only if the email passed all checks. */
  draft?: Email;
};

export async function auditSite(siteUrl: string): Promise<AuditResult> {
  const notebook: Notebook = { pages: new Map(), emails: new Map() };

  const report = await runAgent(siteUrl, notebook);
  const verified = verifyWeaknesses(report.weaknesses, notebook.pages);
  const decision = decideDraft(report, verified, settings.demoUrl);
  const content = formatReport(
    siteUrl,
    report,
    verified,
    notebook.emails,
    decision,
  );
  const path = await saveReport(siteUrl, content);

  return {
    path,
    confirmed: verified.confirmed.length,
    rejected: verified.rejected.length,
    emails: [...notebook.emails.keys()],
    draft: decision.ok ? decision.draft : undefined,
  };
}
