import assert from "node:assert/strict";
import test from "node:test";
import {
  parseDeckList, validateDeck, simulate, SAMPLE_DECK,
} from "../app/mega-starmie/simulation.mjs";

test("the example export has 60 cards, 13 basics and distinct kinds of water", () => {
  const cards = parseDeckList(SAMPLE_DECK);
  validateDeck(cards);
  assert.equal(cards.length, 60);
  assert.equal(cards.filter(c => c.isBasic).length, 13);
  assert.equal(cards.filter(c => c.type === "water_energy").length, 6);
  assert.equal(cards.filter(c => c.type === "bubbly_water_energy").length, 3);
});

test("invalid lists never produce percentages", async () => {
  assert.throws(() => parseDeckList("999999999999 Staryu"), /quantity/);
  assert.throws(() => parseDeckList("60 Staryu\n1 Snorunt"), /60 cards/);
  await assert.rejects(simulate(parseDeckList("1 Snorunt"), 2), /1 of 60/);
  await assert.rejects(simulate(parseDeckList("60 Basic {W} Energy"), 2), /Basic Pokémon/);
  await assert.rejects(simulate(parseDeckList(SAMPLE_DECK), 0), /number of hands/);
});

test("progress yields between batches and cancelled jobs do not finish", async () => {
  const steps = [];
  const cards = parseDeckList(SAMPLE_DECK);
  await assert.rejects(simulate(cards, 250, "always", async (n) => {
    steps.push(n);
    if (n === 100) throw new Error("Cancelled");
  }, 50), /Cancelled/);
  assert.deepEqual(steps, [50, 100]);
});

test("every hand belongs to a single outcome per turn order under both policies", async () => {
  for (const mode of ["smart", "always"]) {
    const steps = [];
    const stats = await simulate(parseDeckList(SAMPLE_DECK), 350, mode, n => steps.push(n), 100);
    assert.deepEqual(steps, [100, 200, 300]);
    for (const counts of [stats.outcome, stats.outcomeFirst]) {
      assert.equal(Object.values(counts).reduce((a,b) => a + b, 0), 350);
    }
    assert.ok(stats.c1_eff <= stats.c1_ok);
    assert.ok(stats.c1_success <= stats.c1_attack);
    assert.ok(stats.c1_attack <= stats.c1_ok);
    assert.ok(stats.either_success >= Math.max(stats.c2a_success, stats.c2b_success, stats.c3_success));
    assert.ok(stats.either_success <= stats.c2a_success + stats.c2b_success + stats.c3_success);
  }
});
