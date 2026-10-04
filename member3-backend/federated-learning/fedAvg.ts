import { ClientUpdate, ModelWeightsDelta, WeightDelta } from './types';

export interface WeightDeltaWithSamples {
  delta: WeightDelta;
  num_samples: number;
}

/**
 * Computes FedAvg sample-weighted average delta for W1, b1, W2, b2.
 * Weights each client's delta proportional to num_samples out of total samples.
 *
 * @param weightDeltas Array of WeightDelta objects or objects with { delta, num_samples }
 * @param clientUpdates Array of ClientUpdate objects used to match num_samples by update_id / client_id
 * @returns Aggregated ModelWeightsDelta
 */
export function fedAvg(
  weightDeltas: WeightDelta[] | WeightDeltaWithSamples[],
  clientUpdates?: ClientUpdate[]
): ModelWeightsDelta {
  if (!weightDeltas || weightDeltas.length === 0) {
    return { W1: [], b1: [], W2: [], b2: [] };
  }

  const items: WeightDeltaWithSamples[] = [];

  if (clientUpdates && clientUpdates.length > 0) {
    const updateMap = new Map<string, ClientUpdate>();
    const clientMap = new Map<string, ClientUpdate>();
    for (const u of clientUpdates) {
      if (u.update_id) updateMap.set(u.update_id, u);
      if (u.client_id) clientMap.set(u.client_id, u);
    }

    const deltasList = weightDeltas as WeightDelta[];
    for (const wd of deltasList) {
      const match = updateMap.get(wd.update_id) || clientMap.get(wd.client_id);
      const samples = match ? match.num_samples : (wd as any).num_samples || 1;
      items.push({ delta: wd, num_samples: samples });
    }
  } else {
    for (const item of weightDeltas as any[]) {
      if (item && item.delta && typeof item.num_samples === 'number') {
        items.push({
          delta: item.delta.delta ? item.delta : item,
          num_samples: item.num_samples,
        });
      } else if (item && item.delta) {
        items.push({
          delta: item,
          num_samples: (item as any).num_samples || 1,
        });
      }
    }
  }

  if (items.length === 0) {
    return { W1: [], b1: [], W2: [], b2: [] };
  }

  const totalSamples = items.reduce((sum, item) => sum + item.num_samples, 0);
  if (totalSamples === 0) {
    return { W1: [], b1: [], W2: [], b2: [] };
  }

  const first = items[0].delta.delta;
  const w1Rows = first.W1.length;
  const w1Cols = first.W1[0]?.length || 0;
  const b1Len = first.b1.length;
  const w2Rows = first.W2.length;
  const w2Cols = first.W2[0]?.length || 0;
  const b2Len = first.b2.length;

  const aggW1: number[][] = Array.from({ length: w1Rows }, () => new Array(w1Cols).fill(0));
  const aggB1: number[] = new Array(b1Len).fill(0);
  const aggW2: number[][] = Array.from({ length: w2Rows }, () => new Array(w2Cols).fill(0));
  const aggB2: number[] = new Array(b2Len).fill(0);

  for (const item of items) {
    const weight = item.num_samples / totalSamples;
    const d = item.delta.delta;

    for (let r = 0; r < w1Rows; r++) {
      for (let c = 0; c < w1Cols; c++) {
        aggW1[r][c] += weight * d.W1[r][c];
      }
    }

    for (let i = 0; i < b1Len; i++) {
      aggB1[i] += weight * d.b1[i];
    }

    for (let r = 0; r < w2Rows; r++) {
      for (let c = 0; c < w2Cols; c++) {
        aggW2[r][c] += weight * d.W2[r][c];
      }
    }

    for (let i = 0; i < b2Len; i++) {
      aggB2[i] += weight * d.b2[i];
    }
  }

  return {
    W1: aggW1,
    b1: aggB1,
    W2: aggW2,
    b2: aggB2,
  };
}

/**
 * Alias for fedAvg function
 */
export const aggregateFedAvg = fedAvg;

/**
 * Adds the aggregated delta onto the current global model weights (element-wise addition on W1, b1, W2, b2).
 *
 * @param baseWeights Current global model weights
 * @param aggregatedDelta Aggregated weight delta
 * @returns Updated global model weights
 */
export function applyDelta(
  baseWeights: ModelWeightsDelta,
  aggregatedDelta: ModelWeightsDelta
): ModelWeightsDelta {
  const w1Rows = baseWeights.W1.length;
  const w1Cols = baseWeights.W1[0]?.length || 0;
  const b1Len = baseWeights.b1.length;
  const w2Rows = baseWeights.W2.length;
  const w2Cols = baseWeights.W2[0]?.length || 0;
  const b2Len = baseWeights.b2.length;

  const newW1: number[][] = Array.from({ length: w1Rows }, () => new Array(w1Cols).fill(0));
  const newB1: number[] = new Array(b1Len).fill(0);
  const newW2: number[][] = Array.from({ length: w2Rows }, () => new Array(w2Cols).fill(0));
  const newB2: number[] = new Array(b2Len).fill(0);

  for (let r = 0; r < w1Rows; r++) {
    for (let c = 0; c < w1Cols; c++) {
      newW1[r][c] = baseWeights.W1[r][c] + (aggregatedDelta.W1[r]?.[c] || 0);
    }
  }

  for (let i = 0; i < b1Len; i++) {
    newB1[i] = baseWeights.b1[i] + (aggregatedDelta.b1[i] || 0);
  }

  for (let r = 0; r < w2Rows; r++) {
    for (let c = 0; c < w2Cols; c++) {
      newW2[r][c] = baseWeights.W2[r][c] + (aggregatedDelta.W2[r]?.[c] || 0);
    }
  }

  for (let i = 0; i < b2Len; i++) {
    newB2[i] = baseWeights.b2[i] + (aggregatedDelta.b2[i] || 0);
  }

  return {
    W1: newW1,
    b1: newB1,
    W2: newW2,
    b2: newB2,
  };
}
