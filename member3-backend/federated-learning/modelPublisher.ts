import mqtt, { MqttClient } from 'mqtt';
import { CLIENT_REGISTRY } from './clientRegistry';
import { flattenModelDelta, quantizeInt8 } from './compression';
import { FederatedRoundResult } from './roundPipeline';

export interface ESP32ModelUpdatePayload {
  version: string;
  model_type: string;
  scale: number;
  weights_int8: number[];
  model_size_bytes: number;
  timestamp: string;
}

export interface ModelPublishResult {
  published_count: number;
  topic_pattern: string;
  payload: ESP32ModelUpdatePayload;
}

/**
 * Formats updated global model weights into compact INT8 OTA payload and publishes
 * to MQTT topic "solar/+/fl-model-update" for all subscribed ESP32 devices.
 *
 * @param roundResult Result object from runFederatedRound()
 * @param version Optional target version string (e.g. "v1.1")
 * @param customMqttClient Optional custom/mocked MqttClient instance
 * @returns ModelPublishResult containing payload and publication details
 */
export async function publishModelToDevices(
  roundResult: FederatedRoundResult,
  version: string = 'v1.1',
  customMqttClient?: MqttClient
): Promise<ModelPublishResult> {
  const flatWeights = flattenModelDelta(roundResult.updated_model);
  const { quantized, scale } = quantizeInt8(flatWeights);

  const payload: ESP32ModelUpdatePayload = {
    version,
    model_type: 'TinyML-MLP-8-16-5',
    scale,
    weights_int8: quantized,
    model_size_bytes: quantized.length + 4,
    timestamp: new Date().toISOString(),
  };

  const payloadString = JSON.stringify(payload);
  const topicPattern = 'solar/+/fl-model-update';
  let publishedCount = 0;

  if (customMqttClient) {
    for (const client of CLIENT_REGISTRY) {
      const topic = `solar/${client.clientId}/fl-model-update`;
      customMqttClient.publish(topic, payloadString);
      publishedCount++;
    }
  } else {
    const brokerUrl = process.env.MQTT_BROKER_URL || 'mqtt://localhost:1883';
    const publisher = mqtt.connect(brokerUrl, {
      clientId: `member3-model-publisher-${Date.now()}`,
      clean: true,
    });

    await new Promise<void>((resolve) => {
      publisher.on('connect', () => {
        for (const client of CLIENT_REGISTRY) {
          const topic = `solar/${client.clientId}/fl-model-update`;
          publisher.publish(topic, payloadString);
          publishedCount++;
        }
        publisher.end();
        resolve();
      });

      publisher.on('error', (err) => {
        console.warn('[Model Publisher] MQTT publish error (operating in offline/test fallback):', err.message);
        publisher.end();
        resolve();
      });
    });
  }

  return {
    published_count: publishedCount,
    topic_pattern: topicPattern,
    payload,
  };
}
