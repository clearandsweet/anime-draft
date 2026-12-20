import SiteFrame from "../components/screening/SiteFrame";
import type { Metadata } from "next";
import "./fed.css";

export const metadata: Metadata = {
  title: "Fed expectations vs. crypto | Clear & Sweet",
  description:
    "Live Fed-decision odds from Kalshi and Polymarket beside Bitcoin, Cardano and Midnight, with a running lead/lag and event-study analysis of how fast crypto prices what the market expects the Fed to do.",
};

export default function FedCryptoLayout({ children }: { children: React.ReactNode }) {
  return (
    <SiteFrame active="Explore" mode="tool">
      {children}
    </SiteFrame>
  );
}
