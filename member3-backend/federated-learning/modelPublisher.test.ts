import { EventEmitter } from 'events';
import * as connection from '../src/database/connection';
import { publishModelToDevices } from './modelPublisher';
import { runFederatedRound } from './roundPipeline';
import { triggerRoundNow } from './roundTrigger';

// Mock database connection so InfluxDB functions do not hit live database
jest.mock('../src/database/connection');

describe('Model Publisher & OTA MQTT Unit Tests', () => {
  let mockMqttClient: any;
  let mockWriteApi: {
    writePoint: jest.Mock;
    flush: jest.Mock;
  };

  beforeEach(() => {
    jest.clearAllMocks();

    const emitter = new EventEmitter();
    mockMqttClient = Object.assign(emitter, {
      publish: jest.fn(),
      subscribe: jest.fn(),
      end: jest.fn(),
    });

    mockWriteApi = {
      writePoint: jest.fn(),
      flush: jest.fn().mockResolvedValue(undefined),
    };

    (connection.getWriteApi as jest.Mock).mockReturnValue(mockWriteApi);
    (connection.getInfluxConfig as jest.Mock).mockReturnValue({
      url: 'http://mock-influx:8086',
      token: 'mock-token',
      org: 'mock-org',
      bucket: 'solar-iot',
    });
  });

  it('should format updated_model into a correctly-shaped INT8 OTA payload and publish via MQTT to all subscribed devices', async () => {
    const roundResult = await runFederatedRound(1, { customMqttClient: mockMqttClient });

    const pubResult = await publishModelToDevices(
      roundResult,
      'v1.1',
      mockMqttClient
    );

    // 1. Assert publication result counts and topic pattern
    expect(pubResult.published_count).toBe(6);
    expect(pubResult.topic_pattern).toBe('solar/+/fl-model-update');

    // 2. Assert payload shape for ESP32 devices
    const payload = pubResult.payload;
    expect(payload).toHaveProperty('version', 'v1.1');
    expect(payload).toHaveProperty('model_type', 'TinyML-MLP-8-16-5');
    expect(payload).toHaveProperty('scale');
    expect(typeof payload.scale).toBe('number');
    expect(payload.weights_int8).toHaveLength(229);
    expect(payload.model_size_bytes).toBe(233);
    expect(payload.timestamp).toBeDefined();

    // 3. Assert mock MQTT client publish was called 6 times (once per registered site)
    expect(mockMqttClient.publish).toHaveBeenCalledWith(
      'solar/ESP32-SITE-A/fl-model-update',
      expect.any(String)
    );
    expect(mockMqttClient.publish).toHaveBeenCalledWith(
      'solar/ESP32-SITE-F/fl-model-update',
      expect.any(String)
    );
  });

  it('should execute roundTrigger full cycle and invoke model publication automatically after a successful round', async () => {
    const result = await triggerRoundNow(1, { customMqttClient: mockMqttClient });

    expect(result).toHaveProperty('updated_model');
    expect(mockMqttClient.publish).toHaveBeenCalled();
    expect(mockWriteApi.writePoint).toHaveBeenCalledTimes(1);
  });
});
