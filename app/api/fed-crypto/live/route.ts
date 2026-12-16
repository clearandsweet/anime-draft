import { NextResponse } from "next/server";
import { loadLive } from "../data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** Current Fed-decision odds (Kalshi, Polymarket), BTC and ADA prices, and the effective funds rate. */
export async function GET() {
  const live = await loadLive();
  const healthy = live.meetings.length > 0;
  return NextResponse.json(live, {
    status: healthy ? 200 : 503,
    headers: { "Cache-Control": healthy ? "public, max-age=10, s-maxage=20, stale-while-revalidate=60" : "no-store" },
  });
}
