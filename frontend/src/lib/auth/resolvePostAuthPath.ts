export function resolvePostAuthPath(params: {
  isPaid: boolean;
  requestedPath?: string | null;
}): string {
  const requestedPath = typeof params.requestedPath === "string" ? params.requestedPath.trim() : "";
  const isSafeDemoPath = requestedPath === "/demo" || requestedPath.startsWith("/demo/");

  if (params.isPaid) {
    return requestedPath.startsWith("/app") ? requestedPath : "/app";
  }

  if (isSafeDemoPath) {
    return requestedPath;
  }

  return "/demo";
}
