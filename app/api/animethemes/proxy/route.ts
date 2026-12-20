import { NextRequest } from "next/server";
import { openings, openingLinks } from "../../../amq/openings";

// Only stream files from the curated list. Never forward a user-supplied URL,
// arbitrary CDN paths, cookies, or redirects to a different host.
const streams = openings.map(entry => ({ slug: entry.slug, ...openingLinks(entry) }));

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const slug = params.get("slug");
  const legacyUrl = params.get("url");
  const stream = streams.find(item =>
    slug ? item.slug === slug : item.videoUrl === legacyUrl || item.audioUrl === legacyUrl);
  if (!stream) return new Response("Unknown opening.", { status: 404 });

  try {
    const upstream = await fetch(stream.audioUrl, {
      headers: { "User-Agent": "ClearAndSweet-op-quiz/1.0 (+https://godisaloli.com/amq)" },
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(20000)]),
      redirect: "error", cache: "no-store",
    });
    if (!upstream.ok || !upstream.body || !upstream.headers.get("Content-Type")?.startsWith("audio/")) {
      await upstream.body?.cancel();
      return new Response("Opening unavailable.", { status: upstream.status === 429 ? 429 : 502 });
    }
    return new Response(upstream.body, {
      headers: { "Content-Type": "audio/ogg", "Cache-Control": "private, max-age=3600" },
    });
  } catch {
    return new Response("Opening unavailable.", { status: 503 });
  }
}
