import type { Metadata } from "next";
import { absoluteUrl, normalizePath, siteConfig } from "./site";

type PageMetadataInput = {
  title: string;
  description: string;
  path?: string;
};

function buildSocialTitle(title: string): string {
  return `${title} | ${siteConfig.name}`;
}

export const rootMetadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  applicationName: siteConfig.name,
  title: {
    default: siteConfig.name,
    template: `%s | ${siteConfig.name}`,
  },
  description: siteConfig.description,
  openGraph: {
    type: "website",
    locale: siteConfig.locale,
    siteName: siteConfig.name,
    title: siteConfig.name,
    description: siteConfig.description,
    url: siteConfig.url,
    images: [
      {
        url: absoluteUrl(siteConfig.ogImage),
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: siteConfig.name,
    description: siteConfig.description,
    images: [absoluteUrl(siteConfig.ogImage)],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const noIndexMetadata: Metadata = {
  robots: {
    index: false,
    follow: false,
  },
};

export function createPageMetadata({
  title,
  description,
  path = "/",
}: PageMetadataInput): Metadata {
  const canonicalPath = normalizePath(path);
  const socialTitle = buildSocialTitle(title);

  return {
    title,
    description,
    alternates: {
      canonical: canonicalPath,
    },
    openGraph: {
      type: "website",
      locale: siteConfig.locale,
      siteName: siteConfig.name,
      title: socialTitle,
      description,
      url: absoluteUrl(canonicalPath),
      images: [
        {
          url: absoluteUrl(siteConfig.ogImage),
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: socialTitle,
      description,
      images: [absoluteUrl(siteConfig.ogImage)],
    },
  };
}
