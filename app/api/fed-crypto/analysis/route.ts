import { NextResponse } from "next/server";
import { loadAnalysis } from "../data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** The full lead/lag and event-study analysis, rebuilt from the latest data every few hours. */
export async function GET() {
  const analysis = await loadAnalysis();
  return NextResponse.json(analysis, {
    headers: {
      "Cache-Control": analysis.fresh
        ? "public, max-age=300, s-maxage=1800, stale-while-revalidate=21600"
        : "public, max-age=60, s-maxage=120",
    },
  });
}
