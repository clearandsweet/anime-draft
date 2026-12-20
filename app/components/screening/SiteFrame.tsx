import type { ReactNode } from "react";
import { headers } from "next/headers";
import Link from "next/link";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/fraunces/standard.css";
import "@fontsource-variable/fraunces/standard-italic.css";
import "./program.css";
import "./subsites.css";

const sections = [
  { label: "Watch", href: "/" },
  { label: "Play", href: "/play" },
  { label: "Explore", href: "/explore" },
] as const;

export type Section = (typeof sections)[number]["label"];

export default async function SiteFrame({
  active,
  mode = "program",
  children,
}: {
  active?: Section;
  mode?: "program" | "tool" | "room";
  children: ReactNode;
}) {
  // On the draft subdomain the bare root redirects straight to the room browser.
  const host = (await headers()).get("host")?.split(":")[0].toLowerCase();
  const home = host === "animedraft.godisaloli.com" ? "https://godisaloli.com/" : "/";

  const program = mode === "program";
  const header = (
    <header className="cs-top">
      <Link href={home} className="cs-brand" aria-label="Clear & Sweet home">
        <svg viewBox="0 0 52 52" aria-hidden="true">
          <g fill="currentColor">
            <ellipse cx="26" cy="26" rx="7.8" ry="25" />
            <ellipse cx="26" cy="26" rx="7.8" ry="25" transform="rotate(45 26 26)" />
            <ellipse cx="26" cy="26" rx="7.8" ry="25" transform="rotate(90 26 26)" />
            <ellipse cx="26" cy="26" rx="7.8" ry="25" transform="rotate(135 26 26)" />
          </g>
          <circle cx="26" cy="26" r="7" fill="var(--cs-ground)" />
          <circle cx="26" cy="26" r="3.5" fill="var(--cs-type)" />
        </svg>
        <span>
          Clear <em>&amp;</em> Sweet
        </span>
      </Link>
      <span className="cs-by">by Kai Andersen</span>
      <nav className="cs-nav" aria-label="Main">
        {sections.map(({ label, href }) => (
          <Link
            key={href}
            href={href === "/" ? home : href}
            aria-current={active === label ? (program ? "page" : "location") : undefined}
          >
            {label}
          </Link>
        ))}
      </nav>
    </header>
  );
  const footer = (
    <footer className="cs-foot">
      <i>Clear &amp; Sweet by Kai Andersen</i>
      <div>
        <a href="https://www.youtube.com/@clearandsweet" target="_blank" rel="noreferrer">
          YouTube ↗
        </a>
        <a href="https://www.patreon.com/clearandsweet" target="_blank" rel="noreferrer">
          Patreon ↗
        </a>
        <Link href="/contact" prefetch={false}>
          Contact ↗
        </Link>
      </div>
    </footer>
  );

  if (!program) {
    return (
      <div id="cs-screening" className={`cs-subsite cs-${mode}`}>
        <div className="cs-page">{header}</div>
        <div className="cs-content">{children}</div>
        {mode !== "room" && <div className="cs-page">{footer}</div>}
      </div>
    );
  }

  return (
    <div id="cs-screening" className="cs-program">
      <div className="cs-page">
        {header}
        <main>{children}</main>
        {footer}
      </div>
    </div>
  );
}
