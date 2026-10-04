import { getUpdatesForRound, getWeightDeltasForRound, loadGlobalModelsCsv } from './dataLoader';
import { applyDelta, fedAvg } from './fedAvg';
import { ModelWeightsDelta } from './types';

/**
 * Computes Euclidean (L2) norm of a ModelWeightsDelta object across W1, b1, W2, b2.
 */
function computeL2Norm(delta: ModelWeightsDelta): number {
  let sumSq = 0;

  for (const row of delta.W1) {
    for (const val of row) {
      sumSq += val * val;
    }
  }

  for (const val of delta.b1) {
    sumSq += val * val;
  }

  for (const row of delta.W2) {
    for (const val of row) {
      sumSq += val * val;
    }
  }

  for (const val of delta.b2) {
    sumSq += val * val;
  }

  return Math.sqrt(sumSq);
}

describe('FedAvg Aggregation & Weight Update Tests', () => {
  it("should load round 1 data and match clients_received, total_samples, and L2 norm from fl_global_models.csv", () => {
    // 1. Load round 1 client updates, weight deltas, and global model metadata
    const globalModels = loadGlobalModelsCsv();
    const round1Global = globalModels.find((g) => g.round_id === 1);
    expect(round1Global).toBeDefined();

    const allUpdatesRound1 = getUpdatesForRound(1);
    const deltasRound1 = getWeightDeltasForRound(1);

    // Filter only RECEIVED updates (excluding DROPPED / TIMEOUT)
    const receivedUpdates = allUpdatesRound1.filter((u) => u.status === 'RECEIVED');
    const receivedUpdateIds = new Set(receivedUpdates.map((u) => u.update_id));
    const receivedDeltas = deltasRound1.filter((d) => receivedUpdateIds.has(d.update_id));

    // 2. Assert number of clients aggregated matches clients_received for round_id=1 (should be 4)
    expect(receivedUpdates.length).toBe(round1Global!.clients_received);
    expect(receivedDeltas.length).toBe(round1Global!.clients_received);
    expect(receivedDeltas.length).toBe(4);

    // 3. Assert total_samples matches total_samples for round_id=1 in fl_global_models.csv (1786)
    const totalSamples = receivedUpdates.reduce((sum, u) => sum + u.num_samples, 0);
    expect(totalSamples).toBe(round1Global!.total_samples);

    // 4. Run FedAvg aggregation
    const aggregatedDelta = fedAvg(receivedDeltas, receivedUpdates);
    expect(aggregatedDelta.W1.length).toBe(8);
    expect(aggregatedDelta.W1[0].length).toBe(16);
    expect(aggregatedDelta.b1.length).toBe(16);
    expect(aggregatedDelta.W2.length).toBe(16);
    expect(aggregatedDelta.W2[0].length).toBe(5);
    expect(aggregatedDelta.b2.length).toBe(5);

    // 5. Assert aggregated delta L2 norm is within +/- 15% tolerance of mean_update_l2_norm (1.50198)
    const l2Norm = computeL2Norm(aggregatedDelta);
    const expectedNorm = round1Global!.mean_update_l2_norm!;
    expect(expectedNorm).toBeGreaterThan(0);

    const diffRatio = Math.abs(l2Norm - expectedNorm) / expectedNorm;
    expect(diffRatio).toBeLessThanOrEqual(0.15);
  });

  it('should apply aggregated delta onto base weights correctly', () => {
    const allUpdatesRound1 = getUpdatesForRound(1);
    const receivedUpdates = allUpdatesRound1.filter((u) => u.status === 'RECEIVED');
    const deltasRound1 = getWeightDeltasForRound(1);

    const aggregatedDelta = fedAvg(deltasRound1, receivedUpdates);

    const baseWeights: ModelWeightsDelta = {
      W1: Array.from({ length: 8 }, () => new Array(16).fill(1.0)),
      b1: new Array(16).fill(1.0),
      W2: Array.from({ length: 16 }, () => new Array(5).fill(1.0)),
      b2: new Array(5).fill(1.0),
    };

    const updatedWeights = applyDelta(baseWeights, aggregatedDelta);

    expect(updatedWeights.W1[0][0]).toBeCloseTo(1.0 + aggregatedDelta.W1[0][0], 6);
    expect(updatedWeights.b1[0]).toBeCloseTo(1.0 + aggregatedDelta.b1[0], 6);
    expect(updatedWeights.W2[0][0]).toBeCloseTo(1.0 + aggregatedDelta.W2[0][0], 6);
    expect(updatedWeights.b2[0]).toBeCloseTo(1.0 + aggregatedDelta.b2[0], 6);
  });
});
