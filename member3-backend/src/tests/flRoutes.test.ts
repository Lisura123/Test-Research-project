import request from 'supertest';
import { app } from '../index';
import * as connection from '../database/connection';
import { clearFlRoutesCache } from '../api/flRoutes';

// Mock database connection so writeGlobalRound / InfluxDB functions flush without live database
jest.mock('../database/connection');

describe('Express FL API Routes Integration Tests', () => {
  let mockWriteApi: {
    writePoint: jest.Mock;
    flush: jest.Mock;
  };
  let mockQueryApi: {
    queryRows: jest.Mock;
  };

  beforeEach(() => {
    jest.clearAllMocks();
    clearFlRoutesCache();

    mockWriteApi = {
      writePoint: jest.fn(),
      flush: jest.fn().mockResolvedValue(undefined),
    };

    mockQueryApi = {
      queryRows: jest.fn(),
    };

    (connection.getWriteApi as jest.Mock).mockReturnValue(mockWriteApi);
    (connection.getQueryApi as jest.Mock).mockReturnValue(mockQueryApi);
    (connection.getInfluxConfig as jest.Mock).mockReturnValue({
      url: 'http://mock-influx:8086',
      token: 'mock-token',
      org: 'mock-org',
      bucket: 'solar-iot',
    });
  });

  it('GET /api/fl/rounds/1/result should return 200 with three expected top-level keys: updated_model, participation_log, and warnings', async () => {
    const res = await request(app).get('/api/fl/rounds/1/result');

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('updated_model');
    expect(res.body).toHaveProperty('participation_log');
    expect(res.body).toHaveProperty('warnings');

    expect(res.body.updated_model).toHaveProperty('W1');
    expect(res.body.updated_model).toHaveProperty('b1');
    expect(res.body.updated_model).toHaveProperty('W2');
    expect(res.body.updated_model).toHaveProperty('b2');

    expect(Array.isArray(res.body.participation_log)).toBe(true);
    expect(res.body.participation_log).toHaveLength(6);

    expect(Array.isArray(res.body.warnings)).toBe(true);
  });

  it('GET /api/fl/rounds/1/buffered should return 200 with clientUpdates and weightDeltas properties', async () => {
    const res = await request(app).get('/api/fl/rounds/1/buffered');

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('clientUpdates');
    expect(res.body).toHaveProperty('weightDeltas');
    expect(Array.isArray(res.body.clientUpdates)).toBe(true);
    expect(Array.isArray(res.body.weightDeltas)).toBe(true);
  });

  it('GET /api/fl/rounds/history should return 200 with array of historical global model rounds', async () => {
    mockQueryApi.queryRows.mockImplementation((_fluxQuery: string, consumer: any) => {
      consumer.next(
        {
          round_id: '1',
          global_model_version: 'v1.1',
          aggregation: 'FedAvg',
          clients_selected: 6,
          clients_received: 4,
          total_samples: 1786,
          global_val_loss: 1.4791,
          global_val_accuracy: 0.3,
          mean_update_l2_norm: 1.50198,
          model_size_int8_bytes: 229,
          _time: '2026-09-10T11:00:00.000Z',
        },
        { toObject: (row: any) => row }
      );
      consumer.complete();
    });

    const res = await request(app).get('/api/fl/rounds/history?limit=10');

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].round_id).toBe(1);
    expect(res.body[0].global_model_version).toBe('v1.1');
  });

  it('GET /api/fl/rounds/invalid/result should return 400 error for malformed roundId', async () => {
    const res = await request(app).get('/api/fl/rounds/invalid/result');

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('error');
    expect(res.body.error).toContain('Invalid or missing roundId');
  });

  it('POST /api/fl/rounds/1/run should manually trigger an FL round and return the three-part result object', async () => {
    const res = await request(app).post('/api/fl/rounds/1/run').send({});

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('updated_model');
    expect(res.body).toHaveProperty('participation_log');
    expect(res.body).toHaveProperty('warnings');
    expect(res.body.participation_log).toHaveLength(6);
  });
});
