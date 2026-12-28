import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { z } from "zod";
import { emailSchema } from "./report.js";

const SITES_FILE = "data/sites.json";

const siteSchema = z.object({
  /** Domain without www. Also serves as the site's id. */
  host: z.string(),
  name: z.string(),
  url: z.string(),
  /** Street and city, used for the Google Maps link. */
  address: z.string().optional(),
  status: z.enum(["new", "approved", "rejected"]),
  /** true once we have visited the site for a screenshot and emails. */
  visited: z.boolean().optional(),
  screenshot: z.string().optional(),
  screenshotError: z.string().optional(),
  report: z.string().optional(),
  /** The email that passed all checks, ready to open in Gmail. */
  draft: emailSchema.optional(),
  auditError: z.string().optional(),
  emails: z.array(z.string()).optional(),
  /** When you ticked "Email sent" on the review page. The program never sends anything itself. */
  sentAt: z.string().optional(),
});

export type Site = z.infer<typeof siteSchema>;
export type SiteStatus = Site["status"];

export function loadSites(): Site[] {
  if (!existsSync(SITES_FILE)) return [];
  return z
    .array(siteSchema)
    .parse(JSON.parse(readFileSync(SITES_FILE, "utf8")));
}

export function addSites(newSites: Site[]): number {
  const sites = loadSites();
  const known = new Set(sites.map((site) => site.host));
  const added = newSites.filter((site) => !known.has(site.host));
  saveSites([...sites, ...added]);
  return added.length;
}

/** Re-reads the file first, so parallel updates do not overwrite each other. */
export function updateSite(host: string, changes: Partial<Site>): void {
  saveSites(
    loadSites().map((site) =>
      site.host === host ? { ...site, ...changes } : site,
    ),
  );
}

export function mergeEmails(...lists: (string[] | undefined)[]): string[] {
  return [...new Set(lists.flatMap((list) => list ?? []))];
}

function saveSites(sites: Site[]): void {
  mkdirSync("data", { recursive: true });
  writeFileSync(SITES_FILE, JSON.stringify(sites, null, 2) + "\n");
}
