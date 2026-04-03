import type { MetadataRoute } from "next";
import { getAllBlogPosts } from "@/lib/content/blog";
import { featurePageList } from "@/lib/content/featurePages";
import { absoluteUrl } from "@/lib/seo/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date("2026-04-03");

  const staticPaths = ["/", "/pricing", "/contact", "/privacy", "/terms", "/demo", "/blog"];
  const featurePaths = featurePageList.map((feature) => `/features/${feature.slug}`);
  const blogPaths = getAllBlogPosts().map((post) => `/blog/${post.slug}`);

  return [...staticPaths, ...featurePaths, ...blogPaths].map((path) => ({
    url: absoluteUrl(path),
    lastModified,
  }));
}
