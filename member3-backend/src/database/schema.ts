import { Point } from '@influxdata/influxdb-client';

/**
 * ============================================================================
 * INFLUXDB SCHEMA DEFINITIONS & QUERY PERFORMANCE DESIGN
 * ============================================================================
 *
 * InfluxDB (TSM storage engine) segregates point data into Tags and Fields:
 *
 * --- TAGS (Indexed Metadata) ---
 * - Stored as string key-value pairs in an in-memory inverted index (TSI).
 * - Used for fast filtering (WHERE clauses) and grouping (GROUP BY / group() in Flux).
 * - CRITICAL: Tags MUST have low-to-moderate series cardinality. High-cardinality
 *   data (e.g. UUIDs per event, continuous floats, timestamps) stored as tags will
 *   cause series explosion, massive memory consumption, and slow write throughput.
 *
 * --- FIELDS (Unindexed Time-Series Payload) ---
 * - Stored as typed values (float, integer, string, boolean) on disk in columnar TSM files.
 * - Used for mathematical aggregation (mean, sum, min, max, stddev, percentile).
 * - Fields are NOT indexed, making them cheap to store continuously for high-frequency data.
 *
 * Below are the measurement schemas designed for Member 3 Protocol-Aware FL Backend.
 * ============================================================================
 */

// ============================================================================
// 1. PANEL TELEMETRY MEASUREMENT
// ============================================================================

/**
 * Supported communication protocols for IoT edge devices.
 */
export type CommunicationProtocol = 'mqtt' | 'coap' | 'http';

/**
 * Tags for the "panel_telemetry" measurement.
 *
 * Query Performance Rationale:
 * - siteId: Low cardinality string. Allows fast filtering and multi-tenant isolation per solar site.
 * - deviceId: Bounded cardinality (total physical edge nodes/panels). Enables per-device health monitoring.
 * - protocol: Extremely low cardinality (mqtt | coap | http). Crucial for protocol-aware adaptive FL analysis
 *   and comparing network performance across transport layers.
 */
export interface PanelTelemetryTags {
  /** Unique solar farm or site location identifier */
  siteId: string;
  /** Unique solar panel / edge device identifier */
  deviceId: string;
  /** Transport layer protocol used to transmit telemetry */
  protocol: CommunicationProtocol;
}

/**
 * Fields for the "panel_telemetry" measurement.
 *
 * Query Performance Rationale:
 * - All numeric metrics (voltage, current, temperature, irradiance, dust, surface_temp) are
 *   continuous values that vary constantly over time. Keeping them as unindexed fields prevents
 *   index cardinality explosion while allowing efficient Flux aggregation functions (mean, max).
 * - health_grade: Categorical or numeric health score evaluated dynamically per telemetry tick.
 */
export interface PanelTelemetryFields {
  /** Output voltage in Volts (V) */
  voltage: number;
  /** Output current in Amperes (A) */
  current: number;
  /** Ambient environmental temperature in degrees Celsius (°C) */
  temperature: number;
  /** Solar irradiance level in Watts per square meter (W/m²) */
  irradiance: number;
  /** Dust accumulation index or density measurement (mg/cm² or percentage) */
  dust: number;
  /** Solar panel surface temperature in degrees Celsius (°C) */
  surface_temp: number;
  /** Overall panel health grade (e.g. 'A', 'B', 'C', 'D', 'F' or numerical score 0-100) */
  health_grade: string | number;
}

/**
 * Complete Data Point for "panel_telemetry".
 */
export interface PanelTelemetryPoint {
  tags: PanelTelemetryTags;
  fields: PanelTelemetryFields;
  /** Optional timestamp. Defaults to server ingestion time if omitted. */
  timestamp?: Date | number;
}

export const MEASUREMENT_PANEL_TELEMETRY = 'panel_telemetry';


// ============================================================================
// 2. FEDERATED LEARNING MODEL UPDATES MEASUREMENT
// ============================================================================

/**
 * Tags for the "fl_model_updates" measurement.
 *
 * Query Performance Rationale:
 * - siteId: Site submitting the gradient update. Enables site-wise aggregation analysis.
 * - roundId: Specific FL global round (e.g. "round-42"). Enables fast grouping/filtering per training round.
 * - modelVersion: Semantic version string of the global model baseline (e.g. "v1.2.0"). Enables tracking
 *   model evolution and drift monitoring across versions.
 */
export interface FLModelUpdateTags {
  /** Site identifier associated with the client update */
  siteId: string;
  /** Federated learning round identifier (e.g., 'round-015') */
  roundId: string;
  /** Global model version baseline applied for this training step */
  modelVersion: string;
}

/**
 * Fields for the "fl_model_updates" measurement.
 *
 * Query Performance Rationale:
 * - gradient_size_bytes: Size of compressed/raw model delta payload in bytes. Used to monitor bandwidth utilization.
 * - staleness: Integer indicating delay in FL rounds between client model baseline and current global round.
 *   Used by adaptive aggregation algorithms (FedProx/FedAsync) to down-weight stale updates.
 * - aggregation_weight: Computed weight assigned during global aggregation (e.g., based on sample size or data quality).
 */
