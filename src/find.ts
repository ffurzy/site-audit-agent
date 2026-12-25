import { findShops, MapServerError, toSites, type Tags } from "./osm.js";
import { addSites, loadSites, mergeEmails, updateSite } from "./sites.js";

const city = process.argv[2];
const limit = Number(process.argv[3] ?? 20);
if (!city || !Number.isInteger(limit) || limit < 0) {
  console.error('Usage: pnpm find-sites "New York" 20');
  process.exit(1);
}

// The map is asked before anything is saved, so a failed search leaves the list as it was.
let shops: Tags[];
try {
  shops = await findShops(city);
} catch (error) {
  if (!(error instanceof MapServerError)) throw error;
  console.error(`Search failed: ${error.message}.`);
  console.error(
    "Your list was not changed. The public map server is often busy: wait a minute and try again.",
  );
  process.exit(1);
}
const found = toSites(shops, city);
const known = new Map(loadSites().map((site) => [site.host, site]));

// Known sites keep your decision and only get fresh details from the map.
for (const { host, address, emails } of found) {
  const site = known.get(host);
  if (!site) continue;
  const merged = mergeEmails(site.emails, emails);
  updateSite(host, { address, emails: merged });
}

const candidates = found.filter((site) => !known.has(site.host));
const added = addSites(candidates.slice(0, limit));

console.log(`Car repair shops on the map: ${shops.length}`);
console.log(
  `New websites, chains excluded: ${candidates.length}, added: ${added}`,
);
console.log("List: data/sites.json");
