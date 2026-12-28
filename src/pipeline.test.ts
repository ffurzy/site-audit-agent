import assert from "node:assert/strict";
import { test } from "node:test";
import { decideDraft } from "./draft.js";
import { isForeignEmail } from "./email-check.js";
import { toSites } from "./osm.js";
import { extractEmails } from "./parse-html.js";
import type { Report, Weakness } from "./report.js";
import { renderPage } from "./review-page.js";
import { formatReport } from "./save-report.js";

const CHECK_LINE = "- Check manually";

const DEMO_URL = "https://demo.example/";

function makeWeakness(kind: Weakness["kind"]): Weakness {
  return { title: "t", explanation: "e", url: "u", quote: "q", kind };
}

function format(kind: Weakness["kind"]): string {
  const weakness = makeWeakness(kind);
  const report: Report = { weaknesses: [weakness], email: null, problem: null };
  return formatReport(
    "https://a.com",
    report,
    { confirmed: [weakness], rejected: [] },
    new Map(),
    { ok: false, reason: "test" },
  );
}

function isDraftKept(
  kind: Weakness["kind"],
  body: string,
  rejected: Weakness[] = [],
): boolean {
  const weakness = makeWeakness(kind);
  const report: Report = {
    weaknesses: [weakness],
    email: { subject: "s", body },
    problem: null,
  };
  return decideDraft(report, { confirmed: [weakness], rejected }, DEMO_URL).ok;
}

test("the email draft is kept only when the code can stand behind it", () => {
  assert.equal(isDraftKept("stated", `Hi, see ${DEMO_URL}`), true);
  assert.equal(isDraftKept("stated", "Hi, see https://demo.example"), true);
  assert.equal(isDraftKept("missing", `Hi, see ${DEMO_URL}`), false);
  assert.equal(isDraftKept("stated", "Hi, no link here"), false);
  assert.equal(
    isDraftKept("stated", `Hi, see ${DEMO_URL}`, [makeWeakness("stated")]),
    false,
  );
});

test("emails on another company's domain are flagged", () => {
  assert.equal(isForeignEmail("info@shop.com", "shop.com"), false);
  assert.equal(isForeignEmail("joe@gmail.com", "shop.com"), false);
  assert.equal(isForeignEmail("sales@domainmarket.com", "shop.com"), true);
});

test("a draft shows its text and a Gmail button for trusted emails only", () => {
  const html = renderPage(
    [
      {
        host: "a.com",
        name: "A",
        url: "https://a.com",
        emails: ["tom@a.com", "x@other.com"],
        draft: { subject: "Hello there", body: "Line one [demo link]" },
        status: "approved",
      },
    ],
    "approved",
  );
  assert.ok(html.includes("Line one"));
  assert.ok(html.includes("Replace before sending: [demo link]"));
  assert.ok(html.includes("to=tom%40a.com"));
  assert.ok(html.includes("su=Hello%20there"));
  assert.equal(html.split("mail.google.com").length - 1, 1);
});

test('approved websites get an "Email sent" checkbox that keeps its mark', () => {
  const site = { name: "A", url: "https://a.com", status: "approved" } as const;
  const sites = [
    { ...site, host: "a.com", sentAt: "2026-12-27T12:00:00.000Z" },
    { ...site, host: "b.com" },
    { ...site, host: "c.com", status: "new" } as const,
  ];

  const approved = renderPage(sites, "approved");
  assert.equal(approved.split('name="sent"').length - 1, 2);
  assert.equal(approved.split('name="sent" checked').length - 1, 1);
  assert.ok(approved.includes("Emails sent: 1 of 2"));
  assert.ok(approved.includes('<tr id="site-a.com">'));

  assert.ok(!renderPage(sites, "new").includes('name="sent"'));
});

test("only missing findings get the manual check note", () => {
  assert.ok(format("missing").includes(CHECK_LINE));
  assert.ok(!format("stated").includes(CHECK_LINE));
});

test("emails come from links and text, image names are skipped", () => {
  const emails = extractEmails("Write to Joe@Shop.com or logo@2x.png", [
    "mailto:info@shop.com?subject=Hi",
    "https://shop.com/",
  ]);
  assert.deepEqual(emails, ["info@shop.com", "joe@shop.com"]);
});

test("chains, social pages and shops without a website are skipped", () => {
  const sites = toSites(
    [
      { name: "Joe", website: "https://www.joe.com/" },
      { name: "Brand", website: "https://brand.com", brand: "Brand" },
      { name: "Two A", website: "https://two.com/a" },
      { name: "Two B", website: "https://two.com/b" },
      { name: "Social", website: "https://www.facebook.com/shop" },
      { name: "Script", website: "javascript:alert(1)" },
      { name: "No site" },
    ],
    "New York",
  );
  assert.deepEqual(
    sites.map((site) => site.host),
    ["joe.com"],
  );
});

test("the table shows the email and a Google Maps link", () => {
  const html = renderPage(
    [
      {
        host: "a.com",
        name: "Tom & Sons",
        url: "https://a.com",
        address: "1 Main St, New York",
        emails: ["tom@a.com"],
        status: "new",
      },
    ],
    "new",
  );
  assert.ok(html.includes("mailto:tom@a.com"));
  assert.ok(html.includes("query=Tom+%26+Sons%2C+1+Main+St%2C+New+York"));
});

test("shop names are escaped in HTML", () => {
  const html = renderPage(
    [
      {
        host: "a.com",
        name: "<script>x</script>",
        url: "https://a.com",
        status: "new",
      },
    ],
    "new",
  );
  assert.ok(!html.includes("<script>x"));
});
