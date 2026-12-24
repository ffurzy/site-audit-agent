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

export function extractEmails(text: string, links: string[]): string[] {
  const mailtoLinks = links
    .filter((link) => link.startsWith("mailto:"))
    .join(" ")
    .replaceAll("mailto:", " ");

  const found = `${mailtoLinks} ${text}`.match(
    /[a-z0-9._+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}/gi,
  );
  const emails = (found ?? []).map((email) => email.toLowerCase());

  // "logo@2x.png" looks like an email but is an image name.
  return [...new Set(emails)].filter(
    (email) => !/\.(png|jpe?g|gif|webp|svg)$/.test(email),
  );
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
