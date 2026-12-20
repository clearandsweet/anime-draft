"use client";

import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { getRequiredVoteSelections, type VoteTotals } from "../api/lobby/votesLogic";
import type { LobbyState, Player } from "../api/lobby/logic";
import { colorStyleForColor } from "../lib/colors";
import { ThanksgivingTheme } from "../lobby/[id]/components/ThanksgivingTheme";
import { DraftRecap } from "./DraftRecap";
import { DraftBroadcastBooth } from "./DraftBroadcastBooth";
import { SelectableDraftBoard } from "./SelectableDraftBoard";

type Results = {
  ballots: number;
  totals: VoteTotals | null;
  recordedStandings?: VoteTotals;
};

const places = ["1st", "2nd", "3rd"];

function Standings({ totals, players }: { totals: VoteTotals; players: Player[] }) {
  const ranked = players.filter(p => totals[p.id]).sort((a, b) =>
    totals[b.id].points - totals[a.id].points || b.popularityTotal - a.popularityTotal
  );
  return (
    <table className="mt-3 w-full text-right text-xs tabular-nums sm:text-sm">
      <thead className="text-neutral-400">
        <tr>
          <th className="text-left" scope="col">Player</th>
          {places.map(place => <th className="w-[13%]" scope="col" key={place}>{place}</th>)}
          <th className="w-[16%]" scope="col">Points</th>
        </tr>
      </thead>
      <tbody>
        {ranked.map(player => {
          const tally = totals[player.id];
          return (
            <tr className="border-t border-neutral-800" key={player.id}>
              <th className={"py-2 text-left [overflow-wrap:anywhere] " + colorStyleForColor(player.color).text} scope="row">
                {player.name}
              </th>
              <td>{tally.first}</td><td>{tally.second}</td><td>{tally.third}</td>
              <td className="font-bold text-white">{tally.points}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

async function readResults(url: string, signal?: AbortSignal): Promise<Results> {
  const res = await fetch(url, { cache: "no-store", signal });
  if (!res.ok) throw new Error("Couldn’t retrieve the ballot. Please try again.");
  return res.json();
}

export function DraftBallot({ pokemon = false }: { pokemon?: boolean }) {
  const { id } = useParams<{ id: string }>();
  return <Ballot key={id} lobbyId={id} pokemonRoute={pokemon} />;
}

function Ballot({ lobbyId, pokemonRoute }: { lobbyId: string; pokemonRoute: boolean }) {
  const api = "/api/lobby/" + encodeURIComponent(lobbyId);
  const [lobby, setLobby] = useState<LobbyState | null>(null);
  const [results, setResults] = useState<Results | null>(null);
  const [loadError, setLoadError] = useState("");
  const [voteUnavailable, setVoteUnavailable] = useState(false);
  const [retry, setRetry] = useState(0);
  const [notice, setNotice] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const summary = useRef<HTMLElement>(null);
  const completed = Boolean(lobby?.completedAt);
  const hasBallot = results !== null;
  const voted = Boolean(results?.totals);
  const pokemon = lobby ? lobby.draftType === "pokemon" : pokemonRoute;
  const rooms = pokemon ? "/draft/pokemon" : "/draft";
  const board = (pokemon ? "/pokemon-lobby/" : "/lobby/") + encodeURIComponent(lobbyId);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]);
      try {
        const res = await fetch(api + "/state", { signal, cache: "no-store" });
        if (res.status === 404) throw new Error("That draft room couldn’t be found.");
        if (!res.ok) throw new Error("Couldn’t load the draft.");
        const room: LobbyState = await res.json();
        if (!controller.signal.aborted) setLobby(room);
      } catch (error) {
        if (!controller.signal.aborted) setLoadError(error instanceof Error ? error.message : "Couldn’t load the draft.");
      }
    }
    void load();
    return () => controller.abort();
  }, [api]);

  useEffect(() => {
    // Keep the boards and pick log readable even when vote storage is offline.
    // Stop reading a sealed ballot after the initial check, then resume after a vote.
    if (!completed || (hasBallot && !voted)) return;
    const controller = new AbortController();
    let timer: number;
    let running = false;
    let failures = 0;
    function schedule() {
      window.clearTimeout(timer);
      if (!document.hidden && !controller.signal.aborted) {
        const delay = failures ? Math.min(5000 * 2 ** (failures - 1), 60000) : 10000;
        timer = window.setTimeout(refresh, delay);
      }
    }
    async function refresh() {
      if (running || controller.signal.aborted || document.hidden) return;
      running = true;
      try {
        const updated = await readResults(api + "/votes",
          AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]));
        if (controller.signal.aborted) return;
        if (voted && !updated.totals) throw new Error("Results unavailable.");
        failures = 0;
        setVoteUnavailable(false);
        setResults(previous => previous?.ballots === updated.ballots ? previous : updated);
      } catch {
        if (controller.signal.aborted) return;
        failures++;
        setVoteUnavailable(true);
      } finally {
        running = false;
        if (failures || voted) schedule();
      }
    }
    if (voted) schedule();
    else void refresh();
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("online", refresh);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("online", refresh);
    };
  }, [api, completed, hasBallot, voted, retry]);

  const required = getRequiredVoteSelections(lobby?.players.length ?? 0);
  const full = required > 0 && selected.length === required;
  function choose(id: string) {
    if (!hasBallot || voted || submitting) return;
    setNotice("");
    setSelected(prev => prev.includes(id) ? prev.filter(item => item !== id)
      : prev.length < required ? [...prev, id] : prev);
  }

  async function submit() {
    if (!hasBallot || !full || submitting || voted) return;
    setSubmitting(true);
    setNotice("");
    try {
      const [first, second, third] = selected;
      const response = await fetch(api + "/votes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ first, second, third }),
        signal: AbortSignal.timeout(15000),
      });
      const data = await response.json();
      if (response.status === 409 && data.already) {
        const saved = await readResults(api + "/votes", AbortSignal.timeout(12000));
        setResults(saved);
        setNotice("This device has already voted. Your original ballot still counts.");
      } else if (!response.ok) {
        setNotice(data.error || "Couldn’t submit your vote.");
        return;
      } else {
        setResults(data);
        setNotice("Thanks, your ballot is in.");
      }
      setSelected([]);
      window.requestAnimationFrame(() => summary.current?.focus());
    } catch {
      setNotice("Couldn’t confirm your vote. Try again. Each ballot counts only once.");
    } finally {
      setSubmitting(false);
    }
  }

  if (!lobby?.completedAt) return (
    <main className="grid min-h-screen place-content-center gap-4 bg-neutral-950 p-5 text-center text-neutral-200">
      <p role="status">{loadError || (lobby ? "Voting opens when the host finishes the draft." : "Opening the boards…")}</p>
      {loadError && <button className="underline" onClick={() => window.location.reload()}>Try again</button>}
      <Link className="text-emerald-300 underline" href={lobby ? board : rooms}>{lobby ? "Watch this draft" : "Back to draft rooms"}</Link>
    </main>
  );

  const highest = Math.max(0, ...lobby.players.map(player => player.popularityTotal));
  const ballots = results ? results.ballots + (results.ballots === 1 ? " ballot" : " ballots") : "";
  return (
    <div className="min-h-screen bg-neutral-950 font-sans text-neutral-100">
      <main className="relative z-10 mx-auto max-w-6xl px-3 pb-10 sm:px-6">
        <header className="space-y-3 pb-5 pt-6">
          <nav className="flex flex-wrap justify-between gap-2 text-sm text-emerald-300">
            <Link href={rooms} className="hover:underline">← Draft rooms</Link>
            <a href="#pick-history" className="hover:underline">Pick history ↓</a>
            <Link href={board} className="hover:underline">Board downloads ↗</Link>
          </nav>
          <div>
            <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-neutral-400">
              {pokemon ? "Pokémon" : "Anime"} draft #{lobbyId} · {lobby.players.length} boards
            </p>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              {lobby.archiveTitle || (voted ? "Community results" : "Vote for your favorite board" + (required === 1 ? "" : "s"))}
            </h1>
          </div>
          {lobby.archiveTitle && (
            <p className="text-sm text-amber-200">All 80 picks restored from the December 14, 2025 recording. New votes count separately.</p>
          )}
          {hasBallot && !voted && (
            <p className="text-sm text-neutral-300">
              {required === 1 ? "Choose one board." : "Choose three boards in order. First earns 3 points, second earns 2, third earns 1."}
              {" "}Tap a pick again to remove it. Results unlock after you submit.
            </p>
          )}
        </header>

        {!results ? (
          <div role="status" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-700 px-4 py-3 text-sm text-neutral-300">
            {voteUnavailable ? (
              <>
                <span>Voting is temporarily unavailable. You can still browse the boards and save the draft.</span>
                <button type="button" className="min-h-11 text-emerald-300 underline"
                  onClick={() => { setVoteUnavailable(false); setRetry(value => value + 1); }}>
                  Retry voting
                </button>
              </>
            ) : "Checking voting status…"}
          </div>
        ) : results.totals ? (
          <section ref={summary} tabIndex={-1} className="mb-6 rounded-2xl border border-neutral-800 bg-neutral-900/70 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-bold">{lobby.archiveTitle ? "Reopened voting" : "Community standings"}</h2>
              <span className={voteUnavailable ? "text-xs text-amber-200" : "text-xs text-emerald-300"}>
                {ballots} · {voteUnavailable ? "Reconnecting…" : "Live"}
              </span>
            </div>
            <p className="mt-1 text-sm text-neutral-300" role="status">{notice || "Your vote has been counted."}</p>
            <Standings totals={results.totals} players={lobby.players} />
            {results.recordedStandings && (
              <details className="mt-4 border-t border-neutral-700 pt-4">
                <summary className="cursor-pointer font-semibold text-amber-200">In the recording · 2 early ballots</summary>
                <p className="mt-2 text-sm text-neutral-400">These were the standings when the recording ended. Later results are unknown.</p>
                <Standings totals={results.recordedStandings} players={lobby.players} />
              </details>
            )}
          </section>
        ) : (
          <div className="sticky top-0 z-30 -mx-3 mb-5 border-y border-neutral-700 bg-neutral-950/95 px-3 py-3 backdrop-blur-md">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex min-w-0 flex-1 basis-64 gap-1.5" aria-label="Your ranked boards" aria-live="polite">
                {places.slice(0, required).map((place, i) => {
                  const player = lobby.players.find(p => p.id === selected[i]);
                  return (
                    <button key={place} type="button" disabled={!player || submitting}
                      aria-label={player ? "Remove " + player.name + " from " + place + " place" : place + " place open"}
                      onClick={() => choose(selected[i])}
                      className={"flex min-h-11 min-w-0 flex-1 items-center gap-1 rounded-lg border px-2 text-xs sm:text-sm " +
                        (player ? "bg-neutral-800 text-white " + colorStyleForColor(player.color).border : "border-dashed border-neutral-700 text-neutral-400")}>
                      <span className="font-bold">{place}</span>
                      {player && <><span className="truncate">{player.name}</span><span className="ml-auto" aria-hidden="true">×</span></>}
                    </button>
                  );
                })}
              </div>
              <div className="flex grow items-center justify-between gap-3 sm:grow-0">
                <span className="text-xs text-neutral-400">{ballots} sealed</span>
                <button onClick={submit} disabled={!full || submitting}
                  className="min-h-11 rounded-lg bg-emerald-300 px-4 text-sm font-bold text-neutral-950 disabled:bg-neutral-800 disabled:text-neutral-400">
                  {submitting ? "Submitting…" : full ? "Submit vote" : "Submit vote · " + selected.length + "/" + required}
                </button>
              </div>
            </div>
            {notice && <p className="mt-2 text-sm text-amber-200" role="alert">{notice}</p>}
          </div>
        )}

        <section id="final-boards" className="mb-8 grid scroll-mt-40 gap-5 lg:grid-cols-2" aria-label="Final boards">
          {lobby.players.map(player => {
            const color = colorStyleForColor(player.color);
            const rank = selected.indexOf(player.id);
            return (
              <SelectableDraftBoard key={player.id} playerName={player.name}
                selectionLabel={rank >= 0 ? places[rank] + " place" : null}
                disabled={!hasBallot || voted || submitting || (full && rank < 0)}
                draftType={pokemon ? "pokemon" : "anime"}
                selectedBorderClass={color.border} selectionBadgeClass={color.overlay}
                onSelect={() => choose(player.id)}>
                <div className="p-3 sm:p-4">
                  <div className="mb-3 pr-24">
                    <h2 className={"text-lg font-bold [overflow-wrap:anywhere] " + color.text}>{player.name}</h2>
                    <p className={"text-xs " + (!pokemon && player.popularityTotal === highest && highest ? "text-red-300" : "text-neutral-400")}>
                      {pokemon ? "Popularity" : "Popularity shame demerits"} · {(player.popularityTotal ?? 0).toLocaleString()}
                    </p>
                  </div>
                  <div className="grid grid-cols-3 gap-2 min-[520px]:grid-cols-5">
                    {Object.entries(player.slots).map(([slot, pick]) => (
                      <div key={slot} className="flex min-w-0 flex-col overflow-hidden rounded-lg border border-neutral-800 bg-neutral-950 text-center">
                        <div className="grid min-h-9 place-items-center px-1 py-1 text-[10px] font-semibold uppercase leading-tight text-neutral-400 [overflow-wrap:anywhere]">{slot}</div>
                        {pick?.image?.large ? (
                          <Image unoptimized width={120} height={156} src={pick.image.large} alt="" decoding="async"
                            className={"aspect-[10/13] h-auto w-full bg-neutral-800 " + (pokemon ? "object-contain p-1" : "object-cover object-top")} />
                        ) : <div className="grid aspect-[10/13] place-items-center bg-neutral-800 text-neutral-400">—</div>}
                        <p className="px-1 py-2 text-xs leading-tight text-neutral-200 [overflow-wrap:anywhere]">{pick?.name.full ?? "No pick"}</p>
                        {pokemon && pick && <p className="pb-1 text-[10px] text-neutral-400">{pick.name.native}</p>}
                      </div>
                    ))}
                  </div>
                </div>
              </SelectableDraftBoard>
            );
          })}
        </section>

        <DraftRecap lobbyId={lobbyId} draftType={pokemon ? "pokemon" : "anime"}
          players={lobby.players} history={lobby.history ?? []} preset={lobby.preset} archiveTitle={lobby.archiveTitle}
          startedAt={lobby.startedAt} completedAt={lobby.completedAt} />
        {!lobby.archiveTitle && <DraftBroadcastBooth lobbyId={lobbyId}
          competitions={lobby.competitions ?? [pokemon ? "Battle" : "Fight"]} />}
      </main>
      {!pokemon && <ThanksgivingTheme />}
    </div>
  );
}
