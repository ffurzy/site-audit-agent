import { mkdir, writeFile } from "node:fs/promises";
import type { Report } from "./report.js";
import type { VerifiedWeaknesses } from "./verify.js";

export function formatReport(
  siteUrl: string,
  report: Report,
  { confirmed, rejected }: VerifiedWeaknesses,
  emails: Map<string, string>,
): string {
  const lines = [`# Website audit: ${siteUrl}`, ""];

  if (report.problem) lines.push(`**Problem:** ${report.problem}`, "");

  lines.push(`## Weaknesses (${confirmed.length} confirmed)`, "");
  for (const { title, explanation, url, quote, kind } of confirmed) {
    lines.push(
      `### ${title}`,
      "",
      explanation,
      "",
      `- Page: ${url}`,
      `- Quote: "${quote}"`,
    );
    if (kind === "missing") {
      lines.push("- Check manually: not found on the pages the agent opened");
    }
    lines.push("");
  }
  if (rejected.length > 0) {
    lines.push(
      `Removed ${rejected.length}: the quote was not found on the page.`,
      "",
    );
  }

  lines.push("## Contact emails", "");
  if (emails.size === 0) lines.push("Not found on the pages the agent opened.");
  for (const [email, page] of emails) lines.push(`- ${email} (${page})`);

  lines.push("", "## Email", "");
  if (report.email && confirmed.length > 0 && rejected.length === 0) {
    lines.push(`**Subject:** ${report.email.subject}`, "", report.email.body);
  } else {
    lines.push(
      "Not included: there are no weaknesses, or some were not confirmed.",
    );
  }

  return lines.join("\n") + "\n";
}

export async function saveReport(
  siteUrl: string,
  content: string,
): Promise<string> {
  await mkdir("results", { recursive: true });
  const host = new URL(siteUrl).hostname;
  const time = new Date().toISOString().slice(0, 19).replaceAll(":", "-");
  const path = `results/${host}-${time}.md`;
  await writeFile(path, content);
  return path;
}
