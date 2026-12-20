"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";

type LibraryVideo = {
  id: string;
  title: string;
  category:
    | "Visual Storytelling"
    | "Panels & Interviews"
    | "Roundtables & Podcasts"
    | "News & Commentary"
    | "Music & Side Quests";
  series?: string;
  year: number;
};

type FeedVideo = {
  id: string;
  title: string;
  publishedAt: string;
  thumbnail: string;
  url: string;
};

const featured = [
  {
    title: "Madoka Magica Analysis - Visual Storytelling",
    href: "https://www.youtube.com/playlist?list=PLrHHYqiUeuDPq5RPoyMInaBZ9idSL75SA",
    blurb: "Scene-by-scene close reading of PMMM's visual language and thematic architecture.",
  },
  {
    title: "Disappearance of Haruhi Suzumiya Analysis",
    href: "https://www.youtube.com/playlist?list=PLrHHYqiUeuDOzxDGCC0fsU3ylrBVZJyGI",
    blurb: "Deep breakdown of KyoAni craft, framing, and narrative motif design.",
  },
  {
    title: "Adolescence of Utena Analysis",
    href: "https://www.youtube.com/playlist?list=PLrHHYqiUeuDPzbE5SuzphfsMraEaR8wkO",
    blurb: "Formal critical interpretation of symbolism, identity, and revolution.",
  },
  {
    title: "The Ultimate Magical Girl Tier List",
    href: "https://www.youtube.com/playlist?list=PLrHHYqiUeuDMA8GGTS_XnywU5A9zGwhhW",
    blurb: "Multi-part collaborative map of magical girl genre history and quality.",
  },
  {
    title: "Sailor Moon Iceberg",
    href: "https://www.youtube.com/watch?v=2DIW7hdbs5U",
    blurb: "Lore archaeology, references, and fandom deep cuts.",
  },
];

const collections = [
  {
    name: "Panels and Interviews",
    href: "https://www.youtube.com/playlist?list=PLrHHYqiUeuDMHbzmb9FTCI-Wgchcj7Dzf",
  },
  {
    name: "One Shots - Visual Storytelling",
    href: "https://www.youtube.com/playlist?list=PLrHHYqiUeuDNXKKZYkHmnvIBLKpFbqnyp",
  },
  {
    name: "Madoka Magica Analysis",
    href: "https://www.youtube.com/playlist?list=PLrHHYqiUeuDPq5RPoyMInaBZ9idSL75SA",
  },
  {
    name: "Haruhi Analysis",
    href: "https://www.youtube.com/playlist?list=PLrHHYqiUeuDOzxDGCC0fsU3ylrBVZJyGI",
  },
  {
    name: "Utena Analysis",
    href: "https://www.youtube.com/playlist?list=PLrHHYqiUeuDPzbE5SuzphfsMraEaR8wkO",
  },
  {
    name: "Endless Eight: A Kyoani Podcast",
    href: "https://www.youtube.com/playlist?list=PLrHHYqiUeuDOBUxzX2U4c10Hj-MvRSg7V",
  },
];

const curatedVideos: LibraryVideo[] = [
  {
    id: "dV5LEqqKgzA",
    title: "Visual Storytelling - Breaking Down PMMM - Dialogue 1",
    category: "Visual Storytelling",
    series: "Madoka Magica Analysis",
    year: 2020,
  },
  {
    id: "gQjoORWhc_4",
    title: "Visual Storytelling - Breaking Down PMMM - Final Dialogue",
    category: "Visual Storytelling",
    series: "Madoka Magica Analysis",
    year: 2021,
  },
  {
    id: "qfz_Gg1k1Wc",
    title: "Disappearance of Haruhi Suzumiya - Part 1",
    category: "Visual Storytelling",
    series: "Haruhi Analysis",
    year: 2016,
  },
  {
    id: "RrajGU8H4B4",
    title: "Adolescence of Utena - Part 1",
    category: "Visual Storytelling",
    series: "Utena Analysis",
    year: 2018,
  },
  {
    id: "NCqQZMUOyRY",
    title: "The Ultimate Magical Girl Tier List - Part 1",
    category: "Roundtables & Podcasts",
    series: "Tier List Project",
    year: 2021,
  },
  {
    id: "SJnaLOWaWtI",
    title: "Subjectivity and Objectivity in Anime Criticism",
    category: "Roundtables & Podcasts",
    series: "Discussion",
    year: 2025,
  },
  {
    id: "JOTl6wDiC70",
    title: "Thinking About Anime 102 (Otakon 2023)",
    category: "Panels & Interviews",
    series: "Convention Panel",
    year: 2023,
  },
  {
    id: "fUaCNM4S2gA",
    title: "Wait... NEW HARUHI SERIES? RUMOR MILL",
    category: "News & Commentary",
    series: "News",
    year: 2025,
  },
  {
    id: "I-SwXcmcs7s",
    title: "Nowhere on the Block (Full Album)",
    category: "Music & Side Quests",
    series: "Music",
    year: 2025,
  },
];

