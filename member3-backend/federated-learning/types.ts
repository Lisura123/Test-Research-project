/**
 * Federated Learning Dataset Interfaces (Member 3 Backend)
 */

export interface ClientUpdate {
  update_id: string;
  round_id: number;
  client_id: string;
  base_model_version: string;
  status: string;
  num_samples: number;
  local_epochs?: number | null;
  batch_size?: number | null;
  learning_rate?: number | null;
  local_loss_before?: number | null;
  local_loss_after?: number | null;
  local_accuracy_before?: number | null;
  local_accuracy_after?: number | null;
  delta_l2_norm?: number | null;
  delta_int8_scale?: number | null;
  payload_bytes?: number | null;
  train_time_ms?: number | null;
  class_counts?: Record<string, number> | null;
  sent_at?: string | null;
}

export interface ModelWeightsDelta {
  W1: number[][];
  b1: number[];
  W2: number[][];
  b2: number[];
}

export interface WeightDelta {
  update_id: string;
  round_id: number;
  client_id: string;
  base_model_version: string;
  delta: ModelWeightsDelta;
  delta_int8: number[];
  int8_scale: number;
}

export interface GlobalModelRound {
  round_id: number;
  global_model_version: string;
  aggregation: string;
  clients_selected: number;
  clients_received: number;
  total_samples: number;
  global_val_loss: number;
  global_val_accuracy: number;
  mean_update_l2_norm?: number | null;
  published_at: string;
  model_size_int8_bytes: number;
}
