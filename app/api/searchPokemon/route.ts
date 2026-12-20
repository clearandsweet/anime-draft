import { normalizePokemon, POKEAPI_BASE, pokemonQuery } from "../pokemon/normalize";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: Request) {
  const query = pokemonQuery(new URL(req.url).searchParams.get("q") ?? "");
  if (!query) return Response.json({ error: "Enter a Pokémon name or number." }, { status: 400 });

  try {
    const res = await fetch(POKEAPI_BASE + "/pokemon/" + query, {
      next: { revalidate: 86400 }, signal: AbortSignal.timeout(8000),
    });
    if (res.status === 404) return Response.json({ pokemon: [] });
    if (!res.ok) throw new Error("Pokédex unavailable");
    const data = await res.json();
    const types = data.types.map((entry: { type: { name: string } }) => entry.type.name);
    const pokemon = normalizePokemon(data.id, data.name, types);
    return Response.json({ pokemon: [pokemon] }, {
      headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400" },
    });
  } catch {
    return Response.json({ error: "Pokédex unavailable. Please try again." }, { status: 502 });
  }
}
