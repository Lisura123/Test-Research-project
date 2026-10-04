import {
  getInfluxConfig,
  checkInfluxConnection,
  getInfluxClient,
  getWriteApi,
  getQueryApi,
} from '../database/connection';
import {
  writeTelemetryPoint,
  writeModelUpdate,
  queryTelemetryBySite,
  queryLatestModelRound,
} from '../database/repository';
import { PanelTelemetryPoint, FLModelUpdatePoint } from '../database/schema';

describe('InfluxDB Database Connection & Repository Tests', () => {
  it('should load default configuration from environment or defaults', () => {
    const config = getInfluxConfig();
    expect(config.url).toBeDefined();
    expect(config.token).toBeDefined();
    expect(config.org).toBeDefined();
    expect(config.bucket).toBeDefined();
  });

  it('should initialize InfluxDB client, WriteApi, and QueryApi instances', () => {
    const client = getInfluxClient();
    expect(client).toBeDefined();

    const writeApi = getWriteApi();
    expect(writeApi).toBeDefined();

    const queryApi = getQueryApi();
    expect(queryApi).toBeDefined();
  });

  it('should run checkInfluxConnection without throwing exceptions', async () => {
    const result = await checkInfluxConnection();
    expect(result).toHaveProperty('healthy');
    expect(typeof result.healthy).toBe('boolean');
    expect(result).toHaveProperty('details');
  }, 15000);

  it('should expose repository function interface types', () => {
    expect(typeof writeTelemetryPoint).toBe('function');
    expect(typeof writeModelUpdate).toBe('function');
    expect(typeof queryTelemetryBySite).toBe('function');
    expect(typeof queryLatestModelRound).toBe('function');
  });
});
