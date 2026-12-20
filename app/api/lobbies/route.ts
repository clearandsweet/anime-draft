import { NextResponse } from "next/server";
export const runtime = "nodejs";
import { getRuntimeLobbyDeletePassword } from "../runtimeStorage";
import { createLobby, listLobbies } from "../lobby/kv";
import { LobbyState, isDraftPreset } from "../lobby/logic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status") as "active" | "completed" | null;
  const draftType = searchParams.get("draftType") as "anime" | "pokemon" | null;
  const filter: { status?: "active" | "completed"; draftType?: "anime" | "pokemon" } = {};
  if (status) filter.status = status;
  if (draftType) filter.draftType = draftType;
  const list = await listLobbies(Object.keys(filter).length ? filter : undefined);
  return NextResponse.json({ lobbies: list, allowPasswordDelete: Boolean(getRuntimeLobbyDeletePassword()) }, { status: 200 });
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const hostName = (body?.hostName as string | undefined) ?? undefined;
    const targetPlayers = (body?.targetPlayers as number | undefined) ?? undefined;
    const draftType = (body?.draftType as "anime" | "pokemon" | undefined) ?? "anime";
    if (draftType !== "anime" && draftType !== "pokemon") {
      return NextResponse.json({ error: "Unknown draft type." }, { status: 400 });
    }
    if (hostName !== undefined && typeof hostName !== "string") {
      return NextResponse.json({ error: "Invalid host name." }, { status: 400 });
    }
    const preset = body?.preset;
    if (preset !== undefined && !isDraftPreset(preset)) {
      return NextResponse.json({ error: "Unknown draft preset." }, { status: 400 });
    }
    const { id, state, manageKey } = await createLobby({
      hostName,
      targetPlayers,
      draftType,
      preset,
    });
    const response: { id: string; state: LobbyState; manageKey: string } = { id, state, manageKey };
    return NextResponse.json(response, { status: 200 });
  } catch (err) {
    console.error("create lobby error:", err);
    return NextResponse.json({ error: "Server error." }, { status: 500 });
  }
}
