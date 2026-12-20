import type { ReactNode } from "react";
import SiteFrame from "../components/screening/SiteFrame";

export const metadata = { title: "Music Quiz | Clear & Sweet" };

export default function MusicQuizLayout({ children }: { children: ReactNode }) {
  return (
    <SiteFrame active="Play" mode="tool">
      {children}
    </SiteFrame>
  );
}
