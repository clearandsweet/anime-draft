"use client";

import { useEffect, useMemo, useState } from "react";
import type { HistoryEntry, Player } from "../api/lobby/logic";
import { colorStyleForColor } from "../lib/colors";
import { getDraftActivity } from "../lib/draftActivity";
import { getDraftAwards } from "../lib/draftAwards";
import { getDraftProgress } from "../lib/draftProgress";
import {
  filterDraftActivity,
  getDraftRecapRoute,
  getDraftRecapText,
  getDraftRecapTitle,
  getDraftTextFile,
} from "../lib/draftRecapShare";
import type { DraftPreset } from "./DraftPresetPicker";
import { useCopyText } from "./useCopyText";

type Props = {
  lobbyId: string;
  draftType: "anime" | "pokemon";
  players: Player[];
  history: HistoryEntry[];
  archiveTitle?: string;
  preset?: DraftPreset;
  startedAt?: string | null;
  completedAt: string;
};

const PRESET_LABELS: Record<DraftPreset, string> = {
  classic: "Classic",
  blitz: "Blitz",
  chaos: "Chaos",
};

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString();
}

function formatDuration(startedAt?: string | null, completedAt?: string | null) {
  if (!startedAt || !completedAt) return "Time not recorded";
  const durationMs = new Date(completedAt).getTime() - new Date(startedAt).getTime();
  if (!Number.isFinite(durationMs) || durationMs < 0) return "Time not recorded";

  const totalMinutes = Math.max(1, Math.round(durationMs / 60_000));
  if (totalMinutes < 60) return `${totalMinutes} min`;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return minutes ? `${hours} hr ${minutes} min` : `${hours} hr`;
}

