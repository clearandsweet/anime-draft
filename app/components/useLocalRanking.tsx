"use client";

import { useEffect, useMemo, useState } from "react";
import type { BlindRankingItem } from "../lib/blindRanking";
import { lockRankingSlot, parseRankingProgress, rankingBoard, type RankingProgress } from "../lib/rankingProgress";

const empty: RankingProgress = { items: [], positions: [] };

// Only keep a single game per ranking in this tab. The order is fixed once
// the server shuffles. Resuming does not start another play or expose a preview.
export function useLocalRanking(id: string) {
  const key = "clearandsweet:ranking-progress:v1:" + id;
  const [game, setGame] = useState(empty);
  const [saved, setSaved] = useState<RankingProgress | null>(null);
  const board = useMemo(() => rankingBoard(game), [game]);
  const currentIndex = game.positions.length;

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      try {
        setSaved(parseRankingProgress(window.sessionStorage.getItem(key)));
      } catch {
        // Storage can be blocked in private browsing.
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, [key]);

  function update(next: RankingProgress) {
    setGame(next);
    setSaved(null);
    try {
      if (next.items.length) window.sessionStorage.setItem(key, JSON.stringify(next));
      else window.sessionStorage.removeItem(key);
    } catch {
      // Continue the current game in memory.
    }
  }

  function start(items: BlindRankingItem[]) {
    update({ items, positions: [] });
  }

  function reset() {
    update(empty);
  }

  function place(slot: number) {
    const next = lockRankingSlot(game, slot);
    if (next !== game) update(next);
  }

  const resume = saved && !game.items.length && (
    <div className="blind-result-actions">
      <button type="button" className="blind-primary-action" onClick={() => update(saved)}>
        {saved.positions.length === saved.items.length
          ? "View your last results"
          : `Resume · ${saved.positions.length} of ${saved.items.length} placed`}
      </button>
      <button type="button" className="blind-text-action" onClick={reset}>Discard saved game</button>
    </div>
  );

  return {
    items: game.items, currentIndex, board, currentItem: game.items[currentIndex] ?? null,
    complete: game.items.length > 0 && currentIndex === game.items.length,
    place, start, reset, resume,
  };
}
