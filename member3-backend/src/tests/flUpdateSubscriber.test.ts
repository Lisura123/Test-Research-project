import { EventEmitter } from 'events';
import {
  startFlUpdateSubscriber,
  getBufferedUpdatesForRound,
  clearAllBuffers,
  validateFLUpdatePayload,
  processIncomingFLMessage,
  TOPIC_PATTERN,
} from '../mqtt/flUpdateSubscriber';

describe('MQTT FL Update Subscriber Unit Tests', () => {
  let mockMqttClient: any;

  beforeEach(() => {
    clearAllBuffers();
    const emitter = new EventEmitter();
    mockMqttClient = Object.assign(emitter, {
      subscribe: jest.fn((topic, cb) => {
        if (cb) cb(null);
      }),
      end: jest.fn(),
    });
  });

  it('should subscribe to solar/+/fl-updates pattern and buffer incoming MQTT payloads per round_id', () => {
    // 1. Start subscriber with mocked MQTT client
    startFlUpdateSubscriber(mockMqttClient);

    expect(mockMqttClient.subscribe).toHaveBeenCalledWith(
      TOPIC_PATTERN,
      expect.any(Function)
    );

    // 2. Define valid incoming MQTT payload matching dataset shape
    const samplePayload = {
      client_id: 'ESP32-SITE-A',
      round_id: 1,
      base_model_version: 'v1.0',
      num_samples: 374,
      local_epochs: 3,
      batch_size: 32,
      learning_rate: 0.05,
      local_loss_before: 2.042,
      local_loss_after: 1.027,
      local_accuracy_before: 0.1257,
      local_accuracy_after: 0.6631,
      delta: {
        W1: Array.from({ length: 8 }, () => new Array(16).fill(0.01)),
        b1: new Array(16).fill(0.01),
        W2: Array.from({ length: 16 }, () => new Array(5).fill(0.01)),
        b2: new Array(5).fill(0.01),
      },
      delta_int8: new Array(229).fill(5),
      int8_scale: 0.00282,
      payload_bytes: 297,
      train_time_ms: 1790,
      sent_at: '2026-09-10 06:28:00',
    };

    // 3. Emit message event on mocked MQTT client
    const topic = 'solar/ESP32-SITE-A/fl-updates';
    const messageBuffer = Buffer.from(JSON.stringify(samplePayload));

    mockMqttClient.emit('message', topic, messageBuffer);

    // 4. Retrieve buffered updates for round 1
    const buffered = getBufferedUpdatesForRound(1);

    expect(buffered.clientUpdates).toHaveLength(1);
    expect(buffered.weightDeltas).toHaveLength(1);

    const clientUpdate = buffered.clientUpdates[0];
    expect(clientUpdate.client_id).toBe('ESP32-SITE-A');
    expect(clientUpdate.round_id).toBe(1);
    expect(clientUpdate.base_model_version).toBe('v1.0');
    expect(clientUpdate.num_samples).toBe(374);
    expect(clientUpdate.local_loss_before).toBe(2.042);
    expect(clientUpdate.local_loss_after).toBe(1.027);

    const weightDelta = buffered.weightDeltas[0];
    expect(weightDelta.client_id).toBe('ESP32-SITE-A');
    expect(weightDelta.round_id).toBe(1);
    expect(weightDelta.delta.W1.length).toBe(8);
    expect(weightDelta.delta_int8).toHaveLength(229);
    expect(weightDelta.int8_scale).toBe(0.00282);
  });

  it('should reject malformed or incomplete MQTT payloads', () => {
    const consoleSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});

    // Missing required fields (e.g. no delta weights)
    const malformedPayload = {
      client_id: 'ESP32-SITE-B',
      round_id: 1,
      num_samples: 100,
    };

    expect(validateFLUpdatePayload(malformedPayload)).toBe(false);

    const result = processIncomingFLMessage(
      'solar/ESP32-SITE-B/fl-updates',
      Buffer.from(JSON.stringify(malformedPayload))
    );

    expect(result).toBe(false);

    // Buffer for round 1 should remain empty
    const buffered = getBufferedUpdatesForRound(1);
    expect(buffered.clientUpdates).toHaveLength(0);

    consoleSpy.mockRestore();
  });
});
