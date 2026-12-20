import assert from "node:assert/strict";
import { test } from "node:test";
import { archiveMeta, recordedStandings, restoredDraft } from "../app/api/lobby/archive34.ts";
import { filterDraftRooms } from "../app/lib/draftRoomDiscovery.ts";
import { getDraftAwards } from "../app/lib/draftAwards.ts";
import { getRequiredVoteSelections } from "../app/api/lobby/votesLogic.ts";

test("lobby 34 restores the eight original boards and their recorded totals", () => {
  const state = restoredDraft();
  assert.equal(archiveMeta.id, "34");
  assert.equal(state.completedAt, "2025-12-14T23:47:07.000Z");
  assert.equal(state.draftActive, false);
  assert.equal(state.players.length, 8);
  assert.equal(new Set(state.draftedIds).size, 80);
  assert.deepEqual(state.players.map(p => [p.name, p.popularityTotal]), [
    ["Sock Puppet Dannie", 7865], ["King", 30749], ["Gizmo", 52580], ["Kai", 31987],
    ["Som", 21082], ["Ed", 71815], ["Mike", 31929], ["Nick", 56414],
  ]);
  for (const player of state.players) {
    assert.deepEqual(Object.keys(player.slots), state.slotNames);
    assert.ok(Object.values(player.slots).every(pick => pick?.id && pick?.name.full && pick?.image.large));
  }
  assert.deepEqual(filterDraftRooms([archiveMeta], { query: "plumma" }), [archiveMeta]);
  assert.deepEqual(filterDraftRooms([archiveMeta], { query: "#34" }), [archiveMeta]);
  state.players[0].slots.Waifu = null;
  assert.ok(restoredDraft().players[0].slots.Waifu);
});

test("the recorded picks form ten complete snake rounds with each board slot used once", () => {
  const { players, history, lastPick, draftedIds } = restoredDraft();
  assert.equal(history.length, 80);
  assert.deepEqual(history.slice(0, 8).map(entry => entry.char.name.full), [
    "Touta Matsuda", "Makoto Itou", "Chizuru Ichinose", "Holo",
    "Ai Ooto", "Nina Tucker", "Rika Furude", "Mr. Popo",
  ]);
  assert.equal(lastPick.char.name.full, "Emilico");
  const used = new Set();
  for (const [i, entry] of history.entries()) {
    assert.equal(entry.previousRound, Math.floor(i / 8) + 1);
    assert.equal(entry.playerIndex, i % 16 < 8 ? i % 8 : 7 - i % 8);
    assert.equal(entry.char.id, players[entry.playerIndex].slots[entry.slot].id);
    assert.equal(entry.char.id, draftedIds[i]);
    used.add(entry.playerIndex + "-" + entry.slot);
  }
  assert.equal(used.size, 80);
  assert.deepEqual(getDraftAwards(history, players).map(a => a.id), ["opening-move", "final-flourish"]);
});

test("historical standings remain separate from the board and new ballots", () => {
  const state = restoredDraft();
  assert.equal(getRequiredVoteSelections(state.players.length), 3);
  assert.equal("recordedStandings" in state, false);
  for (const place of ["first", "second", "third"]) {
    assert.equal(Object.values(recordedStandings).reduce((n, v) => n + v[place], 0), 2);
  }
  assert.deepEqual(recordedStandings.p8, { first: 0, second: 2, third: 0, points: 4 });
  assert.ok(state.players.every(p => recordedStandings[p.id]));
});
