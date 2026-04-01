import type { MetadataRoute } from "next";
import { featurePageList } from "@/lib/content/featurePages";
import { absoluteUrl } from "@/lib/seo/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();

  const staticPaths = ["/", "/pricing", "/contact", "/privacy", "/terms", "/demo"];
  const featurePaths = featurePageList.map((feature) => `/features/${feature.slug}`);

  return [...staticPaths, ...featurePaths].map((path) => ({
    url: absoluteUrl(path),
    lastModified,
  }));
}
