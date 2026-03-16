export function resolvePostAuthPath(params: {
  isPaid: boolean;
  requestedPath?: string | null;
}): string {
  const rawRequestedPath =
    typeof params.requestedPath === "string" ? params.requestedPath.trim() : "";

  if (!rawRequestedPath || !rawRequestedPath.startsWith("/") || rawRequestedPath.startsWith("//")) {
    return params.isPaid ? "/app" : "/pricing";
  }

  let requestedPath = "";
  let pathname = "";

  try {
    const parsed = new URL(rawRequestedPath, "http://localhost");
    requestedPath = `${parsed.pathname}${parsed.search}`;
    pathname = parsed.pathname;
  } catch {
    return params.isPaid ? "/app" : "/pricing";
  }

  const isSafeDemoPath = pathname === "/demo" || pathname.startsWith("/demo/");
  const isSafePricingPath = pathname === "/pricing";

  if (params.isPaid) {
    return pathname.startsWith("/app") ? requestedPath : "/app";
  }

  if (isSafeDemoPath || isSafePricingPath) {
    return requestedPath;
  }

  return "/pricing";
}
