import SiteFrame from "../components/screening/SiteFrame";
import type { Metadata } from "next";
import "./binder.css";

export const metadata: Metadata = {
  title: "China-Only Card Binder | Clear & Sweet",
  description:
    "Every Pokémon Illustration Rare and Special Art Rare whose artwork exists only in Simplified Chinese, with US eBay prices and 14-day price moves.",
};

export default function BinderLayout({ children }: { children: React.ReactNode }) {
  return (
    <SiteFrame active="Explore" mode="tool">
      <div className="cnb-root">{children}</div>
    </SiteFrame>
  );
}
