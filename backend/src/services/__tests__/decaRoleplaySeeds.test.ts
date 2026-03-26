import { describe, expect, it } from '@jest/globals';

type SupportedDecaSeedEvent = {
  eventCode: string;
  eventName: string;
  cluster: string;
  seedCount: number;
};

const {
  DECA_ROLEPLAY_SEEDS,
  listDecaSeedsByEvent,
  listSupportedDecaSeedEvents,
} = await import('../../config/decaRoleplaySeeds.js');

describe('decaRoleplaySeeds', () => {
  it('exposes at least one seed for every supported DECA event', () => {
    const supportedEvents = listSupportedDecaSeedEvents() as SupportedDecaSeedEvent[];

    expect(supportedEvents).toHaveLength(20);
    expect(supportedEvents.every((event: SupportedDecaSeedEvent) => event.seedCount > 0)).toBe(true);
    expect(supportedEvents.map((event: SupportedDecaSeedEvent) => event.eventCode)).toContain('ASM');
  });

  it('keeps the ASM event metadata on Automotive Services Marketing', () => {
    const asmEvent = (listSupportedDecaSeedEvents() as SupportedDecaSeedEvent[]).find(
      (event: SupportedDecaSeedEvent) => event.eventCode === 'ASM'
    );

    expect(asmEvent).toEqual(
      expect.objectContaining({
        eventCode: 'ASM',
        eventName: 'Automotive Services Marketing',
        cluster: 'marketing',
        seedCount: expect.any(Number),
      })
    );
    expect(listDecaSeedsByEvent('ASM').length).toBeGreaterThan(0);
  });

  it('keeps each seed shape complete for backend generation', () => {
    expect(DECA_ROLEPLAY_SEEDS.length).toBeGreaterThan(0);

    for (const seed of DECA_ROLEPLAY_SEEDS) {
      expect(seed).toEqual(
        expect.objectContaining({
          id: expect.any(String),
          eventCode: expect.any(String),
          cluster: expect.any(String),
          title: expect.any(String),
          topic: expect.any(String),
          description: expect.any(String),
          pdfUrl: expect.stringMatching(/^https?:\/\//),
        })
      );
    }
  });
});
