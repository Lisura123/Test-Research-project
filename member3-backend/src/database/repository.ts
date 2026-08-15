import { getWriteApi, getQueryApi, getInfluxConfig } from './connection';
import {
  PanelTelemetryPoint,
  FLModelUpdatePoint,
  MEASUREMENT_PANEL_TELEMETRY,
  MEASUREMENT_FL_MODEL_UPDATES,
  createPanelTelemetryPoint,
  createFLModelUpdatePoint,
} from './schema';

/**
 * Write a single panel telemetry point to InfluxDB.
 *
 * @param data PanelTelemetryPoint data structure containing tags and fields.
 */
export async function writeTelemetryPoint(data: PanelTelemetryPoint): Promise<void> {
  try {
    const point = createPanelTelemetryPoint(data);
    const writeApi = getWriteApi();
    writeApi.writePoint(point);
    await writeApi.flush();
  } catch (error: any) {
    console.error(`[InfluxDB Repository] Error writing panel telemetry point for device ${data.tags.deviceId}:`, error);
    throw new Error(`Failed to write telemetry point: ${error.message || String(error)}`);
  }
}

/**
 * Write a federated learning model update entry to InfluxDB.
 *
 * @param data FLModelUpdatePoint data structure containing tags and fields.
 */
export async function writeModelUpdate(data: FLModelUpdatePoint): Promise<void> {
  try {
    const point = createFLModelUpdatePoint(data);
    const writeApi = getWriteApi();
    writeApi.writePoint(point);
    await writeApi.flush();
  } catch (error: any) {
    console.error(`[InfluxDB Repository] Error writing FL model update point for site ${data.tags.siteId}:`, error);
    throw new Error(`Failed to write FL model update: ${error.message || String(error)}`);
  }
}

/**
 * Query panel telemetry entries for a given site ID and time range using Flux.
 *
 * @param siteId Site identifier filter.
 * @param timeRange Flux duration range (e.g. '-1h', '-24h', '-7d'). Defaults to '-1h'.
 * @returns Array of PanelTelemetryPoint objects.
 */
export async function queryTelemetryBySite(
  siteId: string,
  timeRange: string = '-1h'
): Promise<PanelTelemetryPoint[]> {
  const config = getInfluxConfig();
  const queryApi = getQueryApi();

  const fluxQuery = `
    from(bucket: "${config.bucket}")
      |> range(start: ${timeRange})
      |> filter(fn: (r) => r._measurement == "${MEASUREMENT_PANEL_TELEMETRY}")
      |> filter(fn: (r) => r.siteId == "${siteId}")
      |> pivot(rowKey: ["_time"], columnKey: ["_field"], valueColumn: "_value")
      |> sort(columns: ["_time"], desc: true)
  `;

  return new Promise((resolve, reject) => {
    const results: PanelTelemetryPoint[] = [];

    queryApi.queryRows(fluxQuery, {
      next(row, tableMetaData) {
        try {
          const o = tableMetaData.toObject(row);
          results.push({
            tags: {
              siteId: String(o.siteId || siteId),
              deviceId: String(o.deviceId || ''),
              protocol: (o.protocol as any) || 'mqtt',
            },
            fields: {
              voltage: Number(o.voltage ?? 0),
              current: Number(o.current ?? 0),
              temperature: Number(o.temperature ?? 0),
              irradiance: Number(o.irradiance ?? 0),
              dust: Number(o.dust ?? 0),
              surface_temp: Number(o.surface_temp ?? 0),
              health_grade: o.health_grade ?? 'N/A',
            },
            timestamp: new Date(o._time),
          });
        } catch (err) {
          console.warn('[InfluxDB Repository] Row parsing error in queryTelemetryBySite:', err);
        }
      },
      error(error) {
        console.error(`[InfluxDB Repository] Query error in queryTelemetryBySite (site ${siteId}):`, error);
        reject(new Error(`Failed to query telemetry by site: ${error.message || String(error)}`));
      },
      complete() {
        resolve(results);
      },
    });
  });
}

/**
 * Query the most recent FL model update entry for a given site ID using Flux.
 *
 * @param siteId Site identifier filter.
 * @returns Latest FLModelUpdatePoint object or null if none found.
 */
export async function queryLatestModelRound(siteId: string): Promise<FLModelUpdatePoint | null> {
  const config = getInfluxConfig();
  const queryApi = getQueryApi();

  const fluxQuery = `
    from(bucket: "${config.bucket}")
      |> range(start: -30d)
      |> filter(fn: (r) => r._measurement == "${MEASUREMENT_FL_MODEL_UPDATES}")
      |> filter(fn: (r) => r.siteId == "${siteId}")
      |> pivot(rowKey: ["_time"], columnKey: ["_field"], valueColumn: "_value")
      |> sort(columns: ["_time"], desc: true)
      |> limit(n: 1)
  `;

  return new Promise((resolve, reject) => {
    let latestUpdate: FLModelUpdatePoint | null = null;

    queryApi.queryRows(fluxQuery, {
      next(row, tableMetaData) {
        try {
          const o = tableMetaData.toObject(row);
          latestUpdate = {
            tags: {
              siteId: String(o.siteId || siteId),
              roundId: String(o.roundId || ''),
              modelVersion: String(o.modelVersion || ''),
            },
            fields: {
              gradient_size_bytes: Number(o.gradient_size_bytes ?? 0),
              staleness: Number(o.staleness ?? 0),
              aggregation_weight: Number(o.aggregation_weight ?? 0),
            },
            timestamp: new Date(o._time),
          };
        } catch (err) {
          console.warn('[InfluxDB Repository] Row parsing error in queryLatestModelRound:', err);
        }
      },
      error(error) {
        console.error(`[InfluxDB Repository] Query error in queryLatestModelRound (site ${siteId}):`, error);
        reject(new Error(`Failed to query latest model round: ${error.message || String(error)}`));
      },
      complete() {
        resolve(latestUpdate);
      },
    });
  });
}
