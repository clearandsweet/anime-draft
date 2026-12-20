import test from "node:test";
import assert from "node:assert/strict";
import { readMalList } from "../app/lib/malList.ts";

const page = Array.from({ length: 300 }, (_, index) => ({ anime_id: index + 1 }));

test("a public list may have more than one page with overlapping entries", async () => {
  const offsets = [];
  const items = await readMalList("Example", 2, async url => {
    assert.equal(url.searchParams.get("status"), "2");
    offsets.push(url.searchParams.get("offset"));
    return Response.json(offsets.length === 1 ? page : [{ anime_id: 300 }, { anime_id: 301 }]);
  });
  assert.deepEqual(offsets, ["0", "300"]);
  assert.equal(items.length, 301);
  assert.equal(items.at(-1).anime_id, 301);
});

test("a server ignoring offset cannot cause repeated list fetches", async () => {
  let requests = 0;
  const items = await readMalList("Example", 7, async () => {
    requests++;
    return Response.json(page);
  });
  assert.equal(items.length, 300);
  assert.equal(requests, 2);
});

test("invalid responses and private lists do not look like empty pools", async () => {
  await assert.rejects(readMalList("Example", 2, async () => new Response("<html>")), /invalid list/);
  await assert.rejects(readMalList("Example", 2, async () => new Response(null, { status: 403 })), /private list/);
  await assert.rejects(readMalList("Example", 2, async () => new Response(null, { status: 429 })), /429/);
});
