# Environment Variables Reference

## Overview
This file documents all system environment variables required for running the backend, edge AI scripts, and web dashboard.

## Backend Configuration (`member3-backend/.env`)
- `MQTT_BROKER_HOST`: Hostname or IP of Mosquitto/EMQX broker (Default: `localhost`)
- `MQTT_BROKER_PORT`: Broker port (Default: `1883`)
- `DATABASE_URL`: Connection string for PostgreSQL/TimescaleDB (Default: `postgresql://user:pass@localhost:5432/solariot`)
- `JWT_SECRET`: Secret key for API token signing

## Dashboard Configuration (`member4-dashboard/.env`)
- `NEXT_PUBLIC_API_BASE_URL`: Base URL for backend REST API
- `NEXT_PUBLIC_WS_STREAM_URL`: URL for real-time WebSocket stream
