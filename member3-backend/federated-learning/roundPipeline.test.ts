import * as connection from '../src/database/connection';
import { runFederatedRound } from './roundPipeline';

// Mock database connection so writeGlobalRound flushes writePoint without requiring live DB server
jest.mock('../src/database/connection');

describe('Federated Learning Round Pipeline Unit Tests', () => {
  let mockWriteApi: {
    writePoint: jest.Mock;
    flush: jest.Mock;
  };

  beforeEach(() => {
    jest.clearAllMocks();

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

  it('should run round 1 pipeline and return a valid result object with updated_model, participation_log, and warnings', async () => {
    const result = await runFederatedRound(1);

    // 1. Assert top-level three-part dashboard output structure
    expect(result).toHaveProperty('updated_model');
    expect(result).toHaveProperty('participation_log');
    expect(result).toHaveProperty('warnings');

    // 2. Assert updated_model has valid weight matrix shapes
    expect(result.updated_model.W1.length).toBe(8);
    expect(result.updated_model.W1[0].length).toBe(16);
    expect(result.updated_model.b1.length).toBe(16);
    expect(result.updated_model.W2.length).toBe(16);
    expect(result.updated_model.W2[0].length).toBe(5);
    expect(result.updated_model.b2.length).toBe(5);

    // 3. Assert participation_log contains entries for all 6 registered sites
    expect(result.participation_log).toHaveLength(6);

    for (const entry of result.participation_log) {
      expect(entry).toHaveProperty('client_id');
      expect(entry).toHaveProperty('protocol');
      expect(entry).toHaveProperty('reliability_score');
      expect(entry).toHaveProperty('final_weight');
      expect(entry).toHaveProperty('status');

      expect(typeof entry.client_id).toBe('string');
      expect(['wifi', 'lora', 'gsm']).toContain(entry.protocol);
      expect(entry.reliability_score).toBeGreaterThanOrEqual(0.0);
      expect(entry.reliability_score).toBeLessThanOrEqual(1.0);
      expect(entry.final_weight).toBeGreaterThanOrEqual(0.0);
      expect(entry.final_weight).toBeLessThanOrEqual(1.0);
      expect(typeof entry.status).toBe('string');
    }

    // Assert final_weight sum in participation_log equals 1.0
    const totalWeight = result.participation_log.reduce(
      (sum, e) => sum + e.final_weight,
      0
    );
    expect(totalWeight).toBeCloseTo(1.0, 5);

    // 4. Assert warnings is an array
    expect(Array.isArray(result.warnings)).toBe(true);

    // 5. Assert writeGlobalRound was called to persist point to InfluxDB
    expect(mockWriteApi.writePoint).toHaveBeenCalledTimes(1);
    expect(mockWriteApi.flush).toHaveBeenCalledTimes(1);
  });
});
