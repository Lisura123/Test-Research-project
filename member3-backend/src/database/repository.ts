import { getWriteApi, getQueryApi, getInfluxConfig } from './connection';
import {
  PanelTelemetryPoint,
  FLModelUpdatePoint,
  FlGlobalRoundPoint,
  MEASUREMENT_PANEL_TELEMETRY,
  MEASUREMENT_FL_MODEL_UPDATES,
  MEASUREMENT_FL_GLOBAL_ROUNDS,
  createPanelTelemetryPoint,
  createFLModelUpdatePoint,
  createFlGlobalRoundPoint,
} from './schema';
import { GlobalModelRound } from '../../federated-learning/types';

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
 * Write a global federated learning round history entry to InfluxDB.
 *
 * @param round GlobalModelRound object containing FL round metrics.
 */
export async function writeGlobalRound(round: GlobalModelRound): Promise<void> {
  try {
    const pointData: FlGlobalRoundPoint = {
      tags: {
        round_id: String(round.round_id),
        global_model_version: round.global_model_version,
        aggregation: round.aggregation,
      },
      fields: {
        global_val_loss: Number(round.global_val_loss),
        global_val_accuracy: Number(round.global_val_accuracy),
        total_samples: Number(round.total_samples),
        mean_update_l2_norm: Number(round.mean_update_l2_norm ?? 0),
        model_size_int8_bytes: Number(round.model_size_int8_bytes),
      },
      timestamp: round.published_at ? new Date(round.published_at) : undefined,
    };

    const point = createFlGlobalRoundPoint(pointData);
    const writeApi = getWriteApi();
    writeApi.writePoint(point);
    await writeApi.flush();
  } catch (error: any) {
    console.error(`[InfluxDB Repository] Error writing FL global round point for round ${round.round_id}:`, error);
    throw new Error(`Failed to write global round: ${error.message || String(error)}`);
  }
}

/**
 * Query recent FL global model rounds from InfluxDB, ordered by time descending.
 *
 * @param limit Maximum number of rounds to return. Defaults to 50.
 * @returns Array of GlobalModelRound objects.
 */
export async function queryGlobalRoundHistory(limit: number = 50): Promise<GlobalModelRound[]> {
  const config = getInfluxConfig();
  const queryApi = getQueryApi();

  const fluxQuery = `
    from(bucket: "${config.bucket}")
      |> range(start: -365d)
      |> filter(fn: (r) => r._measurement == "${MEASUREMENT_FL_GLOBAL_ROUNDS}")
      |> pivot(rowKey: ["_time"], columnKey: ["_field"], valueColumn: "_value")
      |> sort(columns: ["_time"], desc: true)
      |> limit(n: ${limit})
  `;

  return new Promise((resolve, reject) => {
    const results: GlobalModelRound[] = [];

    queryApi.queryRows(fluxQuery, {
      next(row, tableMetaData) {
        try {
          const o = tableMetaData.toObject(row);
          results.push({
            round_id: Number(o.round_id ?? 0),
            global_model_version: String(o.global_model_version || ''),
            aggregation: String(o.aggregation || ''),
            clients_selected: Number(o.clients_selected ?? 0),
            clients_received: Number(o.clients_received ?? 0),
            total_samples: Number(o.total_samples ?? 0),
            global_val_loss: Number(o.global_val_loss ?? 0),
            global_val_accuracy: Number(o.global_val_accuracy ?? 0),
            mean_update_l2_norm: o.mean_update_l2_norm !== undefined && o.mean_update_l2_norm !== null ? Number(o.mean_update_l2_norm) : null,
            published_at: String(o._time || o.published_at || ''),
            model_size_int8_bytes: Number(o.model_size_int8_bytes ?? 0),
          });
        } catch (err) {
          console.warn('[InfluxDB Repository] Row parsing error in queryGlobalRoundHistory:', err);
        }
      },
      error(error) {
        console.error('[InfluxDB Repository] Query error in queryGlobalRoundHistory:', error);
        reject(new Error(`Failed to query global round history: ${error.message || String(error)}`));
      },
      complete() {
        resolve(results);
      },
    });
  });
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

