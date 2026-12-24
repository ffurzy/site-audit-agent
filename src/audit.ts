import { runAgent } from "./agent.js";
import type { Notebook } from "./fetch-page-tool.js";
import { formatReport, saveReport } from "./save-report.js";
import { verifyWeaknesses } from "./verify.js";

export type AuditResult = {
  path: string;
  confirmed: number;
  rejected: number;
  emails: string[];
};

export async function auditSite(siteUrl: string): Promise<AuditResult> {
  const notebook: Notebook = { pages: new Map(), emails: new Map() };

  const report = await runAgent(siteUrl, notebook);
  const verified = verifyWeaknesses(report.weaknesses, notebook.pages);
  const content = formatReport(siteUrl, report, verified, notebook.emails);
  const path = await saveReport(siteUrl, content);

  return {
    path,
    confirmed: verified.confirmed.length,
    rejected: verified.rejected.length,
    emails: [...notebook.emails.keys()],
  };
}
