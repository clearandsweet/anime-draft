import Program from "../components/screening/Program";
import { sectionMetadata } from "../components/screening/metadata";

export const metadata = sectionMetadata(
  "Play",
  "/play",
  "Join an anime or Pokémon draft, try blind ranking, or identify anime songs played in reverse.",
);

export default function PlayPage() {
  return <Program section="Play" />;
}
