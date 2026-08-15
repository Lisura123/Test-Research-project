import { InfluxDB, WriteApi, QueryApi } from '@influxdata/influxdb-client';
import dotenv from 'dotenv';

dotenv.config();

export interface InfluxConfig {
  url: string;
  token: string;
  org: string;
  bucket: string;
}

let influxClient: InfluxDB | null = null;
let writeApiInstance: WriteApi | null = null;

/**
 * Helper to retrieve InfluxDB configuration from environment variables with fallbacks.
 */
export function getInfluxConfig(): InfluxConfig {
  return {
    url: process.env.INFLUX_URL || 'http://localhost:8086',
    token: process.env.INFLUX_TOKEN || 'my-super-secret-admin-token',
    org: process.env.INFLUX_ORG || 'solar-org',
    bucket: process.env.INFLUX_BUCKET || 'solar-iot',
  };
}

/**
 * Get or initialize the singleton InfluxDB client instance.
 */
export function getInfluxClient(): InfluxDB {
  if (!influxClient) {
    const config = getInfluxConfig();
    influxClient = new InfluxDB({
      url: config.url,
      token: config.token,
    });
  }
  return influxClient;
}

/**
 * Get or initialize the singleton InfluxDB WriteApi instance.
 */
export function getWriteApi(): WriteApi {
  if (!writeApiInstance) {
    const client = getInfluxClient();
    const config = getInfluxConfig();
    writeApiInstance = client.getWriteApi(config.org, config.bucket, 'ms', {
      batchSize: 10,
      flushInterval: 5000,
      maxRetries: 3,
    });
  }
  return writeApiInstance;
}

/**
 * Get a QueryApi instance for executing Flux queries.
 */
export function getQueryApi(): QueryApi {
  const client = getInfluxClient();
  const config = getInfluxConfig();
  return client.getQueryApi(config.org);
}

/**
 * Health check function to verify database connection on startup.
 */
export async function checkInfluxConnection(): Promise<{ healthy: boolean; details?: string }> {
  const config = getInfluxConfig();
  try {
    const healthUrl = `${config.url.replace(/\/$/, '')}/health`;
    const response = await fetch(healthUrl, { method: 'GET' });
    if (response.ok) {
      const data = await response.json().catch(() => ({}));
      return { healthy: true, details: JSON.stringify(data) };
    } else {
      return {
        healthy: false,
        details: `InfluxDB health endpoint returned HTTP ${response.status}: ${response.statusText}`,
      };
    }
  } catch (error: any) {
    return {
      healthy: false,
      details: `Failed to connect to InfluxDB at ${config.url}: ${error.message || String(error)}`,
    };
  }
}

/**
 * Gracefully flush buffers and close the InfluxDB connection.
 */
export async function closeInfluxConnection(): Promise<void> {
  if (writeApiInstance) {
    try {
      await writeApiInstance.close();
    } catch (err) {
      console.error('[InfluxDB Connection] Error closing WriteApi:', err);
    }
    writeApiInstance = null;
  }
  influxClient = null;
}
