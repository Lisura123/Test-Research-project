import * as fs from 'fs';
import * as path from 'path';
import { parse } from 'csv-parse/sync';
import { ClientUpdate, GlobalModelRound, WeightDelta } from './types';

function resolveDatasetPath(filename: string): string {
  const candidates = [
    path.join(__dirname, 'data', filename),
    path.join(__dirname, '..', 'federated-learning', 'data', filename),
    path.resolve(process.cwd(), 'member3-backend', 'federated-learning', 'data', filename),
    path.resolve(process.cwd(), 'federated-learning', 'data', filename),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return path.join(__dirname, 'data', filename);
}

const DEFAULT_CLIENT_UPDATES_FILENAME = 'fl_client_updates.csv';
const DEFAULT_WEIGHT_DELTAS_FILENAME = 'fl_weight_updates.jsonl';
const DEFAULT_GLOBAL_MODELS_FILENAME = 'fl_global_models.csv';

/**
 * Parses fl_client_updates.csv into ClientUpdate[]
 */
export function loadClientUpdatesCsv(filePath?: string): ClientUpdate[] {
  const targetPath = filePath || resolveDatasetPath(DEFAULT_CLIENT_UPDATES_FILENAME);
  const fileContent = fs.readFileSync(targetPath, 'utf-8');
  const records = parse(fileContent, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
  }) as Record<string, string>[];

  return records.map((row: Record<string, string>): ClientUpdate => {
    const parseNum = (val: string | undefined): number | null => {
      if (val === undefined || val === null || val === '') return null;
      const n = Number(val);
      return isNaN(n) ? null : n;
    };

    let classCounts: Record<string, number> | null = null;
    if (row.class_counts && row.class_counts !== '') {
      try {
        classCounts = JSON.parse(row.class_counts);
      } catch {
        classCounts = null;
      }
    }

    return {
      update_id: row.update_id,
      round_id: Number(row.round_id),
      client_id: row.client_id,
      base_model_version: row.base_model_version,
      status: row.status,
      num_samples: Number(row.num_samples),
      local_epochs: parseNum(row.local_epochs),
      batch_size: parseNum(row.batch_size),
      learning_rate: parseNum(row.learning_rate),
      local_loss_before: parseNum(row.local_loss_before),
      local_loss_after: parseNum(row.local_loss_after),
      local_accuracy_before: parseNum(row.local_accuracy_before),
      local_accuracy_after: parseNum(row.local_accuracy_after),
      delta_l2_norm: parseNum(row.delta_l2_norm),
      delta_int8_scale: parseNum(row.delta_int8_scale),
      payload_bytes: parseNum(row.payload_bytes),
      train_time_ms: parseNum(row.train_time_ms),
      class_counts: classCounts,
      sent_at: row.sent_at && row.sent_at !== '' ? row.sent_at : null,
    };
  });
}

/**
 * Parses fl_weight_updates.jsonl line-by-line into WeightDelta[]
 */
export function loadWeightDeltasJsonl(filePath?: string): WeightDelta[] {
  const targetPath = filePath || resolveDatasetPath(DEFAULT_WEIGHT_DELTAS_FILENAME);
  const fileContent = fs.readFileSync(targetPath, 'utf-8');
  const lines = fileContent.split(/\r?\n/);
  const deltas: WeightDelta[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const parsed = JSON.parse(trimmed) as WeightDelta;
      deltas.push(parsed);
    } catch {
      // ignore invalid json line if any
    }
  }

  return deltas;
}

/**
 * Parses fl_global_models.csv into GlobalModelRound[]
 */
export function loadGlobalModelsCsv(filePath?: string): GlobalModelRound[] {
  const targetPath = filePath || resolveDatasetPath(DEFAULT_GLOBAL_MODELS_FILENAME);
  const fileContent = fs.readFileSync(targetPath, 'utf-8');
  const records = parse(fileContent, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
  }) as Record<string, string>[];

  return records.map((row: Record<string, string>): GlobalModelRound => {
    const meanNorm = row.mean_update_l2_norm && row.mean_update_l2_norm !== ''
      ? Number(row.mean_update_l2_norm)
      : null;

    return {
      round_id: Number(row.round_id),
      global_model_version: row.global_model_version,
      aggregation: row.aggregation,
      clients_selected: Number(row.clients_selected),
      clients_received: Number(row.clients_received),
      total_samples: Number(row.total_samples),
      global_val_loss: Number(row.global_val_loss),
      global_val_accuracy: Number(row.global_val_accuracy),
      mean_update_l2_norm: meanNorm !== null && !isNaN(meanNorm) ? meanNorm : null,
      published_at: row.published_at,
      model_size_int8_bytes: Number(row.model_size_int8_bytes),
    };
  });
}

/**
 * Returns all ClientUpdate records for a given round
 */
export function getUpdatesForRound(roundId: number, filePath?: string): ClientUpdate[] {
  const updates = loadClientUpdatesCsv(filePath);
  return updates.filter((u) => u.round_id === roundId);
}

/**
 * Returns all WeightDelta records for a given round
 */
export function getWeightDeltasForRound(roundId: number, filePath?: string): WeightDelta[] {
  const deltas = loadWeightDeltasJsonl(filePath);
  return deltas.filter((d) => d.round_id === roundId);
}
