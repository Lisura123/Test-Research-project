import { loadClientUpdatesCsv } from './dataLoader';

export interface AnomalousClientFlag {
  client_id: string;
  drift_score: number;
  magnitude_ratio: number;
  reason: string;
}

/**
 * Computes a client's class distribution drift score (0.0 to 1.0) using Total Variation Distance (TVD)
 * between the current round's class_counts and its historical average distribution across prior rounds.
 *
 * @param clientId Client identifier
 * @param roundId Current FL round number
 * @param filePath Optional dataset file path
 * @returns Drift score (higher = more unusual compared to client's normal pattern)
 */
export function computeClientDriftScore(
  clientId: string,
  roundId: number,
  filePath?: string
): number {
  if (roundId <= 1) {
    return 0.0;
  }

  const allUpdates = loadClientUpdatesCsv(filePath);
  const current = allUpdates.find(
    (u) => u.client_id === clientId && u.round_id === roundId && u.status === 'RECEIVED'
  );

  if (!current || !current.class_counts) {
    return 0.0;
  }

  const currentCounts = current.class_counts;
  const currentTotal = Object.values(currentCounts).reduce((sum, n) => sum + n, 0);
  if (currentTotal === 0) {
    return 0.0;
  }

  const distP: Record<string, number> = {};
  for (const [cls, count] of Object.entries(currentCounts)) {
    distP[cls] = count / currentTotal;
  }

  const priorUpdates = allUpdates.filter(
    (u) =>
      u.client_id === clientId &&
      u.round_id < roundId &&
      u.status === 'RECEIVED' &&
      u.class_counts != null
  );

  if (priorUpdates.length === 0) {
    return 0.0;
  }

  const histCounts: Record<string, number> = {};
  let histTotal = 0;

  for (const update of priorUpdates) {
    if (update.class_counts) {
      for (const [cls, count] of Object.entries(update.class_counts)) {
        histCounts[cls] = (histCounts[cls] || 0) + count;
        histTotal += count;
      }
    }
  }

  if (histTotal === 0) {
    return 0.0;
  }

  const distQ: Record<string, number> = {};
  for (const [cls, count] of Object.entries(histCounts)) {
    distQ[cls] = count / histTotal;
  }

  const allKeys = new Set([...Object.keys(distP), ...Object.keys(distQ)]);
  let tvdSum = 0;

  for (const cls of allKeys) {
    const probP = distP[cls] || 0;
    const probQ = distQ[cls] || 0;
    tvdSum += Math.abs(probP - probQ);
  }

  const tvd = tvdSum / 2;
  return Number(tvd.toFixed(4));
}

/**
 * Computes the ratio of a client's delta_l2_norm in current round vs its historical average delta_l2_norm.
 * E.g., a ratio of 2.0 means the update magnitude was twice as large as usual.
 *
 * @param clientId Client identifier
 * @param roundId Current FL round number
 * @param filePath Optional dataset file path
 * @returns Magnitude ratio (1.0 = normal baseline)
 */
export function computeUpdateMagnitudeDrift(
  clientId: string,
  roundId: number,
  filePath?: string
): number {
  if (roundId <= 1) {
    return 1.0;
  }

  const allUpdates = loadClientUpdatesCsv(filePath);
  const current = allUpdates.find(
    (u) => u.client_id === clientId && u.round_id === roundId && u.status === 'RECEIVED'
  );

  if (!current || current.delta_l2_norm == null) {
    return 1.0;
  }

  const priorUpdates = allUpdates.filter(
    (u) =>
      u.client_id === clientId &&
      u.round_id < roundId &&
      u.status === 'RECEIVED' &&
      u.delta_l2_norm != null
  );

  if (priorUpdates.length === 0) {
    return 1.0;
  }

  const sumNorms = priorUpdates.reduce((sum, u) => sum + (u.delta_l2_norm || 0), 0);
  const meanNorm = sumNorms / priorUpdates.length;

  if (meanNorm === 0) {
    return 1.0;
  }

  const ratio = current.delta_l2_norm / meanNorm;
  return Number(ratio.toFixed(4));
}

/**
 * Flags anomalous clients in a given round exceeding driftThreshold or magnitudeThreshold.
 *
 * @param roundId FL round number
 * @param driftThreshold Threshold for class distribution drift score (default 0.3)
 * @param magnitudeThreshold Threshold for update magnitude ratio (default 1.8)
 * @param filePath Optional dataset file path
 * @returns Array of AnomalousClientFlag objects
 */
export function flagAnomalousClients(
  roundId: number,
  driftThreshold: number = 0.3,
  magnitudeThreshold: number = 1.8,
  filePath?: string
): AnomalousClientFlag[] {
  const allUpdates = loadClientUpdatesCsv(filePath);
  const roundUpdates = allUpdates.filter(
    (u) => u.round_id === roundId && u.status === 'RECEIVED'
  );

  const flags: AnomalousClientFlag[] = [];

  for (const update of roundUpdates) {
    const drift_score = computeClientDriftScore(update.client_id, roundId, filePath);
    const magnitude_ratio = computeUpdateMagnitudeDrift(update.client_id, roundId, filePath);

    const isDriftHigh = drift_score > driftThreshold;
    const isMagHigh = magnitude_ratio > magnitudeThreshold;

    if (isDriftHigh || isMagHigh) {
      let reason = '';
      if (isDriftHigh && isMagHigh) {
        reason = `Class distribution shifted significantly (score: ${drift_score.toFixed(
          2
        )}) and update magnitude ${magnitude_ratio.toFixed(1)}x higher than usual`;
      } else if (isDriftHigh) {
        reason = `Class distribution shifted significantly from historical pattern (score: ${drift_score.toFixed(
          2
        )})`;
      } else {
        reason = `Update magnitude ${magnitude_ratio.toFixed(
          1
        )}x higher than usual (ratio: ${magnitude_ratio.toFixed(2)})`;
      }

      flags.push({
        client_id: update.client_id,
        drift_score,
        magnitude_ratio,
        reason,
      });
    }
  }

  return flags;
}
