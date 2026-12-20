import { test } from "node:test";
import assert from "node:assert/strict";
import { openings, openingLinks } from "../app/amq/openings.ts";
import { audioEnvelope, matchesOpening, reverseChannels, shuffleOpenings, trackFromFilename } from "../app/lib/openingQuiz.ts";

test("every opening has a unique slug and an audio stream with a consistent credit", () => {
  assert.equal(openings.length, 63);
  assert.equal(new Set(openings.map(o => o.slug)).size, openings.length);
  assert.equal(new Set(openings.map(o => o.file)).size, openings.length);
  for (const o of openings) {
    assert.match(openingLinks(o).audioUrl, /^https:\/\/a\.animethemes\.moe\/[\w-]+-OP1[\w-]*\.ogg$/);
    assert.ok(o.sourceSlug && o.song);
    assert.equal(matchesOpening(o.title, o), true);
    assert.equal(matchesOpening(o.slug, o), true);
    assert.equal(matchesOpening("   ", o), false);
  }
});

test("accept aliases and punctuation variants while rejecting unrelated fragments", () => {
  const find = slug => openings.find(o => o.slug === slug);
  const attack = find("shingeki_no_kyojin");
  for (const name of ["Attack on Titan!", "Shingeki no Kyojin", "aot", "進撃の巨人"]) {
    assert.equal(matchesOpening(name, attack), true);
  }
  assert.equal(matchesOpening("tita", attack), false);
  assert.equal(matchesOpening("love", find("lovely_complex")), false);
  assert.equal(matchesOpening("K On", find("k_on")), true);
  assert.equal(matchesOpening("Hunter x Hunter", find("hunter_x_hunter_2011")), true);
  assert.equal(matchesOpening("Madoka Magica", find("mahou_shoujo_madoka_magica")), true);
});

test("shuffling preserves the collection without immediate cycle repeats", () => {
  const previous = openings[0].file;
  const queue = shuffleOpenings(openings, previous);
  assert.notEqual(queue[0].file, previous);
  assert.equal(openings[0].file, previous);
  assert.deepEqual(new Set(queue), new Set(openings));
});

test("local tracks are named by the first filename segment", () => {
  const entry = trackFromFilename("Anime_Title – First Song - Remix.mp3", 4);
  assert.equal(entry.title, "Anime Title");
  assert.equal(entry.song, "First Song – Remix");
  assert.equal(matchesOpening("anime title", entry), true);
});

test("reverse every audio channel and restore the exact waveform after the answer", () => {
  const data = [new Float32Array([0, 0.25, -1, 0.5]), new Float32Array([1, 0, 0, -1])];
  const before = structuredClone(data);
  const buffer = { numberOfChannels: 2, getChannelData: ch => data[ch] };
  reverseChannels(buffer);
  assert.deepEqual([...data[0]], [0.5, -1, 0.25, 0]);
  assert.deepEqual([...data[1]], [-1, 0, 0, 1]);
  assert.deepEqual(audioEnvelope(data[0], 2), [100, 25]);
  reverseChannels(buffer);
  assert.deepEqual(data, before);
});
