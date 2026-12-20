import type { Player } from "../api/lobby/logic";
import type { DraftActivityEvent } from "./draftActivity";

export type DraftRecapShareType = "anime" | "pokemon";

export type DraftRecapShareAward = {
  title: string;
  characterName: string;
  playerName: string;
};

type DraftRecapShareInput = {
  draftType: DraftRecapShareType;
  lobbyId: string;
  playerNames: string[];
  completedPicks: number;
  presetLabel: string;
  awards?: DraftRecapShareAward[];
};

function getDraftLabel(draftType: DraftRecapShareType) {
  return draftType === "pokemon" ? "Pokémon Draft" : "Anime Draft";
}

function cleanNames(playerNames: string[]) {
  return playerNames.map((name) => name.trim()).filter(Boolean);
}

export function getDraftRecapRoute(
  draftType: DraftRecapShareType,
  lobbyId: string
) {
  const roomPath = draftType === "pokemon" ? "pokemon-lobby" : "lobby";
  return `/${roomPath}/${encodeURIComponent(lobbyId)}/vote`;
}

export function getDraftRecapTitle(
  draftType: DraftRecapShareType,
  lobbyId: string
) {
  return `${getDraftLabel(draftType)} #${lobbyId} Recap`;
}

export function getDraftRecapText({
  draftType,
  lobbyId,
  playerNames,
  completedPicks,
  presetLabel,
  awards = [],
}: DraftRecapShareInput) {
  const names = cleanNames(playerNames);
  const playerCount = names.length;
  const safePickCount = Math.max(0, Math.floor(completedPicks));
  const safePresetLabel = presetLabel.trim() || "Classic";
  const lines = [
    `${getDraftLabel(draftType)} #${lobbyId} is complete: ${playerCount} ${
      playerCount === 1 ? "player" : "players"
    }, ${safePickCount} ${safePickCount === 1 ? "pick" : "picks"}, ${safePresetLabel} format.`,
  ];

  if (names.length) {
    lines.push(`Boards: ${names.join(", ")}.`);
  }

  const highlights = awards
    .filter(
      (award) =>
        award.title.trim() &&
        award.characterName.trim() &&
        award.playerName.trim()
    )
    .slice(0, 4)
    .map(
      (award) =>
        `${award.title.trim()} - ${award.characterName.trim()} (${award.playerName.trim()})`
    );

  if (highlights.length) {
    lines.push(`Highlights: ${highlights.join("; ")}.`);
  }

  lines.push("See the boards and vote for your favorites.");
  return lines.join("\n");
}

function searchText(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

export function filterDraftActivity(events: DraftActivityEvent[], query: string) {
  const terms = searchText(query).trim()
    .replace(/\b(pick|round)\s+#?(\d+)\b/g, (_, key, number) => (key === "round" ? "round:" : "#") + number)
    .split(/\s+/).filter(Boolean);
  if (!terms.length) return events;
  return events.filter(event => {
    const text = searchText([
      event.playerName, event.characterName, event.slot,
      event.round == null ? "" : "Round " + event.round,
      event.isSkip ? "skipped" : "Pick " + event.pickNumber,
    ].join(" "));
    return terms.every(term => {
      if (/^#\d+$/.test(term)) return event.pickNumber === Number(term.slice(1));
      if (/^round:\d+$/.test(term)) return event.round === Number(term.slice(6));
      return text.includes(term);
    });
  });
}

// An offline record of the public boards, independent of voting, accounts and portraits.
// Use an explicit field list so private player or voter data can't leak into the file.
export function getDraftTextFile({
  title, url, completedAt, presetLabel, players, events,
}: {
  title: string;
  url: string;
  completedAt: string;
  presetLabel: string;
  players: Player[];
  events: DraftActivityEvent[];
}) {
  const clean = (s: string) => s.replace(/\s+/g, " ").trim();
  const lines = [
    clean(title), clean(presetLabel) + " format · Finished " + clean(completedAt),
    url, "", "FINAL BOARDS",
  ];
  for (const player of players) {
    const total = Number.isFinite(player.popularityTotal) ? " · Popularity " + player.popularityTotal : "";
    lines.push("", clean(player.name) + total);
    for (const [slot, pick] of Object.entries(player.slots)) {
      lines.push("  " + clean(slot) + " — " + (pick ? clean(pick.name.full) : "No pick"));
    }
  }
  lines.push("", "PICK HISTORY");
  if (!events.length) lines.push("The original pick order was not recorded.");
  for (const event of events) {
    const round = event.round == null ? "" : "Round " + event.round + " · ";
    const pick = event.isSkip ? "Skipped" : "#" + event.pickNumber;
    lines.push(round + pick + " · " + clean(event.playerName) + " · " +
      (event.isSkip ? "Timer expired" : clean(event.slot) + " — " + clean(event.characterName)));
  }
  return lines.join("\r\n") + "\r\n";
}

