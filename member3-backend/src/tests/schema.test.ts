import {
  createPanelTelemetryPoint,
  createFLModelUpdatePoint,
  MEASUREMENT_PANEL_TELEMETRY,
  MEASUREMENT_FL_MODEL_UPDATES,
  PanelTelemetryPoint,
  FLModelUpdatePoint,
} from '../database/schema';

describe('InfluxDB Schema Definitions', () => {
  it('should correctly build a panel_telemetry InfluxDB Point', () => {
    const telemetryData: PanelTelemetryPoint = {
      tags: {
        siteId: 'site-alpha',
        deviceId: 'panel-101',
        protocol: 'mqtt',
      },
      fields: {
        voltage: 240.5,
        current: 12.3,
        temperature: 35.2,
        irradiance: 850.0,
        dust: 2.1,
        surface_temp: 42.0,
        health_grade: 'A',
      },
    };

    const point = createPanelTelemetryPoint(telemetryData);
    expect(point).toBeDefined();

    const line = point.toLineProtocol();
    expect(line).toContain(MEASUREMENT_PANEL_TELEMETRY);
    expect(line).toContain('siteId=site-alpha');
    expect(line).toContain('deviceId=panel-101');
    expect(line).toContain('protocol=mqtt');
    expect(line).toContain('voltage=240.5');
    expect(line).toContain('current=12.3');
    expect(line).toContain('health_grade="A"');
  });

  it('should correctly build an fl_model_updates InfluxDB Point', () => {
    const updateData: FLModelUpdatePoint = {
      tags: {
        siteId: 'site-beta',
        roundId: 'round-042',
        modelVersion: 'v1.0.0',
      },
      fields: {
        gradient_size_bytes: 1048576,
        staleness: 1,
        aggregation_weight: 0.85,
      },
    };

    const point = createFLModelUpdatePoint(updateData);
    expect(point).toBeDefined();

    const line = point.toLineProtocol();
    expect(line).toContain(MEASUREMENT_FL_MODEL_UPDATES);
    expect(line).toContain('siteId=site-beta');
    expect(line).toContain('roundId=round-042');
    expect(line).toContain('modelVersion=v1.0.0');
    expect(line).toContain('gradient_size_bytes=1048576i');
    expect(line).toContain('staleness=1i');
    expect(line).toContain('aggregation_weight=0.85');
  });
});
