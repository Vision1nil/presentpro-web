import type { MetadataRoute } from "next";
import { absoluteUrl, siteConfig } from "@/lib/seo/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/pricing", "/contact", "/privacy", "/terms", "/demo", "/features", "/blog"],
        disallow: [
          "/app",
          "/checkout",
          "/complete-account",
          "/demo/auth",
          "/demo/check-email",
          "/demo/pricing",
          "/demo/results",
          "/demo/review",
          "/demo/session",
          "/feedback",
          "/forgot-password",
          "/login",
          "/logout",
          "/reset-password",
          "/signup",
          "/start-signup",
          "/verify-email",
        ],
      },
    ],
    sitemap: absoluteUrl("/sitemap.xml"),
    host: siteConfig.url,
  };
}
