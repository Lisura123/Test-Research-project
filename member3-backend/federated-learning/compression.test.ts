import { getWeightDeltasForRound } from './dataLoader';
import {
  compressForProtocol,
  dequantizeInt8,
  flattenModelDelta,
  quantizeInt8,
} from './compression';

describe('Model Compression & Quantization Unit Tests', () => {
  it('should flatten W1/b1/W2/b2 from a real dataset delta and reproduce dataset delta_int8 and int8_scale', () => {
    const round1Deltas = getWeightDeltasForRound(1);
    expect(round1Deltas.length).toBeGreaterThan(0);

    const sample = round1Deltas[0]; // R01-A
    const flatDelta = flattenModelDelta(sample.delta);

    expect(flatDelta).toHaveLength(229);

    const { quantized, scale } = quantizeInt8(flatDelta);

    // Assert scale matches dataset int8_scale within high precision
    expect(scale).toBeCloseTo(sample.int8_scale, 5);

    // Assert quantized values match dataset delta_int8
    expect(quantized).toHaveLength(sample.delta_int8.length);
    for (let i = 0; i < quantized.length; i++) {
      expect(quantized[i]).toBe(sample.delta_int8[i]);
    }
  });

  it('should dequantize quantized INT8 values back to float values within quantization error', () => {
    const round1Deltas = getWeightDeltasForRound(1);
    const sample = round1Deltas[0];
    const flatDelta = flattenModelDelta(sample.delta);

    const { quantized, scale } = quantizeInt8(flatDelta);
    const dequantized = dequantizeInt8(quantized, scale);

    expect(dequantized).toHaveLength(flatDelta.length);
    for (let i = 0; i < flatDelta.length; i++) {
      expect(dequantized[i]).toBeCloseTo(flatDelta[i], 2);
    }
  });

  it('should adapt compression aggressiveness by protocol and produce payload sizes: gsm < lora < wifi', () => {
    const round1Deltas = getWeightDeltasForRound(1);
    const sample = round1Deltas[0];
    const flatDelta = flattenModelDelta(sample.delta);

    const wifiResult = compressForProtocol(flatDelta, 'wifi');
    const loraResult = compressForProtocol(flatDelta, 'lora');
    const gsmResult = compressForProtocol(flatDelta, 'gsm');

    expect(wifiResult.nonzero_count).toBeGreaterThan(loraResult.nonzero_count);
    expect(loraResult.nonzero_count).toBeGreaterThan(gsmResult.nonzero_count);

    // Confirm payload_bytes for gsm < lora < wifi
    expect(gsmResult.payload_bytes).toBeLessThan(loraResult.payload_bytes);
    expect(loraResult.payload_bytes).toBeLessThan(wifiResult.payload_bytes);

    expect(gsmResult.compression_ratio).toBeGreaterThan(loraResult.compression_ratio);
    expect(loraResult.compression_ratio).toBeGreaterThan(wifiResult.compression_ratio);
  });
});
