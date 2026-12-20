"use client";

import { useEffect, useEffectEvent, useState, type Dispatch, type SetStateAction } from "react";
import Link from "next/link";
import type { LobbyState } from "../api/lobby/logic";

type Clock = Pick<LobbyState, "timerSeconds" | "lastTickAt" | "version" | "draftActive" | "isPaused"> & { unchanged: true };

export function useLobbySync(
  id: string,
  lobby: LobbyState,
  setLobby: Dispatch<SetStateAction<LobbyState>>
) {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [offline, setOffline] = useState(false);
  const complete = Boolean(lobby.completedAt);
  const version = useEffectEvent(() => ready ? lobby.version : undefined);

  useEffect(() => {
    if (complete) return;
    const controller = new AbortController();
    const { signal } = controller;
    let timer: number | undefined;
    let running = false;
    let stopped = false;
    let failures = 0;

    async function refresh() {
      if (running || stopped || signal.aborted || document.hidden) return;
      running = true;
      let delay = 1000;
      const since = version();
      try {
        const response = await fetch(
          "/api/lobby/" + encodeURIComponent(id) + "/state" +
            (since === undefined ? "" : "?version=" + since),
          { cache: "no-store", signal: AbortSignal.any([signal, AbortSignal.timeout(12000)]) }
        );
        if (signal.aborted) return;
        if (response.status === 404) {
          stopped = true;
          setError("We couldn’t find that draft. Check the room number or return to the room list.");
          return;
        }
        if (!response.ok) throw new Error("Draft unavailable");
        const data: LobbyState | Clock = await response.json();
        if (signal.aborted) return;
        setLobby(previous => {
          if (data.version < previous.version) return previous;
          if ("unchanged" in data) {
            if (data.version !== previous.version || previous.timerSeconds === data.timerSeconds) return previous;
            return { ...previous, timerSeconds: data.timerSeconds, lastTickAt: data.lastTickAt };
          }
          return data;
        });
        if (!("unchanged" in data)) stopped = Boolean(data.completedAt);
        if (!data.draftActive || data.isPaused) delay = 2500;
        failures = 0;
        setReady(true);
        setOffline(false);
        setError("");
      } catch {
        if (signal.aborted) return;
        failures++;
        delay = Math.min(12000, 1500 * 2 ** (failures - 1));
        if (since === undefined) setError("Couldn’t load the draft. Retrying…");
        else if (failures > 1) setOffline(true);
      } finally {
        running = false;
        if (!signal.aborted && !stopped && !document.hidden) {
          timer = window.setTimeout(refresh, delay);
        }
      }
    }

    function resume() {
      window.clearTimeout(timer);
      void refresh();
    }
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("online", resume);
    void refresh();
    return () => {
      controller.abort();
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("online", resume);
    };
  }, [complete, id, setLobby]);

  return { ready: ready && !error, error, offline };
}

export function LobbyLoading({ error, pokemon = false }: { error: string; pokemon?: boolean }) {
  return (
    <main className="grid min-h-screen place-content-center gap-4 bg-neutral-950 p-6 text-center text-neutral-200">
      <p role="status">{error || "Opening the draft…"}</p>
      <Link className="text-emerald-300 underline" href={pokemon ? "/draft/pokemon" : "/draft"}>
        Back to draft rooms
      </Link>
    </main>
  );
}
