import { NextResponse } from "next/server";
import { blindRankingError } from "../../request";
import { normalizeBlindRankingRoomCode } from "../../roomCode";
import { loadBlindRankingRoom } from "../../rooms.store";
import { toPublicBlindRankingRoom } from "../../../../lib/blindRankingRoom";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ code: string }> }
) {
  try {
    const code = normalizeBlindRankingRoomCode((await params).code);
    const room = await loadBlindRankingRoom(code);
    if (!room) {
      return NextResponse.json({ error: "Room not found." }, { status: 404 });
    }
    const unchanged = new URL(request.url).searchParams.get("version") === String(room.version);
    return NextResponse.json(
      unchanged ? { unchanged: true } : { room: toPublicBlindRankingRoom(room) },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return NextResponse.json(
      { error: blindRankingError(error) },
      { status: 400 }
    );
  }
}
