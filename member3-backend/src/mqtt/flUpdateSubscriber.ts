import * as dotenv from 'dotenv';
import mqtt, { MqttClient } from 'mqtt';
import { ClientUpdate, WeightDelta } from '../../federated-learning/types';

dotenv.config();

export interface BufferedRoundData {
  clientUpdates: ClientUpdate[];
  weightDeltas: WeightDelta[];
}

export const TOPIC_PATTERN = 'solar/+/fl-updates';

const roundBuffer = new Map<number, BufferedRoundData>();
let activeMqttClient: MqttClient | null = null;

/**
 * Validates an incoming MQTT FL update payload.
 *
 * @param payload Parsed JSON payload object
 * @returns boolean indicating whether the payload is valid
 */
export function validateFLUpdatePayload(payload: any): boolean {
  if (!payload || typeof payload !== 'object') {
    console.warn('[MQTT FL Subscriber] Validation failed: payload is not an object.');
    return false;
  }

  if (typeof payload.client_id !== 'string' || !payload.client_id.trim()) {
    console.warn('[MQTT FL Subscriber] Validation failed: missing or invalid client_id.');
    return false;
  }

  if (typeof payload.round_id !== 'number' || payload.round_id <= 0) {
    console.warn('[MQTT FL Subscriber] Validation failed: missing or invalid round_id.');
    return false;
  }

  if (typeof payload.base_model_version !== 'string') {
    console.warn('[MQTT FL Subscriber] Validation failed: missing base_model_version.');
    return false;
  }

  if (typeof payload.num_samples !== 'number' || payload.num_samples <= 0) {
    console.warn('[MQTT FL Subscriber] Validation failed: missing or invalid num_samples.');
    return false;
  }

  if (
    typeof payload.local_loss_before !== 'number' ||
    typeof payload.local_loss_after !== 'number' ||
    typeof payload.local_accuracy_before !== 'number' ||
    typeof payload.local_accuracy_after !== 'number'
  ) {
    console.warn('[MQTT FL Subscriber] Validation failed: missing or non-numeric loss/accuracy metrics.');
    return false;
  }

  if (
    !payload.delta ||
    typeof payload.delta !== 'object' ||
    !Array.isArray(payload.delta.W1) ||
    !Array.isArray(payload.delta.b1) ||
    !Array.isArray(payload.delta.W2) ||
    !Array.isArray(payload.delta.b2)
  ) {
    console.warn('[MQTT FL Subscriber] Validation failed: missing or malformed delta weights (W1, b1, W2, b2).');
    return false;
  }

  return true;
}

/**
 * Processes an incoming MQTT message, validates payload, and buffers ClientUpdate + WeightDelta.
 *
 * @param topic MQTT topic
 * @param messageBuffer Payload buffer or raw string
 * @returns boolean indicating success
 */
