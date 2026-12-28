import { readFile } from "node:fs/promises";
import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";
import { text } from "node:stream/consumers";
import { z } from "zod";
import { getRowId, renderPage } from "./review-page.js";
import { loadSites, updateSite } from "./sites.js";

const PORT = 4000;
const ORIGIN = `http://localhost:${PORT}`;

const statusSchema = z.enum(["new", "approved", "rejected"]).catch("new");
const decisionSchema = z.object({
  host: z.string(),
  from: statusSchema,
  status: z.enum(["approved", "rejected"]),
});
// A browser leaves an unticked checkbox out of the form, so "sent" may be missing.
const sentSchema = z.object({
  host: z.string(),
  sent: z.literal("on").optional(),
});

const server = createServer((request, response) => {
  handle(request, response).catch((error: unknown) => {
    console.error(error);
    send(response, 500, "text/plain", "Error, see the terminal");
  });
});

// 127.0.0.1 makes the page visible only on this computer.
server.listen(PORT, "127.0.0.1", () => console.log(`Open ${ORIGIN}`));

async function handle(
  request: IncomingMessage,
  response: ServerResponse,
): Promise<void> {
  const url = new URL(request.url ?? "/", ORIGIN);
  const site = loadSites().find(
    ({ host }) => host === url.searchParams.get("host"),
  );

  if (request.method === "POST") {
    // Other websites must not be able to press our buttons.
    if (request.headers.origin !== ORIGIN) {
      return send(response, 403, "text/plain", "Forbidden");
    }
    const form = Object.fromEntries(new URLSearchParams(await text(request)));

    if (url.pathname === "/decide") {
      const decision = decisionSchema.safeParse(form);
      if (!decision.success)
        return send(response, 400, "text/plain", "Bad request");

      updateSite(decision.data.host, { status: decision.data.status });
      return redirect(response, `/?status=${decision.data.from}`);
    }
    if (url.pathname === "/sent") {
      const mark = sentSchema.safeParse(form);
      if (!mark.success)
        return send(response, 400, "text/plain", "Bad request");

      const sentAt = mark.data.sent ? new Date().toISOString() : undefined;
      updateSite(mark.data.host, { sentAt });
      // The anchor brings you back to the same row after the page reloads.
      return redirect(
        response,
        `/?status=approved#${getRowId(mark.data.host)}`,
      );
    }
    return send(response, 404, "text/plain", "Not found");
  }

  if (url.pathname === "/") {
    const status = statusSchema.parse(url.searchParams.get("status"));
    return send(response, 200, "text/html", renderPage(loadSites(), status));
  }
  if (url.pathname === "/screenshot" && site?.screenshot) {
    return send(response, 200, "image/jpeg", await readFile(site.screenshot));
  }
  if (url.pathname === "/report" && site?.report) {
    return send(response, 200, "text/plain", await readFile(site.report));
  }
  send(response, 404, "text/plain", "Not found");
}

function redirect(response: ServerResponse, location: string): void {
  response.writeHead(303, { Location: location }).end();
}

function send(
  response: ServerResponse,
  status: number,
  type: string,
  body: string | Buffer,
): void {
  const charset = type.startsWith("text/") ? "; charset=utf-8" : "";
  response.writeHead(status, { "Content-Type": type + charset }).end(body);
}
