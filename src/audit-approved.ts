import { auditSite } from "./audit.js";
import { fetchPage } from "./fetch-page.js";
import { loadSites, mergeEmails, updateSite } from "./sites.js";

const sites = loadSites().filter(
  (site) => site.status === "approved" && !site.report,
);
console.log(`Approved websites without a report: ${sites.length}`);

for (const site of sites) {
  console.log(`\n${site.name}: ${site.url}`);

  // A free check first: the agent costs money and cannot read a dead site.
  const page = await fetchPage(site.url);
  if (!page.ok) {
    const auditError = `Website did not open (${page.reason})`;
    updateSite(site.host, { auditError });
    console.log(auditError);
    continue;
  }

  try {
    const { path, draft, ...result } = await auditSite(site.url);
    const emails = mergeEmails(site.emails, result.emails);
    updateSite(site.host, {
      report: path,
      emails,
      draft,
      auditError: undefined,
    });
    console.log(`Report: ${path}`);
    console.log(`Email draft: ${draft ? "ready" : "not included, see report"}`);
  } catch (error) {
    const auditError = error instanceof Error ? error.message : String(error);
    updateSite(site.host, { auditError });
    console.log(`Audit failed: ${auditError}`);
  }
}
