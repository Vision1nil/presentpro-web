import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/seo/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();

  return ["/", "/pricing", "/terms"].map((path) => ({
    url: absoluteUrl(path),
    lastModified,
  }));
}
