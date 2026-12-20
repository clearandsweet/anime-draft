import ArchiveLinks from "./components/screening/ArchiveLinks";
import Program from "./components/screening/Program";
import VideoLibrary from "./components/screening/VideoLibrary";
import "./components/screening/library.css";

export default function HomePage() {
  return (
    <Program section="Watch">
      <VideoLibrary />
      <ArchiveLinks />
    </Program>
  );
}
