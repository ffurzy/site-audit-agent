const FREE_MAIL = new Set([
  "gmail.com",
  "yahoo.com",
  "ymail.com",
  "aol.com",
  "outlook.com",
  "hotmail.com",
  "live.com",
  "msn.com",
  "icloud.com",
  "me.com",
  "proton.me",
  "protonmail.com",
  "verizon.net",
  "optonline.net",
  "comcast.net",
  "att.net",
]);

/**
 * true if the address is on another company's domain.
 * Such an email may belong to a web studio or a domain seller, not to the shop.
 */
export function isForeignEmail(email: string, siteHost: string): boolean {
  const domain = email.split("@")[1] ?? "";
  if (FREE_MAIL.has(domain)) return false;

  const isSameSite =
    domain === siteHost ||
    siteHost.endsWith(`.${domain}`) ||
    domain.endsWith(`.${siteHost}`);
  return !isSameSite;
}
