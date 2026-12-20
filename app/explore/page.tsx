import Program from "../components/screening/Program";
import { sectionMetadata } from "../components/screening/metadata";

export const metadata = sectionMetadata(
  "Explore",
  "/explore",
  "Build a figure shelf, browse China-only Pokémon cards, or try a deck simulator and market tools.",
);

export default function ExplorePage() {
  return <Program section="Explore" />;
}
