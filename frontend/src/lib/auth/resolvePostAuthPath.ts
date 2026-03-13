export function resolvePostAuthPath(params: {
  isPaid: boolean;
  requestedPath?: string | null;
}): string {
  const requestedPath = typeof params.requestedPath === "string" ? params.requestedPath.trim() : "";

  if (params.isPaid) {
    return requestedPath.startsWith("/app") ? requestedPath : "/app";
  }

  return "/demo";
}
