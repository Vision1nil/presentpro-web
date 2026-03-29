import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { normalizeAssemblyAITranscript, submitTranscriptJob } from '../assemblyai.js';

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

  it('normalizes only canonical AssemblyAI speaker labels', () => {
    const normalized = normalizeAssemblyAITranscript({
      id: 'transcript-123',
      status: 'completed',
      text: 'Hello there',
      utterances: [
        { speaker: 'A', text: 'Hello', start: 0, end: 500 },
        { speaker: 'B', text: 'there', start: 500, end: 1000 },
        { speaker: '1', text: 'legacy numeric label', start: 1000, end: 1500 },
      ],
    });

    expect(normalized.utterances).toEqual([
      expect.objectContaining({ speakerId: 'speaker_1', text: 'Hello' }),
      expect.objectContaining({ speakerId: 'speaker_2', text: 'there' }),
    ]);
  });
});
