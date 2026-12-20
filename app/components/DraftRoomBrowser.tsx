"use client";

import { useMemo, useState } from "react";
import {
  combineDeviceLobbyIds,
  filterDraftRooms,
} from "../lib/draftRoomDiscovery";
import type { DraftPreset } from "./DraftPresetPicker";

export type LobbyMeta = {
  id: string;
  archiveTitle?: string;
  createdAt: string;
  updatedAt: string;
  hostName: string | null;
  status: "active" | "completed";
  playersCount: number;
  lastPickAt: string | null;
  preset?: DraftPreset;
};

type Props = {
  lobbies: LobbyMeta[];
  loading: boolean;
  basePath: "/lobby" | "/pokemon-lobby";
  accent: "fuchsia" | "red";
  ownedLobbyIds: Set<string>;
  rememberedLobbyIds: Set<string>;
  onDelete: (id: string) => void;
  allowPasswordDelete?: boolean;
};

const PRESET_LABELS: Record<DraftPreset, string> = {
  classic: "Classic",
  blitz: "Blitz",
  chaos: "Chaos",
};

function formatDate(value: string | null) {
  if (!value) return "n/a";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString();
}

function RoomCard({
  lobby,
  basePath,
  accent,
  ownedLobbyIds,
  rememberedLobbyIds,
  onDelete,
  allowPasswordDelete,
}: Omit<Props, "lobbies" | "loading"> & { lobby: LobbyMeta }) {
  const completed = lobby.status === "completed";
  const owned = ownedLobbyIds.has(lobby.id);
  const remembered = rememberedLobbyIds.has(lobby.id);
  const preset = lobby.preset ?? "classic";
  const primaryClass =
    accent === "fuchsia"
      ? "border-fuchsia-500/50 bg-fuchsia-500/15 text-fuchsia-100 hover:bg-fuchsia-500/25"
      : "border-red-500/50 bg-red-500/15 text-red-100 hover:bg-red-500/25";

  return (
    <article className="club-room-card group rounded-xl border border-neutral-800 bg-neutral-950/80 p-4 transition hover:border-neutral-700">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="font-semibold text-white">{lobby.archiveTitle ? `#${lobby.id} · ${lobby.archiveTitle}` : `Room #${lobby.id}`}</h4>
            <span className="rounded-full border border-neutral-700 bg-neutral-900 px-2 py-0.5 text-[10px] uppercase tracking-wide text-neutral-300">
              {PRESET_LABELS[preset]}
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] uppercase tracking-wide ${
                completed
                  ? "bg-emerald-500/15 text-emerald-300"
                  : "bg-amber-500/15 text-amber-200"
              }`}
            >
              {completed ? "Final" : "Live"}
            </span>
            {owned && (
              <span className="rounded-full bg-cyan-500/15 px-2 py-0.5 text-[10px] uppercase tracking-wide text-cyan-200">
                Host
              </span>
            )}
            {!owned && remembered && (
              <span className="rounded-full bg-violet-500/15 px-2 py-0.5 text-[10px] uppercase tracking-wide text-violet-200">
                Played
              </span>
            )}
          </div>
          <p className="mt-2 text-xs text-neutral-400">
            Hosted by {lobby.hostName || "anonymous"} · {lobby.playersCount}{" "}
            {lobby.playersCount === 1 ? "player" : "players"}
          </p>
          <p className="mt-1 text-[11px] text-neutral-400">
            Updated {formatDate(lobby.updatedAt)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={completed ? `${basePath}/${lobby.id}/vote` : `${basePath}/${lobby.id}`}
            className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${primaryClass}`}
          >
            {completed ? "Vote & results" : "Enter room"}
          </a>
          {completed && (
            <a
              href={`${basePath}/${lobby.id}`}
              className="rounded-lg border border-neutral-700 bg-neutral-900 px-3 py-2 text-xs text-neutral-300 transition hover:bg-neutral-800"
            >
              Board
            </a>
          )}
          {!lobby.archiveTitle && (owned || allowPasswordDelete) && (
            <button
              type="button"
              onClick={() => onDelete(lobby.id)}
              title={owned ? "Delete this room" : "Delete with password"}
              className="rounded-lg border border-red-500/30 bg-red-950/20 px-3 py-2 text-xs text-red-300 transition hover:bg-red-950/40"
            >
              Delete
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

export function DraftRoomBrowser({
  lobbies,
  loading,
  basePath,
  accent,
  ownedLobbyIds,
  rememberedLobbyIds,
  onDelete,
  allowPasswordDelete = false,
}: Props) {
  const [query, setQuery] = useState("");
  const [deviceOnly, setDeviceOnly] = useState(false);
  const deviceLobbyIds = useMemo(
    () => combineDeviceLobbyIds(ownedLobbyIds, rememberedLobbyIds),
    [ownedLobbyIds, rememberedLobbyIds]
  );
  const visibleLobbies = useMemo(
    () =>
      filterDraftRooms(lobbies, {
        query,
        deviceOnly,
        deviceLobbyIds,
      }),
    [deviceLobbyIds, deviceOnly, lobbies, query]
  );
  const deviceLobbyCount = lobbies.filter((lobby) =>
    deviceLobbyIds.has(lobby.id)
  ).length;
  const active = visibleLobbies.filter((lobby) => lobby.status === "active");
  const completed = visibleLobbies.filter((lobby) => lobby.status === "completed");
  const hasFilters = Boolean(query.trim()) || deviceOnly;
  const accentFocus =
    accent === "fuchsia" ? "focus:border-fuchsia-400" : "focus:border-red-400";
  const activeScope =
    accent === "fuchsia"
      ? "border-fuchsia-500/60 bg-fuchsia-500/15 text-fuchsia-100"
      : "border-red-500/60 bg-red-500/15 text-red-100";
  const inactiveScope =
    "border-neutral-700 bg-neutral-950/70 text-neutral-400 hover:bg-neutral-800";

  if (loading) {
    return (
      <div className="club-room-browser rounded-2xl border border-neutral-800 bg-neutral-900/70 p-5 text-sm text-neutral-500">
        Loading rooms…
      </div>
    );
  }

  return (
    <div className="club-room-browser space-y-5">
      <section
        aria-labelledby={`find-${basePath.slice(1)}-rooms`}
        className="club-room-section rounded-2xl border border-neutral-800 bg-neutral-900/70 p-4"
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <label className="min-w-0 flex-1">
            <span
              id={`find-${basePath.slice(1)}-rooms`}
              className="text-xs font-semibold text-neutral-300"
            >
              Find
            </span>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Room, title, host, format, or status"
              className={`mt-3 w-full rounded-xl border border-neutral-700 bg-neutral-950 px-4 py-3 text-sm text-white outline-none transition placeholder:text-neutral-600 ${accentFocus}`}
            />
          </label>

          <div>
            <div className="flex rounded-xl border border-neutral-800 bg-neutral-950/60 p-1">
              <button
                type="button"
                aria-pressed={!deviceOnly}
                onClick={() => setDeviceOnly(false)}
                className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                  !deviceOnly ? activeScope : inactiveScope
                }`}
              >
                All{" "}
                <span className="ml-1 text-[10px] opacity-70">{lobbies.length}</span>
              </button>
              <button
                type="button"
                aria-pressed={deviceOnly}
                onClick={() => setDeviceOnly(true)}
                className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                  deviceOnly ? activeScope : inactiveScope
                }`}
              >
                Mine{" "}
                <span className="ml-1 text-[10px] opacity-70">
                  {deviceLobbyCount}
                </span>
              </button>
            </div>
          </div>
        </div>
        {hasFilters && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-neutral-800 pt-3">
            <p aria-live="polite" className="text-xs text-neutral-500">
              Showing {visibleLobbies.length} of {lobbies.length} rooms.
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setDeviceOnly(false);
              }}
              className="text-xs font-semibold text-neutral-400 underline decoration-neutral-700 underline-offset-4 transition hover:text-white"
            >
              Clear filters
            </button>
          </div>
        )}
      </section>

      <div className="grid items-start gap-5 lg:grid-cols-[1.05fr_0.95fr]">
        <section className="club-room-section rounded-2xl border border-neutral-800 bg-neutral-900/70 p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-amber-300">
                Live
              </p>
              <h3 className="mt-1 text-lg font-semibold text-white">Live rooms</h3>
            </div>
            <span className="rounded-full bg-neutral-950 px-3 py-1 text-xs text-neutral-400">
              {active.length}
            </span>
          </div>
          <div
            className="club-room-list space-y-3"
            role="region"
            aria-label="Live draft rooms"
            tabIndex={active.length ? 0 : undefined}
          >
            {active.length ? (
              active.map((lobby) => (
                <RoomCard
                  key={lobby.id}
                  lobby={lobby}
                  basePath={basePath}
                  accent={accent}
                  ownedLobbyIds={ownedLobbyIds}
                  rememberedLobbyIds={rememberedLobbyIds}
                  onDelete={onDelete}
                  allowPasswordDelete={allowPasswordDelete}
                />
              ))
            ) : (
              <p className="rounded-xl border border-dashed border-neutral-800 p-5 text-sm text-neutral-500">
                {hasFilters
                  ? "No matching live rooms."
                  : "No live rooms."}
              </p>
            )}
          </div>
        </section>

        <section className="club-room-section rounded-2xl border border-neutral-800 bg-neutral-900/70 p-5">
          <div className="mb-4 flex items-start justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-emerald-300">
                Archive
              </p>
              <h3 className="mt-1 text-lg font-semibold text-white">
                History
              </h3>
              <p className="mt-2 max-w-sm text-xs text-neutral-500">
                Open a board to download it, or vote to see the standings.
              </p>
            </div>
            <span className="rounded-full bg-neutral-950 px-3 py-1 text-xs text-neutral-400">
              {completed.length}
            </span>
          </div>
          <div
            className="club-room-list space-y-3"
            role="region"
            aria-label="Lobby history"
            tabIndex={completed.length ? 0 : undefined}
          >
            {completed.length ? (
              completed.map((lobby) => (
                <RoomCard
                  key={lobby.id}
                  lobby={lobby}
                  basePath={basePath}
                  accent={accent}
                  ownedLobbyIds={ownedLobbyIds}
                  rememberedLobbyIds={rememberedLobbyIds}
                  onDelete={onDelete}
                  allowPasswordDelete={allowPasswordDelete}
                />
              ))
            ) : (
              <p className="rounded-xl border border-dashed border-neutral-800 p-5 text-sm text-neutral-500">
                {hasFilters
                  ? "No matching archived rooms."
                  : "No archived rooms."}
              </p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
