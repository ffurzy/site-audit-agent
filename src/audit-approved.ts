import { auditSite } from "./audit.js";
import { loadSites, mergeEmails, updateSite } from "./sites.js";

const sites = loadSites().filter(
  (site) => site.status === "approved" && !site.report,
);
console.log(`Approved websites without a report: ${sites.length}`);

for (const site of sites) {
  console.log(`\n${site.name}: ${site.url}`);
  try {
    const { path, ...result } = await auditSite(site.url);
    const emails = mergeEmails(site.emails, result.emails);
    updateSite(site.host, { report: path, emails, auditError: undefined });
    console.log(`Report: ${path}, email: ${emails.join(", ") || "not found"}`);
  } catch (error) {
    const auditError = error instanceof Error ? error.message : String(error);
    updateSite(site.host, { auditError });
    console.log(`Audit failed: ${auditError}`);
  }
}
