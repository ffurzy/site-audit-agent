import { isForeignEmail } from "./email-check.js";
import type { Email } from "./report.js";
import type { Site, SiteStatus } from "./sites.js";

const TABS: Record<SiteStatus, string> = {
  new: "New",
  approved: "Approved",
  rejected: "Rejected",
};

export function renderPage(sites: Site[], status: SiteStatus): string {
  const tabs = Object.entries(TABS)
    .map(([key, label]) => {
      const count = sites.filter((site) => site.status === key).length;
      const current = key === status ? ' aria-current="page"' : "";
      return `<a href="/?status=${key}"${current}>${label} (${count})</a>`;
    })
    .join("");
  const shown = sites.filter((site) => site.status === status);
  const rows = shown.map((site) => renderRow(site, status)).join("");
  const sentCount = shown.filter((site) => site.sentAt).length;
  const progress =
    status === "approved"
      ? `<p>Emails sent: ${sentCount} of ${shown.length}</p>`
      : "";

  return `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>Website review</title>
<style>
  body { font: 16px/1.5 system-ui; margin: 24px auto; max-width: 1400px; padding: 0 16px; }
  nav a { margin-right: 20px; }
  nav a[aria-current] { color: inherit; font-weight: 600; text-decoration: none; }
  table { border-collapse: collapse; width: 100%; margin-top: 16px; }
  td { border-top: 1px solid #ccc; padding: 16px 16px 16px 0; vertical-align: top; }
  img { width: 380px; border: 1px solid #ccc; display: block; }
  th { text-align: left; }
  td { overflow-wrap: anywhere; }
  .error { color: #b00020; }
  label { cursor: pointer; white-space: nowrap; }
  button { font: inherit; padding: 6px 14px; margin: 0 8px 8px 0; cursor: pointer; white-space: nowrap; }
  .button { display: inline-block; padding: 4px 12px; margin: 6px 0 10px; border: 1px solid; border-radius: 6px; text-decoration: none; }
  .draft td { border-top: none; padding-top: 0; }
  pre { font: inherit; white-space: pre-wrap; background: #f4f4f4; padding: 12px 16px; margin: 8px 0 0; max-width: 720px; }
</style>
<h1>Website review</h1>
<nav>${tabs}</nav>
${progress}
<table>
<tr><th>Screenshot</th><th>Website</th><th>Email</th><th>Decision</th><th>Google Maps</th></tr>
${rows || '<tr><td colspan="5">Nothing here yet.</td></tr>'}
</table>
<p><small>Shop data: © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a></small></p>
</html>`;
}

function renderRow(site: Site, currentStatus: SiteStatus): string {
  const host = encodeURIComponent(site.host);
  const image = site.screenshot
    ? `<a href="/screenshot?host=${host}" target="_blank"><img src="/screenshot?host=${host}" alt="Screenshot of ${escapeHtml(site.host)}"></a>`
    : "No screenshot";

  const details = [
    site.screenshotError &&
      `<strong class="error">${escapeHtml(site.screenshotError)}</strong>`,
    site.report && `<a href="/report?host=${host}">Open report</a>`,
    site.report && !site.draft && "No email draft: the reason is in the report",
    site.auditError && `No audit: ${escapeHtml(site.auditError)}`,
  ].filter(Boolean);

  const buttons = Object.entries({
    approved: "Approve",
    rejected: "Reject",
  })
    .filter(([status]) => status !== currentStatus)
    .map(
      ([status, label]) =>
        `<button name="status" value="${status}">${label}</button>`,
    )
    .join("");

  return `<tr id="${escapeHtml(getRowId(site.host))}">
<td>${image}</td>
<td><strong>${escapeHtml(site.name)}</strong><br>
<a href="${escapeHtml(site.url)}" target="_blank" rel="noreferrer">${escapeHtml(site.host)}</a>
<p>${details.join("<br>")}</p></td>
<td>${renderEmails(site)}</td>
<td><form method="post" action="/decide">
<input type="hidden" name="host" value="${escapeHtml(site.host)}">
<input type="hidden" name="from" value="${currentStatus}">
${buttons}</form>${currentStatus === "approved" ? renderSentMark(site) : ""}</td>
<td><a href="${escapeHtml(getMapsUrl(site))}" target="_blank" rel="noreferrer">Open map</a><br>
<small>${escapeHtml(site.address ?? "")}</small></td>
</tr>${renderDraft(site)}`;
}

/** You tick it after sending the email yourself: the program only remembers the mark. */
function renderSentMark(site: Site): string {
  const date = site.sentAt
    ? `<br><small>${new Date(site.sentAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</small>`
    : "";
  return `<form method="post" action="/sent">
<input type="hidden" name="host" value="${escapeHtml(site.host)}">
<label><input type="checkbox" name="sent"${site.sentAt ? " checked" : ""} onchange="this.form.submit()"> Email sent</label>${date}</form>`;
}

/** The row's anchor, so the page can scroll back to it after a click. */
export function getRowId(host: string): string {
  return `site-${host}`;
}

function renderEmails(site: Site): string {
  if (!site.emails?.length)
    return site.visited ? "Not found" : "Not checked yet";
  return site.emails.map((email) => renderEmail(email, site)).join("<br>");
}

function renderEmail(email: string, site: Site): string {
  const safe = escapeHtml(email);
  const link = `<a href="mailto:${safe}">${safe}</a>`;

  if (isForeignEmail(email, site.host)) {
    return `${link}<br><small class="error">Another company's domain, check manually</small>`;
  }
  if (!site.draft) return link;

  const gmailUrl = escapeHtml(getGmailUrl(email, site.draft));
  return `${link}<br><a class="button" href="${gmailUrl}" target="_blank" rel="noreferrer">Open in Gmail</a>`;
}

function renderDraft(site: Site): string {
  if (!site.draft) return "";
  const { subject, body } = site.draft;

  // Text in square brackets, such as "[demo link]", must not reach a client.
  const placeholders = [...new Set(`${subject} ${body}`.match(/\[[^\]]+\]/g))];
  const warning = placeholders.length
    ? `<br><strong class="error">Replace before sending: ${escapeHtml(placeholders.join(", "))}</strong>`
    : "";

  return `<tr class="draft"><td colspan="5">
<strong>Email draft.</strong> Subject: ${escapeHtml(subject)}${warning}
<pre>${escapeHtml(body)}</pre></td></tr>`;
}

/** Opens a new Gmail message with everything filled in. Sending is up to you. */
function getGmailUrl(to: string, draft: Email): string {
  const params = new URLSearchParams({
    view: "cm",
    fs: "1",
    to,
    su: draft.subject,
    body: draft.body,
  });
  // Gmail expects spaces as %20. A real plus sign is already written as %2B.
  return `https://mail.google.com/mail/?${params.toString().replaceAll("+", "%20")}`;
}

/** A search link: it needs no API key and stores no Google data. */
function getMapsUrl(site: Site): string {
  const query = [site.name, site.address].filter(Boolean).join(", ");
  const params = new URLSearchParams({ api: "1", query });
  return `https://www.google.com/maps/search/?${params}`;
}

/** Names come from the internet, so they must not turn into HTML. */
export function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
