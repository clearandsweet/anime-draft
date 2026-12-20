import { kv } from "@vercel/kv";
import { BlindRankingConfig } from "../../lib/blindRanking";
import {
  BlindRankingParticipant,
  BlindRankingRoomState,
  createBlindRankingRoomState,
} from "../../lib/blindRankingRoom";
import { generateBlindRankingRoomCode } from "./roomCode";
import * as fsStore from "./rooms.fs";

function hasKvEnvironment() {
  return Boolean(
    (process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN) ||
      (process.env.UPSTASH_REDIS_REST_URL &&
        process.env.UPSTASH_REDIS_REST_TOKEN)
  );
}

function roomKey(code: string) {
  return `blind-ranking:room:${code}`;
}

export async function loadBlindRankingRoom(code: string) {
  if (!hasKvEnvironment()) return fsStore.loadBlindRankingRoom(code);
  return (await kv.get<BlindRankingRoomState>(roomKey(code))) ?? null;
}

export async function createBlindRankingRoom(
  config: BlindRankingConfig,
  host: BlindRankingParticipant
) {
  if (!hasKvEnvironment()) return fsStore.createBlindRankingRoom(config, host);
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const code = generateBlindRankingRoomCode();
    const room = createBlindRankingRoomState(code, config, host);
    if (await kv.set(roomKey(code), room, { nx: true })) return room;
  }
  throw new Error("Could not create a unique room code.");
}

export async function saveBlindRankingRoom(
  room: BlindRankingRoomState,
  expectedVersion?: number
) {
  if (!hasKvEnvironment()) {
    return fsStore.saveBlindRankingRoom(room, expectedVersion);
  }
  const version = expectedVersion ?? room.version;
  room.version = version + 1;
  room.updatedAt = new Date().toISOString();
  const saved = await kv.eval(
    `local current = redis.call("GET", KEYS[1])
     if not current or cjson.decode(current).version ~= tonumber(ARGV[1]) then return 0 end
     redis.call("SET", KEYS[1], ARGV[2])
     return 1`,
    [roomKey(room.code)],
    [version, JSON.stringify(room)]
  );
  if (saved !== 1) throw new Error("Optimistic lock failed: The room changed.");
}
