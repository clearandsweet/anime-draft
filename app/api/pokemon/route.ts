import { normalizePokemon, POKEAPI_BASE, TYPE_NAMES } from "./normalize";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Entry = { name: string; url: string };
const ttl = 86400;
let cache: { promise: ReturnType<typeof buildPool>; expires: number } | undefined;

async function fetchData(path: string) {
  const res = await fetch(POKEAPI_BASE + path, {
    next: { revalidate: ttl }, signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error("Pokédex unavailable");
  return res.json();
}

function entryId(entry: Entry) {
  const id = Number(entry.url.split("/").filter(Boolean).at(-1));
  if (!Number.isSafeInteger(id) || id < 1) throw new Error("Invalid Pokédex entry");
  return id;
}

async function buildPool() {
  const [list, ...groups] = await Promise.all([
    fetchData("/pokemon?limit=2000"),
    ...TYPE_NAMES.map(type => fetchData("/type/" + type)),
  ]);
  if (!Array.isArray(list.results) || !list.results.length) throw new Error("Empty Pokédex");
  const types = new Map<number, string[]>();
  groups.forEach((group, i) => {
    for (const { pokemon } of group.pokemon) {
      const id = entryId(pokemon);
      if (!types.has(id)) types.set(id, []);
      types.get(id)!.push(TYPE_NAMES[i]);
    }
  });
  return (list.results as Entry[]).map(entry => {
    const id = entryId(entry);
    return normalizePokemon(id, entry.name, types.get(id) ?? []);
  }).sort((a, b) => a.id - b.id);
}

export async function GET() {
  try {
    if (!cache || cache.expires < Date.now()) {
      cache = { promise: buildPool(), expires: Date.now() + ttl * 1000 };
    }
    const pokemon = await cache.promise;
    return Response.json({ pokemon, total: pokemon.length }, {
      headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400" },
    });
  } catch {
    // A failed type request must never poison the cache for the whole process.
    cache = undefined;
    return Response.json({ error: "Pokédex unavailable. Try reloading the pool." }, { status: 502 });
  }
}
