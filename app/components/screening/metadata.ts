import type { Metadata } from "next";

export function sectionMetadata(section: string, url: string, description: string): Metadata {
  const title = section ? `${section} | Clear & Sweet` : "Clear & Sweet | Kai Andersen";
  const image = "/clear-and-sweet-theater.png";

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url,
      siteName: "Clear & Sweet",
      type: "website",
      images: [
        {
          url: image,
          width: 1200,
          height: 630,
          alt: "Clear & Sweet by Kai Andersen. A single red chair on a moonlit stage.",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
  };
}
