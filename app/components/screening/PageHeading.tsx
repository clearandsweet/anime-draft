import type { ReactNode } from "react";

type Poster = "trophy" | "books" | "mystery" | "deck" | "record" | "binder" | "ledger";

export default function PageHeading({
  kicker,
  title,
  poster,
  children,
  className = "",
}: {
  kicker: ReactNode;
  title: ReactNode;
  poster: Poster;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <header className={`cs-bill ${className}`}>
      <div className="cs-bill-copy">
        <p className="cs-kicker">{kicker}</p>
        <h1>{title}</h1>
        {children}
      </div>
      <div aria-hidden="true" className="cs-print" data-poster={poster} />
    </header>
  );
}
