import {
  isBlindRankingCount,
  createBlindRankingBoard,
  placeBlindRankingItem,
  type BlindRankingItem,
} from "./blindRanking.ts";

export type RankingProgress = {
  items: BlindRankingItem[];
  positions: number[];
};

export function parseRankingProgress(raw: string | null): RankingProgress | null {
  if (!raw) return null;
  try {
    const { items, positions } = JSON.parse(raw);
    if (!Array.isArray(items) || !isBlindRankingCount(items.length) ||
        !Array.isArray(positions) || positions.length > items.length) return null;
    if (items.some(item => !item || typeof item.id !== "string" ||
        typeof item.title !== "string" || typeof item.image !== "string" ||
        typeof item.subtitle !== "string")) return null;
    if (new Set(items.map(item => item.id)).size !== items.length ||
        new Set(positions).size !== positions.length ||
        positions.some(slot => !Number.isInteger(slot) || slot < 0 || slot >= items.length)) return null;
    return { items, positions };
  } catch {
    return null;
  }
}

export function rankingBoard({ items, positions }: RankingProgress) {
  const board = createBlindRankingBoard(items.length);
  positions.forEach((slot, index) => { board[slot] = items[index]; });
  return board;
}

export function lockRankingSlot(game: RankingProgress, slot: number) {
  const item = game.items[game.positions.length];
  if (!item || !placeBlindRankingItem(rankingBoard(game), slot, item).ok) return game;
  return { ...game, positions: [...game.positions, slot] };
}
