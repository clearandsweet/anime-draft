import { tick, type DraftPreset, type LobbyState } from "./logic";
import { archiveMeta, restoredDraft } from "./archive34";
import type { VoteRecord, VotesState } from "./votesLogic";
import { hasCloudflareDb } from "../runtimeStorage";

export type PublicLobbyMeta = {
  id: string;
  archiveTitle?: string;
  createdAt: string;
  updatedAt: string;
  hostName: string | null;
  status: "active" | "completed";
  playersCount: number;
  lastPickAt: string | null;
  draftType?: "anime" | "pokemon";
  preset?: DraftPreset;
};

async function backend() {
  return hasCloudflareDb() ? import("./kv.d1") : import("./kv.vercel");
}

// The original Vercel link is permanent. A different one-player room later
// occupied Redis key 34. Give it a distinct public address without copying,
// deleting or merging its state, management key, or votes. D1 is a separate
// site with an independent set of numeric room IDs.
export function isArchive(id: string) {
  return !hasCloudflareDb() && id === archiveMeta.id;
}

function publicId(id: string) {
  return isArchive(id) ? "34-live" : id;
}

function storedId(id: string) {
  if (!hasCloudflareDb() && id === "34-live") return "34";
  return /^[1-9]\d*$/.test(id) && Number.isSafeInteger(Number(id)) && !isArchive(id)
    ? id
    : null;
}

function ballotId(id: string) {
  if (isArchive(id)) return "archive-2025-34";
  const key = storedId(id);
  if (!key) throw new Error("Invalid room ID.");
  return key;
}

export async function createLobby(opts?: {
  hostName?: string;
  targetPlayers?: number;
  draftType?: "anime" | "pokemon";
  preset?: DraftPreset;
}) {
  const created = await (await backend()).createLobby(opts);
  return { ...created, id: publicId(created.id) };
}

export async function loadLobbyIfExists(id: string): Promise<LobbyState | null> {
  if (isArchive(id)) return restoredDraft();
  const key = storedId(id);
  return key ? (await backend()).loadLobbyIfExists(key) : null;
}

export async function listLobbies(filter?: {
  status?: "active" | "completed";
  draftType?: "anime" | "pokemon";
}): Promise<PublicLobbyMeta[]> {
  const rooms = await (await backend()).listLobbies(filter);
  if (hasCloudflareDb()) return rooms;
  const list: PublicLobbyMeta[] = rooms.map(room => ({ ...room, id: publicId(room.id) }));
  if (filter?.status !== "active" && filter?.draftType !== "pokemon") {
    list.push(archiveMeta);
  }
  return list;
}

export async function getVotesState(id: string): Promise<VotesState> {
  return (await backend()).getVotesState(ballotId(id));
}

export async function recordVote(id: string, record: VoteRecord) {
  return (await backend()).recordVote(ballotId(id), record);
}

export async function deleteLobby(id: string) {
  const key = storedId(id);
  if (!key) throw new Error("This room cannot be deleted.");
  return (await backend()).deleteLobby(key);
}

export async function authorizeLobbyDelete(id: string, manageKey: string) {
  const key = storedId(id);
  return key !== null && (await backend()).authorizeLobbyDelete(key, manageKey);
}

// Only an explicit create may allocate a room. Polling projects the remaining
// time from the saved clock, and writes only if a timeout advances the game.
// All game actions increment version on change, so failed actions stay read-only.
export async function withLobby(
  id: string,
  mutate?: (state: LobbyState) => void
): Promise<LobbyState | Response> {
  const key = storedId(id);
  for (let attempt = 0; attempt < 3; attempt++) {
    const state = await loadLobbyIfExists(id);
    if (!state) return Response.json({ error: "Draft room not found." }, { status: 404 });
    if (!key || state.completedAt) {
      if (mutate) return Response.json({ error: "This draft is closed." }, { status: 409 });
      return state;
    }

    const before = state.version;
    tick(state);
    const expired = state.version !== before;
    if (!expired) mutate?.(state);
    if (state.version === before) return state;
    try {
      await (await backend()).saveLobby(key, state, before);
      if (expired && mutate) {
        return Response.json({ error: "The turn expired. Check the board and try again." }, { status: 409 });
      }
      return state;
    } catch (error) {
      if (!(error instanceof Error && error.message.includes("Optimistic lock failed"))) throw error;
    }
  }
  return Response.json({ error: "This draft just changed. Please retry." }, { status: 409 });
}
