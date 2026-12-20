"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { colorStyleForColor } from "../../lib/colors";
import { DraftTimer } from "./components/DraftTimer";
import { PlayerList } from "./components/PlayerList";
import { CharacterPool } from "./components/CharacterPool";
import { ThanksgivingTheme } from "./components/ThanksgivingTheme";
import { DraftTurnGuide } from "../../components/DraftTurnGuide";
import { DraftTurnAlerts } from "../../components/DraftTurnAlerts";
import { DraftActivityStrip } from "../../components/DraftActivityStrip";
import { DraftProgressPanel } from "../../components/DraftProgressPanel";
import { LobbyInvitePanel } from "../../components/LobbyInvitePanel";
import { DraftStartReviewDialog } from "../../components/DraftStartReviewDialog";
import { LobbyPlayerRoster } from "../../components/LobbyPlayerRoster";
import { DraftCategoryControls } from "../../components/DraftCategoryControls";
import { DraftSearchResultCard } from "../../components/DraftSearchResultCard";
import { HostUndoControl } from "../../components/HostUndoControl";
import type { DraftUndoExpectation } from "../../lib/draftUndo";
import {
  forgetLobbyIdentity,
  getLobbyIdentity,
  rememberLobbyIdentity,
} from "../../lib/lobbyIdentity";
import { getOpenSlotNames } from "../../lib/draftTurns";
import {
  clearDraftScoutState,
  getDraftScoutSlotPlans,
  getDraftScoutCoverage,
  getDraftShortlist,
  getUnavailableShortlistIds,
  moveShortlistId,
  pruneDraftScoutSlotPlans,
  prioritizeShortlistId,
  rememberDraftScoutSlotPlans,
  rememberDraftShortlist,
  removeDraftedShortlistIds,
  setDraftScoutSlotPlan,
  toggleShortlistId,
  type DraftScoutSlotPlans,
  type DraftShortlistMove,
} from "../../lib/draftShortlist";
import { getDraftPickAvailability } from "../../lib/draftPickAvailability";

type Character = {
  id: number;
  name: { full: string; native: string };
  gender: string;
  image: { large: string };
  favourites: number;
};

import { LobbyLoading, useLobbySync } from "../../components/useLobbySync";
import type { LobbyState } from "../../api/lobby/logic";

export default function CharacterDraftApp() {
  const params = useParams<{ id: string }>();
  return <DraftRoom key={params.id} lobbyId={String(params.id)} />;
}

