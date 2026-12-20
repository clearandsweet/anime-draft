// Run from this checkout after "npx next build". Never connect to a
// deployed site or a shared Redis instance when exercising writes.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdtemp, readdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { once } from "node:events";
import next from "next";

if ((await readdir(".")).some(name => /^\.env(?:$|\.)/.test(name))) {
  throw new Error("Run this check in a clean checkout without .env files.");
}
for (const name of Object.keys(process.env)) {
  if (/^(KV_|UPSTASH_|VERCEL_|LOBBY_DELETE_PASSWORD)/.test(name)) delete process.env[name];
}
process.env.NODE_ENV = "production";
const dir = await mkdtemp(path.join(tmpdir(), "local-draft-check-"));
process.env.LOBBIES_DIR = dir;
await writeFile(path.join(dir, "index.json"), JSON.stringify({ nextId: 34, list: [] }));
const app = next({ dev: false, hostname: "127.0.0.1" });
await app.prepare();
const server = createServer(app.getRequestHandler());
server.listen(0, "127.0.0.1");
await once(server, "listening");
const base = "http://127.0.0.1:" + server.address().port + "/api/";
async function request(url, body, status = 200, user = "test-browser", method = "POST") {
  const response = await fetch(base + url, {
    method: body ? method : "GET",
    headers: { "Content-Type": "application/json", "User-Agent": user },
    redirect: "error", body: JSON.stringify(body),
  });
  const data = await response.json();
  assert.equal(response.status, status, url + " " + JSON.stringify(data).slice(0, 180));
  return data;
}

try {
  // The featured ballot and the side games must be reachable before hydration.
  for (const [page, destinations] of [
    ["/", ["/play", "/explore", "/contact", "#library"]],
    ["/play", ["/draft", "/draft/pokemon", "/amq", "/blind-ranking", "/blind-ranking/custom"]],
    ["/explore", ["/shelf", "/mega-starmie", "/pokemon-cn-binder", "/fed-crypto"]],
  ]) {
    const response = await fetch(new URL(page, base), { redirect: "error" });
    assert.equal(response.status, 200, page);
    const html = await response.text();
    const links = new Set(Array.from(html.matchAll(/<a\b[^>]*?\bhref="([^"]+)"/g), match => match[1]));
    assert.ok(links.has("https://animedraft.godisaloli.com/lobby/34/vote"), page + " missing ballot");
    for (const href of destinations) assert.ok(links.has(href), page + " missing " + href);
  }

  const rooms = await request("lobbies");
  assert.deepEqual(rooms.lobbies.map(r => r.id), ["34"]);
  assert.equal(rooms.allowPasswordDelete, false);
  await request("lobby/123456/state", undefined, 404);
  const restored = await request("lobby/34/state");
  assert.equal(restored.history.length, 80);
  assert.equal(restored.players.length, 8);
  await request("lobby/34/start", { meName: "Kai" }, 409);
  await request("lobby/34/join", { name: "new player" }, 409);
  await request("lobbies/34", { manageKey: "delete" }, 403, undefined, "DELETE");
  await request("lobby/34/votes", { first: "p1", second: "p1", third: "p2" }, 400);
  await request("lobby/34/votes", { first: "p42", second: "p1", third: "p2" }, 400);
  const ballot = { first: "p3", second: "p7", third: "p1" };
  const results = await request("lobby/34/votes", ballot, 201);
  assert.equal(results.ballots, 1);
  assert.equal(results.totals.p3.points, 3);
  assert.equal(results.totals.p8.points, 0);
  assert.equal(results.recordedStandings.p8.points, 4);
  await request("lobby/34/votes", ballot, 409);
  const anonymous = await request("lobby/34/votes", undefined, 200, "other-browser");
  assert.equal(anonymous.totals, null);
  assert.equal(anonymous.recordedStandings, undefined);
  await Promise.all(Array.from({ length: 8 }, (_, i) =>
    request("lobby/34/votes", ballot, 201, "concurrent-user-" + i)));
  assert.equal((await request("lobby/34/votes")).ballots, 9);

  for (const draftType of ["anime", "pokemon"]) {
    const { id, manageKey, state } = await request("lobbies", { draftType, preset: "blitz" });
    assert.equal(id, draftType === "anime" ? "34-live" : "35");
    const room = "lobby/" + id + "/";
    const file = path.join(dir, (id === "34-live" ? "34" : id) + ".json");
    assert.equal(state.timerDuration, 60);
    assert.equal(state.slotNames.length, 6);
    assert.equal((await request(room + "votes")).ballots, 0);
    await request("lobbies/" + id, { manageKey: "delete" }, 403, undefined, "DELETE");
    await request(room + "join", { name: "Host" });
    await request(room + "join", { name: "Player" });
    const started = await request(room + "start", { meName: "Host" });
    const initial = await readFile(file, "utf8");
    assert.ok(started.draftActive);
    await request(room + "start", { meName: "Host" }, 400);
    const projected = await request(room + "state?version=" + started.version);
    assert.ok(projected.unchanged);
    assert.equal(projected.players, undefined);
    assert.equal(await readFile(file, "utf8"), initial);
    await request(room + "pause", { meName: "Host" });
    assert.equal((await request(room + "state")).isPaused, true);
    await request(room + "pause", { meName: "Host" });
    let current = await request(room + "state");
    current.lastTickAt -= 61000;
    await writeFile(file, JSON.stringify(current));
    await Promise.all(Array.from({ length: 4 }, () => request(room + "state")));
    current = await request(room + "state");
    assert.equal(current.history.length, 1);
    assert.equal(current.history[0].slot, "AUTO_SKIP");
    await request(room + "undo", { meName: "Host" });
    current = await request(room + "state");
    assert.equal(current.history.length, 0);
    for (let i = 1; i <= 12; i++) {
      const player = current.players[current.currentPlayerIndex];
      current = await request(room + "pick", {
        actingName: player.name,
        slotName: Object.keys(player.slots).find(key => !player.slots[key]),
        chosen: { id: i, name: { full: "Pick " + i, native: "" }, gender: "", image: { large: "" }, favourites: i },
      });
    }
    assert.equal(current.draftActive, false);
    assert.equal(current.completedAt, null);
    const live = await request("lobbies?status=active&draftType=" + draftType);
    assert.equal(live.lobbies[0].id, id);
    await request(room + "votes", { first: "p1" }, 400);
    const closed = await request(room + "finish", { meName: "Host" });
    assert.ok(closed.completedAt);
    await request(room + "votes", { first: "p1" }, 201);
    await request(room + "undo", { meName: "Host" }, 409);
    await request(room + "start", { meName: "Host" }, 409);
    assert.deepEqual(await request(room + "state"), closed);
    await request("lobbies/" + id, { manageKey }, 200, undefined, "DELETE");
    await request(room + "state", undefined, 404);
    assert.deepEqual(await request("lobby/34/state"), restored);
    assert.equal((await request("lobby/34/votes")).ballots, 9);
  }
  console.log("Passed navigation, archive, ballot, concurrent updates, alias, clock, draft and deletion checks.");
} finally {
  server.closeAllConnections();
  server.close();
  await app.close();
}
