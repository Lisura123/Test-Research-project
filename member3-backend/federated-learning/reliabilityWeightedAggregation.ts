import { computeReliability } from './clientRegistry';
import { loadClientUpdatesCsv } from './dataLoader';
import { ClientUpdate, ModelWeightsDelta, WeightDelta } from './types';

export interface ClientWeightBreakdown {
  client_id: string;
  update_id: string;
  num_samples: number;
  reliability_score: number;
  combined_weight: number;
  final_weight: number;
}

export interface ReliabilityWeightedAggregationResult {
  aggregatedDelta: ModelWeightsDelta;
  breakdown: ClientWeightBreakdown[];
}

/**
 * Aggregates model deltas using reliability-weighted FedAvg.
 * Combined weight = num_samples * reliability_score.
 *
 * @param deltas Array of WeightDelta objects
 * @param clientUpdates Array of ClientUpdate objects
 * @param roundId FL round number (used to calculate prior reliability up to roundId - 1)
 * @returns ReliabilityWeightedAggregationResult with aggregated delta and per-client breakdown
 */
export function aggregateReliabilityWeighted(
  deltas: WeightDelta[],
  clientUpdates: ClientUpdate[],
  roundId: number
): ReliabilityWeightedAggregationResult {
  if (!deltas || deltas.length === 0) {
    return {
      aggregatedDelta: { W1: [], b1: [], W2: [], b2: [] },
      breakdown: [],
    };
  }

  const updateMap = new Map<string, ClientUpdate>();
  const clientMap = new Map<string, ClientUpdate>();
  for (const u of clientUpdates) {
    if (u.update_id) updateMap.set(u.update_id, u);
    if (u.client_id) clientMap.set(u.client_id, u);
  }

  const priorRoundId = Math.max(0, roundId - 1);
  const items: Array<{
    delta: WeightDelta;
    update_id: string;
    client_id: string;
    num_samples: number;
    reliability_score: number;
    raw_weight: number;
  }> = [];

  let totalRawWeight = 0;

  for (const wd of deltas) {
    const match = updateMap.get(wd.update_id) || clientMap.get(wd.client_id);
    const clientId = wd.client_id || (match ? match.client_id : '');
    const numSamples = match ? match.num_samples : 1;
    const reliability = computeReliability(clientId, priorRoundId);
    const rawWeight = numSamples * reliability;

    items.push({
      delta: wd,
      update_id: wd.update_id,
      client_id: clientId,
      num_samples: numSamples,
      reliability_score: reliability,
      raw_weight: rawWeight,
    });

    totalRawWeight += rawWeight;
  }

  // Fallback to sample weighting if total raw weight is 0
  const fallbackDenominator =
    totalRawWeight > 0
      ? totalRawWeight
      : items.reduce((sum, item) => sum + item.num_samples, 0);

  const breakdown: ClientWeightBreakdown[] = [];

  for (const item of items) {
    const combinedWeight = item.raw_weight;
    const finalWeight =
      fallbackDenominator > 0
        ? (totalRawWeight > 0 ? combinedWeight : item.num_samples) / fallbackDenominator
        : 1 / items.length;

    breakdown.push({
      client_id: item.client_id,
      update_id: item.update_id,
      num_samples: item.num_samples,
      reliability_score: item.reliability_score,
      combined_weight: combinedWeight,
      final_weight: finalWeight,
    });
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

  for (let idx = 0; idx < items.length; idx++) {
    const finalWeight = breakdown[idx].final_weight;
    const d = items[idx].delta.delta;

    for (let r = 0; r < w1Rows; r++) {
      for (let c = 0; c < w1Cols; c++) {
        aggW1[r][c] += finalWeight * d.W1[r][c];
      }
    }

    for (let i = 0; i < b1Len; i++) {
      aggB1[i] += finalWeight * d.b1[i];
    }

    for (let r = 0; r < w2Rows; r++) {
      for (let c = 0; c < w2Cols; c++) {
        aggW2[r][c] += finalWeight * d.W2[r][c];
      }
    }

    for (let i = 0; i < b2Len; i++) {
      aggB2[i] += finalWeight * d.b2[i];
    }
  }

  return {
    aggregatedDelta: {
      W1: aggW1,
      b1: aggB1,
      W2: aggW2,
      b2: aggB2,
    },
    breakdown,
  };
}

/**
 * Simulates async arrival of updates by returning only client updates that arrived
 * within cutoffMinutes of the round's start time.
 *
 * @param roundId FL round number
 * @param cutoffMinutes Cutoff duration in minutes from earliest update in round
 * @param filePath Optional dataset file path
 * @returns Filtered array of ClientUpdate objects
 */
export function simulateAsyncArrival(
  roundId: number,
  cutoffMinutes: number,
  filePath?: string
): ClientUpdate[] {
  const allUpdates = loadClientUpdatesCsv(filePath);
  const roundUpdates = allUpdates.filter(
    (u) => u.round_id === roundId && u.status === 'RECEIVED'
  );

  if (roundUpdates.length === 0) {
    return [];
  }

  const timestamps = roundUpdates
    .map((u) => (u.sent_at ? new Date(u.sent_at).getTime() : NaN))
    .filter((t) => !isNaN(t));

  if (timestamps.length === 0) {
    return roundUpdates;
  }

  const roundStartTime = Math.min(...timestamps);

  return roundUpdates.filter((u) => {
    if (!u.sent_at) return false;
    const sentTime = new Date(u.sent_at).getTime();
    const elapsedMinutes = (sentTime - roundStartTime) / (1000 * 60);
    return elapsedMinutes <= cutoffMinutes;
  });
}