export function DraftRecap({
  lobbyId,
  draftType,
  players,
  history,
  archiveTitle,
  preset = "classic",
  startedAt,
  completedAt,
}: Props) {
  const [expanded, setExpanded] = useState(false);
  const [query, setQuery] = useState("");
  const [recapUrl, setRecapUrl] = useState("");
  const [canShare, setCanShare] = useState(false);
  const { copy, copied, fallback } = useCopyText();

  const recap = useMemo(
    () => getDraftActivity({ history, players }),
    [history, players]
  );
  const awards = useMemo(
    () => getDraftAwards(history, players),
    [history, players]
  );

  const skippedTurns = recap.filter(entry => entry.isSkip).length;
  const completedPicks = recap.length ? recap.length - skippedTurns : getDraftProgress(players).filledSlots;
  const rounds = recap.reduce((maximum, entry) => Math.max(maximum, entry.round ?? 0), 0);
  const searching = Boolean(query.trim());
  const visibleEntries = searching ? filterDraftActivity(recap, query) : expanded ? recap : recap.slice(0, 12);
  const rematchPath = draftType === "pokemon" ? "/draft/pokemon" : "/draft";
  const rematchHref = `${rematchPath}?preset=${preset}&rematchOf=${encodeURIComponent(lobbyId)}`;
  const recapRoute = useMemo(
    () => getDraftRecapRoute(draftType, lobbyId),
    [draftType, lobbyId]
  );
  const recapTitle = archiveTitle ?? getDraftRecapTitle(draftType, lobbyId);
  const recapText = useMemo(
    () =>
      getDraftRecapText({
        draftType,
        lobbyId,
        playerNames: players.map((player) => player.name),
        completedPicks,
        presetLabel: PRESET_LABELS[preset],
        awards,
      }),
    [awards, completedPicks, draftType, lobbyId, players, preset]
  );

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setRecapUrl(`${window.location.origin}${recapRoute}`);
      setCanShare(typeof navigator.share === "function");
    });

    return () => window.cancelAnimationFrame(frame);
  }, [recapRoute]);

  function saveDraft() {
    const text = getDraftTextFile({
      title: recapTitle, url: recapUrl, completedAt, presetLabel: PRESET_LABELS[preset],
      players, events: recap,
    });
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = draftType + "-draft-" + lobbyId + ".txt";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function copyRecap() {
    if (!recapUrl) return;
    await copy(`${recapTitle}\n${recapText}\n${recapUrl}`);
  }

  async function shareRecap() {
    if (!recapUrl || typeof navigator.share !== "function") {
      await copyRecap();
      return;
    }

    try {
      await navigator.share({
        title: recapTitle,
        text: recapText,
        url: recapUrl,
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      await copyRecap();
    }
  }

  return (
    <section id="draft-recap" className="scroll-mt-40 overflow-hidden rounded-2xl border border-neutral-800 bg-neutral-900/70">
      <div className="border-b border-neutral-800 bg-gradient-to-r from-emerald-950/35 via-neutral-900 to-cyan-950/25 p-5">
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-emerald-300">
              Draft archive
            </p>
            <h2 className="mt-1 text-2xl font-bold text-white">How room #{lobbyId} unfolded</h2>
            <p className="mt-2 text-sm text-neutral-400">
              Finished {formatDate(completedAt)} · {PRESET_LABELS[preset]} format
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={saveDraft} disabled={!recapUrl}
              className="min-h-11 rounded-lg border border-emerald-500/60 px-3 py-2 text-sm font-semibold text-emerald-100 hover:bg-emerald-500/15">
              Save full draft (.txt)
            </button>
            <a
              href={rematchHref}
              className="inline-flex min-h-11 items-center rounded-lg bg-emerald-400 px-3 py-2 text-sm font-bold text-emerald-950 transition hover:bg-emerald-300"
            >
              Start a rematch
            </a>
          </div>
        </div>

        <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ["Picks made", completedPicks.toString()],
            ["Rounds", rounds ? rounds.toString() : "—"],
            ["Skipped turns", recap.length ? skippedTurns.toString() : "—"],
            [archiveTitle ? "Approx. time" : "Draft time", formatDuration(startedAt, completedAt)],
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl border border-neutral-800 bg-neutral-950/55 p-3">
              <dt className="text-[11px] uppercase tracking-wide text-neutral-400">{label}</dt>
              <dd className="mt-1 text-sm font-semibold text-white">{value}</dd>
            </div>
          ))}
        </dl>

        <section
          aria-labelledby={`share-recap-${draftType}-${lobbyId}`}
          className="mt-4 rounded-xl border border-emerald-500/25 bg-emerald-950/20 p-4"
        >
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0">
              <h3
                id={`share-recap-${draftType}-${lobbyId}`}
                className="mt-1 text-sm font-semibold text-white"
              >
                Share the draft
              </h3>
              <p className="mt-1 max-w-2xl text-xs leading-relaxed text-neutral-400">
                The summary includes the players, format, pick count and a link to the ballot.
              </p>
              <p className="mt-2 font-mono text-xs text-neutral-400 [overflow-wrap:anywhere]">
                {recapUrl || recapRoute}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={copyRecap}
                disabled={!recapUrl}
                className="min-h-11 rounded-lg border border-emerald-500 bg-emerald-500/15 px-3 py-2 text-sm font-bold text-emerald-100 transition hover:bg-emerald-500/25 disabled:cursor-wait disabled:opacity-50"
              >
                Copy summary
              </button>
              {canShare && (
                <button
                  type="button"
                  onClick={shareRecap}
                  className="min-h-11 rounded-lg border border-neutral-700 bg-neutral-950/70 px-3 py-2 text-sm font-semibold text-neutral-200 transition hover:bg-neutral-800"
                >
                  Share
                </button>
              )}
            </div>
          </div>
          <p aria-live="polite" className="text-xs text-emerald-300">{copied && "Summary copied."}</p>
          {fallback}
        </section>
      </div>

      <div className="p-5">
        {awards.length > 0 && (
          <section className="mb-8" aria-labelledby="draft-awards-heading">
            <div className="mb-4">
              <h3
                id="draft-awards-heading"
                className="mt-1 text-lg font-semibold text-white"
              >
                Draft Awards
              </h3>
            </div>

            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,15rem),1fr))] gap-3">
              {awards.map((award) => {
                const color = colorStyleForColor(award.playerColor);

                return (
                  <article
                    key={award.id}
                    className={`overflow-hidden rounded-xl border bg-neutral-950/75 ${color.border}`}
                  >
                    <div className="flex min-h-24">
                      <div
                        aria-hidden="true"
                        className={`flex w-20 shrink-0 items-center justify-center border-r border-neutral-800 bg-neutral-900 bg-center ${
                          draftType === "pokemon"
                            ? "bg-contain bg-no-repeat"
                            : "bg-cover"
                        } text-xl font-black text-neutral-700`}
                        style={
                          award.imageUrl
                            ? { backgroundImage: `url(${award.imageUrl})` }
                            : undefined
                        }
                      >
                        {!award.imageUrl && award.pickNumber}
                      </div>
                      <div className="min-w-0 flex-1 p-3 [overflow-wrap:anywhere]">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
                          {award.title}
                        </p>
                        <p className="mt-1 text-sm font-bold text-white">
                          {award.characterName}
                        </p>
                        <p className={`text-sm ${color.text}`}>
                          {award.playerName}
                        </p>
                        <p className="mt-1 text-xs text-neutral-400">
                          Pick {award.pickNumber} · {award.slot}
                        </p>
                      </div>
                    </div>
                    <p className="border-t border-neutral-800 px-3 py-2 text-xs leading-relaxed text-neutral-400">
                      {award.description}
                    </p>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        <div id="pick-history" className="mb-4 flex min-h-11 scroll-mt-40 flex-wrap items-center justify-between gap-3">
          <h3 className="text-lg font-semibold text-white">Pick history</h3>
          {recap.length > 12 && !searching && (
            <button
              type="button"
              aria-expanded={expanded}
              aria-controls="draft-log"
              onClick={() => setExpanded((current) => !current)}
              className="min-h-11 rounded-lg border border-neutral-700 px-3 py-2 text-sm text-neutral-300 transition hover:bg-neutral-800"
            >
              {expanded ? "Show first 12" : `Show all ${recap.length} turns`}
            </button>
          )}
        </div>

        {recap.length > 0 && (
          <div className="mb-4">
            <label htmlFor="find-pick" className="block text-sm text-neutral-300">
              Find a player, pick, category or number
            </label>
            <div className="mt-2 flex items-center gap-2">
              <input id="find-pick" type="search" value={query} onChange={e => setQuery(e.target.value)}
                placeholder={draftType === "pokemon" ? "Try Pikachu or #5" : "Try Haruhi or #5"}
                className="min-h-11 min-w-0 flex-1 rounded-lg border border-neutral-700 bg-neutral-950 px-3 py-2 text-base text-white placeholder:text-neutral-500 focus:border-emerald-400"/>
              {searching && <button type="button" className="min-h-11 px-2 text-sm text-emerald-300 underline"
                onClick={() => setQuery("")}>Clear</button>}
            </div>
            <p role="status" className="mt-2 text-sm text-neutral-300">
              {searching && (visibleEntries.length
                ? `${visibleEntries.length} of ${recap.length} turns`
                : "No matching turns. Try another name or pick number.")}
            </p>
          </div>
        )}
        {recap.length ? (
          <ol id="draft-log" className="grid gap-3 md:grid-cols-2">
            {visibleEntries.map((entry) => {
              const color = colorStyleForColor(entry.playerColor);
              return (
                <li
                  key={entry.eventNumber}
                  value={entry.eventNumber}
                  className={`flex gap-3 rounded-xl border bg-neutral-950/75 p-3 ${color.border}`}
                >
                  <div className="flex h-10 min-w-10 shrink-0 items-center justify-center rounded-full bg-neutral-900 px-1 text-xs font-black text-neutral-300">
                    {entry.isSkip ? "Skip" : "#" + entry.pickNumber}
                  </div>
                  <div className="min-w-0 [overflow-wrap:anywhere]">
                    <p className="text-[11px] uppercase tracking-wide text-neutral-400">
                      {entry.round != null ? `Round ${entry.round}` : `Turn ${entry.eventNumber}`} · {entry.slot}
                    </p>
                    <p className={`mt-1 text-sm font-semibold ${color.text}`}>
                      {entry.playerName}
                    </p>
                    <p className="text-sm text-white">{entry.characterName}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        ) : (
          <p className="rounded-xl border border-dashed border-neutral-800 p-5 text-sm leading-relaxed text-neutral-400">
            This draft’s final boards are preserved, but it predates the detailed pick log.
          </p>
        )}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm text-emerald-300">
          <a href="#final-boards" className="inline-flex min-h-11 items-center hover:underline">↑ Back to boards</a>
          <a href="#draft-recap" className="inline-flex min-h-11 items-center hover:underline">Save or share ↑</a>
        </div>
      </div>
    </section>
  );
}
