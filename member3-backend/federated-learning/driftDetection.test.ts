import {
  computeClientDriftScore,
  computeUpdateMagnitudeDrift,
  flagAnomalousClients,
} from './driftDetection';

describe('Drift Detection Unit Tests', () => {
  it('should compute client class distribution drift score (0.0 for round 1 / initial state)', () => {
    // Round 1 has no prior history, so drift score should be 0.0
    const driftRound1 = computeClientDriftScore('ESP32-SITE-A', 1);
    expect(driftRound1).toBe(0.0);

    // Round 2 compute score against round 1 history
    const driftRound2 = computeClientDriftScore('ESP32-SITE-A', 2);
    expect(driftRound2).toBeGreaterThanOrEqual(0.0);
    expect(driftRound2).toBeLessThanOrEqual(1.0);
  });

  it('should compute update magnitude drift ratio (1.0 for round 1 / baseline)', () => {
    // Round 1 baseline magnitude ratio should be 1.0
    const magRound1 = computeUpdateMagnitudeDrift('ESP32-SITE-A', 1);
    expect(magRound1).toBe(1.0);

    // Round 2 compute ratio relative to round 1 baseline
    const magRound2 = computeUpdateMagnitudeDrift('ESP32-SITE-A', 2);
    expect(magRound2).toBeGreaterThan(0.0);
  });

  it('should flag anomalous clients across several rounds and return valid flag structures', () => {
    const testRounds = [2, 3, 4, 5];

    for (const roundId of testRounds) {
      // Test with low thresholds to exercise flagging logic
      const flags = flagAnomalousClients(roundId, 0.05, 1.1);
      expect(Array.isArray(flags)).toBe(true);

      for (const flag of flags) {
        expect(flag).toHaveProperty('client_id');
        expect(flag).toHaveProperty('drift_score');
        expect(flag).toHaveProperty('magnitude_ratio');
        expect(flag).toHaveProperty('reason');

        expect(typeof flag.client_id).toBe('string');
        expect(typeof flag.drift_score).toBe('number');
        expect(typeof flag.magnitude_ratio).toBe('number');
        expect(typeof flag.reason).toBe('string');
        expect(flag.reason.length).toBeGreaterThan(0);
      }
    }
  });
});
