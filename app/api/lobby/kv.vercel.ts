import { kv } from "@vercel/kv";
import * as fsStore from "./fs";
import {
  type DraftPreset,
  type LobbyState,
  isDraftPreset,
  makeFreshLobby,
  recomputeDraftedIds,
} from "./logic";
import {
  type VoteRecord,
  type VotesState,
  normalizeVotesState,
} from "./votesLogic";
import {
  generateManageKey,
  hashManageKey,
  verifyLobbyDeleteCredential,
} from "./manageKey";
import { normalizeReadyPlayerIds } from "../../lib/draftReadiness";
import {
  shouldDeleteStaleEmptyLobby,
} from "../../lib/lobbyRetention";
import { getRuntimeLobbyDeletePassword } from "../runtimeStorage";

type LobbyMeta = {
  id: string;
  createdAt: string;
  updatedAt: string;
  hostName: string | null;
  status: "active" | "completed";
  playersCount: number;
  lastPickAt: string | null;
  manageKeyHash?: string;
  draftType?: "anime" | "pokemon";
  preset?: DraftPreset;
};

export type PublicLobbyMeta = Omit<LobbyMeta, "manageKeyHash">;

const INDEX_KEY = "lobby:index";
const NEXT_ID_KEY = "lobby:nextId";
function stateKey(id: string) {
  return `lobby:state:${id}`;
}

function metaKey(id: string) {
  return `lobby:meta:${id}`;
}

function votesKey(id: string) {
  return `lobby:votes:${id}`;
}

function hasKVEnv() {
  const vercelKV =
    process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN;
  const upstash =
    process.env.UPSTASH_REDIS_REST_URL &&
    process.env.UPSTASH_REDIS_REST_TOKEN;
  return Boolean(vercelKV || upstash);
}

function computeStatus(state: LobbyState): "active" | "completed" {
  // A full board can still be undone until the host closes the draft.
  return state.completedAt ? "completed" : "active";
}

function normalizeLobbyState(state: LobbyState): LobbyState {
  if (!state.draftedIds) state.draftedIds = [];
  state.readyPlayerIds = normalizeReadyPlayerIds(
    state.readyPlayerIds,
    state.players ?? []
  );
  if (state.startedAt === undefined) state.startedAt = null;
  if (state.completedAt === undefined) state.completedAt = null;
  if (state.orderShuffled === undefined) state.orderShuffled = false;
  if (state.version === undefined) state.version = 0;
  if (!state.draftType) state.draftType = "anime";
  if (!isDraftPreset(state.preset)) state.preset = "classic";
  if (!Number.isFinite(state.timerDuration) || state.timerDuration <= 0) {
    state.timerDuration = 300;
  }
  if (state.lastTickAt === undefined) state.lastTickAt = Date.now();
  if (state.isPaused === undefined) state.isPaused = false;
  return state;
}

export async function createLobby(opts?: {
  hostName?: string;
  targetPlayers?: number;
  draftType?: "anime" | "pokemon";
  preset?: DraftPreset;
}): Promise<{ id: string; state: LobbyState; manageKey: string }> {
  if (!hasKVEnv()) return fsStore.createLobby(opts);

  await cleanupStaleLobbies();
  const id = String(await kv.incr(NEXT_ID_KEY));
  const now = new Date().toISOString();
  const manageKey = generateManageKey();
  const state = makeFreshLobby(
    opts?.draftType ?? "anime",
    opts?.preset ?? "classic"
  );

  if (opts?.targetPlayers && [2, 4, 8, 12].includes(opts.targetPlayers)) {
    state.targetPlayers = opts.targetPlayers;
  }
  if (opts?.hostName) state.hostName = opts.hostName.trim() || null;

  const meta: LobbyMeta = {
    id,
    createdAt: now,
    updatedAt: now,
    hostName: state.hostName,
    status: computeStatus(state),
    playersCount: state.players.length,
    lastPickAt: null,
    manageKeyHash: hashManageKey(manageKey),
    draftType: state.draftType,
    preset: state.preset,
  };

  await Promise.all([
    kv.set(stateKey(id), state),
    kv.set(metaKey(id), meta),
    kv.zadd(INDEX_KEY, { score: Date.now(), member: id }),
  ]);

  return { id, state, manageKey };
}

export async function loadLobbyIfExists(
  id: string
): Promise<LobbyState | null> {
  if (!hasKVEnv()) return fsStore.loadLobbyIfExists(id);
  const state = await kv.get<LobbyState>(stateKey(id));
  return state ? normalizeLobbyState(state) : null;
}

export async function saveLobby(
  id: string,
  state: LobbyState,
  expectedVersion: number
) {
  if (!hasKVEnv()) return fsStore.saveLobby(id, state, expectedVersion);

  recomputeDraftedIds(state);
  const now = new Date().toISOString();
  const existingMeta = await kv.get<LobbyMeta>(metaKey(id));
  const meta: LobbyMeta = {
    id,
    createdAt: existingMeta?.createdAt ?? now,
    updatedAt: now,
    hostName: state.hostName,
    status: computeStatus(state),
    playersCount: state.players.length,
    lastPickAt: state.lastPick ? now : existingMeta?.lastPickAt ?? null,
    manageKeyHash: existingMeta?.manageKeyHash,
    draftType: state.draftType ?? existingMeta?.draftType ?? "anime",
    preset: isDraftPreset(state.preset) ? state.preset : "classic",
  };

  // A version check followed by a separate SET can overwrite a newer pick
  // or resurrect a deleted room. Commit state and discovery metadata together.
  const saved = await kv.eval(
    `local current = redis.call("GET", KEYS[1])
     if not current or (cjson.decode(current).version or 0) ~= tonumber(ARGV[1]) then return 0 end
     redis.call("SET", KEYS[1], ARGV[2])
     redis.call("SET", KEYS[2], ARGV[3])
     redis.call("ZADD", KEYS[3], ARGV[4], ARGV[5])
     return 1`,
    [stateKey(id), metaKey(id), INDEX_KEY],
    [expectedVersion, JSON.stringify(state), JSON.stringify(meta), Date.now(), id]
  );
  if (saved !== 1) throw new Error("Optimistic lock failed: This draft changed.");
}

