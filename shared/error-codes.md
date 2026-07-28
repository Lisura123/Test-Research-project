# System-Wide Error Codes Registry

## Overview
Standardized error codes shared across embedded firmware, edge AI inference, backend services, and dashboard alerts.

| Error Code | Category | Description | Recommended Action |
| :--- | :--- | :--- | :--- |
| `ERR_101_VOLT_OVERFLOW` | Hardware / IoT | Voltage reading exceeded safe operational threshold | Trigger emergency relay and alert backend |
| `ERR_102_VFA_ARTIFACT_HIGH` | Hardware / Signal | Volatile signal artifact noise exceeds filter capacity | Flag telemetry as unverified; recalibrate filter |
| `ERR_201_EDGE_MODEL_FAIL` | Edge AI | Micro-inference execution error on microcontroller | Fallback to default heuristic safety rules |
| `ERR_301_MQTT_CONN_LOST` | Communication | MQTT broker link lost | Buffer data to local SD card buffer |
| `ERR_302_FL_DRIFT_DETECTED` | Backend FL | Concept drift detected across participating nodes | Initiate emergency global model retraining round |
| `ERR_401_DASHBOARD_3D_FAIL` | Dashboard | WebGL context loss or 3D mesh rendering failure | Fallback to 2D fallback telemetry view |
