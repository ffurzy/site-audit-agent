import assert from "node:assert/strict";
import { test } from "node:test";
import { toSites } from "./osm.js";
import { extractEmails } from "./parse-html.js";
import type { Report, Weakness } from "./report.js";
import { renderPage } from "./review-page.js";
import { formatReport } from "./save-report.js";

const CHECK_LINE = "- Check manually";

function format(kind: Weakness["kind"]): string {
  const weakness: Weakness = {
    title: "t",
    explanation: "e",
    url: "u",
    quote: "q",
    kind,
  };
  const report: Report = { weaknesses: [weakness], email: null, problem: null };
  return formatReport(
    "https://a.com",
    report,
    { confirmed: [weakness], rejected: [] },
    new Map(),
  );
}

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
