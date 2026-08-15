import * as connection from '../database/connection';
import {
  writeTelemetryPoint,
  writeModelUpdate,
  queryTelemetryBySite,
  queryLatestModelRound,
} from '../database/repository';
import { PanelTelemetryPoint, FLModelUpdatePoint } from '../database/schema';

// Mock connection module to avoid hitting real database in unit tests
jest.mock('../database/connection');

describe('Database Repository Unit Tests (Mocked InfluxDB)', () => {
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

  describe('writeTelemetryPoint()', () => {
    const sampleTelemetry: PanelTelemetryPoint = {
      tags: {
        siteId: 'site-solar-01',
        deviceId: 'panel-404',
        protocol: 'mqtt',
      },
      fields: {
        voltage: 230.5,
        current: 11.2,
        temperature: 29.8,
        irradiance: 920.0,
        dust: 0.5,
        surface_temp: 34.1,
        health_grade: 'A',
      },
      timestamp: new Date('2026-08-14T22:00:00Z'),
    };

    it('should successfully write a valid telemetry point and flush the buffer', async () => {
      await expect(writeTelemetryPoint(sampleTelemetry)).resolves.not.toThrow();
      expect(mockWriteApi.writePoint).toHaveBeenCalledTimes(1);
      expect(mockWriteApi.flush).toHaveBeenCalledTimes(1);
    });

    it('should reject and throw a descriptive error when write/flush fails (malformed point/network error)', async () => {
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
      mockWriteApi.flush.mockRejectedValueOnce(new Error('Write buffer error / connection refused'));

      await expect(writeTelemetryPoint(sampleTelemetry)).rejects.toThrow(
        'Failed to write telemetry point: Write buffer error / connection refused'
      );
      expect(mockWriteApi.writePoint).toHaveBeenCalledTimes(1);
      consoleSpy.mockRestore();
    });
  });

  describe('writeModelUpdate()', () => {
    const sampleModelUpdate: FLModelUpdatePoint = {
      tags: {
        siteId: 'site-solar-01',
        roundId: 'round-100',
        modelVersion: 'v1.5.0',
      },
      fields: {
        gradient_size_bytes: 4096,
        staleness: 0,
        aggregation_weight: 0.92,
      },
      timestamp: new Date('2026-08-14T22:00:00Z'),
    };

    it('should successfully write a valid FL model update point and flush', async () => {
      await expect(writeModelUpdate(sampleModelUpdate)).resolves.not.toThrow();
      expect(mockWriteApi.writePoint).toHaveBeenCalledTimes(1);
      expect(mockWriteApi.flush).toHaveBeenCalledTimes(1);
    });

    it('should reject and throw an error when model update writing fails', async () => {
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
      mockWriteApi.flush.mockRejectedValueOnce(new Error('Disk space full'));

      await expect(writeModelUpdate(sampleModelUpdate)).rejects.toThrow(
        'Failed to write FL model update: Disk space full'
      );
      consoleSpy.mockRestore();
    });
  });

  describe('queryTelemetryBySite()', () => {
    it('should return telemetry points in the expected data shape when query succeeds', async () => {
      const mockRawRow = {
        siteId: 'site-solar-01',
        deviceId: 'panel-404',
        protocol: 'mqtt',
        voltage: 230.5,
        current: 11.2,
        temperature: 29.8,
        irradiance: 920.0,
        dust: 0.5,
        surface_temp: 34.1,
        health_grade: 'A',
        _time: '2026-08-14T22:00:00.000Z',
      };

      mockQueryApi.queryRows.mockImplementation((_fluxQuery: string, consumer: any) => {
        consumer.next(mockRawRow, mockTableMetaData);
        consumer.complete();
      });

      const results = await queryTelemetryBySite('site-solar-01', '-1h');

      expect(results).toHaveLength(1);
      expect(results[0]).toEqual({
        tags: {
          siteId: 'site-solar-01',
          deviceId: 'panel-404',
          protocol: 'mqtt',
        },
        fields: {
          voltage: 230.5,
          current: 11.2,
          temperature: 29.8,
          irradiance: 920.0,
          dust: 0.5,
          surface_temp: 34.1,
          health_grade: 'A',
        },
        timestamp: new Date('2026-08-14T22:00:00.000Z'),
      });
    });

    it('should reject when query execution fails in InfluxDB engine', async () => {
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
      mockQueryApi.queryRows.mockImplementation((_fluxQuery: string, consumer: any) => {
        consumer.error(new Error('Flux parse error: unknown identifier'));
      });

      await expect(queryTelemetryBySite('site-solar-01')).rejects.toThrow(
        'Failed to query telemetry by site: Flux parse error: unknown identifier'
      );
      consoleSpy.mockRestore();
    });
  });

  describe('queryLatestModelRound()', () => {
    it('should return the latest model round in the expected data shape', async () => {
      const mockRawRow = {
        siteId: 'site-solar-01',
        roundId: 'round-100',
        modelVersion: 'v1.5.0',
        gradient_size_bytes: 4096,
        staleness: 0,
        aggregation_weight: 0.92,
        _time: '2026-08-14T22:00:00.000Z',
      };

      mockQueryApi.queryRows.mockImplementation((_fluxQuery: string, consumer: any) => {
        consumer.next(mockRawRow, mockTableMetaData);
        consumer.complete();
      });

      const result = await queryLatestModelRound('site-solar-01');

      expect(result).not.toBeNull();
      expect(result).toEqual({
        tags: {
          siteId: 'site-solar-01',
          roundId: 'round-100',
          modelVersion: 'v1.5.0',
        },
        fields: {
          gradient_size_bytes: 4096,
          staleness: 0,
          aggregation_weight: 0.92,
        },
        timestamp: new Date('2026-08-14T22:00:00.000Z'),
      });
    });

    it('should return null when no model update records match', async () => {
      mockQueryApi.queryRows.mockImplementation((_fluxQuery: string, consumer: any) => {
        consumer.complete();
      });

      const result = await queryLatestModelRound('non-existent-site');
      expect(result).toBeNull();
    });

    it('should reject when Flux query execution throws an error', async () => {
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
      mockQueryApi.queryRows.mockImplementation((_fluxQuery: string, consumer: any) => {
        consumer.error(new Error('Timeout querying InfluxDB'));
      });

      await expect(queryLatestModelRound('site-solar-01')).rejects.toThrow(
        'Failed to query latest model round: Timeout querying InfluxDB'
      );
      consoleSpy.mockRestore();
    });
  });
});