export function processIncomingFLMessage(topic: string, messageBuffer: Buffer | string): boolean {
  try {
    const rawString = typeof messageBuffer === 'string' ? messageBuffer : messageBuffer.toString('utf-8');
    const payload = JSON.parse(rawString);

    if (!validateFLUpdatePayload(payload)) {
      return false;
    }

    const roundId = Number(payload.round_id);
    const clientId = payload.client_id;
    const update_id =
      payload.update_id || `R${String(roundId).padStart(2, '0')}-${clientId.slice(-1)}`;

    const clientUpdate: ClientUpdate = {
      update_id,
      round_id: roundId,
      client_id: clientId,
      base_model_version: payload.base_model_version,
      status: payload.status || 'RECEIVED',
      num_samples: Number(payload.num_samples),
      local_epochs: payload.local_epochs ? Number(payload.local_epochs) : undefined,
      batch_size: payload.batch_size ? Number(payload.batch_size) : undefined,
      learning_rate: payload.learning_rate ? Number(payload.learning_rate) : undefined,
      local_loss_before: Number(payload.local_loss_before),
      local_loss_after: Number(payload.local_loss_after),
      local_accuracy_before: Number(payload.local_accuracy_before),
      local_accuracy_after: Number(payload.local_accuracy_after),
      delta_l2_norm: payload.delta_l2_norm !== undefined ? Number(payload.delta_l2_norm) : undefined,
      delta_int8_scale: payload.int8_scale !== undefined ? Number(payload.int8_scale) : undefined,
      payload_bytes: payload.payload_bytes ? Number(payload.payload_bytes) : undefined,
      train_time_ms: payload.train_time_ms ? Number(payload.train_time_ms) : undefined,
      class_counts: payload.class_counts || undefined,
      sent_at: payload.sent_at || new Date().toISOString(),
    };

    const weightDelta: WeightDelta = {
      update_id,
      round_id: roundId,
      client_id: clientId,
      base_model_version: payload.base_model_version,
      delta: payload.delta,
      delta_int8: Array.isArray(payload.delta_int8) ? payload.delta_int8 : [],
      int8_scale: payload.int8_scale !== undefined ? Number(payload.int8_scale) : 1.0,
    };

    if (!roundBuffer.has(roundId)) {
      roundBuffer.set(roundId, { clientUpdates: [], weightDeltas: [] });
    }

    const currentBuffer = roundBuffer.get(roundId)!;

    // Deduplicate updates by update_id / client_id in current buffer
    const existingIndex = currentBuffer.clientUpdates.findIndex((u) => u.client_id === clientId);
    if (existingIndex >= 0) {
      currentBuffer.clientUpdates[existingIndex] = clientUpdate;
      const deltaIndex = currentBuffer.weightDeltas.findIndex((d) => d.client_id === clientId);
      if (deltaIndex >= 0) {
        currentBuffer.weightDeltas[deltaIndex] = weightDelta;
      } else {
        currentBuffer.weightDeltas.push(weightDelta);
      }
    } else {
      currentBuffer.clientUpdates.push(clientUpdate);
      currentBuffer.weightDeltas.push(weightDelta);
    }

    return true;
  } catch (error: any) {
    console.error('[MQTT FL Subscriber] JSON parsing or processing error:', error);
    return false;
  }
}

/**
 * Returns buffered updates and weight deltas for a specific roundId.
 *
 * @param roundId FL round number
 * @returns BufferedRoundData object containing clientUpdates and weightDeltas
 */
export function getBufferedUpdatesForRound(roundId: number): BufferedRoundData {
  const buffered = roundBuffer.get(roundId);
  if (!buffered) {
    return { clientUpdates: [], weightDeltas: [] };
  }
  return {
    clientUpdates: [...buffered.clientUpdates],
    weightDeltas: [...buffered.weightDeltas],
  };
}

/**
 * Clears buffered updates for a specific roundId.
 */
export function clearBufferForRound(roundId: number): void {
  roundBuffer.delete(roundId);
}

/**
 * Clears all round buffers (useful for testing).
 */
export function clearAllBuffers(): void {
  roundBuffer.clear();
}

/**
 * Initializes and connects the MQTT client to subscribe to solar/+/fl-updates.
 *
 * @param customClient Optional custom or mocked MqttClient instance
 * @returns MqttClient instance
 */
export function startFlUpdateSubscriber(customClient?: MqttClient): MqttClient {
  if (customClient) {
    activeMqttClient = customClient;
  } else {
    const brokerUrl = process.env.MQTT_BROKER_URL || 'mqtt://localhost:1883';
    const clientId = process.env.MQTT_CLIENT_ID || 'member3-fl-subscriber';

    activeMqttClient = mqtt.connect(brokerUrl, {
      clientId: `${clientId}-${Date.now()}`,
      clean: true,
      reconnectPeriod: 5000,
    });
  }

  activeMqttClient.subscribe(TOPIC_PATTERN, (err) => {
    if (err) {
      console.error(`[MQTT FL Subscriber] Failed to subscribe to ${TOPIC_PATTERN}:`, err);
    } else {
      console.log(`[MQTT FL Subscriber] Subscribed to topic pattern: ${TOPIC_PATTERN}`);
    }
  });

  activeMqttClient.on('message', (topic, payloadBuffer) => {
    processIncomingFLMessage(topic, payloadBuffer);
  });

  return activeMqttClient;
}

/**
 * Stops active MQTT client connection.
 */
export function stopFlUpdateSubscriber(): void {
  if (activeMqttClient) {
    activeMqttClient.end();
    activeMqttClient = null;
  }
}
