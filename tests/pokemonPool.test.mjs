import assert from "node:assert/strict";
import { test } from "node:test";
import { normalizePokemon, pokemonQuery } from "../app/api/pokemon/normalize.ts";

test("Pokédex lookup scores the same species the same way in every form", () => {
  const pikachu = normalizePokemon(25, "pikachu", ["electric"]);
  assert.equal(pikachu.favourites, 701);
  assert.equal(pikachu.gender, "Gen 1");
  assert.equal(pikachu.name.native, "Electric");
  const mega = normalizePokemon(10034, "charizard-mega-x", ["dragon", "fire"]);
  assert.equal(mega.name.full, "Mega Charizard X");
  assert.equal(mega.name.native, "Fire / Dragon");
  assert.equal(mega.favourites, normalizePokemon(6, "charizard", ["fire", "flying"]).favourites);
  assert.equal(mega.favourites, 675);
  assert.equal(normalizePokemon(1001, "wo-chien", []).name.full, "Wo-Chien");
  assert.equal(normalizePokemon(1002, "mr-mime-galar", []).name.full, "Galarian Mr. Mime");
  assert.equal(normalizePokemon(785, "tapu-koko", []).name.full, "Tapu Koko");
});

test("common display names and zero-padded numbers resolve to PokéAPI keys", () => {
  for (const [input, slug] of [
    [" #0025 ", "25"], ["Mr. Mime", "mr-mime"], ["Alolan Raichu", "raichu-alola"],
    ["Galarian Mr. Mime", "mr-mime-galar"], ["Mega Charizard X", "charizard-mega-x"],
    ["Farfetch’d", "farfetchd"], ["Nidoran♀", "nidoran-f"], ["Flabébé", "flabebe"],
    ["Pikachu (Gigantamax)", "pikachu-gmax"], ["/", ""], ["", ""],
  ]) assert.equal(pokemonQuery(input), slug);
});
