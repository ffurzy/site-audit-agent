export type PageResult =
  | { ok: true; url: string; html: string }
  | { ok: false; url: string; reason: string };

export async function fetchPage(url: string): Promise<PageResult> {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(15_000) });

    if (!response.ok) {
      return {
        ok: false,
        url,
        reason: `The website returned error ${response.status}`,
      };
    }

    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.includes("text/html")) {
      return { ok: false, url, reason: `Not a web page: ${contentType}` };
    }

    const html = await response.text();
    return { ok: true, url: response.url, html };
  } catch (error) {
    return { ok: false, url, reason: describeError(error) };
  }
}

function describeError(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  if (error.cause instanceof Error) return error.cause.message;
  return error.message;
}