export interface FLModelUpdateFields {
  /** Payload size of the model gradient/weight update in bytes */
  gradient_size_bytes: number;
  /** Round staleness lag (0 = latest round, >0 = delayed update) */
  staleness: number;
  /** Relative weight of this client update during global aggregation */
  aggregation_weight: number;
}

/**
 * Complete Data Point for "fl_model_updates".
 */
export interface FLModelUpdatePoint {
  tags: FLModelUpdateTags;
  fields: FLModelUpdateFields;
  /** Optional timestamp. Defaults to server ingestion time if omitted. */
  timestamp?: Date | number;
}

export const MEASUREMENT_FL_MODEL_UPDATES = 'fl_model_updates';


// ============================================================================
// HELPER UTILITIES FOR INFLUXDB CLIENT WRITER
// ============================================================================

/**
 * Utility to convert a typed PanelTelemetryPoint into an InfluxDB Client Point instance.
 */
export function createPanelTelemetryPoint(data: PanelTelemetryPoint): Point {
  const point = new Point(MEASUREMENT_PANEL_TELEMETRY)
    .tag('siteId', data.tags.siteId)
    .tag('deviceId', data.tags.deviceId)
    .tag('protocol', data.tags.protocol)
    .floatField('voltage', data.fields.voltage)
    .floatField('current', data.fields.current)
    .floatField('temperature', data.fields.temperature)
    .floatField('irradiance', data.fields.irradiance)
    .floatField('dust', data.fields.dust)
    .floatField('surface_temp', data.fields.surface_temp);

  if (typeof data.fields.health_grade === 'number') {
    point.floatField('health_grade', data.fields.health_grade);
  } else {
    point.stringField('health_grade', data.fields.health_grade);
  }

  if (data.timestamp) {
    point.timestamp(data.timestamp);
  }

  return point;
}

/**
 * Utility to convert a typed FLModelUpdatePoint into an InfluxDB Client Point instance.
 */
export function createFLModelUpdatePoint(data: FLModelUpdatePoint): Point {
  const point = new Point(MEASUREMENT_FL_MODEL_UPDATES)
    .tag('siteId', data.tags.siteId)
    .tag('roundId', data.tags.roundId)
    .tag('modelVersion', data.tags.modelVersion)
    .intField('gradient_size_bytes', data.fields.gradient_size_bytes)
    .intField('staleness', data.fields.staleness)
    .floatField('aggregation_weight', data.fields.aggregation_weight);

  if (data.timestamp) {
    point.timestamp(data.timestamp);
  }

  return point;
}


// ============================================================================
// 3. FEDERATED LEARNING GLOBAL ROUND HISTORY MEASUREMENT
// ============================================================================

/**
 * Tags for the "fl_global_rounds" measurement.
 */
export interface FlGlobalRoundTags {
  /** FL global round number formatted as string */
  round_id: string;
  /** Global model version string (e.g. "v1.1") */
  global_model_version: string;
  /** Aggregation strategy used (e.g. "FedAvg", "init") */
  aggregation: string;
}

/**
 * Fields for the "fl_global_rounds" measurement.
 */
export interface FlGlobalRoundFields {
  /** Global validation loss on server-side validation dataset */
  global_val_loss: number;
  /** Global validation accuracy on server-side validation dataset */
  global_val_accuracy: number;
  /** Total training samples aggregated across all participating clients */
  total_samples: number;
  /** Average L2 norm of received weight deltas in this round */
  mean_update_l2_norm: number;
  /** INT8 quantized global model payload size in bytes */
  model_size_int8_bytes: number;
}

/**
 * Complete Data Point for "fl_global_rounds".
 */
export interface FlGlobalRoundPoint {
  tags: FlGlobalRoundTags;
  fields: FlGlobalRoundFields;
  /** Optional timestamp. Defaults to server ingestion time if omitted. */
  timestamp?: Date | number | string;
}

export const MEASUREMENT_FL_GLOBAL_ROUNDS = 'fl_global_rounds';

/**
 * Utility to convert a typed FlGlobalRoundPoint into an InfluxDB Client Point instance.
 */
export function createFlGlobalRoundPoint(data: FlGlobalRoundPoint): Point {
  const point = new Point(MEASUREMENT_FL_GLOBAL_ROUNDS)
    .tag('round_id', data.tags.round_id)
    .tag('global_model_version', data.tags.global_model_version)
    .tag('aggregation', data.tags.aggregation)
    .floatField('global_val_loss', data.fields.global_val_loss)
    .floatField('global_val_accuracy', data.fields.global_val_accuracy)
    .intField('total_samples', data.fields.total_samples)
    .floatField('mean_update_l2_norm', data.fields.mean_update_l2_norm)
    .intField('model_size_int8_bytes', data.fields.model_size_int8_bytes);

  if (data.timestamp) {
    point.timestamp(data.timestamp instanceof Date ? data.timestamp : new Date(data.timestamp));
  }

  return point;
}