export async function listLobbies(filter?: {
  status?: "active" | "completed";
  draftType?: "anime" | "pokemon";
}) {
  if (!hasKVEnv()) return fsStore.listLobbies(filter);

  const ids = (await kv.zrange(INDEX_KEY, 0, -1, {
    rev: true,
  })) as string[];
  if (!ids.length) return [];
  const metas = (await kv.mget(
    ...ids.map((id) => metaKey(id))
  )) as (LobbyMeta | null)[];

  const now = Date.now();
  let result = metas
    .filter((meta): meta is LobbyMeta => meta !== null && !shouldDeleteStaleEmptyLobby(meta, now))
    .map(
      (meta): PublicLobbyMeta => ({
        id: meta.id,
        createdAt: meta.createdAt,
        updatedAt: meta.updatedAt,
        hostName: meta.hostName,
        status: meta.status,
        playersCount: meta.playersCount,
        lastPickAt: meta.lastPickAt,
        draftType: meta.draftType ?? "anime",
        preset: isDraftPreset(meta.preset) ? meta.preset : "classic",
      })
    );
  if (filter?.status) {
    result = result.filter((lobby) => lobby.status === filter.status);
  }
  if (filter?.draftType) {
    result = result.filter(
      (lobby) => (lobby.draftType ?? "anime") === filter.draftType
    );
  }
  return result;
}

export async function getVotesState(id: string): Promise<VotesState> {
  if (!hasKVEnv()) return fsStore.getVotesState(id);
  return normalizeVotesState((await kv.get<VotesState>(votesKey(id))) ?? null);
}

export async function recordVote(
  id: string,
  record: VoteRecord
): Promise<{ ok: boolean; already?: boolean; error?: string }> {
  if (!record.ipHash) {
    return { ok: false, error: "Missing vote fingerprint." };
  }
  if (!hasKVEnv()) return fsStore.recordVote(id, record);

  // Keep the original JSON shape for existing ballots. A separate GET/SET
  // loses votes when two people submit at once.
  const added = await kv.eval(
    `local value = redis.call("GET", KEYS[1])
     local votes = value and cjson.decode(value) or { records = {} }
     for _, vote in ipairs(votes.records) do
       if vote.ipHash == ARGV[1] then return 0 end
     end
     table.insert(votes.records, cjson.decode(ARGV[2]))
     redis.call("SET", KEYS[1], cjson.encode(votes))
     return 1`,
    [votesKey(id)],
    [record.ipHash, JSON.stringify(record)]
  );
  return added === 1 ? { ok: true } : { ok: false, already: true, error: "Duplicate vote." };
}

export async function deleteLobby(id: string) {
  if (!hasKVEnv()) return fsStore.deleteLobby(id);
  await Promise.all([
    kv.del(stateKey(id)),
    kv.del(metaKey(id)),
    kv.del(votesKey(id)),
    kv.zrem(INDEX_KEY, id),
  ]);
}

export async function authorizeLobbyDelete(id: string, manageKey: string) {
  if (!hasKVEnv()) return fsStore.authorizeLobbyDelete(id, manageKey);
  const meta = await kv.get<LobbyMeta>(metaKey(id));
  return Boolean(
    meta &&
      verifyLobbyDeleteCredential(
        manageKey,
        meta.manageKeyHash,
        getRuntimeLobbyDeletePassword()
      )
  );
}

async function cleanupStaleLobbies() {
  const ids = (await kv.zrange(INDEX_KEY, 0, -1)) as string[];
  if (!ids.length) return;
  const metas = (await kv.mget(
    ...ids.map((id) => metaKey(id))
  )) as (LobbyMeta | null)[];
  const now = Date.now();
  const stale = metas.filter((meta): meta is LobbyMeta =>
    meta !== null && shouldDeleteStaleEmptyLobby(meta, now)
  );
  await Promise.all(stale.map(({ id, updatedAt }) =>
    kv.eval(
      `local meta = redis.call("GET", KEYS[1])
       if not meta or cjson.decode(meta).updatedAt ~= ARGV[1] then return 0 end
       local state = redis.call("GET", KEYS[2])
       if state then
         local game = cjson.decode(state)
         if type(game.completedAt) == "string" or #(game.players or {}) > 0 or #(game.history or {}) > 0 then return 0 end
       end
       if redis.call("EXISTS", KEYS[3]) == 1 then return 0 end
       redis.call("DEL", KEYS[1], KEYS[2])
       redis.call("ZREM", KEYS[4], ARGV[2])
       return 1`,
      [metaKey(id), stateKey(id), votesKey(id), INDEX_KEY],
      [updatedAt, id]
    )
  ));
}
