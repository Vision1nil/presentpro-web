import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { submitTranscriptJob } from '../assemblyai.js';

describe('assemblyai service', () => {
  beforeEach(() => {
    jest.resetAllMocks();
  });

  it('submits transcript job with english-only language settings', async () => {
    const fetchMock = jest.fn<typeof fetch>().mockResolvedValue({
      ok: true,
      text: async () => JSON.stringify({ id: 'transcript-123' }),
    } as Response);
    global.fetch = fetchMock as unknown as typeof fetch;

    await submitTranscriptJob('assembly-key', 'https://cdn.assemblyai.test/upload.wav');

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [_url, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    const body = JSON.parse(String(options.body));

    expect(body).toEqual(expect.objectContaining({
      audio_url: 'https://cdn.assemblyai.test/upload.wav',
      speech_models: ['universal-2'],
      language_code: 'en_us',
      language_detection: false,
    }));
  });

  it('adds speaker labels when diarization is enabled', async () => {
    const fetchMock = jest.fn<typeof fetch>().mockResolvedValue({
      ok: true,
      text: async () => JSON.stringify({ id: 'transcript-123' }),
    } as Response);
    global.fetch = fetchMock as unknown as typeof fetch;

    await submitTranscriptJob('assembly-key', 'https://cdn.assemblyai.test/upload.wav', {
      enableSpeakerDiarization: true,
      expectedSpeakerCount: 2,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [_url, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    const body = JSON.parse(String(options.body));

    expect(body).toEqual(expect.objectContaining({
      audio_url: 'https://cdn.assemblyai.test/upload.wav',
      speech_models: ['universal-2'],
      language_code: 'en_us',
      language_detection: false,
      speaker_labels: true,
      speakers_expected: 2,
    }));
  });
});
