import SiteFrame from "../components/screening/SiteFrame";
import type { Metadata } from "next";
import "./shelf.css";

export const metadata: Metadata = {
  title: "Figure Shelf | Clear & Sweet",
  description:
    "Anime figure picks from your whole AniList or MyAnimeList: every show at your own score, matched to real listings with photos and prices.",
};

export default function ShelfLayout({ children }: { children: React.ReactNode }) {
  return (
    <SiteFrame active="Explore" mode="tool">
      <div className="shelf-root">{children}</div>
    </SiteFrame>
  );
}
