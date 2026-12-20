import { kv } from "@vercel/kv";
import type { StoredCustomRanking } from "../../lib/customRanking";
import * as fsStore from "./customRankings.fs";

const INDEX_KEY = "custom-ranking:index";

function hasKvEnvironment() {
  return Boolean(
    (process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN) ||
      (process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN)
  );
}

function idKey(id: string) {
  return `custom-ranking:id:${id}`;
}

function slugKey(slug: string) {
  return `custom-ranking:slug:${slug}`;
}

async function indexedIds() {
  return (await kv.get<string[]>(INDEX_KEY)) ?? [];
}

export async function saveCustomRanking(ranking: StoredCustomRanking) {
  if (!hasKvEnvironment()) return fsStore.saveCustomRanking(ranking);
  // Publish the slug, the game and its directory entry together. A collision
  // must never replace the link to somebody else's game.
  const created = await kv.eval(
    `if redis.call("EXISTS", KEYS[1], KEYS[2]) > 0 then return 0 end
     local ids = cjson.decode(redis.call("GET", KEYS[3]) or "[]")
     table.insert(ids, 1, ARGV[1])
     if #ids > 500 then table.remove(ids) end
     redis.call("SET", KEYS[1], ARGV[2])
     redis.call("SET", KEYS[2], ARGV[1])
     redis.call("SET", KEYS[3], cjson.encode(ids))
     return 1`,
    [idKey(ranking.id), slugKey(ranking.slug), INDEX_KEY],
    [ranking.id, JSON.stringify(ranking)]
  );
  if (!created) throw new Error("That link is taken. Please publish again.");
  return ranking;
}

export async function loadCustomRanking(slug: string) {
  if (!hasKvEnvironment()) return fsStore.loadCustomRanking(slug);
  const id = await kv.get<string>(slugKey(slug));
  return id ? (await kv.get<StoredCustomRanking>(idKey(id))) ?? null : null;
}

export async function listCustomRankings(query: string) {
  if (!hasKvEnvironment()) return fsStore.listCustomRankings(query);
  const ids = (await indexedIds()).slice(0, 200);
  const values = ids.length
    ? await kv.mget<(StoredCustomRanking | null)[]>(...ids.map(idKey))
    : [];
  const normalized = query.toLowerCase();
  return values
    .filter((ranking): ranking is StoredCustomRanking => Boolean(ranking))
    .filter((ranking) => !normalized || ranking.searchText.includes(normalized))
    .slice(0, 60);
}

export async function deleteCustomRanking(id: string) {
  if (!hasKvEnvironment()) return fsStore.deleteCustomRanking(id);
  const ranking = await kv.get<StoredCustomRanking>(idKey(id));
  if (!ranking) return;
  await kv.eval(
    `local ids = cjson.decode(redis.call("GET", KEYS[3]) or "[]")
     for i, entry in ipairs(ids) do
       if entry == ARGV[1] then table.remove(ids, i) break end
     end
     redis.call("DEL", KEYS[1])
     if redis.call("GET", KEYS[2]) == ARGV[1] then redis.call("DEL", KEYS[2]) end
     if #ids == 0 then redis.call("DEL", KEYS[3])
     else redis.call("SET", KEYS[3], cjson.encode(ids)) end
     return 1`,
    [idKey(id), slugKey(ranking.slug), INDEX_KEY],
    [id]
  );
}

export async function incrementCustomRankingPlays(slug: string) {
  if (!hasKvEnvironment()) return fsStore.incrementCustomRankingPlays(slug);
  const id = await kv.get<string>(slugKey(slug));
  if (!id) return null;
  // A single read/modify/write also prevents a late play from bringing a
  // deleted game back. Redis cjson encodes empty arrays as empty objects.
  return (await kv.eval(
    `local raw = redis.call("GET", KEYS[1])
     if not raw then return nil end
     local game = cjson.decode(raw)
     game.playsCount = game.playsCount + 1
     game.updatedAt = ARGV[1]
     local updated = cjson.encode(game)
     if #game.tags == 0 then updated = string.gsub(updated, '"tags":{}', '"tags":[]', 1) end
     redis.call("SET", KEYS[1], updated)
     return updated`,
    [idKey(id)],
    [new Date().toISOString()]
  )) as StoredCustomRanking | null;
}
