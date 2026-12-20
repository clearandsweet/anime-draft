import type { ReactNode } from "react";
import SiteFrame from "../components/screening/SiteFrame";
import "../components/screening/rooms.css";

export const metadata = { title: "Pokémon Draft | Clear & Sweet" };

export default function PokemonLobbyLayout({ children }: { children: ReactNode }) {
  return (
    <SiteFrame active="Play" mode="room">
      {children}
    </SiteFrame>
  );
}
