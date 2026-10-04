import { MqttClient } from 'mqtt';
import { writeGlobalRound } from '../src/database/repository';
import {
  CLIENT_REGISTRY,
  computeReliability,
  selectClientsForRound,
} from './clientRegistry';
import {
  getWeightDeltasForRound,
  loadClientUpdatesCsv,
  loadGlobalModelsCsv,
} from './dataLoader';
import { AnomalousClientFlag, flagAnomalousClients } from './driftDetection';
import { applyDelta } from './fedAvg';
import { publishModelToDevices } from './modelPublisher';
import {
  aggregateReliabilityWeighted,
  simulateAsyncArrival,
} from './reliabilityWeightedAggregation';
import { GlobalModelRound, ModelWeightsDelta } from './types';

export interface ParticipationLogEntry {
  client_id: string;
  protocol: string;
  reliability_score: number;
  final_weight: number;
  status: string;
}

export interface FederatedRoundResult {
  updated_model: ModelWeightsDelta;
  participation_log: ParticipationLogEntry[];
  warnings: AnomalousClientFlag[];
}

export interface RunFederatedRoundOptions {
  cutoffMinutes?: number;
  minReliability?: number;
  baseWeights?: ModelWeightsDelta;
  filePath?: string;
  customMqttClient?: MqttClient;
}

/**
 * Executes a complete Federated Learning global round pipeline:
 * 1. Selects eligible clients based on reliability policy
 * 2. Filters updates by async arrival cutoff
 * 3. Performs reliability-weighted FedAvg aggregation
 * 4. Flags anomalous client updates via drift detection
 * 5. Persists FL round summary point to InfluxDB
 * 6. Returns Member 4 dashboard result object (updated_model, participation_log, warnings)
 *
 * @param roundId FL global round number
 * @param options Pipeline configuration options
 * @returns FederatedRoundResult containing three-part output for dashboard
 */
export async function runFederatedRound(
  roundId: number,
  options?: RunFederatedRoundOptions
): Promise<FederatedRoundResult> {
  const cutoffMinutes = options?.cutoffMinutes ?? 120;
  const minReliability = options?.minReliability ?? 0.5;

  // 1. Decide eligible clients for this round
  const eligibleClientIds = selectClientsForRound(roundId, minReliability);
  const eligibleSet = new Set(eligibleClientIds);

  // 2. Filter to updates that reported in by async arrival cutoff
  const arrivedUpdates = simulateAsyncArrival(roundId, cutoffMinutes, options?.filePath);
  const validUpdates = arrivedUpdates.filter((u) => eligibleSet.has(u.client_id));

  // Get corresponding weight deltas for received updates
  const allDeltas = getWeightDeltasForRound(roundId);
  const validUpdateIds = new Set(validUpdates.map((u) => u.update_id));
  const validDeltas = allDeltas.filter((d) => validUpdateIds.has(d.update_id));

  // 3. Aggregate deltas using reliability weighting
  const { aggregatedDelta, breakdown } = aggregateReliabilityWeighted(
    validDeltas,
    validUpdates,
    roundId
  );

  // Apply aggregated delta onto base weights
  const defaultBaseWeights: ModelWeightsDelta = {
    W1: Array.from({ length: 8 }, () => new Array(16).fill(0)),
    b1: new Array(16).fill(0),
    W2: Array.from({ length: 16 }, () => new Array(5).fill(0)),
    b2: new Array(5).fill(0),
  };

  const baseWeights = options?.baseWeights || defaultBaseWeights;
  const updated_model = applyDelta(baseWeights, aggregatedDelta);

  // 4. Get drift and magnitude anomaly warnings
  const warnings = flagAnomalousClients(roundId, 0.3, 1.8, options?.filePath);

  // 5. Persist FL round summary point to InfluxDB
  const globalModels = loadGlobalModelsCsv();
  const existingRound = globalModels.find((g) => g.round_id === roundId);

  const roundSummary: GlobalModelRound = {
    round_id: roundId,
    global_model_version: existingRound ? existingRound.global_model_version : `v1.${roundId}`,
    aggregation: 'FedAvg-ReliabilityWeighted',
    clients_selected: eligibleClientIds.length,
    clients_received: validUpdates.length,
    total_samples: validUpdates.reduce((sum, u) => sum + u.num_samples, 0),
    global_val_loss: existingRound ? existingRound.global_val_loss : 0.0,
    global_val_accuracy: existingRound ? existingRound.global_val_accuracy : 0.0,
    mean_update_l2_norm: existingRound ? existingRound.mean_update_l2_norm : null,
    published_at: existingRound ? existingRound.published_at : new Date().toISOString(),
    model_size_int8_bytes: existingRound ? existingRound.model_size_int8_bytes : 229,
  };

  await writeGlobalRound(roundSummary);

  // Publish updated global model OTA payload to MQTT topic solar/+/fl-model-update for ESP32 devices
  await publishModelToDevices(
    { updated_model, participation_log: [], warnings },
    roundSummary.global_model_version,
    options?.customMqttClient
  );

  // 6. Build participation log for Member 4's dashboard
  const breakdownMap = new Map(breakdown.map((b) => [b.client_id, b]));
  const allUpdatesRound = loadClientUpdatesCsv(options?.filePath).filter(
    (u) => u.round_id === roundId
  );
  const updateMap = new Map(allUpdatesRound.map((u) => [u.client_id, u]));

  const participation_log: ParticipationLogEntry[] = CLIENT_REGISTRY.map((reg) => {
    const clientId = reg.clientId;
    const protocol = reg.protocol;
    const update = updateMap.get(clientId);
    const breakdownEntry = breakdownMap.get(clientId);

    const isSelected = eligibleSet.has(clientId);
    let status = 'NOT_SELECTED';

    if (isSelected) {
      if (update) {
        if (update.status === 'DROPPED') {
          status = 'DROPPED';
        } else if (validUpdates.some((u) => u.client_id === clientId)) {
          status = 'RECEIVED';
        } else {
          status = 'LATE';
        }
      } else {
        status = 'NO_DATA';
      }
    }

    const reliability_score = breakdownEntry
      ? breakdownEntry.reliability_score
      : computeReliability(clientId, Math.max(0, roundId - 1));

    const final_weight = breakdownEntry ? breakdownEntry.final_weight : 0.0;

    return {
      client_id: clientId,
      protocol,
      reliability_score,
      final_weight,
      status,
    };
  });

  return {
    updated_model,
    participation_log,
    warnings,
  };
}
