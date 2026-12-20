const series = [
  {
    title: "Madoka Magica · Visual Storytelling",
    href: "https://www.youtube.com/playlist?list=PLrHHYqiUeuDPq5RPoyMInaBZ9idSL75SA",
  },
  {
    title: "The Disappearance of Haruhi Suzumiya",
    href: "https://www.youtube.com/playlist?list=PLrHHYqiUeuDOzxDGCC0fsU3ylrBVZJyGI",
  },
  {
    title: "Adolescence of Utena",
    href: "https://www.youtube.com/playlist?list=PLrHHYqiUeuDPzbE5SuzphfsMraEaR8wkO",
  },
  {
    title: "The Ultimate Magical Girl Tier List",
    href: "https://www.youtube.com/playlist?list=PLrHHYqiUeuDMA8GGTS_XnywU5A9zGwhhW",
  },
  {
    title: "Sailor Moon Iceberg",
    href: "https://www.youtube.com/watch?v=2DIW7hdbs5U",
  },
  {
    title: "Panels & Interviews",
    href: "https://www.youtube.com/playlist?list=PLrHHYqiUeuDMHbzmb9FTCI-Wgchcj7Dzf",
  },
  {
    title: "Visual Storytelling · One Shots",
    href: "https://www.youtube.com/playlist?list=PLrHHYqiUeuDNXKKZYkHmnvIBLKpFbqnyp",
  },
  {
    title: "Endless Eight · A KyoAni Podcast",
    href: "https://www.youtube.com/playlist?list=PLrHHYqiUeuDOBUxzX2U4c10Hj-MvRSg7V",
  },
];

export default function ArchiveLinks() {
  return (
    <>
      <section className="cs-below" id="series">
        <h2>Series &amp; playlists</h2>
        <div className="cs-series">
          {series.map(({ title, href }, index) => (
            <a key={href} href={href} target="_blank" rel="noreferrer">
              <span aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
              <strong>{title}</strong>
              <span aria-hidden="true">↗</span>
            </a>
          ))}
        </div>
      </section>
      <nav className="cs-elsewhere" aria-label="More from Kai">
        <a
          href="https://suno.com/playlist/b4ac130d-3ccd-46f2-9bf6-9f79d8271542"
          target="_blank"
          rel="noreferrer"
        >
          Music ↗
        </a>
        <a href="https://animesummit.net" target="_blank" rel="noreferrer">
          Anime Summit ↗
        </a>
        <a href="https://bsky.app/profile/clearandsweet.bsky.social" target="_blank" rel="noreferrer">
          Bluesky ↗
        </a>
        <a href="https://x.com/clearandsweet" target="_blank" rel="noreferrer">
          Twitter / X ↗
        </a>
      </nav>
    </>
  );
}
