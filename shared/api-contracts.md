# REST & WebSocket API Contracts

## Overview
This document outlines the API contracts and communication endpoints between the Backend service and external consumers (Dashboard and IoT nodes).

## Key REST Endpoints

### 1. Fetch Latest Telemetry
- **Endpoint**: `GET /api/v1/telemetry/latest`
- **Query Params**: `device_id` (string)
- **Response**: `200 OK` with JSON object matching `shared/json-schema.md`.

### 2. Submit Model Gradients (Federated Learning)
- **Endpoint**: `POST /api/v1/fl/gradients`
- **Headers**: `Authorization: Bearer <token>`
- **Body**: Compressed gradient binary / JSON payload.

### 3. Real-Time Telemetry Stream
- **WebSocket Endpoint**: `ws://<server_host>/api/v1/stream/telemetry`
- **Protocol**: JSON telemetry packets pushed every 1 second.
