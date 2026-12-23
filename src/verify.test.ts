import assert from "node:assert/strict";
import { test } from "node:test";
import { verifyWeaknesses } from "./verify.js";

const url = "https://shop.com/";
const pages = new Map([
  [url, "Joe’s Auto. Prices vary, please ask in person."],
]);

function check(quote: string, pageUrl = url): number {
  const weakness = { title: "t", explanation: "e", url: pageUrl, quote };
  return verifyWeaknesses([weakness], pages).confirmed.length;
}

test("настоящая цитата подтверждается", () => {
  assert.equal(check("Prices vary, please ask in person."), 1);
});

test("другие кавычки и пробелы не мешают", () => {
  assert.equal(check("joe's   auto"), 1);
});

test("выдуманная цитата отклоняется", () => {
  assert.equal(check("Free oil change"), 0);
});

test("пустая цитата отклоняется", () => {
  assert.equal(check(""), 0);
});

test("цитата с непрочитанной страницы отклоняется", () => {
  assert.equal(check("Prices vary", "https://shop.com/prices"), 0);
});
