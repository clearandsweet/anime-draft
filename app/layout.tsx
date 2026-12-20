// app/layout.tsx
import type { Metadata } from "next";
import { headers } from "next/headers";
import { sectionMetadata } from "./components/screening/metadata";
import "@fontsource/atkinson-hyperlegible/latin-400.css";
import "@fontsource/atkinson-hyperlegible/latin-700.css";
import "@fontsource-variable/newsreader/standard.css";
import "./globals.css";
import "./refresh.css";

const description = "Anime video essays, projects, drafts, and quizzes by Kai Andersen.";

export async function generateMetadata(): Promise<Metadata> {
  const requestHeaders = await headers();
  const host = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host") ?? "localhost:3000";
  const protocol =
    requestHeaders.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const origin = new URL(`${protocol}://${host}`);
  return {
    metadataBase: origin,
    ...sectionMetadata("", "/", description),
  };
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="antialiased">{children}</body>
    </html>
  );
}
