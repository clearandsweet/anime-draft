import test from "node:test";
import assert from "node:assert/strict";
import { cached } from "../app/api/shelf/cache.ts";

// Stay on the in-process cache even in a developer shell with KV configured.
for (const key of Object.keys(process.env)) {
  if (/^(?:KV_|UPSTASH_REDIS_)/.test(key)) delete process.env[key];
}

test("concurrent lookups share a request and a cached result", async () => {
  let calls = 0;
  const getValue = () => cached("concurrent", 60, async () => {
    calls++;
    await Promise.resolve();
    return ["listing"];
  });
  const values = await Promise.all(Array.from({ length: 12 }, getValue));
  assert.equal(calls, 1);
  assert.ok(values.every(value => value[0] === "listing"));
  await getValue();
  assert.equal(calls, 1);
});

test("a failed upstream lookup can be retried immediately", async () => {
  await assert.rejects(cached("recover", 60, async () => { throw new Error("busy"); }), /busy/);
  assert.equal(await cached("recover", 60, async () => "retry"), "retry");
});
