import { CLIENT_REGISTRY, computeReliability, selectClientsForRound } from './clientRegistry';
import { loadClientUpdatesCsv } from './dataLoader';

describe('Client Registry & Selection Policy Unit Tests', () => {
  it('should define a static registry of 6 ESP32 sites with assigned protocols', () => {
    expect(CLIENT_REGISTRY).toHaveLength(6);
    const protocols = new Set(CLIENT_REGISTRY.map((c) => c.protocol));
    expect(protocols.has('wifi')).toBe(true);
    expect(protocols.has('lora')).toBe(true);
    expect(protocols.has('gsm')).toBe(true);

    const clientIds = CLIENT_REGISTRY.map((c) => c.clientId);
    expect(clientIds).toEqual([
      'ESP32-SITE-A',
      'ESP32-SITE-B',
      'ESP32-SITE-C',
      'ESP32-SITE-D',
      'ESP32-SITE-E',
      'ESP32-SITE-F',
    ]);
  });

  it('should compute reliability score between 0.0 and 1.0 based on prior round update history', () => {
    // Round 0 (no history) should return 1.0
    const relInit = computeReliability('ESP32-SITE-A', 0);
    expect(relInit).toBe(1.0);

    // After round 1 (A was RECEIVED)
    const relA = computeReliability('ESP32-SITE-A', 1);
    expect(relA).toBeGreaterThanOrEqual(0.0);
    expect(relA).toBeLessThanOrEqual(1.0);
    expect(relA).toBe(1.0);

    // After round 1 (E was DROPPED in round 1)
    const relE = computeReliability('ESP32-SITE-E', 1);
    expect(relE).toBe(0.0);
  });

  it('should select all clients for round 1 when no history exists', () => {
    const selectedRound1 = selectClientsForRound(1, 0.5);
    expect(selectedRound1).toHaveLength(6);
    expect(selectedRound1).toEqual(CLIENT_REGISTRY.map((c) => c.clientId));
  });

  it('should filter out unreliable clients in round 2 based on round 1 drops', () => {
    const selectedRound2 = selectClientsForRound(2, 0.5);

    // ESP32-SITE-E and ESP32-SITE-F dropped in round 1, so prior reliability is 0.0 < 0.5
    expect(selectedRound2).toEqual([
      'ESP32-SITE-A',
      'ESP32-SITE-B',
      'ESP32-SITE-C',
      'ESP32-SITE-D',
    ]);
    expect(selectedRound2.includes('ESP32-SITE-E')).toBe(false);
    expect(selectedRound2.includes('ESP32-SITE-F')).toBe(false);
  });

  it('should select clients for rounds matching actual RECEIVED status in dataset without contradiction', () => {
    const allUpdates = loadClientUpdatesCsv();
    const testRounds = [2, 3];

    for (const roundId of testRounds) {
      const selectedClients = selectClientsForRound(roundId, 0.5);
      expect(selectedClients.length).toBeGreaterThan(0);

      const actualReceivedClients = new Set(
        allUpdates
          .filter((u) => u.round_id === roundId && u.status === 'RECEIVED')
          .map((u) => u.client_id)
      );

      for (const clientId of selectedClients) {
        expect(actualReceivedClients.has(clientId)).toBe(true);
      }
    }
  });
});
