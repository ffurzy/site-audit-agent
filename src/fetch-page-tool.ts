import { tool } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";
import { fetchPage } from "./fetch-page.js";
import { extractEmails, extractLinks, extractText } from "./parse-html.js";

const MAX_TEXT_LENGTH = 20_000;

export type Notebook = {
  /** Page address -> its text. */
  pages: Map<string, string>;
  /** Email -> the page where it was found. */
  emails: Map<string, string>;
};

export function createFetchPageTool(siteUrl: string, notebook: Notebook) {
  return tool(
    "fetch_page",
    "Opens one page of the audited website and returns its text and links. Read-only.",
    {
      url: z
        .string()
        .describe("Full page address, for example https://site.com/prices"),
    },
    async ({ url }) => {
      if (!isSameSite(url, siteUrl)) {
        return errorResult(
          `Not allowed: ${url} is outside the audited website`,
        );
      }

      const page = await fetchPage(url);
      if (!page.ok) {
        return errorResult(`Could not open ${url}: ${page.reason}`);
      }

      const text = extractText(page.html);
      const links = extractLinks(page.html, page.url);

      notebook.pages.set(page.url, text);
      for (const email of extractEmails(text, links)) {
        if (!notebook.emails.has(email)) notebook.emails.set(email, page.url);
      }

      const result = {
        url: page.url,
        text: text.slice(0, MAX_TEXT_LENGTH),
        isTruncated: text.length > MAX_TEXT_LENGTH,
        links,
      };
      return { content: [{ type: "text", text: JSON.stringify(result) }] };
    },
  );
}

function isSameSite(url: string, siteUrl: string): boolean {
  if (!URL.canParse(url)) return false;
  return getHost(url) === getHost(siteUrl);
}

function getHost(url: string): string {
  return new URL(url).hostname.replace(/^www\./, "");
}

function errorResult(message: string) {
  return { content: [{ type: "text" as const, text: message }], isError: true };
}
