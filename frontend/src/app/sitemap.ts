import type { MetadataRoute } from "next";
import { featurePageList } from "@/lib/content/featurePages";
import { absoluteUrl } from "@/lib/seo/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date("2026-04-03");

  const staticPaths = ["/", "/pricing", "/contact", "/privacy", "/terms", "/demo"];
  const featurePaths = featurePageList.map((feature) => `/features/${feature.slug}`);

  return [...staticPaths, ...featurePaths].map((path) => ({
    url: absoluteUrl(path),
    lastModified,
  }));
}
