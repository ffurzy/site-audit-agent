import assert from "node:assert/strict";
import { test } from "node:test";
import { verifyWeaknesses } from "./verify.js";
import type { Weakness } from "./report.js";

const url = "https://shop.com/";
const pages = new Map([
  [url, "Joe’s Auto. Prices vary, please ask in person."],
]);

function check(quote: string, pageUrl = url): number {
  const weakness: Weakness = {
    title: "t",
    explanation: "e",
    url: pageUrl,
    quote,
    kind: "stated",
  };
  return verifyWeaknesses([weakness], pages).confirmed.length;
}

test("a real quote is confirmed", () => {
  assert.equal(check("Prices vary, please ask in person."), 1);
});

test("different quotation marks and spaces do not matter", () => {
  assert.equal(check("joe's   auto"), 1);
});

test("an invented quote is rejected", () => {
  assert.equal(check("Free oil change"), 0);
});

test("an empty quote is rejected", () => {
  assert.equal(check(""), 0);
});

test("a quote from an unread page is rejected", () => {
  assert.equal(check("Prices vary", "https://shop.com/prices"), 0);
});
