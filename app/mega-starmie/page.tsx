import type { Metadata } from "next";
import MegaStarmieSim from "./MegaStarmieSim";

export const metadata: Metadata = {
  title: "Mega Starmie Deck Simulation Tool | Clear & Sweet",
  description:
    "Monte Carlo opening-hand simulator for a Mega Starmie ex / Mega Froslass ex Pokémon TCG deck: turn-one attack odds going second, going-first starts, and outcome breakdowns.",
};

export default function MegaStarmiePage() {
  return <MegaStarmieSim />;
}
