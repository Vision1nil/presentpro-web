import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { mintStreamingToken } from '../assemblyaiStreaming.js';

describe('assemblyaiStreaming service', () => {
  beforeEach(() => {
    jest.resetAllMocks();
  });

  it('mints streaming token from the v3 streaming endpoint with query params', async () => {
    const fetchMock = jest.fn<typeof fetch>().mockResolvedValue({
      ok: true,
      json: async () => ({ token: 'temp-token', expires_in_seconds: 60 }),
    } as Response);
    global.fetch = fetchMock as unknown as typeof fetch;

    const result = await mintStreamingToken({
      apiKey: 'assembly-key',
      expiresInSeconds: 60,
      maxSessionDurationSeconds: 300,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(
      'https://streaming.assemblyai.com/v3/token?expires_in_seconds=60&max_session_duration_seconds=300'
    );
    expect(options).toEqual(expect.objectContaining({
      method: 'GET',
      headers: { Authorization: 'assembly-key' },
    }));
    expect(result.token).toBe('temp-token');
    expect(result.expiresInSeconds).toBe(60);
    expect(typeof result.expiresAt).toBe('string');
  });

  it('falls back to requested ttl when response omits expires_in_seconds', async () => {
    const fetchMock = jest.fn<typeof fetch>().mockResolvedValue({
      ok: true,
      json: async () => ({ token: 'temp-token' }),
    } as Response);
    global.fetch = fetchMock as unknown as typeof fetch;

    const result = await mintStreamingToken({
      apiKey: 'assembly-key',
      expiresInSeconds: 90,
    });

    expect(result.expiresInSeconds).toBe(90);
  });

  it('throws when AssemblyAI returns a non-2xx response', async () => {
    const fetchMock = jest.fn<typeof fetch>().mockResolvedValue({
      ok: false,
      status: 500,
      text: async () => 'provider error',
    } as Response);
    global.fetch = fetchMock as unknown as typeof fetch;

    await expect(
      mintStreamingToken({
        apiKey: 'assembly-key',
        expiresInSeconds: 60,
      })
    ).rejects.toThrow('AssemblyAI token minting failed: 500 provider error');
  });
});
