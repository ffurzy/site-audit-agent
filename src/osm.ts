import { z } from "zod";
import type { Site } from "./sites.js";

const HEADERS = { "User-Agent": "site-audit-agent/0.1" };
const SOCIAL_HOSTS = /(^|\.)(facebook|instagram|yelp|google|linktr)\.\w+$/;

const citySchema = z.array(
  z.object({
    display_name: z.string(),
    boundingbox: z.tuple([z.string(), z.string(), z.string(), z.string()]),
  }),
);

const shopsSchema = z.object({
  elements: z.array(z.object({ tags: z.record(z.string(), z.string()) })),
});

export type Tags = Record<string, string>;

export async function findShops(city: string): Promise<Tags[]> {
  const query = new URLSearchParams({ q: city, format: "jsonv2", limit: "1" });
  const cities = citySchema.parse(
    await requestJson(`https://nominatim.openstreetmap.org/search?${query}`),
  );
  const found = cities[0];
  if (!found) throw new Error(`City not found: ${city}`);
  console.log(`Searching in: ${found.display_name}`);

  const [south, north, west, east] = found.boundingbox.map(Number);
  const overpassQuery = `[out:json][timeout:25];nwr["shop"="car_repair"](${south},${west},${north},${east});out tags;`;
  const shops = shopsSchema.parse(
    await requestJson("https://overpass-api.de/api/interpreter", {
      method: "POST",
      body: new URLSearchParams({ data: overpassQuery }),
    }),
  );
  return shops.elements.map((element) => element.tags);
}

export function toSites(shops: Tags[], city: string): Site[] {
  const sites = new Map<string, Site>();
  const chains = new Set<string>();

  for (const tags of shops) {
    const url = tags["website"] ?? tags["contact:website"] ?? "";
    if (!URL.canParse(url) || !/^https?:/.test(url)) continue;

    const host = new URL(url).hostname.replace(/^www\./, "");
    if (SOCIAL_HOSTS.test(host)) continue;
    // A brand, or the same site on several shops, means a chain.
    if (tags["brand"] || sites.has(host)) chains.add(host);

    const email = tags["email"] ?? tags["contact:email"];
    sites.set(host, {
      host,
      name: tags["name"] ?? host,
      url,
      address: getAddress(tags, city),
      emails: email ? [email.toLowerCase()] : undefined,
      status: "new",
    });
  }

  return [...sites.values()].filter((site) => !chains.has(site.host));
}

function getAddress(tags: Tags, city: string): string {
  const street = [tags["addr:housenumber"], tags["addr:street"]]
    .filter(Boolean)
    .join(" ");
  return [street, tags["addr:city"] ?? city, tags["addr:state"]]
    .filter(Boolean)
    .join(", ");
}

async function requestJson(url: string, init?: RequestInit): Promise<unknown> {
  const response = await fetch(url, {
    ...init,
    headers: HEADERS,
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) {
    throw new Error(`${new URL(url).hostname} returned ${response.status}`);
  }
  return response.json();
}
