import assert from "node:assert/strict";
import { test } from "node:test";
import { findShops, MapServerError } from "./osm.js";

const CITY = [{ display_name: "Test City", boundingbox: ["1", "2", "3", "4"] }];

test("a map server timeout becomes a clear error", async (t) => {
  t.mock.method(globalThis, "fetch", async () => {
    throw new DOMException("The operation was aborted", "TimeoutError");
  });

  await assert.rejects(findShops("Test City"), (error: unknown) => {
    assert.ok(error instanceof MapServerError);
    assert.match(error.message, /did not answer in 90 seconds/);
    return true;
  });
});

test("a map server error status becomes a clear error", async (t) => {
  t.mock.method(
    globalThis,
    "fetch",
    async () => new Response("busy", { status: 429 }),
  );

  await assert.rejects(findShops("Test City"), (error: unknown) => {
    assert.ok(error instanceof MapServerError);
    assert.match(error.message, /returned error 429/);
    return true;
  });
});

test("a search the map server could not finish is not an empty list", async (t) => {
  t.mock.method(console, "log", () => {});
  const answers = [
    CITY,
    { elements: [], remark: "runtime error: Query timed out" },
  ];
  t.mock.method(globalThis, "fetch", async () =>
    Response.json(answers.shift()),
  );

  await assert.rejects(findShops("Test City"), (error: unknown) => {
    assert.ok(error instanceof MapServerError);
    assert.match(error.message, /could not finish the search/);
    return true;
  });
});
