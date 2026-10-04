import * as connection from '../src/database/connection';
import {
  getCurrentRoundId,
  isSchedulerActive,
  setCurrentRoundId,
  startRoundScheduler,
  stopRoundScheduler,
  triggerRoundNow,
} from './roundTrigger';

// Mock database connection so InfluxDB functions do not hit live database
jest.mock('../src/database/connection');

describe('Round Trigger Scheduler & Manual Trigger Unit Tests', () => {
  let mockWriteApi: {
    writePoint: jest.Mock;
    flush: jest.Mock;
  };

  beforeEach(() => {
    jest.clearAllMocks();
    stopRoundScheduler();
    setCurrentRoundId(1);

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

  afterEach(() => {
    stopRoundScheduler();
  });

  it('should execute triggerRoundNow(1) manually and return the three-part result object', async () => {
    const result = await triggerRoundNow(1);

    expect(result).toHaveProperty('updated_model');
    expect(result).toHaveProperty('participation_log');
    expect(result).toHaveProperty('warnings');

    expect(result.participation_log).toHaveLength(6);
    expect(mockWriteApi.writePoint).toHaveBeenCalledTimes(1);
  });

  it('should start and stop the periodic round scheduler', () => {
    expect(isSchedulerActive()).toBe(false);

    startRoundScheduler(60000, 1);
    expect(isSchedulerActive()).toBe(true);
    expect(getCurrentRoundId()).toBe(1);

    stopRoundScheduler();
    expect(isSchedulerActive()).toBe(false);
  });
});