const categories = [
  "All",
  "Visual Storytelling",
  "Panels & Interviews",
  "Roundtables & Podcasts",
  "News & Commentary",
  "Music & Side Quests",
] as const;

function parseYear(publishedAt: string) {
  const d = new Date(publishedAt);
  return Number.isNaN(d.getTime()) ? new Date().getFullYear() : d.getFullYear();
}

function formatTimestamp(iso: string | null) {
  if (!iso) return "Never";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString();
}

export default function HomePage() {
  const [active, setActive] = useState<(typeof categories)[number]>("Visual Storytelling");
  const [search, setSearch] = useState("");
  const [latestFeed, setLatestFeed] = useState<FeedVideo[]>([]);
  const [latestFetchedAt, setLatestFetchedAt] = useState<string | null>(null);
  const [feedLoading, setFeedLoading] = useState(true);
  const feedRequest = useRef<AbortController | null>(null);
  const [feedError, setFeedError] = useState("");

  async function fetchLatest() {
    if (feedRequest.current) return;
    const controller = new AbortController();
    feedRequest.current = controller;
    const timer = window.setTimeout(() => controller.abort(), 12_000);
    try {
      setFeedLoading(true);
      setFeedError("");
      const res = await fetch("/api/youtube/latest", { signal: controller.signal });
      const data = await res.json();
      if (!res.ok) throw new Error("The latest uploads are temporarily unavailable. Try refreshing.");
      const videos = Array.isArray(data.videos) ? (data.videos as FeedVideo[]) : [];
      if (!videos.length) throw new Error("No uploads returned.");
      if (feedRequest.current !== controller) return;
      setLatestFeed(videos);
      setLatestFetchedAt(typeof data.fetchedAt === "string" ? data.fetchedAt : new Date().toISOString());
    } catch {
      if (feedRequest.current === controller) setFeedError("Couldn’t refresh the latest uploads.");
    } finally {
      window.clearTimeout(timer);
      if (feedRequest.current === controller) {
        feedRequest.current = null;
        setFeedLoading(false);
      }
    }
  }

  useEffect(() => {
    void fetchLatest();
    return () => {
      feedRequest.current?.abort();
      feedRequest.current = null;
    };
  }, []);

  const mergedVideos = useMemo(() => {
    const feedAsLibrary: LibraryVideo[] = latestFeed.map((video) => ({
      id: video.id,
      title: video.title,
      category: "News & Commentary",
      series: "Latest Uploads",
      year: parseYear(video.publishedAt),
    }));

    const map = new Map<string, LibraryVideo>();
    for (const video of feedAsLibrary) map.set(video.id, video);
    for (const video of curatedVideos) {
      // Keep the original series and category when an essay is also recent.
      map.set(video.id, video);
    }
    return Array.from(map.values());
  }, [latestFeed]);

  const filtered = useMemo(() => {
    return mergedVideos.filter((video) => {
      const matchesCategory = active === "All" || video.category === active;
      const q = search.trim().toLowerCase();
      const matchesQuery =
        q.length === 0 ||
        video.title.toLowerCase().includes(q) ||
        (video.series && video.series.toLowerCase().includes(q));
      return matchesCategory && matchesQuery;
    });
  }, [mergedVideos, active, search]);

  return (
    <main className="site-page-v2 home-editorial">
      <div className="home-opening">
      <header className="club-masthead">
        <Image
          src="/clear-and-sweet-botanical-v1.png"
          alt="Clear & Sweet in a botanical print frame"
          width={1717}
          height={916}
          sizes="(max-width: 760px) 96vw, (max-width: 1320px) 53vw, 700px"
          priority
        />
      </header>

      <section className="v2-top-grid">
        <article className="v2-panel v2-main-hero">
          <p className="v2-kicker">Kai Andersen</p>
          <h1>Anime, considered closely.</h1>
          <div className="v2-actions">
            <a href="https://www.youtube.com/@clearandsweet" target="_blank" rel="noreferrer" className="v2-btn primary">
              YouTube
            </a>
            <a href="https://www.patreon.com/clearandsweet" target="_blank" rel="noreferrer" className="v2-btn ghost">
              Patreon
            </a>
            <a href="https://suno.com/playlist/b4ac130d-3ccd-46f2-9bf6-9f79d8271542" target="_blank" rel="noreferrer" className="v2-btn ghost">
              Music
            </a>
          </div>
        </article>

        <article className="v2-panel v2-draft-feature">
          <p className="v2-kicker">Interactive</p>
          <h2>Drafts &amp; quizzes</h2>
          <div className="v2-actions stack">
            <a href="/draft" className="v2-btn primary anime">
              Anime draft
            </a>
            <a href="/draft/pokemon" className="v2-btn primary pokemon">
              Pokémon draft
            </a>
            <Link prefetch={false} href="/mega-starmie" className="v2-btn primary pokemon">
              Mega Starmie Deck Simulation Tool
            </Link>
            <Link prefetch={false} href="/pokemon-cn-binder" className="v2-btn primary pokemon">
              China-only Pokémon card binder
            </Link>
            <a href="/amq" className="v2-btn primary quiz">
              Music quiz
            </a>
            <a href="/blind-ranking" className="v2-btn primary blind">
              Blind ranking
            </a>
            <Link prefetch={false} href="/blind-ranking/custom" className="v2-btn primary blind">
              Custom rankings
            </Link>
            <Link prefetch={false} href="/shelf" className="v2-btn primary">
              Figure picks
            </Link>
            <Link prefetch={false} href="/fed-crypto" className="v2-btn primary">
              Fed odds vs. crypto (live)
            </Link>
          </div>
        </article>
      </section>
      </div>

      <section className="v2-section">
        <div className="v2-section-head">
          <h2>Latest</h2>
          <div className="v2-feed-meta">
            {latestFetchedAt && <span>{formatTimestamp(latestFetchedAt)}</span>}
            <button onClick={fetchLatest} disabled={feedLoading} className="v2-refresh-btn">
              {feedLoading ? "Refreshing..." : "Refresh"}
            </button>
          </div>
        </div>

        {feedError && (
          <p role="status" className="v2-feed-error">
            {feedError} <a className="underline" href="https://www.youtube.com/@clearandsweet/videos">Browse the channel</a>
          </p>
        )}
        <div className="v2-video-grid latest" aria-busy={feedLoading}>
          {latestFeed.length === 0 ? (
            feedLoading ? <p className="v2-empty" role="status">Loading latest uploads…</p> : null
          ) : (
            latestFeed.slice(0, 8).map((video) => (
              <a key={video.id} className="v2-video-card" href={video.url} target="_blank" rel="noreferrer">
                <Image unoptimized src={video.thumbnail} alt="" width={480} height={360} loading="lazy" />
                <div className="v2-video-meta">
                  <h3>{video.title}</h3>
                  <p>{formatTimestamp(video.publishedAt)}</p>
                </div>
              </a>
            ))
          )}
        </div>
      </section>

      <section className="v2-section">
        <div className="v2-section-head">
          <h2>Series</h2>
        </div>
        <div className="v2-feature-grid">
          {featured.map((item, index) => (
            <a key={item.title} className="v2-feature-card" href={item.href} target="_blank" rel="noreferrer">
              <span className="series-number" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
              <h3>{item.title}</h3>
            </a>
          ))}
        </div>
      </section>

      <section className="v2-section v2-split">
        <article className="v2-panel">
          <div className="v2-section-head compact">
            <h2>Library</h2>
          </div>
          <div className="v2-chip-row">
            {categories.map((category) => (
              <button
                key={category}
                type="button"
                onClick={() => setActive(category)}
                aria-pressed={active === category}
                className={`v2-chip ${active === category ? "active" : ""}`}
              >
                {category}
              </button>
            ))}
          </div>
          <input
            type="search"
            className="v2-search"
            placeholder="Search titles and series"
            aria-label="Search the video library"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <div className="v2-video-grid compact">
            {filtered.length === 0 && (
              <p className="v2-empty" role="status">
                No videos match these filters.{" "}
                <button className="underline" onClick={() => { setActive("All"); setSearch(""); }}>
                  Show all videos
                </button>
              </p>
            )}
            {filtered.map((video) => (
              <a key={video.id} className="v2-video-card" href={`https://www.youtube.com/watch?v=${video.id}`} target="_blank" rel="noreferrer">
                <Image
                  src={`https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`}
                  unoptimized
                  alt=""
                  width={480}
                  height={360}
                  loading="lazy"
                />
                <div className="v2-video-meta">
                  <h3>{video.title}</h3>
                  <p>{video.category} | {video.series ?? "misc"}</p>
                </div>
              </a>
            ))}
          </div>
        </article>

        <article className="v2-panel">
          <div className="v2-section-head compact">
            <h2>Links</h2>
          </div>
          <div className="v2-link-list">
            {collections.map((collection) => (
              <a key={collection.name} href={collection.href} target="_blank" rel="noreferrer">
                {collection.name}
              </a>
            ))}
          </div>
          <div className="v2-link-list minor">
            <a href="https://x.com/clearandsweet" target="_blank" rel="noreferrer">Twitter / X</a>
            <a href="https://bsky.app/profile/clearandsweet.bsky.social" target="_blank" rel="noreferrer">Bluesky</a>
            <a href="https://www.patreon.com/clearandsweet" target="_blank" rel="noreferrer">Patreon</a>
            <a href="/contact">Contact</a>
            <a href="https://animesummit.net" target="_blank" rel="noreferrer">Anime Summit</a>
          </div>
        </article>
      </section>
    </main>
  );
}
