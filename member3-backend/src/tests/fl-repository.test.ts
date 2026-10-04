import * as connection from '../database/connection';
import { writeGlobalRound, queryGlobalRoundHistory } from '../database/repository';
import { loadGlobalModelsCsv } from '../../federated-learning/dataLoader';

// Mock connection module to avoid hitting a real database in unit tests
jest.mock('../database/connection');

describe('FL Global Round History InfluxDB Repository Tests', () => {
  let mockWriteApi: {
    writePoint: jest.Mock;
    flush: jest.Mock;
  };
  let mockQueryApi: {
    queryRows: jest.Mock;
  };

  const mockTableMetaData = {
    toObject: (row: any) => row,
  };

  beforeEach(() => {
    jest.clearAllMocks();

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

  it('should write all global rounds from fl_global_models.csv and query them back correctly', async () => {
    // 1. Load all rounds using dataLoader
    const rounds = loadGlobalModelsCsv();
    expect(rounds.length).toBeGreaterThan(0);

    // 2. Write each round via writeGlobalRound()
    for (const round of rounds) {
      await expect(writeGlobalRound(round)).resolves.not.toThrow();
    }

    expect(mockWriteApi.writePoint).toHaveBeenCalledTimes(rounds.length);
    expect(mockWriteApi.flush).toHaveBeenCalledTimes(rounds.length);

    // 3. Mock queryRows to return the rounds
    mockQueryApi.queryRows.mockImplementation((_fluxQuery: string, consumer: any) => {
      for (const r of rounds) {
        consumer.next(
          {
            round_id: String(r.round_id),
            global_model_version: r.global_model_version,
            aggregation: r.aggregation,
            clients_selected: r.clients_selected,
            clients_received: r.clients_received,
            total_samples: r.total_samples,
            global_val_loss: r.global_val_loss,
            global_val_accuracy: r.global_val_accuracy,
            mean_update_l2_norm: r.mean_update_l2_norm ?? 0,
            model_size_int8_bytes: r.model_size_int8_bytes,
            _time: r.published_at,
          },
          mockTableMetaData
        );
      }
      consumer.complete();
    });

    // 4. Query global round history
    const history = await queryGlobalRoundHistory();

    // 5. Assert history matches written rounds
    expect(history).toHaveLength(rounds.length);

    for (let i = 0; i < rounds.length; i++) {
      expect(history[i].round_id).toBe(rounds[i].round_id);
      expect(history[i].global_model_version).toBe(rounds[i].global_model_version);
      expect(history[i].aggregation).toBe(rounds[i].aggregation);
      expect(history[i].global_val_loss).toBe(rounds[i].global_val_loss);
      expect(history[i].global_val_accuracy).toBe(rounds[i].global_val_accuracy);
      expect(history[i].total_samples).toBe(rounds[i].total_samples);
      expect(history[i].model_size_int8_bytes).toBe(rounds[i].model_size_int8_bytes);
    }
  });

  it('should reject when writing global round encounters an error', async () => {
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    mockWriteApi.flush.mockRejectedValueOnce(new Error('InfluxDB connection timed out'));

    const sampleRound = loadGlobalModelsCsv()[0];

    await expect(writeGlobalRound(sampleRound)).rejects.toThrow(
      'Failed to write global round: InfluxDB connection timed out'
    );

    consoleSpy.mockRestore();
  });
});
