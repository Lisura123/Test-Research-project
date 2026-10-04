import { getUpdatesForRound, getWeightDeltasForRound } from './dataLoader';
import { fedAvg } from './fedAvg';
import {
  aggregateReliabilityWeighted,
  simulateAsyncArrival,
} from './reliabilityWeightedAggregation';

describe('Reliability-Weighted Aggregation & Async Arrival Unit Tests', () => {
  it('should compute reliability-weighted aggregation, sum breakdown weights to 1.0, and differ from plain fedAvg when reliability is non-uniform', () => {
    // Round 2 has non-uniform reliability scores (ESP32-SITE-E and F dropped in round 1 -> reliability = 0.0)
    const round2Updates = getUpdatesForRound(2).filter((u) => u.status === 'RECEIVED');
    const round2Deltas = getWeightDeltasForRound(2);

    expect(round2Updates.length).toBe(6);
    expect(round2Deltas.length).toBe(6);

    // 1. Run reliability-weighted aggregation
    const relResult = aggregateReliabilityWeighted(round2Deltas, round2Updates, 2);

    // 2. Assert breakdown length matches deltas count (6)
    expect(relResult.breakdown).toHaveLength(6);

    // 3. Assert total final_weight in breakdown sums to 1.0
    const totalFinalWeight = relResult.breakdown.reduce(
      (sum, b) => sum + b.final_weight,
      0
    );
    expect(totalFinalWeight).toBeCloseTo(1.0, 5);

    // 4. Verify breakdown fields per client (E and F should have reliability 0.0 and final_weight 0.0)
    const siteE = relResult.breakdown.find((b) => b.client_id === 'ESP32-SITE-E');
    const siteF = relResult.breakdown.find((b) => b.client_id === 'ESP32-SITE-F');
    expect(siteE).toBeDefined();
    expect(siteF).toBeDefined();
    expect(siteE!.reliability_score).toBe(0);
    expect(siteF!.reliability_score).toBe(0);
    expect(siteE!.final_weight).toBe(0);
    expect(siteF!.final_weight).toBe(0);

    // 5. Run plain fedAvg
    const plainDelta = fedAvg(round2Deltas, round2Updates);

    // 6. Confirm results differ between reliability-weighted aggregation and plain fedAvg
    const relW1_0_0 = relResult.aggregatedDelta.W1[0][0];
    const plainW1_0_0 = plainDelta.W1[0][0];

    expect(relW1_0_0).not.toEqual(plainW1_0_0);
    expect(Math.abs(relW1_0_0 - plainW1_0_0)).toBeGreaterThan(1e-4);
  });

  it('should simulate async arrival and return updates arriving within cutoffMinutes of round start', () => {
    // Round 1 updates: A (06:28), D (06:38), C (07:18), B (07:26)
    const earlyArrivals = simulateAsyncArrival(1, 30);
    expect(earlyArrivals.map((u) => u.client_id)).toEqual([
      'ESP32-SITE-A',
      'ESP32-SITE-D',
    ]);

    const allArrivals = simulateAsyncArrival(1, 120);
    expect(allArrivals).toHaveLength(4);
    expect(allArrivals.map((u) => u.client_id)).toEqual([
      'ESP32-SITE-A',
      'ESP32-SITE-B',
      'ESP32-SITE-C',
      'ESP32-SITE-D',
    ]);
  });
});
