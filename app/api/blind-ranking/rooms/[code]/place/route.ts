import { NextResponse } from "next/server";
import { placeCurrentBlindRankingItem, toPublicBlindRankingRoom } from "../../../../../lib/blindRankingRoom";
import { blindRankingError } from "../../../request";
import { authorizeBlindRankingParticipant } from "../../../roomAuth";
import { normalizeBlindRankingRoomCode } from "../../../roomCode";
import { withBlindRankingRoom } from "../../../rooms.store";

export const runtime = "nodejs";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ code: string }> }
) {
  try {
    const code = normalizeBlindRankingRoomCode((await params).code);
    const body = (await request.json()) as {
      participantId?: string;
      token?: string;
      slot?: number;
      currentIndex?: number;
    };
    if (!Number.isSafeInteger(body.currentIndex)) {
      return NextResponse.json({ error: "Refresh the room to place the current card." }, { status: 409 });
    }
    let actionError = "";
    const room = await withBlindRankingRoom(code, (state) => {
      if (
        !authorizeBlindRankingParticipant(
          state,
          body.participantId ?? "",
          body.token ?? ""
        )
      ) {
        actionError = "Join the room before placing a card.";
        return false;
      }
      const placed = placeCurrentBlindRankingItem(
        state,
        body.participantId ?? "",
        body.slot ?? -1,
        body.currentIndex
      );
      if (!placed.ok) actionError = placed.error;
      return placed.ok;
    });
    if (actionError) {
      return NextResponse.json({ error: actionError }, { status: body.currentIndex === room.currentIndex ? 400 : 409 });
    }
    return NextResponse.json({ room: toPublicBlindRankingRoom(room) });
  } catch (error) {
    return NextResponse.json(
      { error: blindRankingError(error) },
      { status: 400 }
    );
  }
}
