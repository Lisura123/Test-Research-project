# Shared Telemetry JSON Schema

## Overview
This document defines the standardized JSON schema contract for all sensor telemetry payloads transmitted between IoT Nodes (Member 1), Edge AI (Member 2), Backend (Member 3), and Dashboard (Member 4).

## Telemetry Payload Schema

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "title": "SolarTelemetryPayload",
  "type": "object",
  "properties": {
    "device_id": { "type": "string" },
    "timestamp": { "type": "integer" },
    "metrics": {
      "type": "object",
      "properties": {
        "voltage_v": { "type": "number" },
        "current_a": { "type": "number" },
        "power_w": { "type": "number" },
        "dust_ug_m3": { "type": "number" },
        "temperature_c": { "type": "number" },
        "vfa_quality_score": { "type": "number" }
      },
      "required": ["voltage_v", "current_a", "power_w", "dust_ug_m3"]
    },
    "edge_inference": {
      "type": "object",
      "properties": {
        "fault_code": { "type": "integer" },
        "fault_name": { "type": "string" },
        "confidence": { "type": "number" },
        "relay_triggered": { "type": "boolean" }
      }
    }
  },
  "required": ["device_id", "timestamp", "metrics"]
}
```
