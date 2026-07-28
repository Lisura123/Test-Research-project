# End-to-End Full Pipeline Integration Test Plan

## Overview
This document specifies the verification plan for testing the end-to-end data pipeline: from sensor data acquisition (Member 1), through Edge AI inference and relay actuation (Member 2), protocol-aware backend ingestion & FL (Member 3), to 3D Digital Twin visualization (Member 4).

## Test Stages

### Stage 1: Hardware-to-Edge AI Integration
- **Objective**: Verify raw sensor signal acquisition, VFA quality filtering, and Edge AI inference on microcontroller hardware.
- **Verification**: Simulate solar panel voltage drop (fault state) and verify that the relay switches within <50ms.

### Stage 2: Resilient Telemetry Transport & Ingestion
- **Objective**: Test dynamic protocol switching and offline SD buffering when network connection drops.
- **Verification**: Disconnect network link for 5 minutes, ensure telemetry is written to SD card, reconnect link, and confirm zero packet loss at backend.

### Stage 3: Federated Learning Round Execution
- **Objective**: Verify client scoring, compressed gradient submission, and global model aggregation.
- **Verification**: Simulate 3 edge nodes, trigger an FL round, and confirm global model weights update correctly.

### Stage 4: Digital Twin & SHAP Explainability Visualization
- **Objective**: Verify real-time 3D model updating and SHAP explainability chart rendering.
- **Verification**: Confirm WebSocket message updates 3D thermal overlay and SHAP waterfall chart matches edge fault output.
