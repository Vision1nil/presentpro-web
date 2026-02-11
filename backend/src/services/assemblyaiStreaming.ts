const ASSEMBLYAI_STREAMING_API_BASE = 'https://api.assemblyai.com/v3';

export interface MintStreamingTokenOptions {
  apiKey: string;
  expiresInSeconds: number;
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
  const { apiKey, expiresInSeconds } = options;

  const response = await fetch(`${ASSEMBLYAI_STREAMING_API_BASE}/realtime/token`, {
    method: 'POST',
    headers: {
      'Authorization': apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      expires_in: expiresInSeconds,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`AssemblyAI token minting failed: ${response.status} ${errorText}`);
  }

  const data = await response.json() as { token?: string; expires_at?: string };
  
  if (!data.token) {
    throw new Error('AssemblyAI token minting failed: no token in response');
  }

  // Calculate expires_in from expires_at if available, otherwise use requested value
  let returnedExpiresInSeconds = expiresInSeconds;
  if (data.expires_at) {
    const expiresAt = new Date(data.expires_at).getTime();
    const now = Date.now();
    returnedExpiresInSeconds = Math.max(0, Math.floor((expiresAt - now) / 1000));
  }

  const expiresAt = data.expires_at || new Date(Date.now() + returnedExpiresInSeconds * 1000).toISOString();

  return {
    token: data.token,
    expiresAt,
    expiresInSeconds: returnedExpiresInSeconds,
  };
}
