import { mkdirSync } from "node:fs";
import { chromium, type Browser, type Page } from "playwright-core";
import { fetchPage } from "./fetch-page.js";
import { extractEmails, extractLinks, extractText } from "./parse-html.js";
import { loadSites, mergeEmails, updateSite, type Site } from "./sites.js";

const PARALLEL_PAGES = 4;

const queue = loadSites().filter((site) => !site.visited);
console.log(`Websites to visit: ${queue.length}`);

if (queue.length > 0) {
  mkdirSync("data/screenshots", { recursive: true });
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    await Promise.all(
      Array.from({ length: PARALLEL_PAGES }, () => processQueue(browser)),
    );
  } finally {
    await browser.close();
  }
}

/** Each worker takes the next site until the queue is empty. */
async function processQueue(browser: Browser): Promise<void> {
  for (let site = queue.shift(); site; site = queue.shift()) {
    const result = await visitSite(browser, site);
    updateSite(site.host, { ...result, visited: true });
    console.log(
      `${site.host}: ${result.screenshotError ?? "opened"}, email: ${result.emails?.join(", ") || "none"}`,
    );
  }
}

async function visitSite(browser: Browser, site: Site): Promise<Partial<Site>> {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
  });
  try {
    const screenshotError = await openPage(page, site.url);
    // Gives images and fonts a moment to appear.
    await page.waitForTimeout(2_000);

    // For a broken site this captures the browser's error page.
    const screenshot = await takeScreenshot(page, site.host);
    const found = screenshotError ? [] : await findEmails(page);
    return {
      screenshot,
      screenshotError,
      emails: mergeEmails(site.emails, found),
    };
  } catch (error) {
    return { screenshotError: describeError(error) };
  } finally {
    await page.close();
  }
}

/** Returns the reason if the site did not open. */
async function openPage(page: Page, url: string): Promise<string | undefined> {
  try {
    const response = await page.goto(url, {
      waitUntil: "domcontentloaded",
      timeout: 20_000,
    });
    if (response && !response.ok()) {
      return `The website returned error ${response.status()}`;
    }
    return undefined;
  } catch (error) {
    return describeError(error);
  }
}

async function takeScreenshot(page: Page, host: string): Promise<string> {
  const path = `data/screenshots/${host}.jpg`;
  await page.screenshot({ path, type: "jpeg", quality: 70 });
  return path;
}

/** Looks on the home page and on one contact page. */
async function findEmails(page: Page): Promise<string[]> {
  const html = await page.content();
  const links = extractLinks(html, page.url());
  const emails = extractEmails(extractText(html), links);

  const host = new URL(page.url()).hostname;
  const contactUrl = links.find(
    (link) => /contact/i.test(link) && new URL(link).hostname === host,
  );
  if (!contactUrl) return emails;

  const contact = await fetchPage(contactUrl);
  if (!contact.ok) return emails;
  return mergeEmails(
    emails,
    extractEmails(
      extractText(contact.html),
      extractLinks(contact.html, contact.url),
    ),
  );
}

function describeError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  if (message.includes("ERR_NAME_NOT_RESOLVED")) return "Domain does not exist";
  if (message.includes("ERR_CERT_")) return "Website certificate problem";
  if (message.includes("Timeout")) return "No response in 20 seconds";
  return message.split("\n")[0] ?? message;
}
