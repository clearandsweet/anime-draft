import { useState } from "react";

const BATCH_SIZE = 36;

// Keep searches, random rolls and the scout queue on the full dataset. Only
// render cards the player has asked to see, even when the timer ticks.
export function usePoolWindow<T>(items: T[], filters: object, shortlist: boolean, slot: string) {
  const key = JSON.stringify([filters, shortlist, slot]);
  const [page, setPage] = useState({ key, count: BATCH_SIZE });
  const count = page.key === key ? page.count : BATCH_SIZE;
  const remaining = items.length - count;
  const more = remaining > 0 && (
    <button
      type="button"
      onClick={() => setPage({ key, count: count + BATCH_SIZE })}
      className="mt-4 min-h-11 rounded-lg border border-neutral-700 bg-neutral-900 p-3 text-sm text-white hover:bg-neutral-800"
    >
      Show {Math.min(BATCH_SIZE, remaining)} more · {count} of {items.length}
    </button>
  );
  return { shown: items.slice(0, count), more };
}
