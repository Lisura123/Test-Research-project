import { ModelWeightsDelta } from './types';

export interface QuantizationResult {
  quantized: number[];
  scale: number;
}

export interface ProtocolCompressionResult {
  protocol: 'wifi' | 'lora' | 'gsm';
  quantized: number[];
  scale: number;
  original_length: number;
  nonzero_count: number;
  payload_bytes: number;
  compression_ratio: number;
}

/**
 * Flattens W1, b1, W2, b2 from a ModelWeightsDelta object into a 1D array of numbers.
 */
export function flattenModelDelta(delta: ModelWeightsDelta): number[] {
  const flat: number[] = [];
  for (const row of delta.W1) {
    flat.push(...row);
  }
  flat.push(...delta.b1);
  for (const row of delta.W2) {
    flat.push(...row);
  }
  flat.push(...delta.b2);
  return flat;
}

/**
 * Standard symmetric INT8 quantization:
 * scale = max(abs(values)) / 127
 * quantized = round(value / scale) clamped to [-127, 127]
 */
export function quantizeInt8(flatDelta: number[]): QuantizationResult {
  if (flatDelta.length === 0) {
    return { quantized: [], scale: 1.0 };
  }

  let maxAbs = 0;
  for (let i = 0; i < flatDelta.length; i++) {
    const absVal = Math.abs(flatDelta[i]);
    if (absVal > maxAbs) {
      maxAbs = absVal;
    }
  }

  const scale = maxAbs > 0 ? maxAbs / 127 : 1.0;
  const quantized: number[] = new Array(flatDelta.length);

  for (let i = 0; i < flatDelta.length; i++) {
    let rounded = Math.round(flatDelta[i] / scale);
    if (rounded === 0 || Object.is(rounded, -0)) {
      rounded = 0;
    }
    quantized[i] = Math.max(-127, Math.min(127, rounded));
  }

  return { quantized, scale };
}

/**
 * Inverse operation of symmetric INT8 quantization:
 * dequantized = quantized * scale
 */
export function dequantizeInt8(quantized: number[], scale: number): number[] {
  const dequantized: number[] = new Array(quantized.length);
  for (let i = 0; i < quantized.length; i++) {
    dequantized[i] = quantized[i] * scale;
  }
  return dequantized;
}

/**
 * Adapts compression aggressiveness by transport layer protocol:
 * - "wifi": standard INT8 quantization (100% elements kept)
 * - "lora": magnitude-based top-k sparsification keeping top 50% of values by absolute magnitude before INT8
 * - "gsm": magnitude-based top-k sparsification keeping top 25% of values before INT8
 */
export function compressForProtocol(
  flatDelta: number[],
  protocol: 'wifi' | 'lora' | 'gsm'
): ProtocolCompressionResult {
  const n = flatDelta.length;

  let retentionRatio = 1.0;
  if (protocol === 'lora') {
    retentionRatio = 0.5;
  } else if (protocol === 'gsm') {
    retentionRatio = 0.25;
  }

  const k = Math.min(n, Math.max(1, Math.ceil(n * retentionRatio)));
  const sparsified = new Array(n).fill(0);

  if (protocol === 'wifi' || k >= n) {
    for (let i = 0; i < n; i++) {
      sparsified[i] = flatDelta[i];
    }
  } else {
    const items = flatDelta.map((val, idx) => ({
      val,
      absVal: Math.abs(val),
      idx,
    }));
    items.sort((a, b) => b.absVal - a.absVal);

    for (let i = 0; i < k; i++) {
      sparsified[items[i].idx] = items[i].val;
    }
  }

  const { quantized, scale } = quantizeInt8(sparsified);
  const nonzero_count = quantized.filter((v) => v !== 0).length;

  const raw_bytes = n * 4;
  const payload_bytes = protocol === 'wifi' ? n + 4 : nonzero_count + 4;
  const compression_ratio =
    raw_bytes > 0 ? Number((raw_bytes / payload_bytes).toFixed(2)) : 1.0;

  return {
    protocol,
    quantized,
    scale,
    original_length: n,
    nonzero_count,
    payload_bytes,
    compression_ratio,
  };
}
