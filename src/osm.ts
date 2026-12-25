import { z } from "zod";
import type { Site } from "./sites.js";

const HEADERS = { "User-Agent": "site-audit-agent/0.1" };
// The public map server queues requests when it is busy, so we give the search
// 60 seconds on the server and wait a little longer for the answer to arrive.
const SEARCH_SECONDS = 60;
const REQUEST_TIMEOUT_MS = 90_000;
const SOCIAL_HOSTS = /(^|\.)(facebook|instagram|yelp|google|linktr)\.\w+$/;

const citySchema = z.array(
  z.object({
    display_name: z.string(),
    boundingbox: z.tuple([z.string(), z.string(), z.string(), z.string()]),
  }),
);

const shopsSchema = z.object({
  elements: z.array(z.object({ tags: z.record(z.string(), z.string()) })),
  // Overpass answers "200 OK" with a remark when it ran out of time or memory.
  remark: z.string().optional(),
});

/** The map server is busy, down or unreachable. Trying again later usually helps. */
export class MapServerError extends Error {
  override name = "MapServerError";
}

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
  const overpassQuery = `[out:json][timeout:${SEARCH_SECONDS}];nwr["shop"="car_repair"](${south},${west},${north},${east});out tags;`;
  const shops = shopsSchema.parse(
    await requestJson("https://overpass-api.de/api/interpreter", {
      method: "POST",
      body: new URLSearchParams({ data: overpassQuery }),
    }),
  );
  // A cut-off search would look like "few shops here", so it counts as a failure.
  if (shops.remark) {
    throw new MapServerError(
      `overpass-api.de could not finish the search (${shops.remark})`,
    );
  }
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
  const host = new URL(url).hostname;
  try {
    const response = await fetch(url, {
      ...init,
      headers: HEADERS,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) {
      throw new MapServerError(`${host} returned error ${response.status}`);
    }
    // The timeout also covers the download, so reading the body stays in here.
    return await response.json();
  } catch (error) {
    if (error instanceof MapServerError) throw error;
    const isTimeout = error instanceof Error && error.name === "TimeoutError";
    const problem = isTimeout
      ? `did not answer in ${REQUEST_TIMEOUT_MS / 1000} seconds`
      : "could not be reached";
    throw new MapServerError(`${host} ${problem}`, { cause: error });
  }
}
