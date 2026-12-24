import { auditSite } from "./audit.js";

const siteUrl = process.argv[2];
if (!siteUrl || !URL.canParse(siteUrl)) {
  console.error("Usage: pnpm start https://site.com");
  process.exit(1);
}

const result = await auditSite(siteUrl);

console.log(`Confirmed: ${result.confirmed}, rejected: ${result.rejected}`);
console.log(`Email: ${result.emails.join(", ") || "not found"}`);
console.log(`Email draft: ${result.draft ? "included" : "not included"}`);
console.log(`Report saved: ${result.path}`);
