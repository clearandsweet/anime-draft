import type { ReactNode } from "react";
import SiteFrame from "../components/screening/SiteFrame";
import "./draft.css";

export const metadata = { title: "Draft Rooms | Clear & Sweet" };

export default function DraftLayout({ children }: { children: ReactNode }) {
  return (
    <SiteFrame active="Play" mode="tool">
      {children}
    </SiteFrame>
  );
}