function DraftRoom({ lobbyId }: { lobbyId: string }) {

  // local identity: user types their name locally
  const [meName, setMeName] = useState<string>("");
  const [identityReady, setIdentityReady] = useState(false);

  // local giant character pool
  const [characters, setCharacters] = useState<Character[]>([]);
  const [loadingChars, setLoadingChars] = useState<boolean>(true);
  const [poolError, setPoolError] = useState("");
  const [poolAttempt, setPoolAttempt] = useState(0);
  const [pageLimit, setPageLimit] = useState(5);
  const [poolComplete, setPoolComplete] = useState(false);
  const nextPage = useRef(1);

  // search / gender filters
  const [filters, setFilters] = useState<{ searchText: string; gender: string }>(
    { searchText: "", gender: "All" }
  );
  const [shortlistedIds, setShortlistedIds] = useState<number[]>([]);
  const [scoutSlotPlans, setScoutSlotPlans] =
    useState<DraftScoutSlotPlans>({});
  const [scoutNoticeNames, setScoutNoticeNames] = useState<string[] | null>(
    null
  );
  const [showShortlistOnly, setShowShortlistOnly] = useState(false);

  // deep cut modal
  const [showDeepSearchModal, setShowDeepSearchModal] =
    useState<boolean>(false);
  const [deepSearchQuery, setDeepSearchQuery] = useState<string>("");
  const [deepSearchLoading, setDeepSearchLoading] = useState<boolean>(false);
  const [deepSearchResults, setDeepSearchResults] = useState<Character[]>([]);
  const [deepSearchError, setDeepSearchError] = useState<string | null>(null);

  // Ref to track if deep search is running, to pause background fetch
  const deepSearchRunningRef = useRef<boolean>(false);

  useEffect(() => {
    if (!showDeepSearchModal) return;

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setShowDeepSearchModal(false);
      deepSearchRunningRef.current = false;
    };

    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [showDeepSearchModal]);

  // slot selection modal (after you click Pick)
  const [showSlotModal, setShowSlotModal] = useState<boolean>(false);
  const [pendingPick, setPendingPick] = useState<Character | null>(null);

  // lobby state fetched from server (who joined, whose turn, etc.)
  const boardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const [downloadingBoards, setDownloadingBoards] = useState<Record<string, boolean>>({});
  const [pollCopied, setPollCopied] = useState(false);
  const [pollLink, setPollLink] = useState<string>("");

  // random character modal
  const [showRandomModal, setShowRandomModal] = useState<boolean>(false);
  const [randomCharacter, setRandomCharacter] = useState<Character | null>(null);

  const [completionDismissed, setCompletionDismissed] = useState(false);
  const [finishingDraft, setFinishingDraft] = useState(false);
  const [showStartReview, setShowStartReview] = useState(false);
  const [removingPlayerId, setRemovingPlayerId] = useState<string | null>(null);
  const [updatingReady, setUpdatingReady] = useState(false);
  const [updatingCategory, setUpdatingCategory] = useState<string | null>(null);
  const [shufflingOrder, setShufflingOrder] = useState(false);
  const [lobby, setLobby] = useState<LobbyState>({
    players: [],
    round: 1,
    currentPlayerIndex: 0,
    timerSeconds: 300,
    timerDuration: 300,
    preset: "classic",
    lastTickAt: 0,
    isPaused: false,
    lastPick: null,
    history: [],
    targetPlayers: 4,
    draftActive: false,
    hostName: null,
    startedAt: null,
    completedAt: null,
    draftedIds: [],
    readyPlayerIds: [],
    orderShuffled: false,
    categoryMode: "default",
    slotNames: [],
    version: 0,
    competitions: [],
    draftType: "anime",
  });

  const sync = useLobbySync(lobbyId, lobby, setLobby);
  const loadPool = sync.ready && !lobby.completedAt;
  const currentPlayer = lobby.players[lobby.currentPlayerIndex] || null;
  const openSlotNames = currentPlayer
    ? getOpenSlotNames(currentPlayer.slots)
    : [];

  // am I in the lobby already?
  const viewerPlayer = lobby.players.find(
    (p) => p.name.toLowerCase() === meName.trim().toLowerCase()
  );
  const iAmJoined = Boolean(viewerPlayer);
  const viewerOpenSlotNames = viewerPlayer
    ? getOpenSlotNames(viewerPlayer.slots)
    : [];
  const pickAvailability = getDraftPickAvailability({
    draftActive: lobby.draftActive,
    isPaused: lobby.isPaused,
    completedAt: lobby.completedAt,
    currentPlayerName: currentPlayer?.name,
    viewerName: iAmJoined ? meName : "",
    viewerOpenSlotCount: viewerOpenSlotNames.length,
  });
  const scoutCoverage = getDraftScoutCoverage(
    shortlistedIds,
    scoutSlotPlans,
    viewerOpenSlotNames
  );
  const plannedSlotName = pendingPick
    ? scoutSlotPlans[pendingPick.id] ?? ""
    : "";
  const orderedOpenSlotNames =
    plannedSlotName && openSlotNames.includes(plannedSlotName)
      ? [
          plannedSlotName,
          ...openSlotNames.filter((slotName) => slotName !== plannedSlotName),
        ]
      : openSlotNames;
  // am I host
  const iAmHost =
    lobby.hostName &&
    meName.trim().toLowerCase() === lobby.hostName.toLowerCase();

  const hasStarted = useMemo(
    () => Boolean(lobby.startedAt || lobby.draftActive || lobby.completedAt),
    [lobby.startedAt, lobby.draftActive, lobby.completedAt]
  );

  const isCompleted = useMemo(
    () => Boolean(lobby.completedAt && !lobby.draftActive),
    [lobby.completedAt, lobby.draftActive]
  );

  const completedAtDisplay = useMemo(() => {
    if (!lobby.completedAt) return null;
    try {
      return new Date(lobby.completedAt).toLocaleString();
    } catch {
      return lobby.completedAt;
    }
  }, [lobby.completedAt]);

  const everyoneFull = useMemo(() => {
    if (!lobby.players.length) return false;
    return lobby.players.every((p) =>
      Object.values(p.slots).every((slot) => slot)
    );
  }, [lobby.players]);

  const canPromptFinish = useMemo(() => everyoneFull && !lobby.completedAt, [everyoneFull, lobby.completedAt]);
  const showCompletionModal = iAmHost && canPromptFinish && !completionDismissed;

  useEffect(() => {
    setMeName(getLobbyIdentity(lobbyId));
    setIdentityReady(true);
  }, [lobbyId]);

  useEffect(() => {
    setShortlistedIds(getDraftShortlist("anime", lobbyId));
    setScoutSlotPlans(getDraftScoutSlotPlans("anime", lobbyId));
    setScoutNoticeNames(null);
    setShowShortlistOnly(false);
  }, [lobbyId]);

  useEffect(() => {
    const unavailableIds = getUnavailableShortlistIds(
      shortlistedIds,
      lobby.draftedIds ?? []
    );
    if (!unavailableIds.length) return;

    const nextIds = removeDraftedShortlistIds(
      shortlistedIds,
      lobby.draftedIds ?? []
    );
    setScoutNoticeNames(
      unavailableIds.map(
        (characterId) =>
          characters.find((character) => character.id === characterId)?.name
            .full ?? `Character #${characterId}`
      )
    );
    rememberDraftShortlist("anime", lobbyId, nextIds);
    setShortlistedIds(nextIds);
  }, [characters, lobby.draftedIds, lobbyId, shortlistedIds]);

  useEffect(() => {
    setScoutSlotPlans((previousPlans) => {
      const nextPlans = pruneDraftScoutSlotPlans(
        previousPlans,
        shortlistedIds
      );
      const previousEntries = Object.entries(previousPlans);
      const unchanged =
        Object.keys(nextPlans).length === previousEntries.length &&
        previousEntries.every(
          ([id, slotName]) => nextPlans[Number(id)] === slotName
        );
      if (unchanged) return previousPlans;
      rememberDraftScoutSlotPlans("anime", lobbyId, nextPlans);
      return nextPlans;
    });
  }, [lobbyId, shortlistedIds]);

  useEffect(() => {
    if (!everyoneFull) {
      setCompletionDismissed(false);
    }
  }, [everyoneFull]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    setPollLink(`${window.location.origin}/lobby/${lobbyId}/vote`);
  }, [lobbyId]);
  // Load incrementally without skipping failed pages or retrying after unmount.
  useEffect(() => {
    if (!loadPool) return;
    const controller = new AbortController();
    const { signal } = controller;
    const pause = (ms: number) => new Promise<void>((resolve) => {
      const done = () => { clearTimeout(timer); signal.removeEventListener("abort", done); resolve(); };
      const timer = setTimeout(done, ms);
      signal.addEventListener("abort", done, { once: true });
    });
    async function loadIncremental() {
      setPoolError("");
      setLoadingChars(true);
      let page = nextPage.current;
      let failures = 0;
      while (!signal.aborted && page <= pageLimit) {
        while (!signal.aborted && document.hidden) await pause(1000);
        while (!signal.aborted && deepSearchRunningRef.current) await pause(500);
        if (signal.aborted) break;
        try {
          const res = await fetch(`/api/characters?page=${page}`, { signal });
          const data = await res.json();
          if (!res.ok) {
            if (signal.aborted) break;
            setLoadingChars(false);
            setPoolError(data.error || "Character loading paused. You can retry or use name search.");
            // Refusal or an invalid query will not improve with rapid retries.
            if (res.status !== 429 || ++failures > 3) break;
            const retry = Number(res.headers.get("Retry-After"));
            await pause((Number.isFinite(retry) && retry > 0 ? retry : 60) * 1000);
            continue;
          }
          if (!Array.isArray(data.characters)) throw new Error("Invalid character response.");
          if (signal.aborted) break;
          failures = 0;
          setPoolError("");
          const batch: Character[] = data.characters;
          setCharacters((previous) => {
            const combined = new Map(previous.map((ch) => [ch.id, ch]));
            for (const ch of batch) combined.set(ch.id, ch);
            return [...combined.values()].sort((a, b) => b.favourites - a.favourites);
          });
          nextPage.current = ++page;
          if (!batch.length || data.hasNextPage === false || page > 200) {
            setPoolComplete(true);
            break;
          }
          if (page > pageLimit) break;
          // Leave headroom for name searches and ranking requests (30/min tier).
          await pause(2200);
        } catch {
          if (signal.aborted) break;
          setLoadingChars(false);
          setPoolError("Character loading was interrupted. Loaded characters are still available; retry to continue.");
          if (++failures > 2) break;
          await pause(3000 * failures);
        }
      }
      if (!signal.aborted) setLoadingChars(false);
    }
    void loadIncremental();
    return () => controller.abort();
  }, [poolAttempt, pageLimit, loadPool]);

  async function tryJoin() {
    const joinedName = meName.trim();
    if (!joinedName) return;
    try {
      const res = await fetch(`/api/lobby/${lobbyId}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: joinedName }),
      });
      const data = await res.json();
      if (!res.ok) alert(data.error || "Join failed");
      else {
        rememberLobbyIdentity(lobbyId, joinedName);
        setMeName(joinedName);
        setLobby((prev) => data.version < prev.version ? prev : ({
          ...prev,
          ...data,
          draftedIds: data.draftedIds ?? prev.draftedIds ?? [],
          startedAt: data.startedAt ?? prev.startedAt ?? null,
          completedAt: data.completedAt ?? prev.completedAt ?? null,
        }));
      }
    } catch { alert("Could not join the room. Please try again."); }
  }

  function useAnotherPlayer() {
    forgetLobbyIdentity(lobbyId);
    setMeName("");
  }

  async function updateReadyStatus(ready: boolean) {
    if (!iAmJoined || updatingReady) return;
    setUpdatingReady(true);
    try {
      const res = await fetch(`/api/lobby/${lobbyId}/ready`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          playerName: meName.trim(),
          ready,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "Could not update your ready status.");
        return;
      }
      setLobby((prev) => data.version < prev.version ? prev : ({
        ...prev,
        ...data,
        draftedIds: data.draftedIds ?? prev.draftedIds ?? [],
        readyPlayerIds:
          data.readyPlayerIds ?? prev.readyPlayerIds ?? [],
        startedAt: data.startedAt ?? prev.startedAt ?? null,
        completedAt: data.completedAt ?? prev.completedAt ?? null,
      }));
    } catch {
      alert("Network error while updating your ready status.");
    } finally {
      setUpdatingReady(false);
    }
  }

  async function removeLobbyPlayer(playerId: string, playerName: string) {
    if (!iAmHost) return;
    if (
      !window.confirm(
        `Remove ${playerName} from this lobby? They can rejoin before the draft starts.`
      )
    ) {
      return;
    }

    setRemovingPlayerId(playerId);
    try {
      const res = await fetch(`/api/lobby/${lobbyId}/player`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          meName: meName.trim(),
          playerId,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "Could not remove that player.");
        return;
      }
      setLobby((prev) => data.version < prev.version ? prev : ({
        ...prev,
        ...data,
        draftedIds: data.draftedIds ?? prev.draftedIds ?? [],
        startedAt: data.startedAt ?? prev.startedAt ?? null,
        completedAt: data.completedAt ?? prev.completedAt ?? null,
      }));
    } catch {
      alert("Network error while removing that player.");
    } finally {
      setRemovingPlayerId(null);
    }
  }

  async function setCategoryMode(mode: "default" | "random") {
    if (!iAmHost || updatingCategory) return;
    setUpdatingCategory(
      mode === "random" && lobby.categoryMode === "random" ? "all" : mode
    );
    try {
      const res = await fetch(`/api/lobby/${lobbyId}/category`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, meName: meName.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "Could not update the categories.");
        return;
      }
      setLobby((prev) => data.version < prev.version ? prev : ({
        ...prev,
        ...data,
        draftedIds: data.draftedIds ?? prev.draftedIds ?? [],
        readyPlayerIds: data.readyPlayerIds ?? prev.readyPlayerIds ?? [],
        startedAt: data.startedAt ?? prev.startedAt ?? null,
        completedAt: data.completedAt ?? prev.completedAt ?? null,
      }));
    } catch {
      alert("Network error while updating the categories.");
    } finally {
      setUpdatingCategory(null);
    }
  }

  async function rerollSingleCategory(slotName: string) {
    if (!iAmHost || updatingCategory) return;
    setUpdatingCategory(slotName);
    try {
      const res = await fetch(`/api/lobby/${lobbyId}/category/reroll`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slotName, meName: meName.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "Could not reroll that category.");
        return;
      }
      setLobby((prev) => data.version < prev.version ? prev : ({
        ...prev,
        ...data,
        draftedIds: data.draftedIds ?? prev.draftedIds ?? [],
        readyPlayerIds: data.readyPlayerIds ?? prev.readyPlayerIds ?? [],
        startedAt: data.startedAt ?? prev.startedAt ?? null,
        completedAt: data.completedAt ?? prev.completedAt ?? null,
      }));
    } catch {
      alert("Network error while rerolling that category.");
    } finally {
      setUpdatingCategory(null);
    }
  }

  async function shufflePlayerOrder() {
    if (!iAmHost || shufflingOrder || lobby.players.length < 2) return;
    setShufflingOrder(true);
    try {
      const res = await fetch(`/api/lobby/${lobbyId}/order`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ meName: meName.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "Could not shuffle draft order.");
        return;
      }
      setLobby((prev) => data.version < prev.version ? prev : ({
        ...prev,
        ...data,
        draftedIds: data.draftedIds ?? prev.draftedIds ?? [],
        readyPlayerIds: data.readyPlayerIds ?? prev.readyPlayerIds ?? [],
        startedAt: data.startedAt ?? prev.startedAt ?? null,
        completedAt: data.completedAt ?? prev.completedAt ?? null,
      }));
    } catch {
      alert("Network error while shuffling draft order.");
    } finally {
      setShufflingOrder(false);
    }
  }

  async function startDraft() {
    try {
      const res = await fetch(`/api/lobby/${lobbyId}/start`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ meName: meName.trim() }),
      });
      const data = await res.json();
      if (!res.ok) alert(data.error || "Cannot start draft");
      else setLobby((prev) => data.version < prev.version ? prev : ({
        ...prev,
        ...data,
        draftedIds: data.draftedIds ?? prev.draftedIds ?? [],
        startedAt: data.startedAt ?? prev.startedAt ?? null,
        completedAt: data.completedAt ?? prev.completedAt ?? null,
      }));
    } catch { }
  }

  async function runDeepSearch() {
    if (!deepSearchQuery.trim()) return;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000); // 15s timeout

    try {
      setDeepSearchLoading(true);
      setDeepSearchError(null);
      deepSearchRunningRef.current = true; // Signal background fetch to pause

      const res = await fetch(`/api/searchCharacterByName?q=${encodeURIComponent(deepSearchQuery.trim())}`, {
        cache: "no-store",
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      const data = await res.json();

      if (!res.ok) {
        setDeepSearchResults([]);
        setDeepSearchError(data.error || "Search failed. AniList issues?");
      } else {
        if (Array.isArray(data.characters)) {
          setDeepSearchResults(data.characters);
          if (data.characters.length === 0) setDeepSearchError(null); // Just empty, not error
        }
        else {
          setDeepSearchResults([]);
          setDeepSearchError(null);
        }
      }
    } catch (error: unknown) {
      if (error instanceof Error && error.name === "AbortError") {
        setDeepSearchError("Search timed out. Try again.");
      } else {
        setDeepSearchResults([]);
        setDeepSearchError(
          error instanceof Error
            ? error.message
            : "Network error during search"
        );
      }
    } finally {
      clearTimeout(timeoutId);
      setDeepSearchLoading(false);
      deepSearchRunningRef.current = false; // Resume background fetch
    }
  }

  async function handleTogglePause() {
    if (!iAmHost) return;
    try {
      const res = await fetch(`/api/lobby/${lobbyId}/pause`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ meName: meName.trim() }),
      });
      const data = await res.json();
      if (!res.ok) alert(data.error || "Failed to toggle pause");
      else {
        setLobby((prev) => data.state.version < prev.version ? prev : data.state);
      }
    } catch {
      alert("Network error toggling pause");
    }
  }

  function beginDraftPick(charOrId: Character | number) {
    let chosen: Character | undefined;
    if (typeof charOrId === "number") chosen = characters.find((c) => c.id === charOrId);
    else chosen = charOrId;
    if (!chosen) return;
    if (!hasStarted) { alert("Draft hasn't started yet."); return; }
    if (!currentPlayer || currentPlayer.name.toLowerCase() !== meName.trim().toLowerCase()) { alert("It's not your turn."); return; }
    if (openSlotNames.length === 0) { alert("Your board is already full."); return; }
    setPendingPick(chosen);
    setShowSlotModal(true);
  }

  async function confirmSlot(slotName: string) {
    if (!pendingPick) return;
    if (!meName.trim()) { alert("Reconnect with your joined name first."); return; }
    try {
      const res = await fetch(`/api/lobby/${lobbyId}/pick`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ actingName: meName.trim(), slotName, chosen: pendingPick }),
      });
      const data = await res.json();
      if (!res.ok) { alert(data.error || "Pick failed"); return; }
      setLobby((prev) => data.version < prev.version ? prev : ({
        ...prev,
        ...data,
        draftedIds: data.draftedIds ?? prev.draftedIds ?? [],
        startedAt: data.startedAt ?? prev.startedAt ?? null,
        completedAt: data.completedAt ?? prev.completedAt ?? null,
      }));
      setPendingPick(null);
      setShowSlotModal(false);
    } catch {
      alert("Server error when drafting");
    }
  }

  async function handleUndo(expectation: DraftUndoExpectation) {
    try {
      const res = await fetch(`/api/lobby/${lobbyId}/undo`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ meName: meName.trim(), expectation }),
      });
      const data = await res.json();
      if (!res.ok) {
        return {
          ok: false,
          error: data.error || "The last draft action could not be undone.",
        };
      }
      setLobby((prev) => data.version < prev.version ? prev : ({
        ...prev,
        ...data,
        draftedIds: data.draftedIds ?? prev.draftedIds ?? [],
        startedAt: data.startedAt ?? prev.startedAt ?? null,
        completedAt: data.completedAt ?? prev.completedAt ?? null,
      }));
      return { ok: true };
    } catch {
      return {
        ok: false,
        error: "The draft room could not be reached. Try again.",
      };
    }
  }

  function handleExport() {
    const data = { lobby };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `lobby-${lobbyId}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function handleCancelFinishPrompt() {
    setCompletionDismissed(true);
  }

  async function handleFinishDraft() {
    if (!iAmHost) return;
    if (!meName.trim()) {
      alert("Enter your host name first.");
      return;
    }
    try {
      setFinishingDraft(true);
      const res = await fetch(`/api/lobby/${lobbyId}/finish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ meName: meName.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "Unable to finish draft");
        return;
      }
      setLobby((prev) => data.version < prev.version ? prev : ({
        ...prev,
        ...data,
        draftedIds: data.draftedIds ?? prev.draftedIds ?? [],
        startedAt: data.startedAt ?? prev.startedAt ?? null,
        completedAt: data.completedAt ?? prev.completedAt ?? null,
      }));
      setCompletionDismissed(true);
    } catch {
      alert("Server error finishing draft");
    } finally {
      setFinishingDraft(false);
    }
  }

  async function downloadBoardPng(playerId: string) {
    const node = boardRefs.current[playerId];
    if (!node) return;
    try {
      setDownloadingBoards((prev) => ({ ...prev, [playerId]: true }));
      const htmlToImage = await import("html-to-image");
      const dataUrl = await htmlToImage.toPng(node, {
        cacheBust: true,
        pixelRatio: 2,
        backgroundColor: "#111827",
      });
      const player = lobby.players.find((p) => p.id === playerId) || null;
      const safeName = player
        ? player.name.toLowerCase().replace(/[^a-z0-9]+/gi, "-").replace(/^-+|-+$/g, "")
        : playerId;
      const anchor = document.createElement("a");
      anchor.href = dataUrl;
      anchor.download = `draft-${lobbyId}-${safeName || playerId}.png`;
      anchor.click();
    } catch (err) {
      console.error("board export failed", err);
      alert("Unable to export board image right now.");
    } finally {
      setDownloadingBoards((prev) => ({ ...prev, [playerId]: false }));
    }
  }

  async function handleCopyPollLink() {
    if (!pollLink) return;
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(pollLink);
        setPollCopied(true);
      } else {
        const result = window.prompt("Copy this link", pollLink);
        if (result !== null) setPollCopied(true);
      }
    } catch (err) {
      console.error("copy poll link failed", err);
      alert("Unable to copy the vote link. You can copy it manually below.");
    }
  }
  const shortlistedSet = useMemo(
    () => new Set(shortlistedIds),
    [shortlistedIds]
  );

  const filteredLocalPool = useMemo(() => {
    const draftedSet = new Set(lobby.draftedIds || []);
    const matches = characters.filter((c) => {
      if (draftedSet.has(c.id)) return false;
      if (showShortlistOnly && !shortlistedSet.has(c.id)) return false;
      const genderOK = filters.gender === "All" || (c.gender && c.gender.toLowerCase().includes(filters.gender.toLowerCase()));
      const textOK = `${c.name.full} ${c.name.native}`.toLowerCase().includes(filters.searchText.toLowerCase());
      return genderOK && textOK;
    });
    if (!showShortlistOnly) return matches;

    const priority = new Map(
      shortlistedIds.map((characterId, index) => [characterId, index])
    );
    return matches.sort(
      (left, right) =>
        (priority.get(left.id) ?? Number.MAX_SAFE_INTEGER) -
        (priority.get(right.id) ?? Number.MAX_SAFE_INTEGER)
    );
  }, [
    characters,
    filters,
    lobby.draftedIds,
    shortlistedIds,
    shortlistedSet,
    showShortlistOnly,
  ]);

  function handleRandomPick() {
    if (filteredLocalPool.length === 0) {
      alert("No characters match your current filters.");
      return;
    }
    const idx = Math.floor(Math.random() * filteredLocalPool.length);
    setRandomCharacter(filteredLocalPool[idx]);
    setShowRandomModal(true);
  }

  function toggleShortlist(characterId: number) {
    setShortlistedIds((previousIds) => {
      const nextIds = toggleShortlistId(previousIds, characterId);
      rememberDraftShortlist("anime", lobbyId, nextIds);
      return nextIds;
    });
  }

  function moveShortlist(
    characterId: number,
    direction: DraftShortlistMove
  ) {
    setShortlistedIds((previousIds) => {
      const nextIds = moveShortlistId(previousIds, characterId, direction);
      rememberDraftShortlist("anime", lobbyId, nextIds);
      return nextIds;
    });
  }

  function prioritizeShortlist(characterId: number) {
    setShortlistedIds((previousIds) => {
      const nextIds = prioritizeShortlistId(previousIds, characterId);
      rememberDraftShortlist("anime", lobbyId, nextIds);
      return nextIds;
    });
  }

  function clearScoutQueue() {
    clearDraftScoutState("anime", lobbyId);
    setShortlistedIds([]);
    setScoutSlotPlans({});
    setScoutNoticeNames(null);
    setShowShortlistOnly(false);
  }

  function updateScoutSlotPlan(characterId: number, slotName: string) {
    setScoutSlotPlans((previousPlans) => {
      const nextPlans = setDraftScoutSlotPlan(
        previousPlans,
        characterId,
        slotName
      );
      rememberDraftScoutSlotPlans("anime", lobbyId, nextPlans);
      return nextPlans;
    });
  }

  const poolNotice = poolError ? (
    <div className="pool-warning" role="status">
      {poolError}
      <button type="button" onClick={() => setPoolAttempt((attempt) => attempt + 1)}>Retry character loading</button>
    </div>
  ) : null;

  if (!sync.ready) return <LobbyLoading error={sync.error} />;
  const connectionNotice = sync.offline ? (
    <div role="status" className="p-2 text-center text-sm text-amber-200">
      Reconnecting… The board and timer may be out of date.
    </div>
  ) : null;

  if (!hasStarted) {
    const joinedCount = lobby.players.length;
    const readyToStart = joinedCount >= 1;
    const isHost = iAmHost;
    return (
      <div className="min-h-screen bg-neutral-900 text-neutral-100 flex items-center justify-center p-4 font-sans">
        <div className="bg-neutral-900 border border-neutral-700 rounded-2xl w-full max-w-4xl p-6 shadow-[0_0_30px_rgba(0,0,0,0.8)] relative">
          <h1 className="text-xl font-bold text-white text-center mb-4">Anime Character Draft Lobby #{lobbyId}</h1>
          <div className="text-center text-[11px] text-neutral-400 mb-4">
            {lobby.hostName ? (
              <>
                Host: <span className="text-white font-semibold">{lobby.hostName}</span>
                {isHost && <span className="text-emerald-400 font-semibold ml-1">(You are Host)</span>}
              </>
            ) : (
              "Waiting for first player to join..."
            )}
          </div>
          {poolNotice}
          {connectionNotice}
          <LobbyInvitePanel
            draftType="anime"
            lobbyId={lobbyId}
            hostName={lobby.hostName}
            playerCount={joinedCount}
          />
          <div className="mb-6 grid grid-cols-1 md:grid-cols-2 gap-4">
            <DraftCategoryControls
              mode={lobby.categoryMode ?? "default"}
              slotNames={lobby.slotNames ?? []}
              accent="fuchsia"
              canManage={Boolean(iAmHost)}
              busyCategory={updatingCategory}
              onChangeMode={(mode) => {
                void setCategoryMode(mode);
              }}
              onRerollCategory={(slotName) => {
                void rerollSingleCategory(slotName);
              }}
            />
            <div className="bg-neutral-800/40 border border-neutral-700 rounded-xl p-4 flex flex-col items-center justify-center">
              <div className="text-xs uppercase text-neutral-500 font-semibold mb-2">Status</div>
              <div className="text-2xl font-bold text-white mb-1">{joinedCount} Joined</div>
              <div className="text-xs text-neutral-400">Waiting for host to start...</div>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
            <div className="bg-neutral-800/40 border border-neutral-700 rounded-xl p-4 min-h-[150px] flex flex-col justify-between">
              <div>
                <div className="text-xs uppercase text-neutral-500 font-semibold mb-2">Enter Your Name</div>
                {!iAmJoined ? (
                  <>
                    <input className="w-full bg-neutral-900 border border-neutral-700 rounded px-3 py-2 text-sm text-white" aria-label="Your player name" maxLength={40} onKeyDown={(event) => { if (event.key === "Enter") void tryJoin(); }} placeholder="e.g. Kira" value={meName} onChange={(e) => setMeName(e.target.value)} />
                    <button onClick={tryJoin} className="mt-2 bg-neutral-800 border border-neutral-700 rounded px-3 py-2 text-sm hover:bg-neutral-700">Join Lobby</button>
                  </>
                ) : (
                  <div>
                    <div className="text-sm text-emerald-400">Joined as {meName}</div>
                    <div className="text-[11px] text-neutral-500 mt-1">
                      This browser will remember you for this room.
                    </div>
                    <button
                      type="button"
                      onClick={useAnotherPlayer}
                      className="mt-3 text-xs text-neutral-400 underline underline-offset-4 hover:text-white"
                    >
                      Use another player
                    </button>
                  </div>
                )}
              </div>
            </div>
            <LobbyPlayerRoster
              players={lobby.players}
              hostName={lobby.hostName}
              currentPlayerName={iAmJoined ? meName : ""}
              readyPlayerIds={lobby.readyPlayerIds ?? []}
              canManage={Boolean(iAmHost)}
              orderShuffled={lobby.orderShuffled ?? false}
              shufflingOrder={shufflingOrder}
              removingPlayerId={removingPlayerId}
              updatingReady={updatingReady}
              onShuffleOrder={() => {
                void shufflePlayerOrder();
              }}
              onRemovePlayer={(playerId, playerName) => {
                void removeLobbyPlayer(playerId, playerName);
              }}
              onToggleReady={(ready) => {
                void updateReadyStatus(ready);
              }}
            />
          </div>
          <div className="flex items-center justify-center">
            <button onClick={() => setShowStartReview(true)} disabled={!iAmHost || !readyToStart} className={`px-4 py-2 rounded-lg border ${iAmHost && readyToStart ? "bg-emerald-600/20 border-emerald-500 text-emerald-300 hover:bg-emerald-600/30" : "bg-neutral-800 border-neutral-700 text-neutral-400 opacity-60"}`}>
              Review &amp; Start Draft
            </button>
          </div>
        </div>
        <DraftStartReviewDialog
          open={showStartReview && Boolean(iAmHost)}
          draftType="anime"
          players={lobby.players}
          readyPlayerIds={lobby.readyPlayerIds ?? []}
          orderShuffled={lobby.orderShuffled ?? false}
          slotNames={lobby.slotNames ?? []}
          preset={lobby.preset}
          timerDuration={lobby.timerDuration}
          onCancel={() => setShowStartReview(false)}
          onConfirm={() => {
            setShowStartReview(false);
            void startDraft();
          }}
        />
      </div>
    );
  }

  if (isCompleted) {
    const pickNumbers = new Map(
      (lobby.history ?? []).filter(entry => entry.slot !== "AUTO_SKIP")
        .map((entry, index) => [entry.char.id, index + 1])
    );
    const pollButtonLabel = pollCopied ? "Link Copied!" : "Copy Vote Link";
    return (
      <div className="min-h-screen bg-neutral-900 text-neutral-100 p-4 font-sans">
        <header className="max-w-6xl mx-auto flex flex-col gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white text-center">{lobby.archiveTitle || `Draft #${lobbyId} Complete`}</h1>
            {lobby.archiveTitle && (
              <div className="space-y-1 text-center text-sm">
                <p className="text-emerald-300">Restored from the original recording · 8 boards · 80 picks</p>
                <Link href="/lobby/34-live" className="text-neutral-300 underline">Looking for the newer room with this number?</Link>
              </div>
            )}
            <p className="text-center text-sm text-neutral-400 mt-1">
              {completedAtDisplay ? `Finished ${completedAtDisplay}` : "Finished just now"}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              onClick={handleCopyPollLink}
              className={`px-4 py-2 rounded-lg border text-sm transition ${pollCopied ? "border-emerald-500 text-emerald-300 bg-emerald-600/20" : "border-neutral-700 bg-neutral-800 hover:bg-neutral-700"}`}
            >
              {pollButtonLabel}
            </button>
            <a
              href={`/lobby/${lobbyId}/vote`}
              className="px-4 py-2 rounded-lg border border-fuchsia-500/60 text-sm text-fuchsia-300 hover:bg-fuchsia-600/20"
            >
              Open Voting Page
            </a>
            <button
              onClick={handleExport}
              className="px-4 py-2 rounded-lg border border-neutral-700 bg-neutral-800 hover:bg-neutral-700 text-sm"
            >
              Download JSON Snapshot
            </button>
          </div>
          <div className="max-w-lg mx-auto w-full">
            <label className="text-[11px] uppercase text-neutral-500 font-semibold">Shareable vote link</label>
            <input
              value={pollLink || `/lobby/${lobbyId}/vote`}
              readOnly
              className="w-full mt-1 bg-neutral-900 border border-neutral-700 rounded px-3 py-2 text-sm text-neutral-200"
            />
          </div>
        </header>

        <main className="mt-8 max-w-6xl mx-auto grid gap-6 xl:grid-cols-2 relative z-10">
          {lobby.players.map((p) => {
            const col = colorStyleForColor(p.color);
            const downloading = Boolean(downloadingBoards[p.id]);
            return (
              <div
                key={p.id}
                className="bg-neutral-900 border border-neutral-800 rounded-2xl p-4 flex flex-col gap-4 shadow-[0_0_30px_rgba(0,0,0,0.45)]"
              >
                <div
                  ref={(el) => {
                    boardRefs.current[p.id] = el;
                  }}
                  className="bg-neutral-950 border border-neutral-800 rounded-2xl p-4 flex flex-col gap-4"
                >
                  <div className={`flex items-center justify-between border-b pb-2 ${col.border}`}>
                    <div className="text-lg font-bold text-white">{p.name}</div>
                    <div className="text-xs text-neutral-400">Popularity: {p.popularityTotal.toLocaleString()}</div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                    {Object.entries(p.slots).map(([slotName, charValue]) => {
                      const char = charValue as Character | null;
                      return (
                        <div
                          key={slotName}
                          className="flex flex-col bg-neutral-900 border border-neutral-800 rounded-xl overflow-hidden"
                        >
                          <div className={`text-[10px] uppercase font-semibold text-center py-1 ${col.overlay} text-white`}>
                            {slotName}
                          </div>
                          <div className="aspect-[3/4] w-full bg-neutral-950 flex items-center justify-center relative z-20">
                            {char ? (
                              <Image unoptimized width={144} height={192} src={char.image.large} alt={char.name.full} className="w-full h-full object-cover" />
                            ) : (
                              <span className="text-[11px] text-neutral-600 px-2 text-center">Undrafted</span>
                            )}
                          </div>
                          <div className="text-xs font-semibold text-neutral-200 text-center px-2 py-2 bg-neutral-900">
                            {char ? char.name.full : "No pick"}
                          </div>
                          {char && pickNumbers.has(char.id) && (
                            <div className="text-[10px] text-neutral-400 text-center pb-2">Pick #{pickNumbers.get(char.id)}</div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
                <button
                  onClick={() => downloadBoardPng(p.id)}
                  className={`px-3 py-2 rounded-lg border text-sm transition ${downloading ? "border-neutral-700 bg-neutral-800 text-neutral-500 cursor-wait" : "border-neutral-700 bg-neutral-800 hover:bg-neutral-700"}`}
                  disabled={downloading}
                >
                  {downloading ? "Rendering..." : "Download PNG"}
                </button>
              </div>
            );
          })}
        </main>
        {!everyoneFull && (
          <p className="mt-6 text-center text-xs text-amber-400">
            Some slots are unfilled. PNGs will include placeholders where picks are missing.
          </p>
        )}
      </div>
    );
  }
  const needReconnect = identityReady && lobby.draftActive && !iAmJoined;
  const reconnectModal = needReconnect ? (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 backdrop-blur-sm">
      <div className="bg-neutral-900 border border-neutral-700 rounded-2xl p-8 w-full max-w-md text-center shadow-2xl">
        <h2 className="text-2xl font-bold text-white mb-2">Rejoin Draft</h2>
        <p className="text-neutral-400 mb-6">
          You are disconnected. Enter your name exactly as it was to rejoin.
        </p>
        <input
          className="w-full bg-neutral-950 border border-neutral-700 rounded-lg px-4 py-3 text-lg text-white mb-4 focus:border-fuchsia-500 outline-none"
          placeholder="Your Name"
          value={meName}
          onChange={(e) => setMeName(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && tryJoin()}
        />
        <button
          onClick={tryJoin}
          className="w-full bg-fuchsia-600 hover:bg-fuchsia-500 text-white font-bold py-3 rounded-lg transition"
        >
          Rejoin Lobby
        </button>
      </div>
    </div>
  ) : null;

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-200 font-sans selection:bg-fuchsia-900 selection:text-white pb-20 relative">
      {/* Header */}
      <header className="border-b border-neutral-800 bg-neutral-950/80 backdrop-blur-md sticky top-0 z-30">
        {reconnectModal}
        {connectionNotice}
        {canPromptFinish && !iAmHost && !lobby.completedAt && (
          <div className="text-xs text-amber-300 bg-amber-500/10 border border-amber-400/30 rounded px-3 py-2">
            Waiting for host {lobby.hostName ?? "(host)"} to finish the draft.
          </div>
        )}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <DraftTimer
            lobby={lobby}
            isHost={Boolean(iAmHost)}
            onTogglePause={handleTogglePause}
            viewerName={meName}
          />
          <DraftActivityStrip lobby={lobby} draftType="anime" />
        </div>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            {iAmHost && (
              <HostUndoControl
                lobby={lobby}
                draftType="anime"
                onUndo={handleUndo}
              />
            )}
            {iAmHost && canPromptFinish && (
              <button
                onClick={() => {
                  setCompletionDismissed(false);
                }}
                className="px-3 py-1 rounded border border-emerald-500 text-sm text-emerald-300 bg-emerald-600/20 hover:bg-emerald-600/30"
              >
                Finish Draft
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            {iAmJoined && (
              <DraftTurnAlerts
                lobbyId={lobbyId}
                draftType="anime"
                viewerName={meName}
                currentPlayer={currentPlayer}
                round={lobby.round}
                completedTurnCount={lobby.history?.length ?? 0}
                draftActive={lobby.draftActive}
                isPaused={lobby.isPaused}
              />
            )}
            {iAmJoined && (
              <button
                type="button"
                onClick={useAnotherPlayer}
                className="text-xs text-neutral-500 hover:text-neutral-200"
              >
                Playing as {meName} · Switch
              </button>
            )}
            <button onClick={handleExport} className="bg-neutral-800 px-3 py-1 rounded border border-neutral-700 hover:bg-neutral-700 text-sm">Export</button>
          </div>
        </div>
        <DraftTurnGuide lobby={lobby} viewerName={meName} />
      </header>
      <main className="grid xl:grid-cols-[1fr_1fr] gap-4">
        <DraftProgressPanel
          lobby={lobby}
          viewerName={meName}
          draftType="anime"
        />
        <PlayerList
          lobby={lobby}
          downloadingBoards={downloadingBoards}
          onDownloadBoard={downloadBoardPng}
          boardRefs={boardRefs}
        />
        {poolNotice}
        {!poolError && !poolComplete && (
          <div className="mb-3 flex flex-wrap items-center gap-3 text-xs text-neutral-300">
            {loadingChars ? <span role="status">Loading characters…</span> : (
              <button type="button" className="rounded-lg border border-neutral-600 px-3 py-2 hover:bg-neutral-800" onClick={() => setPageLimit(count => Math.min(count + 5, 200))}>
                Load 250 more
              </button>
            )}
            <span>Deep Cut Search looks beyond the loaded pool.</span>
          </div>
        )}
        <CharacterPool
          characters={characters}
          filteredPool={filteredLocalPool}
          filters={filters}
          setFilters={setFilters}
          onPick={beginDraftPick}
          onDeepSearch={() => {
            setShowDeepSearchModal(true);
            setDeepSearchQuery("");
            setDeepSearchResults([]);
            setDeepSearchError(null);
            deepSearchRunningRef.current = false; // reset just in case because strict mode might trigger this weirdly
          }}
          onRandom={handleRandomPick}
          shortlistedIds={shortlistedSet}
          shortlistOrder={shortlistedIds}
          scoutSlotPlans={scoutSlotPlans}
          scoutCoverage={scoutCoverage}
          availableSlotNames={viewerOpenSlotNames}
          pickAvailability={pickAvailability}
          scoutNoticeNames={scoutNoticeNames}
          showShortlistOnly={showShortlistOnly}
          onToggleShortlist={toggleShortlist}
          onMoveShortlist={moveShortlist}
          onPrioritizeShortlist={prioritizeShortlist}
          onClearScoutQueue={clearScoutQueue}
          onSetScoutSlotPlan={updateScoutSlotPlan}
          onDismissScoutNotice={() => setScoutNoticeNames(null)}
          onToggleShortlistOnly={() =>
            setShowShortlistOnly((showing) => !showing)
          }
        />

        {showDeepSearchModal && (
          <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 backdrop-blur-sm p-4">
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="anime-deep-search-title"
              aria-describedby="anime-deep-search-help"
              className="bg-neutral-900 border border-neutral-700 rounded-2xl w-full max-w-2xl max-h-[80vh] flex flex-col shadow-2xl"
            >
              <div className="p-4 border-b border-neutral-800 flex justify-between items-center">
                <h2 id="anime-deep-search-title" className="text-lg font-bold text-white">
                  Deep Cut Search
                </h2>
                <button
                  type="button"
                  aria-label="Close anime character search"
                  onClick={() => {
                    setShowDeepSearchModal(false);
                    deepSearchRunningRef.current = false;
                  }}
                  className="rounded p-1 text-neutral-400 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fuchsia-400"
                >
                  <span aria-hidden="true">×</span>
                </button>
              </div>
              <div className="p-4 border-b border-neutral-800 bg-neutral-800/20">
                <div className="flex gap-2">
                  <label htmlFor="anime-deep-search-input" className="sr-only">
                    Anime character name
                  </label>
                  <input
                    id="anime-deep-search-input"
                    className="flex-1 bg-neutral-950 border border-neutral-700 rounded-lg px-3 py-2 text-white focus:border-fuchsia-500 outline-none"
                    placeholder="Search by exact name (e.g. 'Goku')"
                    value={deepSearchQuery}
                    onChange={e => setDeepSearchQuery(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && runDeepSearch()}
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={runDeepSearch}
                    disabled={deepSearchLoading}
                    className="bg-fuchsia-600 hover:bg-fuchsia-500 text-white font-semibold px-4 rounded-lg disabled:opacity-50"
                  >
                    {deepSearchLoading ? "Searching..." : "Search"}
                  </button>
                </div>
                <div id="anime-deep-search-help" className="text-[10px] text-neutral-500 mt-2">
                  Search AniList directly. Good for characters not in the top 4000.
                </div>
              </div>
              <div
                className="flex-1 overflow-y-auto p-4 min-h-[300px]"
                aria-busy={deepSearchLoading}
              >
                {deepSearchLoading ? (
                  <div
                    role="status"
                    className="flex flex-col items-center justify-center h-full text-neutral-500 gap-2"
                  >
                    <div className="w-6 h-6 border-2 border-neutral-600 border-t-neutral-200 rounded-full animate-spin" />
                    <div>Searching AniList...</div>
                  </div>
                ) : deepSearchError ? (
                  <div
                    role="alert"
                    className="flex flex-col items-center justify-center h-full text-red-400 gap-2"
                  >
                    <div className="text-lg" aria-hidden="true">⚠</div>
                    <div className="text-center">{deepSearchError}</div>
                    <button
                      type="button"
                      onClick={runDeepSearch}
                      className="text-xs underline hover:text-red-300"
                    >
                      Try Again
                    </button>
                  </div>
                ) : deepSearchResults.length > 0 ? (
                  <ul
                    aria-label="Anime character search results"
                    className="grid grid-cols-1 gap-3 sm:grid-cols-2"
                  >
                    {deepSearchResults.map((character) => (
                      <li key={character.id}>
                        <DraftSearchResultCard
                          character={character}
                          draftType="anime"
                          metadata={`${character.favourites.toLocaleString()} favourites`}
                          onSelect={() => {
                            beginDraftPick(character);
                            setShowDeepSearchModal(false);
                          }}
                        />
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div
                    role="status"
                    className="flex flex-col items-center justify-center h-full text-neutral-600"
                  >
                    {deepSearchQuery ? "No results found." : "Enter a name to search."}
                  </div>
                )}
              </div>
            </section>
          </div>
        )}
      </main>

      {showCompletionModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50">
          <div className="bg-neutral-900 border border-neutral-700 rounded-2xl p-6 w-[420px] max-w-[90vw] text-center">
            <h2 className="text-lg font-bold text-white">All Slots Filled</h2>
            <p className="text-sm text-neutral-400 mt-2">
              Ready to move this lobby into post-draft voting?
            </p>
            {!iAmHost && (
              <p className="text-xs text-neutral-500 mt-3">Waiting for host {lobby.hostName ?? "(unknown)"} to finish the draft.</p>
            )}
            <div className="flex items-center justify-end gap-3 mt-6">
              <button onClick={handleCancelFinishPrompt} className="px-3 py-2 text-sm border border-neutral-700 rounded hover:bg-neutral-800">
                Go Back
              </button>
              <button
                onClick={handleFinishDraft}
                disabled={!iAmHost || finishingDraft}
                className={`px-3 py-2 text-sm rounded border ${iAmHost && !finishingDraft ? "border-emerald-500 text-emerald-300 bg-emerald-600/20 hover:bg-emerald-600/30" : "border-neutral-700 text-neutral-500 bg-neutral-800 cursor-not-allowed"}`}
              >
                {finishingDraft ? "Finishing..." : "Finish Draft"}
              </button>
            </div>
          </div>
        </div>
      )}

      {showSlotModal && pendingPick && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50">
          <div className="bg-neutral-900 border border-neutral-700 rounded-2xl p-6 w-[500px] max-w-[90vw]">
            <h2 className="text-lg font-bold mb-2 text-white">Choose Slot for {pendingPick.name.full}</h2>
            <p className="mb-3 text-sm text-neutral-400">
              {openSlotNames.length} open {openSlotNames.length === 1 ? "slot" : "slots"} remaining
            </p>
            {plannedSlotName && !openSlotNames.includes(plannedSlotName) && (
              <p className="mb-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                Your planned slot, {plannedSlotName}, is already filled. Choose another.
              </p>
            )}
            <div className="grid grid-cols-2 gap-2">
              {orderedOpenSlotNames.map((slotName) => (
                <button
                  key={slotName}
                  type="button"
                  onClick={() => confirmSlot(slotName)}
                  className={`rounded border px-3 py-2 text-left text-sm transition ${
                    slotName === plannedSlotName
                      ? "border-amber-400 bg-amber-500/15 text-amber-100 hover:bg-amber-500/25"
                      : "border-neutral-700 bg-neutral-800 hover:bg-neutral-700"
                  }`}
                >
                  <span className="block">{slotName}</span>
                  {slotName === plannedSlotName && (
                    <span className="mt-1 block text-[10px] font-semibold uppercase tracking-wide text-amber-300">
                      Scout plan
                    </span>
                  )}
                </button>
              ))}
            </div>
            <button onClick={() => { setShowSlotModal(false); setPendingPick(null); }} className="mt-4 text-xs text-neutral-500 hover:text-neutral-300">Cancel</button>
          </div>
        </div>
      )}



      {showRandomModal && randomCharacter && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50">
          <div className="bg-neutral-900 border border-neutral-700 rounded-2xl p-6 w-[500px] max-w-[90vw] flex flex-col items-center text-center shadow-[0_0_50px_rgba(16,185,129,0.2)]">
            <h2 className="text-xl font-bold mb-1 text-white">Random Pick</h2>
            <p className="text-sm text-neutral-400 mb-6 uppercase tracking-wider font-semibold">From your current view</p>

            <div className="bg-neutral-950 border border-neutral-800 p-4 rounded-xl mb-6 flex flex-col items-center">
              <Image unoptimized width={144} height={192} src={randomCharacter.image.large} alt={randomCharacter.name.full} className="w-32 h-44 object-cover rounded shadow-lg mb-3" />
              <div className="text-lg font-bold text-white max-w-[300px]">{randomCharacter.name.full}</div>
              <div className="text-xs text-neutral-400">{randomCharacter.name.native}</div>
              <div className="text-xs text-neutral-500 mt-1">{randomCharacter.gender} • ❤ {randomCharacter.favourites.toLocaleString()}</div>
            </div>

            <div className="flex w-full gap-3">
              <button
                onClick={() => {
                  // Reroll
                  const idx = Math.floor(Math.random() * filteredLocalPool.length);
                  setRandomCharacter(filteredLocalPool[idx]);
                }}
                className="flex-1 bg-neutral-800 border border-neutral-700 rounded-lg px-4 py-3 text-white font-semibold hover:bg-neutral-700 transition"
              >
                Reroll
              </button>
              <button
                onClick={() => {
                  setShowRandomModal(false);
                  beginDraftPick(randomCharacter);
                }}
                className="flex-1 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold rounded-lg px-4 py-3 shadow-lg shadow-emerald-900/50 transition"
              >
                Select
              </button>
            </div>
            <button onClick={() => setShowRandomModal(false)} className="mt-4 text-xs text-neutral-500 hover:text-neutral-300">Cancel</button>
          </div>
        </div>
      )}
      <ThanksgivingTheme />
    </div>
  );
}

