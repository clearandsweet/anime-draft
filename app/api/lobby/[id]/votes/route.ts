import { NextRequest, NextResponse } from "next/server";
export const runtime = "nodejs";
import { loadLobbyIfExists, getVotesState, recordVote, isArchive } from "../../../lobby/kv";
import { recordedStandings } from "../../../lobby/archive34";
import { getRequiredVoteSelections, tallyVotes } from "../../../lobby/votesLogic";
import { randomUUID, createHash } from "crypto";

function getClientIp(req: NextRequest): string {
  const header = req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip");
  if (header) {
    return header.split(",")[0]?.trim() || "unknown";
  }
  const cfIp = req.headers.get("cf-connecting-ip");
  if (cfIp) return cfIp.trim();
  return "unknown";
}

function buildFingerprintSource(req: NextRequest, id: string): string {
  const ip = getClientIp(req);
  const userAgent = req.headers.get("user-agent") ?? "";
  const acceptLanguage = req.headers.get("accept-language") ?? "";
  const forwardedHost = isArchive(id) ? "archive-2025-34" : req.headers.get("x-forwarded-host") ?? "";
  return [ip, userAgent, acceptLanguage, forwardedHost].join("|");
}

function hashFingerprint(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const lobby = await loadLobbyIfExists(id);
    if (!lobby) return NextResponse.json({ error: "Draft room not found." }, { status: 404 });
    const playerIds = lobby.players.map((p) => p.id);
    const votesState = await getVotesState(id);
    const fingerprintHash = hashFingerprint(buildFingerprintSource(request, id));
    const already = votesState.records.some((r) => r.ipHash === fingerprintHash);
    return NextResponse.json(
      {
        ballots: votesState.records.length,
        totals: already ? tallyVotes(votesState.records, playerIds).totals : null,
        recordedStandings: already && isArchive(id) ? recordedStandings : undefined,
        alreadyVoted: already,
        resultsHidden: !already,
      },
      { status: 200, headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (err) {
    console.error("votes GET error:", err);
    return NextResponse.json({ error: "Server error." }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const lobby = await loadLobbyIfExists(id);
    if (!lobby) return NextResponse.json({ error: "Draft room not found." }, { status: 404 });
    if (!lobby.completedAt) {
      return NextResponse.json(
        { error: "Voting opens when the draft is complete." },
        { status: 400 }
      );
    }
    const body = await request.json().catch(() => ({}));
    const requiredSelections = getRequiredVoteSelections(lobby.players.length);
    const parsePick = (value: unknown): string | null =>
      typeof value === "string" && value.trim() ? value : null;
    const first = parsePick(body?.first);
    const second = requiredSelections >= 2 ? parsePick(body?.second) : null;
    const third = requiredSelections >= 3 ? parsePick(body?.third) : null;
    const picks: (string | null)[] = [first, second, third];
    const chosen = picks.filter((v): v is string => !!v);
    if (requiredSelections === 0 || chosen.length !== requiredSelections) {
      return NextResponse.json(
        {
          error:
            requiredSelections === 1
              ? "Select one board before submitting."
              : `Select ${requiredSelections} distinct boards before submitting.`,
        },
        { status: 400 }
      );
    }
    const unique = new Set(chosen);
    if (unique.size !== chosen.length) {
      return NextResponse.json(
        { error: "Selections must be distinct." },
        { status: 400 }
      );
    }
    const validIds = new Set(lobby.players.map((p) => p.id));
    if (chosen.some((idValue) => !validIds.has(idValue))) {
      return NextResponse.json(
        { error: "One or more selections are invalid." },
        { status: 400 }
      );
    }
    const fingerprintHash = hashFingerprint(buildFingerprintSource(request, id));
    const record = {
      id: randomUUID(),
      ipHash: fingerprintHash,
      first,
      second,
      third,
      createdAt: new Date().toISOString(),
    };
    const result = await recordVote(id, record);
    if (!result.ok) {
      const status = result.already ? 409 : 400;
      return NextResponse.json(
        { error: result.error || "Vote rejected.", already: result.already === true },
        { status }
      );
    }
    const summary = tallyVotes((await getVotesState(id)).records, Array.from(validIds));
    return NextResponse.json(
      {
        ballots: summary.ballots,
        totals: summary.totals,
        recordedStandings: isArchive(id) ? recordedStandings : undefined,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("votes POST error:", err);
    return NextResponse.json({ error: "Server error." }, { status: 500 });
  }
}


