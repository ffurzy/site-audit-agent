export function extractText(html: string): string {
  const withoutCode = html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|noscript|svg)\b[\s\S]*?<\/\1>/gi, " ");

  const withoutTags = withoutCode.replace(/<[^>]+>/g, " ");

  return decodeEntities(withoutTags).replace(/\s+/g, " ").trim();
}

export function extractLinks(html: string, baseUrl: string): string[] {
  const links = new Set<string>();

  for (const match of html.matchAll(
    /<a\s[^>]*?href\s*=\s*["']?([^"'\s>]+)/gi,
  )) {
    const href = decodeEntities(match[1] ?? "");
    if (href.startsWith("#") || !URL.canParse(href, baseUrl)) continue;
    links.add(new URL(href, baseUrl).href);
  }

  return [...links];
}

function decodeEntities(text: string): string {
  return text
    .replace(/&nbsp;/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, code: string) =>
      String.fromCodePoint(Number(code)),
    )
    .replace(/&amp;/g, "&");
}
