// ─────────────────────────────────────────────────
// CARD CATEGORIZATION
// ─────────────────────────────────────────────────

// Order matters: more specific patterns first (bubbly before water, genesect_ex before genesect).
const TR = "(team\\s*rocket['’]?s?\\s*|tr['’]?s?\\s*)"; // straight or curly apostrophe
const CARD_TYPES = {
  staryu: /\bstaryu\b/i,
  starmie: /\bstarmie\b/i,          // Mega Starmie ex (POR) — Jet Blow {W} / Nebula Beam {C}{C}{C}
  snorunt: /\bsnorunt\b/i,
  froslass: /\bfroslass\b/i,        // Mega Froslass ex (ASC) — Resentful Refrain {W}
  meowth_ex: /\bmeowth\s*ex\b/i,
  mew_ex: /\bmew(\s*ex)?\b/i,       // "Mew" or "Mew ex" (\b stops it matching Mewtwo)
  psyduck: /\bpsyduck\b/i,
  budew: /\bbudew\b/i,             // Budew (PRE) — Itchy Pollen, 0 retreat
  latias_ex: /\blatias\s*ex\b/i,
  tatsugiri: /\btatsugiri\b/i,
  munkidori: /\bmunkidori\b/i,
  genesect_ex: /\bgenesect\s*ex\b/i,
  genesect: /\bgenesect\b/i,
  carmine: /\bcarmine\b/i,
  boss: /\bboss['’]?s?\s*orders\b/i,
  pokemon_catcher: /\bpok[eé]mon\s*catcher\b/i, // Item: flip a coin, heads → gust (Prime Catcher is a different card)
  hilda: /\bhilda\b/i,
  lillies: /\blillie['’]?s?\s*determination\b/i,
  wally: /\bwally['’]?s?\s*compassion\b/i,
  judge: /\bjudge\b/i,
  lucian: /\blucian\b/i,
  salvatore: /\bsalvatore\b/i,
  pokegear: /\bpok[eé]gear\b/i,
  pokepad: /\bpok[eé]\s*pad\b/i,
  poffin: /\bpoffin\b/i,
  ultra_ball: /\bultra\s*ball\b/i,
  nest_ball: /\bnest\s*ball\b/i,
  air_balloon: /\b(air\s*balloon|rescue\s*board)\b/i, // Rescue Board (−1) = Balloon for our 1-retreat basics
  call_bell: /\bcall\s*bell\b/i,       // Item: going second, first turn only → any Supporter
  scoop_up: /\bscoop\s*up\s*cyclone\b/i,
  secret_box: /\bsecret\s*box\b/i,     // ACE SPEC: discard 3 → Item + Tool + Supporter + Stadium
  surfing_beach: /\bsurfing\s*beach\b/i,
  energy_search: /\benergy\s*search\b/i,
  bubbly_water_energy: /\bbubbly\b.*\benergy\b/i,     // Special Energy — Energy Search can't fetch it
  water_energy: /(\bwater\b|\{W\})\s*energy\b/i,      // "Water Energy" or PTCGL's "Basic {W} Energy"
  ignition_energy: /\bignition\s*energy\b/i,
  switch_card: /\bswitch\b(?!\s*(cart|catcher))/i,
  tr_mimikyu: new RegExp(`\\b${TR}mimikyu\\b`, "i"),
  tr_articuno: new RegExp(`\\b${TR}articuno\\b`, "i"),
  tr_zubat: new RegExp(`\\b${TR}zubat\\b`, "i"),
};

export const ZERO_RETREAT = new Set(["tr_mimikyu", "mew_ex", "budew"]);
export const NONZERO_RETREAT = new Set([
  "staryu", "snorunt", "meowth_ex", "tr_zubat", "tr_articuno",
  "tatsugiri", "latias_ex", "munkidori", "genesect", "genesect_ex", "psyduck",
]);
// Rule Box basics — Poké Pad can't fetch these
const RULE_BOX = new Set(["meowth_ex", "mew_ex", "latias_ex", "genesect_ex"]);
// Basics with ≤70 HP that matter as fetch targets — Buddy-Buddy Poffin eligible
const POFFIN_OK = new Set(["staryu", "snorunt", "tatsugiri", "budew"]);
// Water basics — Surfing Beach can swap an Active one with a Benched one
const WATER_BASICS = new Set(["staryu", "snorunt", "psyduck"]);

export const BASIC_TYPES = new Set([
  "staryu", "snorunt", "meowth_ex", "mew_ex",
  "tr_mimikyu", "tr_articuno", "tr_zubat",
  "tatsugiri", "latias_ex",
  "munkidori", "genesect", "genesect_ex", "psyduck", "budew",
  "basic_pokemon",
]);

const EVOLUTION_PATTERNS = [
  /\bstarmie\b/i, /\bpersian\b/i, /\braichu\b/i, /\bcharizard\b/i,
  /\bblastoise\b/i, /\bvenusaur\b/i, /\bgallade\b/i,
  /\binteleon\b/i, /\bdrizzile\b/i, /\bdragapult\b/i, /\bdrakloak\b/i,
  /\bkirlia\b/i, /\bgardevoir\b/i, /\bdudunsparce\b/i,
  /\bbaxcalibur\b/i, /\bnoivern\b/i, /\bfrosmoth\b/i,
  /\bmeganium\b/i, /\bmienshao\b/i, /\bclefable\b/i, /\bazumarill\b/i,
  /\bmilotic\b/i, /\bludicolo\b/i, /\blombre\b/i, /\bdragalge\b/i,
  /\bcrobat\b/i, /\bgolbat\b/i, /\bivysaur\b/i, /\bcharmeleon\b/i,
  /\bwartortle\b/i, /\bpidgeotto\b/i, /\bpidgeot\b/i,
  /\bninetales\b/i, /\bwigglytuff\b/i, /\barcanine\b/i,
  /\bpoliwhirl\b/i, /\bpoliwrath\b/i, /\bkadabra\b/i, /\balakazam\b/i,
  /\bmachoke\b/i, /\bmachamp\b/i, /\btentacruel\b/i, /\bgraveler\b/i,
  /\bgolem\b/i, /\bslowbro\b/i, /\bmagneton\b/i, /\bhaunter\b/i,
  /\bgengar\b/i, /\bhypno\b/i, /\bkingler\b/i, /\belectrode\b/i,
  /\bexeggutor\b/i, /\bmarowak\b/i, /\bweezing\b/i,
  /\brhydon\b/i, /\brhyperior\b/i, /\bseadra\b/i,
  /\bgyarados\b/i, /\bvaporeon\b/i, /\bjolteon\b/i, /\bflareon\b/i,
  /\bdragonair\b/i, /\bdragonite\b/i, /\bambipom\b/i, /\bcinccino\b/i,
  /\bfroslass\b/i, /\bgolduck\b/i, /\bferaligatr\b/i, /\bcroconaw\b/i,
  /\bweavile\b/i, /\bglalie\b/i,
];

function categorizeCard(name, inPokemonSection) {
  for (const [key, pattern] of Object.entries(CARD_TYPES)) {
    if (pattern.test(name)) return key;
  }
  for (const p of EVOLUTION_PATTERNS) {
    if (p.test(name)) return "evolution_pokemon";
  }
  if (inPokemonSection) return "basic_pokemon";
  if (/\bex\b/i.test(name)) return "basic_pokemon";
  if (/energy/i.test(name)) return "energy";
  return "other";
}

// Accepts the PTCGL export as-is: "Pokémon: 17" headers, "Basic {W} Energy MEE 11", "Total Cards: 60".
export function parseDeckList(text) {
  const lines = text.trim().split("\n");
  const cards = [];
  let currentSection = "unknown";

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    const secMatch = trimmed.match(/^(Pok[eé]mon|Trainer|Energy|Total(?:\s+Cards)?)\s*:/i);
    if (secMatch) {
      const s = secMatch[1].toLowerCase();
      currentSection = /pok/i.test(s) ? "pokemon" : /train/i.test(s) ? "trainer" : /energy/i.test(s) ? "energy" : "unknown";
      continue;
    }
    if (/^\d+\s*$/.test(trimmed)) continue;

    const m = trimmed.match(/^\*?\s*(\d+)\s+(.+)$/);
    if (!m) continue;
    const count = parseInt(m[1], 10);
    if (!Number.isSafeInteger(count) || count > 60 || count < 1) {
      throw new Error("Each line needs a quantity between 1 and 60.");
    }
    if (cards.length + count > 60) throw new Error("Found more than 60 cards. Check the quantities in your deck list.");
    // Strip trailing "SET 123" — set codes may contain digits (e.g. 30C) but need at least one letter
    const name = (m[2].trim().replace(/\s+(?=[A-Z0-9-]*[A-Z])[A-Z0-9-]{2,6}\s+\d+.*$/, "").trim()) || m[2].trim();
    const type = categorizeCard(name, currentSection === "pokemon");

    for (let i = 0; i < count; i++) {
      cards.push({ name, type, isBasic: BASIC_TYPES.has(type) });
    }
  }
  return cards;
}

// ─────────────────────────────────────────────────
// SIMULATION
// ─────────────────────────────────────────────────

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const has = (cards, t) => cards.some((c) => c.type === t);
const cnt = (cards, t) => cards.filter((c) => c.type === t).length;
function topHas(arr, n, t) {
  const m = Math.min(n, arr.length);
  for (let i = 0; i < m; i++) if (arr[i].type === t) return true;
  return false;
}

const METHODS = ["direct", "via_call_bell", "via_secret_box", "via_pokegear", "via_meowth", "via_scoop_meowth", "via_ultraball_meowth", "via_tatsugiri", "via_catcher"];
const CARMINE_ROUTES = ["direct", "via_pokegear", "via_meowth", "via_ultraball_meowth", "via_secret_box"];
let SCOOP_REPLAY = true; // Scoop Up an Active Meowth ex, then replay it for Last-Ditch Catch (false = Scoop only switches)
let DISCARDS = true; // charge discard costs: Ultra Ball 2, Secret Box 3, paid only from cards the combo doesn't need

// Cards in hand a turn-1 combo never uses, so they can pay discard costs: other Supporters/Trainers,
// Megas stuck in hand (Salvatore can't use them), Carmine going second, a Secret Box you're not playing,
// spare energy (keep 1), spare Salvatore (keep 1), Energy Search when a {W} is already in hand, copies of
// a Basic past 2 (one may be Active, one may be needed). On top of this, each plan adds whatever it leaves
// unused: Pokégear / Call Bell (once the Supporter is secured), Switch / Scoop Up / Air Balloon / Stadium,
// and search cards (Nest Ball, Poffin, Poké Pad, spare Ultra Ball) — see planFeasible / canFetch.
const JUNK_TYPES = new Set(["other", "carmine", "starmie", "froslass", "evolution_pokemon", "energy", "secret_box",
  "pokemon_catcher", "boss", "hilda", "lillies", "wally", "judge", "lucian"]);
function junkCount(hh) {
  let n = 0; const c = {};
  for (const x of hh) { if (JUNK_TYPES.has(x.type)) n++; else c[x.type] = (c[x.type] || 0) + 1; }
  const en = (c.water_energy || 0) + (c.bubbly_water_energy || 0) + (c.ignition_energy || 0);
  n += Math.max(0, en - 1) + Math.max(0, (c.salvatore || 0) - 1);
  const es = c.energy_search || 0;
  n += (c.water_energy || c.bubbly_water_energy) ? es : Math.max(0, es - 1);
  for (const t in c) if (BASIC_TYPES.has(t)) n += Math.max(0, c[t] - 2);
  return n;
}
const BOX_ITEMS = ["ultra_ball", "poffin", "nest_ball", "switch_card", "energy_search", null]; // Secret Box Item picks
function emptyMethods() { const o = {}; METHODS.forEach(m => o[m] = 0); return o; }

// Going-second outcome buckets — every game lands in exactly one. g = group:
// "vn" attacks from a normal start · "vs" attacks after a forced Meowth ex start
// "nn" no attack, normal start      · "ns" no attack, forced Meowth ex start
// "bn" / "bs" no Mega attack, but Budew is Active at the end of turn 1 (backup: Itchy Pollen item lock)
export const OUTCOMES = [
  { k: "v_both",           g: "vn", label: "Either Mega can attack" },
  { k: "v_starmie",        g: "vn", label: "Only Starmie can attack" },
  { k: "v_froslass",       g: "vn", label: "Only Froslass can attack" },
  { k: "v_stuck_balloon",  g: "vs", label: "Meowth start → Air Balloon out" },
  { k: "v_stuck_scoop",    g: "vs", label: "Meowth start → Scoop Up out" },
  { k: "v_stuck_either",   g: "vs", label: "Meowth start → Balloon or Scoop (both in hand)" },
  { k: "v_stuck_box",      g: "vs", label: "Meowth start → Secret Box got the way out" },
  { k: "v_stuck_both",     g: "vs", label: "Meowth start → needed Balloon + Scoop" },
  { k: "v_stuck_other",    g: "vs", label: "Meowth start → other escape (Switch / Latias)" },
  { k: "b_budew",          g: "bn", label: "Backup: Budew Active turn 1" },
  { k: "b_stuck_budew",    g: "bs", label: "Meowth start → Budew Active turn 1" },
  { k: "n_setup",          g: "nn", label: "Salvatore reachable, attacker can't be set up" },
  { k: "n_salvatore",      g: "nn", label: "No way to reach Salvatore" },
  { k: "n_energy",         g: "nn", label: "No usable energy" },
  { k: "n_prized",         g: "nn", label: "Both Megas prized / in hand" },
  { k: "n_stuck_blocked",  g: "ns", label: "Meowth start, had an escape card, still blocked" },
  { k: "n_stuck_noescape", g: "ns", label: "Meowth start, no Balloon / Scoop / Switch" },
  { k: "n_stuck_norescue", g: "ns", label: "Meowth start, no rescue (can't bench a basic)" },
];

// Per-game solver. Given the turn hand (h, 8 cards), remaining deck (d) and the basics
// available to start Active (openTypes), decides whether a Supporter can be found AND
// the required Pokémon can end up where they need to be — with every search card, Switch,
// Scoop Up Cyclone, Air Balloon and the Surfing Beach swap spent at most once, and at most
// one retreat per turn.
// junkSpent: discards already paid this turn (Secret Box's 3) — they come out of the same junk.
function makeSolver(h, d, openTypes, orders = [d], junkSpent = 0) {
  const res = {
    UB: cnt(h, "ultra_ball"), NB: cnt(h, "nest_ball"), PF: cnt(h, "poffin"), PD: cnt(h, "pokepad"),
    SW: cnt(h, "switch_card"),
    SC: Math.min(1, cnt(h, "scoop_up")),   // ACE SPEC — Scoop the Active, promote from Bench
    AB: cnt(h, "air_balloon"),
    PG: cnt(h, "pokegear"),
    CB: cnt(h, "call_bell"),               // only usable going second, on your first turn
    SB: has(h, "surfing_beach") ? 1 : 0,   // Stadium effect: once per turn, Water ↔ Water
  };
  const latiasInHand = has(h, "latias_ex");
  // Discard budget for Ultra Ball (2 cards each): baseJ (always-spare cards, minus discards already paid)
  // + pj (Pokégear / Call Bell not spent on the Supporter) + whatever the plan leaves unused.
  const baseJ = junkCount(h) - junkSpent;
  const pgcb = cnt(h, "pokegear") + cnt(h, "call_bell"); // any Latias in hand can simply be benched this turn

  // Deck orders for "look at top N" effects. Look #0 sees the real top of deck; every later
  // look happens after a shuffle (Pokégear / Tatsugiri both shuffle), so it gets a fresh order.
  // `orders` can be shared between solvers for the same game so what-if checks see the same shuffles.
  const order =(k) => { while (orders.length <= k) orders.push(shuffle(d)); return orders[k]; };
  const lookHit = (sup, sizes) => sizes.some((s, k) => topHas(order(k), s, sup));

  // Can every requirement be fetched from deck with distinct search cards?
  // Reqs: a basic type (to Bench) or "meowth_hand" (Ultra Ball only — Meowth's ability needs it
  // played FROM HAND, so Nest Ball / Poffin putting it straight onto the Bench doesn't trigger it).
  const fetchMemo = new Map();
  // extraJunk: spare cards the calling plan leaves unused (see planFeasible); default = nothing used.
  function canFetch(reqs, extraJunk = pgcb + res.SW + res.SC + res.AB + res.SB) {
    const key = `${[...reqs].sort().join(",")}|${extraJunk}`;
    if (fetchMemo.has(key)) return fetchMemo.get(key);
    const need = {};
    for (const r of reqs) { const t = r === "meowth_hand" ? "meowth_ex" : r; need[t] = (need[t] || 0) + 1; }
    let ok = true;
    for (const t in need) if (cnt(d, t) < need[t]) ok = false;
    if (ok) {
      const pool = { UB: res.UB, NB: res.NB, PF: res.PF * 2, PD: res.PD }; // each Poffin = 2 slots
      // Every Ultra Ball played needs 2 other cards discarded: spare cards + search cards left unplayed
      // (a Poffin with both slots unused, Nest Balls, Poké Pads, other Ultra Balls).
      const paid = () => {
        const ubUsed = res.UB - pool.UB;
        if (!DISCARDS || ubUsed === 0) return true;
        return 2 * ubUsed <= baseJ + extraJunk + pool.NB + pool.PD + Math.floor(pool.PF / 2) + pool.UB;
      };
      const opts = (r) => {
        if (r === "meowth_hand") return ["UB"];
        const o = ["NB", "UB"];
        if (POFFIN_OK.has(r)) o.push("PF");
        if (!RULE_BOX.has(r)) o.push("PD");
        return o;
      };
      const rec = (i) => {
        if (i === reqs.length) return paid();
        for (const s of opts(reqs[i])) {
          if (pool[s] > 0) { pool[s]--; if (rec(i + 1)) return true; pool[s]++; }
        }
        return false;
      };
      ok = rec(0);
    }
    fetchMemo.set(key, ok);
    return ok;
  }

  // path = sequence of Active Pokémon, e.g. [Meowth ex, Snorunt]. Each transition is paid by
  // one of: Switch / Scoop Up Cyclone (swAvail of them), the Surfing Beach swap (Water → Water,
  // once), or a retreat. Max ONE retreat per turn, and it must be free (leaving Pokémon has 0 RC,
  // Air Balloon on it, or Latias ex in play). Paying retreat with Energy would burn the turn's
  // attachment the attack needs, so it's not allowed.
  const planMemo = new Map();
  // pj = Pokégear / Call Bell cards free to discard on this line.
  // payOK = a retreat may be paid with the turn's attachment (only when nothing has to attack).
  function planFeasible(path, reqs, swAvail = res.SW + res.SC, pj = pgcb, payOK = false) {
    const key = `${path.join(">")}|${[...reqs].sort().join(",")}|${swAvail}|${pj}|${payOK}`;
    if (planMemo.has(key)) return planMemo.get(key);
    const n = path.length - 1;
    const rec = (i, sw, beach, retreated, ab, latias) => {
      if (i === n) {
        const spare = pj + (swAvail - sw) + (res.AB - ab) + (res.SB && !beach ? 1 : 0); // unused movers are discardable
        return latias && !latiasInHand ? canFetch([...reqs, "latias_ex"], spare) : canFetch(reqs, spare);
      }
      const from = path[i], to = path[i + 1];
      if (sw < swAvail && rec(i + 1, sw + 1, beach, retreated, ab, latias)) return true;
      if (!beach && res.SB && WATER_BASICS.has(from) && WATER_BASICS.has(to) &&
          rec(i + 1, sw, true, retreated, ab, latias)) return true;
      if (!retreated) {
        if ((ZERO_RETREAT.has(from) || latias) && rec(i + 1, sw, beach, true, ab, latias)) return true;
        if (ab < res.AB && rec(i + 1, sw, beach, true, ab + 1, latias)) return true;  // Air Balloon
        if (!latias && rec(i + 1, sw, beach, true, ab, true)) return true;            // Latias ex in play
        if (payOK && rec(i + 1, sw, beach, true, ab, latias)) return true;            // paid with the attachment
      }
      return false;
    };
    const ok = rec(0, 0, false, false, 0, false);
    planMemo.set(key, ok);
    return ok;
  }

  // Build a plan: consecutive duplicates collapse; anything that has to be in play (in the path
  // or on the Bench) but isn't the starting Active and isn't already in hand must be fetched.
  function mkPlan(raw, bench = []) {
    const path = raw.filter((x, i) => i === 0 || x !== raw[i - 1]);
    const reqs = [];
    const seen = new Set([path[0]]);
    for (const x of [...path, ...bench]) {
      if (seen.has(x)) continue;
      seen.add(x);
      if (!has(h, x)) reqs.push(x);
    }
    return { path, reqs };
  }

  const otherBasics = [...new Set([...h, ...d].filter(c => c.isBasic && c.type !== "meowth_ex").map(c => c.type))];

  // sup: Supporter to find. target: basic that must evolve and attack from the Active Spot (null for Combo 1).
  // (Mew ex's Memory Helix — Mew Active copying the Benched Mega's attack — is deliberately not a
  // separate route: anything that gets Mew Active can get the target Active instead, because Mew
  // retreats for free. Tested: it adds 0 games on turn 1.)
  // second = going second (Combos 2/3): Call Bell is live. Combo 1 is going first, so it never is.
  function solve(sup, target, second = false) {
    const byLen = (a, b) => a.path.length - b.path.length;
    const tail = target ? [target] : [];
    const plans = openTypes.map(A => mkPlan([A, ...tail])).sort(byLen);
    const tatPlans = openTypes.map(A => mkPlan([A, "tatsugiri", ...tail])).sort(byLen);
    const anyPlan = (ps, extra = [], pred = () => true, pj = pgcb) =>
      ps.some(p => pred(p) && planFeasible(p.path, [...p.reqs, ...extra], res.SW + res.SC, pj));
    const inDeck = has(d, sup);
    const gear = Array(res.PG).fill(7);
    // Meowth ex from hand: a copy that isn't the one sitting Active
    const meowthFree = (p) => cnt(h, "meowth_ex") - (p.path[0] === "meowth_ex" ? 1 : 0) >= 1;
    // Active Meowth ex → Scoop Up Cyclone it (that pays the first transition), promote, then replay
    // it from hand to the Bench to trigger Last-Ditch Catch.
    const scoopMeowth = (ps, pj = pgcb) => res.SC > 0 && ps.some(p => {
      if (p.path[0] !== "meowth_ex") return false;
      const sw = res.SW + res.SC - 1;
      if (p.path.length >= 2) return planFeasible(p.path.slice(1), p.reqs, sw, pj);
      // No target (Combo 1): anything else in play to promote
      return otherBasics.some(t => planFeasible([t], has(h, t) ? p.reqs : [...p.reqs, t], sw, pj));
    });

    const U0 = pgcb, U1 = Math.max(0, pgcb - 1); // U1: a Pokégear / Call Bell was spent on the Supporter
    if (has(h, sup) && anyPlan(plans, [], undefined, U0)) return "direct";
    if (second && res.CB > 0 && inDeck && anyPlan(plans, [], undefined, U1)) return "via_call_bell";
    if (res.PG > 0 && lookHit(sup, gear) && anyPlan(plans, [], undefined, U1)) return "via_pokegear";
    if (inDeck && anyPlan(plans, [], meowthFree, U0)) return "via_meowth";
    if (inDeck && SCOOP_REPLAY && scoopMeowth(plans, U0)) return "via_scoop_meowth";
    if (inDeck && anyPlan(plans, ["meowth_hand"], undefined, U0)) return "via_ultraball_meowth";
    if (lookHit(sup, [...gear, 6]) && anyPlan(tatPlans, [], undefined, U1)) return "via_tatsugiri";
    return null;
  }

  // Backup going second: can `t` be the Active Pokémon at the end of turn 1? (Start it, or move to it.)
  // No attack is needed, so the turn's attachment may pay a retreat.
  function canBeActive(t, payOK) {
    if (!has(d, t) && !has(h, t)) return false;
    return openTypes.some(A => A === t || (() => { const p = mkPlan([A, t]); return planFeasible(p.path, p.reqs, res.SW + res.SC, pgcb, payOK); })());
  }

  return { solve, canFetch, canBeActive };
}

// ─────────────────────────────────────────────────
// GOING FIRST — Combo 1
// Turn 1: draw, Items / Abilities / bench / 1 attachment / 1 retreat. No attack, no evolving. The only
// Supporter allowed on turn 1 going first is Carmine (discard your hand, draw 5), and we always play it
// when we can reach it (see carmineStart).
// Turn 2: draw, 1 Supporter, 2nd attachment, evolve anything in play since turn 1, 1 retreat, attack.
// Ignition Energy is discarded at the end of the turn it's attached, so it only powers a turn-2 attack as
// the turn-2 attachment; Water attached on turn 1 stays.
// ─────────────────────────────────────────────────
const MEGA_OF = { staryu: "starmie", snorunt: "froslass" };
const SUPPORTERS = ["boss", "hilda", "lillies", "salvatore", "wally", "judge", "lucian", "carmine"];
const ENERGY_TYPES = new Set(["water_energy", "bubbly_water_energy", "ignition_energy"]);
const isWater = (t) => t === "water_energy" || t === "bubbly_water_energy";
const takeCard = (arr, t) => { const i = arr.findIndex(c => c.type === t); return i < 0 ? null : arr.splice(i, 1)[0]; };

// Every going-first game lands in exactly one bucket, checked in this order.
// g: "o" critical · "a" a Mega attacks, no gust · "d" decent · "f" failure
export const OUTCOMES_FIRST = [
  { k: "o_boss",       g: "o", label: "Critical: Mega attacks turn 2 + Boss's Orders" },
  { k: "o_catcher",    g: "o", label: "Critical: Mega attacks turn 2 + Pokémon Catcher heads" },
  { k: "a_hand",       g: "a", label: "Mega attacks turn 2 (Mega in hand), no gust" },
  { k: "a_hilda",      g: "a", label: "Mega attacks turn 2 via Hilda, no gust" },
  { k: "a_salvatore",  g: "a", label: "Mega attacks turn 2 via Salvatore, no gust" },
  { k: "f_meowth",     g: "f", label: "Meowth ex stuck Active through turn 2" },
  { k: "d_salvo_new",  g: "d", label: "Salvatore on a Staryu / Snorunt played turn 2" },
  { k: "d_boss_hilda", g: "d", label: "Boss's Orders or Hilda for turn 2, no attack" },
  { k: "d_salvatore",  g: "d", label: "Salvatore + energy for turn 2" },
  { k: "d_lillies",    g: "d", label: "Lillie's Determination for turn 2" },
  { k: "f_energy",     g: "f", label: "No energy to attach on either turn" },
  { k: "f_wally",      g: "f", label: "Only Wally's Compassion for a Supporter" },
  { k: "f_none",       g: "f", label: "No Supporter for turn 2" },
  { k: "f_other",      g: "f", label: "Only Judge / Lucian (or Salvatore with no energy)" },
];
const FIRST_GROUP = Object.fromEntries(OUTCOMES_FIRST.map(o => [o.k, o.g]));

// Turn 1 going first with Carmine. Find it (in hand, Pokégear top 7, Meowth ex from hand, Ultra Ball →
// Meowth ex, or Secret Box), then play everything in the old hand that sets up the board BEFORE Carmine:
// bench basics, search cards that bench (their fetch can't go to hand — Carmine would discard it), the
// turn-1 attachment, Air Balloon, Surfing Beach. Carmine discards the rest and draws 5. Those 5 can still
// be used on turn 1 (Items, bench, the attachment if it's unused, Meowth ex for a turn-2 Supporter).
// Switch / Scoop Up played before Carmine aren't counted (they'd have to be spent on turn 1).
// h8 = opening 7 + turn-1 draw. Returns null when Carmine can't be reached.
function carmineStart(h8, d, stuck) {
  const rest = [...h8], dC = [...d];
  let route = null;
  if (takeCard(rest, "carmine")) route = "direct";
  else if (has(dC, "carmine")) {
    if (has(rest, "pokegear") && topHas(dC, 7, "carmine")) { takeCard(rest, "pokegear"); route = "via_pokegear"; }
    else if (cnt(rest, "meowth_ex") - (stuck ? 1 : 0) >= 1) route = "via_meowth";        // benched, stays in play
    else if (has(rest, "ultra_ball") && has(dC, "meowth_ex") && rest.length >= 3) {
      takeCard(rest, "ultra_ball"); rest.push(takeCard(dC, "meowth_ex")); route = "via_ultraball_meowth";
    } else if (has(rest, "secret_box") && rest.length >= 4) {
      takeCard(rest, "secret_box");
      for (let k = 0; k < 3; k++) {        // discard 3: spare cards first, never a basic or an energy if avoidable
        let i = rest.findIndex(c => JUNK_TYPES.has(c.type));
        if (i < 0) i = rest.findIndex(c => !c.isBasic && !ENERGY_TYPES.has(c.type));
        if (i < 0) i = rest.length - 1;
        rest.splice(i, 1);
      }
      for (const t of ["air_balloon", "surfing_beach"]) { const c = takeCard(dC, t); if (c) rest.push(c); }
      const item = ["poffin", "nest_ball", "ultra_ball", "pokepad", "energy_search"].find(t => has(dC, t));
      if (item) rest.push(takeCard(dC, item));
      route = "via_secret_box";
    }
    if (route) takeCard(dC, "carmine");
  }
  if (!route) return null;
  const energy = rest.filter(c => ENERGY_TYPES.has(c.type)).map(c => c.type);
  if (has(rest, "energy_search") && has(dC, "water_energy")) energy.push("water_energy");
  const pre = {
    inPlay: new Set(rest.filter(c => c.isBasic).map(c => c.type)),  // every basic in the old hand gets benched
    UB: cnt(rest, "ultra_ball"), NB: cnt(rest, "nest_ball"), PF: 2 * cnt(rest, "poffin"), PD: cnt(rest, "pokepad"),
    AB: cnt(rest, "air_balloon"), SB: has(rest, "surfing_beach"), energy,
  };
  const dS = shuffle(dC);  // every search shuffles; Carmine draws from the top
  return { route, pre, C5: dS.slice(0, 5), late: dS.slice(5, 6), dF: dS.slice(6) };
}

// h8 = cards usable on turn 1 and 2 (opening 7 + turn-1 draw, or after Carmine its 5 new cards).
// late = the turn-2 draw (usable on turn 2 only). d = deck after both draws.
// stuck = Meowth ex is the only Basic in the opening hand (so it's Active).
// junkSpent = discards already paid (Secret Box's 3).
// opt.pre = what the cards played before Carmine left (see carmineStart); opt.flips = this game's
// pre-rolled Pokémon Catcher coin flips (shared by every what-if, so a what-if can't re-flip a tails).
function makeFirstSolver(h8, late, d, openTypes, orders, stuck, junkSpent = 0, opt = {}) {
  const pre = opt.pre || null, flips = opt.flips || [];
  const activeInHand = !pre;   // after Carmine the Active Pokémon isn't one of the hand cards
  const inPlay = (t) => !!pre && pre.inPlay.has(t);
  const h9 = [...h8, ...late];
  const res = {
    SW: cnt(h9, "switch_card"), SC: Math.min(1, cnt(h9, "scoop_up")),
    AB: cnt(h9, "air_balloon") + (pre ? pre.AB : 0),
    SB: has(h9, "surfing_beach") || (pre && pre.SB) ? 2 : 0,   // Stadium effect once per turn, two turns
    PG: cnt(h9, "pokegear"),
  };
  // Pokémon Catcher: play them on turn 2 before choosing the Supporter, one at a time until a heads.
  const nCatch = cnt(h9, "pokemon_catcher");
  const catchHit = flips.slice(0, nCatch).some(Boolean);
  const pgcb = cnt(h9, "pokegear") + cnt(h9, "call_bell");   // Call Bell is dead going first → spare
  // Search cards: turn-1 ones can bench a pre-evolution in time; the turn-2 draw can only fetch to hand.
  // P = search cards played before Carmine: bench only, and their Ultra Ball discards are free (Carmine
  // throws the rest of that hand away anyway).
  const E = { UB: cnt(h8, "ultra_ball"), NB: cnt(h8, "nest_ball"), PF: 2 * cnt(h8, "poffin"), PD: cnt(h8, "pokepad") };
  const L = { LUB: cnt(late, "ultra_ball"), LNB: cnt(late, "nest_ball"), LPF: 2 * cnt(late, "poffin"), LPD: cnt(late, "pokepad") };
  const P = { PUB: pre ? pre.UB : 0, PNB: pre ? pre.NB : 0, PPF: pre ? pre.PF : 0, PPD: pre ? pre.PD : 0 };
  const latiasEarly = has(h8, "latias_ex") || inPlay("latias_ex");
  const order = (k) => { while (orders.length <= k) orders.push(shuffle(d)); return orders[k]; };
  const lookHit = (sup, n) => Array.from({ length: n }).some((_, k) => topHas(order(k), 7, sup));

  // Energy cards by when they can be attached: e = turn 1 or 2, else turn 2 only; t1 = turn 1 only
  // (played before Carmine). Energy Search adds a Basic {W}.
  const slots = [];
  if (pre) for (const t of pre.energy) slots.push({ t, e: true, t1: true });
  for (const c of h8) if (ENERGY_TYPES.has(c.type)) slots.push({ t: c.type, e: true });
  for (const c of late) if (ENERGY_TYPES.has(c.type)) slots.push({ t: c.type, e: false });
  if (has(d, "water_energy")) {
    if (has(h8, "energy_search")) slots.push({ t: "water_energy", e: true });
    else if (has(late, "energy_search")) slots.push({ t: "water_energy", e: false });
  }
  // A pre-Carmine attachment only helps if the target could be in play before Carmine.
  const preReach = (t) => inPlay(t) || (has(d, t) && (P.PNB > 0 || P.PUB > 0 || (P.PPF > 0 && POFFIN_OK.has(t)) || (P.PPD > 0 && !RULE_BOX.has(t))));
  // Can `target`'s Mega attack on turn 2? paid = one attachment also has to pay a 1-energy retreat.
  // extra = an Energy card Hilda brings for the turn-2 attachment.
  function energyOK(target, paid, extra = null) {
    const S = extra ? [...slots, { t: extra, e: false }] : slots;
    const t1ok = preReach(target);
    const powers = (x, turn) => !!x && (isWater(x) || (target === "staryu" && x === "ignition_energy" && turn === 2));
    for (let i = -1; i < S.length; i++) {
      if (i >= 0 && (!S[i].e || (S[i].t1 && !t1ok))) continue;
      for (let j = -1; j < S.length; j++) {
        if (j >= 0 && (j === i || S[j].t1)) continue;
        const a1 = i >= 0 ? S[i].t : null, a2 = j >= 0 ? S[j].t : null;
        if (!paid) { if (powers(a1, 1) || powers(a2, 2)) return true; }
        else if ((a1 && powers(a2, 2)) || (a2 && powers(a1, 1))) return true; // one pays, the other powers
      }
    }
    return false;
  }
  // Hilda: an Evolution Pokémon + an Energy card from the deck. Take the Energy the attack can use.
  const hildaEnergy = (target) => has(d, "water_energy") ? "water_energy" : has(d, "bubbly_water_energy") ? "bubbly_water_energy" :
    target === "staryu" && has(d, "ignition_energy") ? "ignition_energy" : null;

  // Catchers are never counted as spare cards going first (they might be the gust).
  const baseJ0 = junkCount(h9) - junkSpent - nCatch;
  let baseJ = baseJ0;
  // reqs: "<basic>" bench by turn 1 · "late:<basic>" bench by turn 2 · "hand:<pokemon>" / "meowth_hand" via Ultra Ball
  function canFetch(reqs, extraJunk) {
    const need = {};
    for (const r of reqs) { const t = r.startsWith("hand:") ? r.slice(5) : r.startsWith("late:") ? r.slice(5) : r === "meowth_hand" ? "meowth_ex" : r; need[t] = (need[t] || 0) + 1; }
    for (const t in need) if (cnt(d, t) < need[t]) return false;
    const pool = { ...E, ...L, ...P };
    const opts = (r) => {
      if (r === "meowth_hand" || r.startsWith("hand:")) return ["UB", "LUB"];
      const late = r.startsWith("late:"), t = late ? r.slice(5) : r;
      const o = ["NB", "UB"]; if (POFFIN_OK.has(t)) o.push("PF"); if (!RULE_BOX.has(t)) o.push("PD");
      const early = [...o.map(x => "P" + x), ...o];
      return late ? [...early, ...o.map(x => "L" + x)] : early;
    };
    const paid = () => {
      const ub = (E.UB - pool.UB) + (L.LUB - pool.LUB);
      if (!DISCARDS || ub === 0) return true;
      const unused = pool.NB + pool.PD + Math.floor(pool.PF / 2) + pool.UB + pool.LNB + pool.LPD + Math.floor(pool.LPF / 2) + pool.LUB;
      return 2 * ub <= baseJ + extraJunk + unused;
    };
    const rec = (i) => {
      if (i === reqs.length) return paid();
      for (const s of opts(reqs[i])) if (pool[s] > 0) { pool[s]--; if (rec(i + 1)) return true; pool[s]++; }
      return false;
    };
    return rec(0);
  }
  // Two turns: up to 2 retreats (one per turn) — free (0 RC, Air Balloon, Latias ex) or, if canPay, one paid
  // with an attachment — plus Switch / Scoop Up and up to two Surfing Beach swaps.
  function moveOK(path, reqs, canPay, pj, swAvail = res.SW + res.SC) {
    const n = path.length - 1;
    const rec = (i, sw, beach, rt, paidUsed, ab, latias) => {
      if (i === n) {
        const spare = pj + (swAvail - sw) + (res.AB - ab) + (res.SB && beach === 0 ? 1 : 0);
        return canFetch(latias && !latiasEarly ? [...reqs, "latias_ex"] : reqs, spare);
      }
      const from = path[i], to = path[i + 1];
      if (sw < swAvail && rec(i + 1, sw + 1, beach, rt, paidUsed, ab, latias)) return true;
      if (beach < res.SB && WATER_BASICS.has(from) && WATER_BASICS.has(to) && rec(i + 1, sw, beach + 1, rt, paidUsed, ab, latias)) return true;
      if (rt < 2) {
        if ((ZERO_RETREAT.has(from) || latias) && rec(i + 1, sw, beach, rt + 1, paidUsed, ab, latias)) return true;
        if (ab < res.AB && rec(i + 1, sw, beach, rt + 1, paidUsed, ab + 1, latias)) return true;
        if (!latias && rec(i + 1, sw, beach, rt + 1, paidUsed, ab, true)) return true;
        if (canPay && !paidUsed && rec(i + 1, sw, beach, rt + 1, true, ab, latias)) return true;
      }
      return false;
    };
    return rec(0, 0, 0, 0, false, 0, false);
  }

  // Can `target`'s Mega attack on turn 2? Needs the target in play since turn 1, energy for the attack, the
  // target able to be Active on turn 2, and the Mega:
  //   "boss"      Boss's Orders is the Supporter, so the Mega must be in hand (drawn, or Ultra Ball)
  //   "hilda"     Hilda brings the Mega + an Energy card
  //   "salvatore" Salvatore evolves straight from the deck
  //   "free"      no Supporter needed: the Mega is in hand (drawn, or Ultra Ball)
  // Returns how the Supporter was found ("direct" when none is needed), or null.
  function attack(target, mode) {
    const mega = MEGA_OF[target];
    const megaHand = has(h9, mega), megaDeck = has(d, mega);
    if (mode === "salvatore" ? !megaDeck : !(megaHand || megaDeck)) return null;
    const needHand = (mode === "boss" || mode === "free") && !megaHand;
    const extra = mode === "hilda" ? hildaEnergy(target) : null;
    if (!energyOK(target, false, extra)) return null;
    const canPay = energyOK(target, true, extra);
    const sup = mode === "free" ? null : mode;
    // the Supporter and the Mega you're keeping aren't spare cards
    baseJ = baseJ0 - (sup && has(h9, sup) && JUNK_TYPES.has(sup) ? 1 : 0) - (megaHand && mode !== "salvatore" ? 1 : 0);
    const plans = openTypes.map(A => {
      const path = A === target ? [A] : [A, target];
      const reqs = [];
      if (A !== target && !has(h8, target) && !inPlay(target)) reqs.push(target);
      if (needHand) reqs.push("hand:" + mega);
      return { path, reqs };
    }).sort((a, b) => a.path.length - b.path.length);
    const any = (extraReqs = [], pred = () => true, pj = pgcb) => plans.some(p => pred(p) && moveOK(p.path, [...p.reqs, ...extraReqs], canPay, pj));
    let m = null;
    if (!sup) m = any() ? "direct" : null;
    else {
      const inDeck = has(d, sup);
      const meowthFree = (p) => cnt(h9, "meowth_ex") - (activeInHand && p.path[0] === "meowth_ex" ? 1 : 0) >= 1;
      if (has(h9, sup) && any()) m = "direct";
      else if (res.PG > 0 && lookHit(sup, res.PG) && any([], undefined, Math.max(0, pgcb - 1))) m = "via_pokegear";
      else if (inDeck && any([], meowthFree)) m = "via_meowth";
      else if (inDeck && SCOOP_REPLAY && res.SC > 0 && plans.some(p => p.path[0] === "meowth_ex" && p.path.length >= 2 &&
        moveOK(p.path.slice(1), p.reqs, canPay, pgcb, res.SW + res.SC - 1))) m = "via_scoop_meowth";
      else if (inDeck && any(["meowth_hand"])) m = "via_ultraball_meowth";
    }
    baseJ = baseJ0;
    return m;
  }

  // Can Supporter X be in hand for turn 2? In hand, a Pokégear look, or any deck search for a Supporter.
  function access(X) {
    if (has(h9, X)) return true;
    if (res.PG > 0 && lookHit(X, res.PG)) return true;
    if (!has(d, X)) return false;
    if (cnt(h9, "meowth_ex") - (stuck && activeInHand ? 1 : 0) >= 1) return true;      // Meowth ex from hand
    const spare = junkCount(h9) + pgcb + res.SW + res.SC + res.AB + cnt(h9, "nest_ball") + cnt(h9, "poffin") + cnt(h9, "pokepad");
    if (has(h9, "ultra_ball") && has(d, "meowth_ex") && (!DISCARDS || spare + cnt(h9, "ultra_ball") - 1 >= 2)) return true;
    if (has(h9, "secret_box") && (!DISCARDS || spare - 1 >= 3)) return true;
    if (stuck && SCOOP_REPLAY && res.SC > 0 && escapeOK(true)) return true;                // Scoop + replay Meowth
    return false;
  }
  // Turn-2 Salvatore line: Salvatore can evolve a Pokémon put into play this turn, so a Staryu / Snorunt
  // played on turn 2 (drawn that turn, held in hand, or searched out) + Salvatore + its Mega still in the deck.
  // Shares search cards with however Salvatore is found. No energy required.
  function salvatoreFresh(target) {
    if (!has(d, MEGA_OF[target])) return false;
    const fresh = cnt(h9, target) - (activeInHand && openTypes.length === 1 && openTypes[0] === target ? 1 : 0); // not the forced Active
    const reqs = fresh > 0 ? [] : ["late:" + target];
    const spare = (pj) => pj + res.SW + res.SC + res.AB;
    const inDeck = has(d, "salvatore");
    if (has(h9, "salvatore") && canFetch(reqs, spare(pgcb))) return true;
    if (res.PG > 0 && lookHit("salvatore", res.PG) && canFetch(reqs, spare(Math.max(0, pgcb - 1)))) return true;
    if (inDeck && cnt(h9, "meowth_ex") - (stuck && activeInHand ? 1 : 0) >= 1 && canFetch(reqs, spare(pgcb))) return true;
    if (inDeck && canFetch([...reqs, "meowth_hand"], spare(pgcb))) return true;
    if (inDeck && stuck && SCOOP_REPLAY && res.SC > 0 && canFetch(reqs, pgcb + res.SW + res.AB) && escapeOK(true)) return true;
    return false;
  }
  // Forced Meowth start: can any other Pokémon be Active by turn 2? (A spare attachment can pay the retreat.)
  function escapeOK(viaScoopOnly = false) {
    const others = [...new Set([...h9, ...d].filter(c => c.isBasic && c.type !== "meowth_ex").map(c => c.type))];
    if (pre) for (const t of pre.inPlay) if (t !== "meowth_ex" && !others.includes(t)) others.push(t);
    return others.some(X => {
      const reqs = has(h9, X) || inPlay(X) ? [] : ["late:" + X];
      if (viaScoopOnly) return canFetch(reqs, pgcb + res.SW + res.AB);
      return moveOK(["meowth_ex", X], reqs, slots.length >= 1, pgcb);
    });
  }
  return { attack, access, escapeOK, salvatoreFresh, catchHit, hasEnergy: slots.length > 0, h9 };
}

// Secret Box going first: Supporter + Air Balloon + Surfing Beach + one Item (Pokémon Catcher counts here).
const BOX_ITEMS_FIRST = [...BOX_ITEMS, "pokemon_catcher"];

// One going-first game → { cat, method }. method = how the gust's Supporter was found (critical games only).
function evalFirst(h8, late, dF, openTypes, stuck, opt = {}) {
  return evalFirstCat(h8, late, dF, openTypes, stuck, opt);
}
function evalFirstCat(h8, late, dF, openTypes, stuck, opt = {}) {
  const fs = makeFirstSolver(h8, late, dF, openTypes, [dF], stuck, 0, opt);
  // Secret Box (turn 1 if it's in h8, else turn 2): the Supporter + Air Balloon + Surfing Beach + one Item
  const boxCache = {};
  const firstBox = (sup) => {
    if (boxCache[sup]) return boxCache[sup];
    const inH8 = has(h8, "secret_box"), inLate = has(late, "secret_box");
    let out = [];
    if ((inH8 || inLate) && has(dF, sup)) {
      const h9 = [...h8, ...late], rest = h9.filter((c, i) => i !== h9.findIndex(x => x.type === "secret_box"));
      if (!DISCARDS || junkCount(rest) + cnt(rest, "pokegear") + cnt(rest, "call_bell") >= 3) {
        out = BOX_ITEMS_FIRST.filter(it => !it || has(dF, it)).map(item => {
          const e2 = h8.filter(c => c.type !== "secret_box" || !inH8), l2 = late.filter(c => c.type !== "secret_box" || inH8), d2 = [...dF];
          const got = [takeCard(d2, sup)];
          for (const t of ["air_balloon", "surfing_beach", item]) { if (!t) continue; const c = takeCard(d2, t); if (c) got.push(c); }
          return makeFirstSolver(inH8 ? [...e2, ...got] : e2, inH8 ? l2 : [...l2, ...got], d2, openTypes, [d2], stuck, DISCARDS ? 3 : 0, opt);
        });
      }
    }
    return (boxCache[sup] = out);
  };
  const T = ["staryu", "snorunt"];

  // Critical: Boss's Orders + a Mega in hand attacking turn 2
  for (const t of T) {
    const m = fs.attack(t, "boss");
    if (m) return { cat: "o_boss", method: m };
  }
  if (firstBox("boss").some(b => T.some(t => b.attack(t, "boss")))) return { cat: "o_boss", method: "via_secret_box" };
  // Critical: Pokémon Catcher heads, so the Supporter can be Hilda / Salvatore (or none: Mega already in hand)
  const catchAtk = (s) => s.catchHit && T.some(t => s.attack(t, "free") || s.attack(t, "hilda") || s.attack(t, "salvatore"));
  if (catchAtk(fs) || ["hilda", "salvatore"].some(sup => firstBox(sup).some(catchAtk))) return { cat: "o_catcher", method: "via_catcher" };
  // A Mega attacks turn 2 without a gust
  const atk = (mode) => T.some(t => fs.attack(t, mode)) || (mode !== "free" && firstBox(mode).some(b => T.some(t => b.attack(t, mode))));
  if (atk("free")) return { cat: "a_hand" };
  if (atk("hilda")) return { cat: "a_hilda" };
  if (atk("salvatore")) return { cat: "a_salvatore" };

  let cat;
  if (stuck && !fs.escapeOK() && !firstBox("salvatore").concat(firstBox("boss")).some(b => b.escapeOK())) cat = "f_meowth";
  else if (fs.salvatoreFresh("staryu") || fs.salvatoreFresh("snorunt") ||
    firstBox("salvatore").some(b => b.salvatoreFresh("staryu") || b.salvatoreFresh("snorunt"))) cat = "d_salvo_new";
  else if (fs.access("boss") || fs.access("hilda")) cat = "d_boss_hilda";
  else if (fs.access("salvatore") && fs.hasEnergy && T.some(t => has(dF, MEGA_OF[t]))) cat = "d_salvatore"; // Salvatore needs a Mega still in the deck
  else if (fs.access("lillies")) cat = "d_lillies";
  else if (!fs.hasEnergy) cat = "f_energy";
  else {
    const S = SUPPORTERS.filter(x => x !== "carmine" && fs.access(x));
    cat = !S.length ? "f_none" : S.every(x => x === "wally") ? "f_wally" : "f_other";
  }
  return { cat };
}

export function validateDeck(cards) {
  if (cards.length !== 60) throw new Error(`Parsed ${cards.length} of 60 cards. Check the deck list before running.`);
  if (!cards.some(card => card.isBasic)) {
    throw new Error("Add at least one Basic Pokémon. A starting hand is impossible without one.");
  }
}

// A worker can report completed hands. Browsers without workers can use
// the same callback to yield between batches without restarting the solver.
export async function simulate(deckCards, iterations, carmineMode = "smart", onBatch, batchSize = 1000) {
  validateDeck(deckCards);
  if (!Number.isSafeInteger(iterations) || iterations <= 0) throw new Error("Invalid number of hands.");
  const R = {
    total: iterations, mulligans: 0,
    meowth_stuck: 0,      // every basic in the opening 7 is Meowth ex (1 or 2+), counted once
    meowth_no_rescue: 0,  // stuck AND no way to get any non-Meowth basic onto the Bench this turn
    c1_success: 0, c1: emptyMethods(),
    c2a_success: 0, c2a: emptyMethods(),
    c2b_success: 0, c2b: emptyMethods(),
    c3_success: 0, c3: emptyMethods(),
    either_success: 0,     // same game: Mega Starmie (any energy) OR Mega Froslass attacks
    starmie_prized: 0, froslass_prized: 0,
    outcome: Object.fromEntries(OUTCOMES.map(o => [o.k, 0])), // every game in exactly one bucket (going second)
    outcomeFirst: Object.fromEntries(OUTCOMES_FIRST.map(o => [o.k, 0])), // same, going first
    c1_ok: 0,              // going first: critical, attack or decent start
    c1_attack: 0,          // going first: a Mega attacks on turn 2 (critical or not)
    carmine: 0,            // going first: Carmine played on turn 1
    carmine_attack: 0, carmine_crit: 0, carmine_skip: 0,
    // Effective (Meowth-adjusted): a forced Meowth ex start only counts as a success if Meowth gets out of the
    // Active Spot and a Mega still attacks at the first chance (turn 1 going 2nd; turn 2 going 1st, where the
    // switch or retreat can come on turn 1 or turn 2).
    first_stuck: 0,        // going-first games with a forced Meowth start
    c1_eff: 0,             // going first: good start, but forced Meowth starts only when excused
    c1_eff_crit: 0,        // going first: critical, forced Meowth starts only when excused
    stuck_excused2: 0, stuck_excused1: 0, // forced Meowth starts that still count (going 2nd / going 1st)
    carmineRoute: Object.fromEntries(CARMINE_ROUTES.map(k => [k, 0])),
  };

  const totalStarmie = cnt(deckCards, "starmie");
  const totalFroslass = cnt(deckCards, "froslass");

  for (let i = 0; i < iterations; i++) {
    if (i && onBatch && i % batchSize === 0) await onBatch(i);
    let deck = shuffle(deckCards);
    let hand, mulls = 0;

    while (true) {
      hand = deck.slice(0, 7);
      deck = deck.slice(7);
      if (hand.some(c => c.isBasic)) break;
      mulls++;
      deck = shuffle(deckCards);
      if (mulls > 1000) throw new Error("No valid starting hand could be drawn. Check the Basic Pokémon in your deck.");
    }
    R.mulligans += mulls;

    const prizes = deck.slice(0, 6);
    deck = deck.slice(6);

    const openTypes = [...new Set(hand.filter(c => c.isBasic).map(c => c.type))];

    if (totalStarmie > 0 && cnt(prizes, "starmie") >= totalStarmie) R.starmie_prized++;
    if (totalFroslass > 0 && cnt(prizes, "froslass") >= totalFroslass) R.froslass_prized++;

    // Draw for turn (both players draw on turn 1)
    const h = [...hand];
    const d = [...deck];
    if (d.length > 0) h.push(d.shift());

    const orders = [d];
    const solver = makeSolver(h, d, openTypes, orders);

    // ── Meowth stuck diagnostic ──
    const stuck = openTypes.length === 1 && openTypes[0] === "meowth_ex";
    let noRescue = false;
    if (stuck) {
      R.meowth_stuck++;
      const drewOther = h.some(c => c.isBasic && c.type !== "meowth_ex");
      const deckOthers = [...new Set(d.filter(c => c.isBasic && c.type !== "meowth_ex").map(c => c.type))];
      if (!drewOther && !deckOthers.some(t => solver.canFetch([t]))) { noRescue = true; R.meowth_no_rescue++; }
    }

    // Water = Basic {W} or Bubbly {W} in hand, or Energy Search for a Basic {W} still in deck.
    // Ignition only provides Colorless ({C}{C}{C} on an Evolution): pays Starmie's Nebula Beam,
    // never a {W} cost — so it doesn't work for Froslass.
    const waterIn = (hh, dd) => has(hh, "water_energy") || has(hh, "bubbly_water_energy") ||
      (has(hh, "energy_search") && has(dd, "water_energy"));
    const ignIn = (hh) => has(hh, "ignition_energy");
    const anyEnergy = (hh, dd) => waterIn(hh, dd) || ignIn(hh);

    // Secret Box (ACE SPEC): discard 3 other cards, then take 1 Item + 1 Tool + 1 Supporter + 1 Stadium
    // from the deck. Every useful Item choice is tried; the Tool is an Air Balloon / Rescue Board if any.
    // Its discard 3 must come from junk (see junkCount; Pokégear / Call Bell count, since Box gets the
    // Supporter); whatever junk is left then pays for Ultra Balls.
    const take = (arr, t) => { const i = arr.findIndex(c => c.type === t); return i < 0 ? null : arr.splice(i, 1)[0]; };
    const boxVariants = (hh, dd, sup) => {
      if (!has(hh, "secret_box") || !has(dd, sup)) return [];
      const rest = hh.filter((c, i) => i !== hh.findIndex(x => x.type === "secret_box"));
      if (DISCARDS && junkCount(rest) + cnt(rest, "pokegear") + cnt(rest, "call_bell") < 3) return [];
      const out = [];
      for (const item of BOX_ITEMS) {
        if (item && !has(dd, item)) continue;
        const h2 = [...hh], d2 = [...dd];
        take(h2, "secret_box");
        h2.push(take(d2, sup));
        for (const t of ["air_balloon", "surfing_beach", item]) { if (!t) continue; const c = take(d2, t); if (c) h2.push(c); }
        out.push({ h2, d2 });
      }
      return out;
    };
    const tryCombo = (hh, dd, sup, target, second, energyOK) => {
      if (energyOK(hh, dd)) {
        const m = (hh === h ? solver : makeSolver(hh, dd, openTypes, orders)).solve(sup, target, second);
        if (m) return m;
      }
      for (const { h2, d2 } of boxVariants(hh, dd, sup)) {
        if (energyOK(h2, d2) && makeSolver(h2, d2, openTypes, orders, DISCARDS ? 3 : 0).solve(sup, target, second)) return "via_secret_box";
      }
      return null;
    };
    const evalHand = (hh) => ({
      c2a: has(d, "starmie") ? tryCombo(hh, d, "salvatore", "staryu", true, waterIn) : null,
      c2b: has(d, "starmie") ? tryCombo(hh, d, "salvatore", "staryu", true, (x) => ignIn(x)) : null,
      c3: has(d, "froslass") ? tryCombo(hh, d, "salvatore", "snorunt", true, waterIn) : null,
    });


    // ── COMBO 2 (going second): Staryu Active + energy + Salvatore → Mega Starmie ex attacks ──
    // ── COMBO 3 (going second): Snorunt Active + Water + Salvatore → Mega Froslass ex attacks ──
    const ev = evalHand(h);
    if (ev.c2a) { R.c2a_success++; R.c2a[ev.c2a]++; }
    if (ev.c2b) { R.c2b_success++; R.c2b[ev.c2b]++; }
    if (ev.c3) { R.c3_success++; R.c3[ev.c3]++; }
    const c2any = !!(ev.c2a || ev.c2b), c3ok = !!ev.c3;
    if (c2any || c3ok) R.either_success++;
    if (stuck && (c2any || c3ok)) R.stuck_excused2++; // a Mega attacking turn 1 means Meowth already left the Active Spot

    // ── Outcome bucket (going second: does a Mega attack on game turn 2?) ──
    const viable = c2any || c3ok;
    const canAttack = (hh) => { const e = evalHand(hh); return !!(e.c2a || e.c2b || e.c3); };
    let cat;
    if (stuck) {
      if (viable) {
        // What got Meowth out of the Active Spot? Re-run without each card to see which one was needed.
        const without = (ts) => h.filter(c => !ts.includes(c.type));
        if (has(h, "secret_box") && !canAttack(without(["secret_box"]))) cat = "v_stuck_box";
        else {
        const okNoBalloon = canAttack(without(["air_balloon"]));
        const okNoScoop = canAttack(without(["scoop_up"]));
        if (okNoBalloon && okNoScoop) cat = canAttack(without(["air_balloon", "scoop_up"])) ? "v_stuck_other" : "v_stuck_either";
        else if (okNoScoop) cat = "v_stuck_balloon";
        else if (okNoBalloon) cat = "v_stuck_scoop";
        else cat = "v_stuck_both";
        }
      } else if (noRescue) cat = "n_stuck_norescue";
      else if (!["air_balloon", "scoop_up", "switch_card", "latias_ex", "secret_box"].some(t => has(h, t))) cat = "n_stuck_noescape";
      else cat = "n_stuck_blocked";
    } else if (viable) {
      cat = c2any && c3ok ? "v_both" : c2any ? "v_starmie" : "v_froslass";
    } else {
      const boxWater = has(h, "secret_box") && has(d, "energy_search") && has(d, "water_energy");
      const w = waterIn(h, d) || boxWater;
      const targets = [];
      if (has(d, "starmie") && (w || ignIn(h))) targets.push("staryu");
      if (has(d, "froslass") && w) targets.push("snorunt");
      if (!has(d, "starmie") && !has(d, "froslass")) cat = "n_prized";
      else if (!targets.length) cat = "n_energy";
      // Could Salvatore be reached at all if the attacker were already Active? If yes, the setup failed.
      else cat = (has(h, "secret_box") && has(d, "salvatore")) ||
        targets.some(t => makeSolver(h, d, [t], orders).solve("salvatore", t, true)) ? "n_setup" : "n_salvatore";
    }
    // Budew backup: no Mega attacks, but Budew can be Active at the end of our first turn (item lock).
    if (!viable && solver.canBeActive("budew", anyEnergy(h, d))) cat = stuck ? "b_stuck_budew" : "b_budew";
    R.outcome[cat]++;

    // ── COMBO 1 (going first): Carmine on turn 1 if it can be reached, then the turn-2 board ──
    {
      const flips = [0, 1, 2, 3].map(() => Math.random() < 0.5); // Pokémon Catcher coin flips for this game
      let cs = carmineStart(h, d, stuck);
      // Smart Carmine: keep the hand when it already sets up a turn-2 attack without the turn-2 draw.
      if (cs && carmineMode !== "always") {
        const set = FIRST_GROUP[evalFirst(h, [], d, openTypes, stuck, { flips }).cat];
        if (set === "o" || set === "a") { R.carmine_skip++; cs = null; }
      }
      const r = cs ? evalFirst(cs.C5, cs.late, cs.dF, openTypes, stuck, { pre: cs.pre, flips })
                   : evalFirst(h, d.slice(0, 1), d.slice(1), openTypes, stuck, { flips });
      const g = FIRST_GROUP[r.cat];
      if (g === "o") { R.c1_success++; R.c1[r.method]++; }
      if (g === "o" || g === "a") R.c1_attack++;
      if (g !== "f") R.c1_ok++;
      const excused = stuck && (g === "o" || g === "a"); // a Mega attacking turn 2 means Meowth already got out
      if (stuck) { R.first_stuck++; if (excused) R.stuck_excused1++; }
      if (g !== "f" && (!stuck || excused)) R.c1_eff++;
      if (g === "o" && (!stuck || excused)) R.c1_eff_crit++;
      if (cs) {
        R.carmine++; R.carmineRoute[cs.route]++;
        if (g === "o") R.carmine_crit++;
        if (g === "o" || g === "a") R.carmine_attack++;
      }
      R.outcomeFirst[r.cat]++;
    }
  }
  return R;
}

// ─────────────────────────────────────────────────
// SAMPLE DECK (PTCGL export format)
// ─────────────────────────────────────────────────

export const SAMPLE_DECK = `Pokémon: 6
3 Mew ex 30C 66
2 Mega Froslass ex ASC 265
2 Meowth ex POR 107
4 Snorunt ASC 46
2 Mega Starmie ex POR 118
4 Staryu POR 20

Trainer: 14
4 Pokégear 3.0 UNB 182
1 Carmine TWM 217
3 Boss's Orders ASC 256
2 Lillie's Determination MEG 169
1 Energy Search POR 72
2 Wally's Compassion MEG 132
2 Air Balloon MEG 166
4 Buddy-Buddy Poffin MEG 167
2 Hilda WHT 171
4 Salvatore TEF 212
1 Scoop Up Cyclone TWM 162
1 Judge PAF 228
1 Lucian TWM 208
4 Ultra Ball 30C 128

Energy: 4
6 Basic {W} Energy MEE 11
2 Ignition Energy PFL 124
3 Bubbly {W} Energy CRI 84

Total Cards: 60`;
