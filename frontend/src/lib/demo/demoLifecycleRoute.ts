export function resolveDemoRedirectPath(
  status: string | null | undefined,
  expiresAt?: string | null
): string {
  if (expiresAt) {
    const expiresAtMs = Date.parse(expiresAt);
    if (!Number.isNaN(expiresAtMs) && expiresAtMs <= Date.now() && status && status !== "eligible") {
      return "/demo/results";
    }
  }

  if (status === "in_progress") {
    return "/demo/session";
  }
  if (status === "completed" || status === "expired") {
    return "/demo/results";
  }
  return "/demo";
}

export function resolveDemoLifecyclePageRedirect(params: {
  pathname: string;
  status: string | null | undefined;
  expiresAt?: string | null;
}): string | null {
  const targetPath = resolveDemoRedirectPath(params.status, params.expiresAt);

  if (params.pathname === "/demo") {
    return targetPath === "/demo" ? null : targetPath;
  }

  if (params.pathname === "/demo/review") {
    return targetPath === "/demo" ? null : targetPath;
  }

  return null;
}
