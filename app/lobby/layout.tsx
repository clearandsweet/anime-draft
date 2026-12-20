import type { ReactNode } from "react";
import SiteFrame from "../components/screening/SiteFrame";
import "../components/screening/rooms.css";

export const metadata = { title: "Anime Draft | Clear & Sweet" };

export default function LobbyLayout({ children }: { children: ReactNode }) {
  return (
    <SiteFrame active="Play" mode="room">
      {children}
    </SiteFrame>
  );
}
