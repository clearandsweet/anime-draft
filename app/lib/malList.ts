// Both the shelf and Blind Ranking read the same public list endpoint.
// A full MAL page has 300 entries. Stop if it ignores the requested offset.
const PAGE_SIZE = 300;

export async function readMalList<T extends { anime_id: number }>(
  username: string,
  status: number,
  request: typeof fetch = fetch
): Promise<T[]> {
  const byId = new Map<number, T>();
  const url = new URL(`https://myanimelist.net/animelist/${encodeURIComponent(username)}/load.json`);
  url.searchParams.set("status", String(status));
  for (let page = 0; page < 20; page++) {
    url.searchParams.set("offset", String(page * PAGE_SIZE));
    let response: Response;
    try {
      response = await request(url, {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(15_000),
      });
    } catch {
      throw new Error("MyAnimeList could not be reached. Please try again.");
    }
    if ([400, 403, 404].includes(response.status)) {
      throw new Error(`MyAnimeList user ${username} was not found or has a private list.`);
    }
    if (!response.ok) throw new Error(`MyAnimeList could not be reached (${response.status}).`);
    const entries = await response.json().catch(() => null);
    if (!Array.isArray(entries)) throw new Error("MyAnimeList returned an invalid list. Please try again.");
    const before = byId.size;
    for (const entry of entries) {
      if (Number.isSafeInteger(entry?.anime_id) && entry.anime_id > 0) byId.set(entry.anime_id, entry);
    }
    if (entries.length < PAGE_SIZE || byId.size === before) break;
  }
  return [...byId.values()];
}
