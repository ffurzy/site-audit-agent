import { readFile } from "node:fs/promises";
import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";
import { text } from "node:stream/consumers";
import { z } from "zod";
import { renderPage } from "./review-page.js";
import { loadSites, updateSite } from "./sites.js";

const PORT = 4000;
const ORIGIN = `http://localhost:${PORT}`;

const statusSchema = z.enum(["new", "approved", "rejected"]).catch("new");
const decisionSchema = z.object({
  host: z.string(),
  from: statusSchema,
  status: z.enum(["approved", "rejected"]),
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

  if (request.method === "POST" && url.pathname === "/decide") {
    // Other websites must not be able to press our buttons.
    if (request.headers.origin !== ORIGIN) {
      return send(response, 403, "text/plain", "Forbidden");
    }
    const form = new URLSearchParams(await text(request));
    const decision = decisionSchema.safeParse(Object.fromEntries(form));
    if (!decision.success)
      return send(response, 400, "text/plain", "Bad request");

    updateSite(decision.data.host, { status: decision.data.status });
    response
      .writeHead(303, { Location: `/?status=${decision.data.from}` })
      .end();
    return;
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

function send(
  response: ServerResponse,
  status: number,
  type: string,
  body: string | Buffer,
): void {
  const charset = type.startsWith("text/") ? "; charset=utf-8" : "";
  response.writeHead(status, { "Content-Type": type + charset }).end(body);
}
