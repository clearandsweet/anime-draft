import type { ReactNode } from "react";
import Link from "next/link";
import SiteFrame, { type Section } from "./SiteFrame";
import Stage from "./Stage";

const programs = {
  Watch: {
    tag: "Video essay · 26 Sep 2026",
    title: "The",
    emphasis: "Understudy",
    summary: (
      <>
        What does it mean to take someone else’s place? A close reading of identity and performance in
        episode 10 of <em>Madoka Magica</em>.
      </>
    ),
    action: "Watch the essay",
    href: "https://www.youtube.com/watch?v=Pap5AxeXZLY",
    heading: "More to watch",
    prop: "chair",
    alt: "A single red chair in a moonlit theater",
    entries: [
      {
        label: "Video essay",
        title: "Majora’s Mask and Futility",
        href: "https://www.youtube.com/watch?v=Nd9EV5HzSxI",
      },
      {
        label: "Visual storytelling",
        title: "Adolescence of Utena",
        href: "https://www.youtube.com/playlist?list=PLrHHYqiUeuDPzbE5SuzphfsMraEaR8wkO",
      },
      {
        label: "Podcast",
        title: "Endless Eight",
        href: "https://www.youtube.com/playlist?list=PLrHHYqiUeuDOBUxzX2U4c10Hj-MvRSg7V",
      },
    ],
  },
  Play: {
    tag: "Multiplayer · Snake draft",
    title: "Anime",
    emphasis: "Draft",
    summary:
      "Gather your friends, pick one character for each category, then put the finished boards to a vote.",
    action: "Open draft rooms",
    href: "/draft",
    heading: "More to play",
    prop: "cup",
    alt: "A golden trophy on a moonlit stage",
    entries: [
      {
        label: "Multiplayer",
        title: "Pokémon Draft",
        href: "/draft/pokemon",
      },
      {
        label: "Solo or group",
        title: "Blind Ranking",
        href: "/blind-ranking",
      },
      {
        label: "Reversed openings",
        title: "Music Quiz",
        href: "/amq",
      },
      {
        label: "Community",
        title: "Custom Rankings",
        href: "/blind-ranking/custom",
      },
    ],
  },
  Explore: {
    tag: "Collections · Anime figures",
    title: "Figure",
    emphasis: "Shelf",
    summary:
      "Turn your anime list into a shelf of figure picks. Rate your favorite characters to fine-tune the results.",
    action: "Build your shelf",
    href: "/shelf",
    heading: "Tools & collections",
    prop: "books",
    alt: "A row of bright books on a moonlit stage",
    entries: [
      {
        label: "Card collection",
        title: "China-only Pokémon Binder",
        href: "/pokemon-cn-binder",
      },
      {
        label: "Deck simulator",
        title: "Mega Starmie",
        href: "/mega-starmie",
      },
      {
        label: "Market notebook",
        title: "Fed Odds & Crypto",
        href: "/fed-crypto",
      },
    ],
  },
} as const;

function ProgramLink({
  href,
  className,
  children,
}: {
  href: string;
  className: string;
  children: ReactNode;
}) {
  if (href.startsWith("/")) {
    return (
      <Link href={href} prefetch={false} className={className}>
        {children}
      </Link>
    );
  }

  return (
    <a href={href} className={className} target="_blank" rel="noreferrer">
      {children}
    </a>
  );
}

function VotingTicket() {
  return (
    <a
      className="cs-ticket"
      href="https://animedraft.godisaloli.com/lobby/34/vote"
      target="_blank"
      rel="noreferrer"
    >
      <svg className="cs-no" viewBox="0 0 64 64" fill="none" stroke="currentColor" aria-hidden="true">
        <circle cx="32" cy="32" r="30" strokeWidth="1.6" />
        <circle cx="32" cy="32" r="25.5" strokeWidth="1.2" strokeDasharray="1.6 2.4" />
        <path d="m19 29 12 12 16-21" strokeWidth="5.3" strokeLinecap="round" strokeLinejoin="round" />
        <path
          d="m18 36 1 4 4 1-4 1-1 4-1-4-4-1 4-1ZM31 13l1.5 5 5 1.5-5 1.5-1.5 5-1.5-5-5-1.5 5-1.5Z"
          fill="currentColor"
          stroke="none"
        />
      </svg>
      <div className="cs-title">
        <span className="cs-overline">Anime draft · Lobby 34</span>
        <strong>Plumma Summa 2025</strong>
      </div>
      <span className="cs-subtitle">8 players · 80 picks</span>
      <span className="cs-vote">
        <span className="cs-vote-full">Cast a vote</span>
        <span className="cs-vote-short">Vote</span>
        <span aria-hidden="true">↗</span>
      </span>
    </a>
  );
}

export default function Program({ section, children }: { section: Section; children?: ReactNode }) {
  const feature = programs[section];
  return (
    <SiteFrame active={section}>
      <div className="cs-feature">
        <div className="cs-copy">
          <p className="cs-kicker">{feature.tag}</p>
          <h1>
            {feature.title} <i>{feature.emphasis}</i>
          </h1>
          <p className="cs-summary">{feature.summary}</p>
          <ProgramLink className="cs-action" href={feature.href}>
            {section === "Watch" && (
              <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                <path d="M2 1.8Q2 .4 3.3 1.1L14 7.2Q15.2 8 14 8.8L3.3 14.9Q2 15.6 2 14.2Z" />
              </svg>
            )}
            <span>{feature.action}</span>
          </ProgramLink>
        </div>
        <figure className="cs-illustration">
          <Stage prop={feature.prop} label={feature.alt} />
        </figure>
      </div>
      <VotingTicket />
      <section className="cs-below">
        <div className="cs-heading">
          <h2>{feature.heading}</h2>
          {section === "Watch" && (
            <a className="cs-text-link" href="#library">
              Video library ↓
            </a>
          )}
        </div>
        <div className="cs-list">
          {feature.entries.map(({ label, title, href }) => (
            <ProgramLink key={href} href={href} className="cs-entry">
              <small>{label}</small>
              <strong>{title}</strong>
            </ProgramLink>
          ))}
        </div>
      </section>
      {children}
    </SiteFrame>
  );
}
