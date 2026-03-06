export const siteConfig = {
  name: "PresentPro",
  url: "https://presentpro.coach",
  locale: "en_US",
  description:
    "Speaking practice for presentations, interviews, and demos. Use structured drills, custom practice, and coach conversation to organize your thoughts and speak more clearly.",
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
