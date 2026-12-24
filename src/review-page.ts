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
  const rows = sites
    .filter((site) => site.status === status)
    .map((site) => renderRow(site, status))
    .join("");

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
  button { font: inherit; padding: 6px 14px; margin: 0 8px 8px 0; cursor: pointer; }
</style>
<h1>Website review</h1>
<nav>${tabs}</nav>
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
    site.auditError && `Audit failed: ${escapeHtml(site.auditError)}`,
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

  return `<tr>
<td>${image}</td>
<td><strong>${escapeHtml(site.name)}</strong><br>
<a href="${escapeHtml(site.url)}" target="_blank" rel="noreferrer">${escapeHtml(site.host)}</a>
<p>${details.join("<br>")}</p></td>
<td>${renderEmails(site)}</td>
<td><form method="post" action="/decide">
<input type="hidden" name="host" value="${escapeHtml(site.host)}">
<input type="hidden" name="from" value="${currentStatus}">
${buttons}</form></td>
<td><a href="${escapeHtml(getMapsUrl(site))}" target="_blank" rel="noreferrer">Open map</a><br>
<small>${escapeHtml(site.address ?? "")}</small></td>
</tr>`;
}

function renderEmails(site: Site): string {
  if (!site.emails?.length)
    return site.visited ? "Not found" : "Not checked yet";
  return site.emails
    .map((email) => {
      const safe = escapeHtml(email);
      return `<a href="mailto:${safe}">${safe}</a>`;
    })
    .join("<br>");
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
