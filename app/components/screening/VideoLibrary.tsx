"use client";

import Image from "next/image";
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

const curatedVideos: LibraryVideo[] = [
  {
    id: "Pap5AxeXZLY",
    title: "The Understudy — Identity, Performance and Role in Madoka Magica Episode 10",
    category: "Visual Storytelling",
    series: "Madoka Magica Analysis",
    year: 2026,
  },
  {
    id: "Nd9EV5HzSxI",
    title: "Majora’s Mask and Futility",
    category: "Visual Storytelling",
    year: 2026,
  },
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

function VideoCard({ video }: { video: LibraryVideo | FeedVideo }) {
  const recent = "publishedAt" in video;

  return (
    <a
      className="cs-video"
      href={recent ? video.url : `https://www.youtube.com/watch?v=${video.id}`}
      target="_blank"
      rel="noreferrer"
    >
      <Image
        src={recent ? video.thumbnail : `https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`}
        unoptimized
        alt=""
        width={480}
        height={360}
        loading="lazy"
      />
      <h3>{video.title}</h3>
      <p>
        {recent ? (
          <time dateTime={video.publishedAt}>
            {new Date(video.publishedAt).toLocaleDateString("en-GB", {
              day: "numeric",
              month: "short",
              year: "numeric",
            })}
          </time>
        ) : (
          <>
            {video.series ?? video.category} · {video.year}
          </>
        )}
      </p>
    </a>
  );
}

function normalize(text: string) {
  return text
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export default function VideoLibrary() {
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
    const terms = normalize(search).split(" ");
    return mergedVideos.filter((video) => {
      if (active !== "All" && video.category !== active) return false;
      const text = normalize([video.title, video.series, video.category, video.year].join(" "));
      return terms.every((term) => text.includes(term));
    });
  }, [mergedVideos, active, search]);

  return (
    <>
      <section className="cs-below cs-uploads" id="latest">
        <div className="cs-heading">
          <h2>Latest uploads</h2>
          {latestFetchedAt && (
            <time className="cs-refresh-time" dateTime={latestFetchedAt}>
              Updated {formatTimestamp(latestFetchedAt)}
            </time>
          )}
          <button type="button" className="cs-text-link" onClick={fetchLatest} disabled={feedLoading}>
            {feedLoading ? "Refreshing…" : "Refresh ↻"}
          </button>
        </div>
        <noscript>
          <p className="cs-notice">
            <a href="https://www.youtube.com/@clearandsweet/videos">View new uploads on YouTube ↗</a>
          </p>
        </noscript>
        {feedError && (
          <p role="status" className="cs-notice">
            {feedError} <a href="https://www.youtube.com/@clearandsweet/videos">Browse the channel ↗</a>
          </p>
        )}
        <div className="cs-videos" aria-busy={feedLoading}>
          {feedLoading && !latestFeed.length
            ? Array.from({ length: 8 }, (_, index) => (
                <div key={index} className="cs-placeholder" aria-hidden="true" />
              ))
            : latestFeed.slice(0, 8).map((video) => <VideoCard key={video.id} video={video} />)}
        </div>
      </section>
      <section className="cs-below" id="library" tabIndex={-1}>
        <div className="cs-heading">
          <h2>Video library</h2>
          <span className="cs-count" role="status">
            {filtered.length} {filtered.length === 1 ? "video" : "videos"}
          </span>
        </div>
        <div className="cs-filters" role="search" aria-label="Video library">
          <input
            type="search"
            placeholder="Search titles, series or years"
            aria-label="Search the video library"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <div className="cs-chips" role="group" aria-label="Filter by category">
            {categories.map((category) => (
              <button
                key={category}
                type="button"
                onClick={() => setActive(category)}
                aria-pressed={active === category}
              >
                {category}
              </button>
            ))}
          </div>
        </div>
        {filtered.length === 0 && (
          <p className="cs-notice">
            No videos match these filters.{" "}
            <button
              type="button"
              onClick={() => {
                setActive("All");
                setSearch("");
              }}
            >
              Show all videos
            </button>
          </p>
        )}
        <div className="cs-videos">
          {filtered.map((video) => (
            <VideoCard key={video.id} video={video} />
          ))}
        </div>
      </section>
    </>
  );
}
