"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  getLobbyInviteText,
  getLobbyInviteTitle,
  getLobbyRoute,
  type LobbyDraftType,
} from "../lib/lobbyInvite";

type LobbyInvitePanelProps = {
  draftType: LobbyDraftType;
  lobbyId: string;
  hostName?: string | null;
  playerCount: number;
};

function copyWithTextArea(value: string) {
  const textArea = document.createElement("textarea");
  textArea.value = value;
  textArea.setAttribute("readonly", "");
  textArea.style.position = "fixed";
  textArea.style.opacity = "0";
  document.body.appendChild(textArea);
  textArea.select();
  const copied = document.execCommand("copy");
  document.body.removeChild(textArea);
  return copied;
}

export function LobbyInvitePanel({
  draftType,
  lobbyId,
  hostName,
  playerCount,
}: LobbyInvitePanelProps) {
  const [inviteUrl, setInviteUrl] = useState("");
  const [canShare, setCanShare] = useState(false);
  const [status, setStatus] = useState("");
  const statusTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const route = useMemo(
    () => getLobbyRoute(draftType, lobbyId),
    [draftType, lobbyId]
  );
  const title = getLobbyInviteTitle(draftType);
  const inviteText = getLobbyInviteText(draftType, lobbyId, hostName);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setInviteUrl(`${window.location.origin}${route}`);
      setCanShare(typeof navigator.share === "function");
    });

    return () => {
      window.cancelAnimationFrame(frame);
      if (statusTimer.current) clearTimeout(statusTimer.current);
    };
  }, [route]);

  function showStatus(message: string) {
    setStatus(message);
    if (statusTimer.current) clearTimeout(statusTimer.current);
    statusTimer.current = setTimeout(() => setStatus(""), 2500);
  }

  async function copyInvite() {
    if (!inviteUrl) return;

    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(inviteUrl);
        copied = true;
      }
    } catch {
      // Some browsers expose clipboard access but block it until permission is granted.
    }

    if (!copied) {
      try {
        copied = copyWithTextArea(inviteUrl);
      } catch {
        // The status message below gives the player a manual fallback.
      }
    }

    if (copied) {
      showStatus("Invite link copied.");
    } else {
      showStatus("Select the link below to copy it.");
    }
  }

  async function shareInvite() {
    if (!inviteUrl || typeof navigator.share !== "function") {
      await copyInvite();
      return;
    }

    try {
      await navigator.share({ title, text: inviteText, url: inviteUrl });
      showStatus("Invite ready to send.");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      await copyInvite();
    }
  }

  return (
    <section
      aria-labelledby={`invite-${draftType}-${lobbyId}`}
      className="cs-invite mb-6"
    >
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2
              id={`invite-${draftType}-${lobbyId}`}
              className="text-xl"
            >
              Invite your draft crew
            </h2>
            <span className="cs-invite-code">
              #{lobbyId}
            </span>
          </div>
          <p className="mt-1 text-sm">
            Send this link before the host starts. {playerCount}{" "}
            {playerCount === 1 ? "player is" : "players are"} here now.
          </p>
          <p className="mt-2 truncate font-mono text-xs">
            {inviteUrl || route}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap gap-2">
          <button
            type="button"
            onClick={copyInvite}
            disabled={!inviteUrl}
            className="cs-invite-copy"
          >
            Copy Invite Link
          </button>
          {canShare && (
            <button
              type="button"
              onClick={shareInvite}
            >
              Share Invite
            </button>
          )}
        </div>
      </div>
      <p aria-live="polite" className="cs-invite-notice">
        {status}
      </p>
    </section>
  );
}
