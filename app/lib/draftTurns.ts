export type DraftTurnPosition = {
  playerIndex: number;
  round: number;
};

export function getOpenSlotNames<T>(
  slots: Record<string, T | null | undefined>
) {
  return Object.entries(slots)
    .filter(([, draftedItem]) => draftedItem == null)
    .map(([slotName]) => slotName);
}

export function getUpcomingDraftTurns(
  playerCount: number,
  currentPlayerIndex: number,
  currentRound: number,
  limit = 4,
  openAfterTurn?: readonly number[]
): DraftTurnPosition[] {
  if (playerCount < 1 || limit < 1) return [];

  let playerIndex = Math.min(Math.max(currentPlayerIndex, 0), playerCount - 1);
  let round = Math.max(1, currentRound);
  const turns: DraftTurnPosition[] = [];

  const remaining = openAfterTurn && Array.from({ length: playerCount }, (_, i) =>
    Math.max(0, openAfterTurn[i] ?? 0)
  );
  const count = remaining ? Math.min(limit, remaining.reduce((a, b) => a + b, 0)) : limit;
  // Once a turn has been skipped, some boards may fill before the others.
  while (turns.length < count) {
    const movingForward = round % 2 === 1;
    const reachedEdge =
      (movingForward && playerIndex === playerCount - 1) ||
      (!movingForward && playerIndex === 0);

    if (reachedEdge) {
      round += 1;
    } else {
      playerIndex += movingForward ? 1 : -1;
    }

    if (remaining) {
      if (!remaining[playerIndex]) continue;
      remaining[playerIndex]--;
    }
    turns.push({ playerIndex, round });
  }

  return turns;
}
