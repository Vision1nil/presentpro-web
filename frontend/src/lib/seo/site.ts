export const siteConfig = {
  name: "PresentPro",
  url: "https://presentpro.coach",
  locale: "en_US",
  description:
    "PresentPro helps you practice for interviews, DECA roleplays, and presentations with AI coaching, 300+ drills, custom practice, and follow-up improvement guidance.",
  ogImage: "/logo.png",
} as const;

export function normalizePath(path = "/"): string {
  if (!path || path === "/") {
    return "/";
  }

  return path.startsWith("/") ? path : `/${path}`;
}

export function absoluteUrl(path = "/"): string {
  return new URL(normalizePath(path), siteConfig.url).toString();
}
