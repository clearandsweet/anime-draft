import type { ReactNode } from "react";
import SiteFrame from "../components/screening/SiteFrame";
import "./simulator.css";

export default function SimulatorLayout({ children }: { children: ReactNode }) {
  return (
    <SiteFrame active="Explore" mode="tool">
      {children}
    </SiteFrame>
  );
}
