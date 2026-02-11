const ASSEMBLYAI_STREAMING_API_BASE = 'https://streaming.assemblyai.com';

export interface MintStreamingTokenOptions {
  apiKey: string;
  expiresInSeconds: number;
  maxSessionDurationSeconds?: number;
}

export interface MintStreamingTokenResult {
  token: string;
  expiresAt: string;
  expiresInSeconds: number;
}

/**
 * Mints a temporary streaming token from AssemblyAI for real-time transcription.
 * 
 * The token is short-lived and should be used immediately by the client to establish
 * a WebSocket connection to AssemblyAI's streaming endpoint.
 * 
 * @param options - Configuration for the token minting
 * @param options.apiKey - AssemblyAI master API key (never exposed to frontend)
 * @param options.expiresInSeconds - Token TTL in seconds (AssemblyAI default: 60)
 * @returns Object containing the temporary token and its expiry time
 * @throws Error if the token minting fails
 */
export async function mintStreamingToken(
  options: MintStreamingTokenOptions
): Promise<MintStreamingTokenResult> {
  const { apiKey, expiresInSeconds, maxSessionDurationSeconds } = options;
  const searchParams = new URLSearchParams({
    expires_in_seconds: String(expiresInSeconds),
  });

  if (typeof maxSessionDurationSeconds === 'number') {
    searchParams.set('max_session_duration_seconds', String(maxSessionDurationSeconds));
  }

  const response = await fetch(`${ASSEMBLYAI_STREAMING_API_BASE}/v3/token?${searchParams.toString()}`, {
    method: 'GET',
    headers: {
      'Authorization': apiKey,
    },
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`AssemblyAI token minting failed: ${response.status} ${errorText}`);
  }

  const data = await response.json() as { token?: string; expires_in_seconds?: number };
  
  if (!data.token) {
    throw new Error('AssemblyAI token minting failed: no token in response');
  }

  const returnedExpiresInSeconds = Number.isFinite(data.expires_in_seconds)
    ? Math.max(0, Math.floor(data.expires_in_seconds as number))
    : expiresInSeconds;
  const expiresAt = new Date(Date.now() + returnedExpiresInSeconds * 1000).toISOString();

  return {
    token: data.token,
    expiresAt,
    expiresInSeconds: returnedExpiresInSeconds,
  };
}
