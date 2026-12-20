import assert from "node:assert/strict";
import test from "node:test";

import { getDraftActivity } from "../app/lib/draftActivity.ts";
import { restoredDraft } from "../app/api/lobby/archive34.ts";
import {
  filterDraftActivity,
  getDraftTextFile,
  getDraftRecapRoute,
  getDraftRecapText,
  getDraftRecapTitle,
} from "../app/lib/draftRecapShare.ts";

test("builds permanent recap routes for both draft types", () => {
  assert.equal(
    getDraftRecapRoute("anime", "ABC 123"),
    "/lobby/ABC%20123/vote"
  );
  assert.equal(
    getDraftRecapRoute("pokemon", "PIKA/25"),
    "/pokemon-lobby/PIKA%2F25/vote"
  );
});

test("builds a friendly anime recap with boards and award highlights", () => {
  assert.equal(getDraftRecapTitle("anime", "42"), "Anime Draft #42 Recap");
  assert.equal(
    getDraftRecapText({
      draftType: "anime",
      lobbyId: "42",
      playerNames: [" Kai ", "Mina"],
      completedPicks: 20,
      presetLabel: "Chaos",
      awards: [
        {
          title: "Opening Move",
          characterName: "Naruto",
          playerName: "Kai",
        },
        {
          title: "Fan Favorite",
          characterName: "Gojo",
          playerName: "Mina",
        },
      ],
    }),
    [
      "Anime Draft #42 is complete: 2 players, 20 picks, Chaos format.",
      "Boards: Kai, Mina.",
      "Highlights: Opening Move - Naruto (Kai); Fan Favorite - Gojo (Mina).",
      "See the boards and vote for your favorites.",
    ].join("\n")
  );
});

test("handles a minimal Pokémon recap and singular labels", () => {
  assert.equal(
    getDraftRecapTitle("pokemon", "PK1"),
    "Pokémon Draft #PK1 Recap"
  );
  assert.equal(
    getDraftRecapText({
      draftType: "pokemon",
      lobbyId: "PK1",
      playerNames: ["Red", " "],
      completedPicks: 1.8,
      presetLabel: "",
    }),
    [
      "Pokémon Draft #PK1 is complete: 1 player, 1 pick, Classic format.",
      "Boards: Red.",
      "See the boards and vote for your favorites.",
    ].join("\n")
  );
});

test("limits highlights and skips incomplete awards", () => {
  const text = getDraftRecapText({
    draftType: "anime",
    lobbyId: "LIMIT",
    playerNames: [],
    completedPicks: -10,
    presetLabel: "Blitz",
    awards: [
      { title: "One", characterName: "A", playerName: "Kai" },
      { title: "Two", characterName: "B", playerName: "Mina" },
      { title: "", characterName: "Skipped", playerName: "Ren" },
      { title: "Three", characterName: "C", playerName: "Ren" },
      { title: "Four", characterName: "D", playerName: "Ari" },
      { title: "Five", characterName: "E", playerName: "Ash" },
    ],
  });

  assert.match(text, /0 players, 0 picks/);
  assert.match(text, /One - A/);
  assert.match(text, /Four - D/);
  assert.doesNotMatch(text, /Five - E/);
  assert.doesNotMatch(text, /Skipped/);
  assert.doesNotMatch(text, /Boards:/);
});

test("pick history matches across names and slots and treats #numbers and rounds as exact", () => {
  const log = getDraftActivity(restoredDraft());
  assert.equal(filterDraftActivity(log, "  "), log);
  assert.deepEqual(filterDraftActivity(log, " Kai   HARUHI "), [log[76]]);
  assert.deepEqual(filterDraftActivity(log, "pick 7"), [log[6]]);
  assert.deepEqual(filterDraftActivity(log, "#77 kai"), [log[76]]);
  assert.deepEqual(filterDraftActivity(log, "round 1"), log.slice(0, 8));
  assert.deepEqual(filterDraftActivity(log, "Round 10 Kai"), [log[76]]);
  assert.equal(filterDraftActivity(log, "Wildcard").length, 8);
  assert.deepEqual(filterDraftActivity(log, "#81"), []);
  assert.equal(filterDraftActivity([{ ...log[0], slot: "Pokémon" }], "pokemon").length, 1);
});

test("the text download keeps every recorded board and pick, without votes or profile data", () => {
  const lobby = restoredDraft();
  const file = getDraftTextFile({
    title: lobby.archiveTitle, completedAt: lobby.completedAt, presetLabel: "Classic",
    url: "https://example.com/lobby/34/vote", players: lobby.players,
    events: getDraftActivity(lobby),
  });
  assert.match(file, /Plumma Summa Anime Draft 2025/);
  assert.equal((file.match(/^  [^\r\n]+ — /gm) ?? []).length, 80);
  assert.equal((file.match(/^Round \d+ · #\d+/gm) ?? []).length, 80);
  assert.equal((file.match(/ · Popularity /g) ?? []).length, 8);
  assert.match(file, /Round 10 · #77 · Kai · .+ — Haruhi/);
  assert.doesNotMatch(file, /anilistcdn|ipHash|recordedStandings|manageKey/);
});

test("skips don't consume pick numbers and legacy boards never invent missing turns", () => {
  const lobby = restoredDraft();
  const skip = { ...lobby.history[1], slot: "AUTO_SKIP" };
  const events = getDraftActivity({ ...lobby, history: [skip, lobby.history[0]] });
  assert.equal(events[0].pickNumber, null);
  assert.deepEqual(filterDraftActivity(events, "skipped"), [events[0]]);
  assert.deepEqual(filterDraftActivity(events, "#1"), [events[1]]);
  const data = {
    title: "Pokémon Draft #1", url: "https://example.com/pokemon-lobby/1/vote",
    completedAt: lobby.completedAt, presetLabel: "Blitz",
    players: [{ name: "X\r\nY", slots: { Starter: null } }],
  };
  const file = getDraftTextFile({ ...data, events });
  assert.match(file, /X Y\r\n  Starter — No pick/);
  assert.match(file, /Skipped · King · Timer expired/);
  assert.match(file, /#1 · Sock Puppet Dannie/);
  const old = getDraftTextFile({ ...data, events: [] });
  assert.match(old, /pick order was not recorded/);
  assert.doesNotMatch(old, /undefined|NaN|Round 1/);
});

