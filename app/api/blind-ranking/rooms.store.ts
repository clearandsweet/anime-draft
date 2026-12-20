import { hasCloudflareDb } from "../runtimeStorage";
import { BlindRankingConfig } from "../../lib/blindRanking";
import {
  BlindRankingParticipant,
  BlindRankingRoomState,
} from "../../lib/blindRankingRoom";

async function backend() {
  return hasCloudflareDb()
    ? import("./rooms.d1")
    : import("./rooms.vercel");
}

export async function createBlindRankingRoom(
  config: BlindRankingConfig,
  host: BlindRankingParticipant
) {
  return (await backend()).createBlindRankingRoom(config, host);
}

export async function loadBlindRankingRoom(code: string) {
  return (await backend()).loadBlindRankingRoom(code);
}

// A losing placement must be rechecked against the newly revealed card.
// Validation failures return false and never bump the room version.
export async function withBlindRankingRoom(
  code: string,
  mutate: (room: BlindRankingRoomState) => boolean
) {
  const store = await backend();
  for (let attempt = 0; attempt < 3; attempt++) {
    const room = await store.loadBlindRankingRoom(code);
    if (!room) throw new Error("Room not found.");
    const version = room.version;
    if (!mutate(room)) return room;
    try {
      await store.saveBlindRankingRoom(room, version);
      return room;
    } catch (error) {
      if (!(error instanceof Error && error.message.includes("Optimistic lock failed"))) throw error;
    }
  }
  throw new Error("The room changed. Check the new card and try again.");
}
