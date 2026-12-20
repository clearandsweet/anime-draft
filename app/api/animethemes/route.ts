import { NextRequest } from "next/server";
import { openings, openingLinks } from "../../amq/openings";

// Keep the public metadata endpoint compatible with previously loaded quiz
// clients. A catalog round requires no extra online title lookup.
export function GET(request: NextRequest) {
  const slug = request.nextUrl.searchParams.get("slug");
  if (!slug) return Response.json({ error: "No slug provided" }, { status: 400 });
  const entry = openings.find(item => item.slug === slug || item.sourceSlug === slug);
  if (!entry) return Response.json({ error: "Opening not in this quiz." }, { status: 404 });
  return Response.json({
    animeName: entry.title, slug, themeSlug: "OP1", songTitle: entry.song ?? null,
    ...openingLinks(entry),
  }, { headers: { "Cache-Control": "public, max-age=3600" } });
}
