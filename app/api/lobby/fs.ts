import { serializeWrites, writeJson } from "../localFiles";
import fs from "fs/promises";
import path from "path";
import os from "os";
import {
  LobbyState,
  makeFreshLobby,
  recomputeDraftedIds,
  type DraftPreset,
} from "./logic";
import { normalizeReadyPlayerIds } from "../../lib/draftReadiness";
import { VotesState, VoteRecord, normalizeVotesState } from "./votesLogic";
import {
  generateManageKey,
  hashManageKey,
  verifyLobbyDeleteCredential,
} from "./manageKey";
import { shouldDeleteStaleEmptyLobby } from "../../lib/lobbyRetention";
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

type IndexFile = {
  nextId: number;
  list: LobbyMeta[];
};

// On serverless platforms (e.g., Vercel), only /tmp is writable.
// Allow override via env LOBBIES_DIR, otherwise fall back to OS tmpdir.
const ROOT = process.env.LOBBIES_DIR
  ? path.resolve(process.env.LOBBIES_DIR)
  : path.join(os.tmpdir(), "anime-draft", "lobbies");
const INDEX = path.join(ROOT, "index.json");
function lobbyPath(id: string) {
  return path.join(ROOT, `${id}.json`);
}


async function ensureStorage() {
  await fs.mkdir(ROOT, { recursive: true });
}

async function readIndex(): Promise<IndexFile> {
  await ensureStorage();
  try {
    return JSON.parse(await fs.readFile(INDEX, "utf8")) as IndexFile;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return { nextId: 1, list: [] };
    throw error;
  }
}

async function writeIndex(idx: IndexFile) {
  await writeJson(INDEX, idx);
}

function votesPath(id: string) {
  return path.join(ROOT, `${id}-votes.json`);
}

function computeStatus(state: LobbyState): "active" | "completed" {
  // A full board can still be undone until the host closes the draft.
  return state.completedAt ? "completed" : "active";
}

export const createLobby = serializeWrites(async function createLobby(opts?: {
  hostName?: string;
  targetPlayers?: number;
  draftType?: "anime" | "pokemon";
  preset?: DraftPreset;
}): Promise<{ id: string; state: LobbyState; manageKey: string }>
{
  await cleanupStaleLobbies();
  const idx = await readIndex();
  const id = String(idx.nextId++);
  const now = new Date().toISOString();
  const manageKey = generateManageKey();
  const state = makeFreshLobby(opts?.draftType ?? "anime", opts?.preset);
  if (opts?.targetPlayers && [2,4,8,12].includes(opts.targetPlayers)) {
    state.targetPlayers = opts.targetPlayers;
  }
  if (opts?.hostName) {
    state.hostName = opts.hostName.trim() || null;
  }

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
  idx.list.push(meta);
  await writeJson(lobbyPath(id), state);
  await writeIndex(idx);
  return { id, state, manageKey };
});

export async function loadLobbyIfExists(id: string): Promise<LobbyState | null> {
  await ensureStorage();
  const p = lobbyPath(id);
  try {
    const buf = await fs.readFile(p, "utf8");
    const state = JSON.parse(buf) as LobbyState;
    if (!state.draftedIds) state.draftedIds = [];
    state.readyPlayerIds = normalizeReadyPlayerIds(
      state.readyPlayerIds,
      state.players ?? []
    );
    if (state.startedAt === undefined) state.startedAt = null;
    if (state.completedAt === undefined) state.completedAt = null;
    if (state.orderShuffled === undefined) state.orderShuffled = false;
    if (!state.draftType) state.draftType = "anime";
    state.version ??= 0;
    state.preset ??= "classic";
    return state;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

export const saveLobby = serializeWrites(async function saveLobby(id: string, state: LobbyState, expectedVersion: number) {
  const current = await loadLobbyIfExists(id);
  const idx = await readIndex();
  const meta = idx.list.find((m) => m.id === id);
  if (!meta || !current || current.version !== expectedVersion) {
    throw new Error("Optimistic lock failed: This draft changed.");
  }
  recomputeDraftedIds(state);
  await writeJson(lobbyPath(id), state);
  const now = new Date().toISOString();
  meta.updatedAt = now;
  meta.hostName = state.hostName;
  meta.status = computeStatus(state);
  meta.playersCount = state.players.length;
  meta.lastPickAt = state.lastPick ? now : meta.lastPickAt;
  meta.draftType = state.draftType;
  meta.preset = state.preset;
  await writeIndex(idx);
});

export async function listLobbies(filter?: { status?: "active" | "completed"; draftType?: "anime" | "pokemon" }) {
  const idx = await readIndex();
  let list = filter?.status
    ? idx.list.filter((m) => m.status === filter.status)
    : idx.list;
  if (filter?.draftType) {
    list = list.filter((m) => (m.draftType ?? "anime") === filter.draftType);
  }
  // newest first
  return list.filter(meta => !shouldDeleteStaleEmptyLobby(meta))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .map((meta) => ({
      id: meta.id,
      createdAt: meta.createdAt,
      updatedAt: meta.updatedAt,
      hostName: meta.hostName,
      status: meta.status,
      playersCount: meta.playersCount,
      lastPickAt: meta.lastPickAt,
      draftType: meta.draftType ?? "anime",
      preset: meta.preset ?? "classic",
    }));
}

export async function getVotesState(id: string): Promise<VotesState> {
  await ensureStorage();
  try {
    const buf = await fs.readFile(votesPath(id), "utf8");
    const parsed = JSON.parse(buf) as VotesState;
    return normalizeVotesState(parsed);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return normalizeVotesState(null);
    throw error;
  }
}

async function saveVotesState(id: string, state: VotesState) {
  await ensureStorage();
  await writeJson(votesPath(id), state);
}

export const recordVote = serializeWrites(async function recordVote(
  id: string,
  record: VoteRecord
): Promise<{ ok: boolean; already?: boolean; error?: string }> {
  const state = await getVotesState(id);
  if (state.records.some((r) => r.ipHash === record.ipHash)) {
    return { ok: false, already: true, error: "Duplicate vote." };
  }
  state.records.push(record);
  await saveVotesState(id, state);
  return { ok: true };
});

export const deleteLobby = serializeWrites(async function deleteLobby(id: string) {
  await ensureStorage();
  await fs.rm(lobbyPath(id), { force: true });
  await fs.rm(votesPath(id), { force: true });
  const idx = await readIndex();
  idx.list = idx.list.filter((m) => m.id !== id);
  await writeIndex(idx);
});

export async function authorizeLobbyDelete(id: string, manageKey: string) {
  const idx = await readIndex();
  const meta = idx.list.find((m) => m.id === id);
  if (!meta) return false;
  return verifyLobbyDeleteCredential(
    manageKey,
    meta.manageKeyHash,
    getRuntimeLobbyDeletePassword()
  );
}

async function cleanupStaleLobbies() {
  const idx = await readIndex();
  const now = Date.now();
  const stale = idx.list.filter((meta) =>
    shouldDeleteStaleEmptyLobby(meta, now)
  );

  if (!stale.length) return;

  const staleSet = new Set<string>();
  for (const meta of stale) {
    const state = await loadLobbyIfExists(meta.id);
    if (state?.completedAt || state?.players.length || state?.history.length) continue;
    if ((await getVotesState(meta.id)).records.length) continue;
    await fs.rm(lobbyPath(meta.id), { force: true });
    staleSet.add(meta.id);
  }
  idx.list = idx.list.filter((m) => !staleSet.has(m.id));
  await writeIndex(idx);
}
