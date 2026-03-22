import type { CompletedSessionContext } from "../types/practice.js";

interface ResolveDemoResultsRecoveryParams {
  localSession: CompletedSessionContext | null;
  sessionIdParam: string | null;
  demoSessionId: string | null;
}

interface DemoResultsRecovery {
  targetSessionId: string | null;
  shouldHydrateFromServer: boolean;
}

export function resolveDemoResultsRecovery({
  localSession,
  sessionIdParam,
  demoSessionId,
}: ResolveDemoResultsRecoveryParams): DemoResultsRecovery {
  const localDemoSessionId =
    localSession?.origin === "demo" ? localSession.sessionId : null;
  const targetSessionId = sessionIdParam ?? demoSessionId ?? localDemoSessionId;

  if (!targetSessionId) {
    return {
      targetSessionId: null,
      shouldHydrateFromServer: false,
    };
  }

  return {
    targetSessionId,
    shouldHydrateFromServer:
      sessionIdParam !== null || localDemoSessionId !== targetSessionId,
  };
}
