import { NextResponse, NextRequest } from "next/server";
export const runtime = "nodejs";
import { withLobby } from "../../../lobby/kv";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const state = await withLobby(id);
  if (state instanceof Response) return state;
  const unchanged = request.nextUrl.searchParams.get("version") === String(state.version);
  const { version, timerSeconds, lastTickAt, draftActive, isPaused } = state;
  return NextResponse.json(
    unchanged ? { unchanged, version, timerSeconds, lastTickAt, draftActive, isPaused } : state,
    { headers: { "Cache-Control": "no-store" } }
  );
}
