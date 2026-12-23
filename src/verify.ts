import type { Weakness } from "./report.js";

const MIN_QUOTE_LENGTH = 5;

export type VerifiedWeaknesses = {
  confirmed: Weakness[];
  rejected: Weakness[];
};

export function verifyWeaknesses(
  weaknesses: Weakness[],
  pages: Map<string, string>,
): VerifiedWeaknesses {
  const confirmed: Weakness[] = [];
  const rejected: Weakness[] = [];

  for (const weakness of weaknesses) {
    const pageText = normalize(pages.get(weakness.url) ?? "");
    const quote = normalize(weakness.quote);
    const isReal = quote.length >= MIN_QUOTE_LENGTH && pageText.includes(quote);
    (isReal ? confirmed : rejected).push(weakness);
  }

  return { confirmed, rejected };
}

function normalize(text: string): string {
  return text
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}
