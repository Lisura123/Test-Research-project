# SolarIoT-J26-IT-348: IoT-Enabled Solar Energy Monitoring and Optimization System

## Project Overview
SolarIoT-J26-IT-348 is an end-to-end, IoT-enabled solar energy monitoring and optimization platform designed to maximize solar power collection, perform real-time fault detection, enable resilient decentralized model updates, and provide explainable visual monitoring. The system combines multi-sensor telemetry acquisition on physical embedded microcontrollers, low-latency edge AI inference for fault isolation, a protocol-aware adaptive federated learning backend for privacy-preserving optimization, and a role-stratified digital twin web dashboard featuring SHAP model explainability.

## Team Member Component & Novelty Summary

| Member | Component | Novelty / Research Focus |
| :--- | :--- | :--- |
| **Member 1** | IoT Collection (`member1-iot-collection/`) | Adaptive Multi-Sensor Volatile/Fault Artifact (VFA) signal quality grading and multi-modal telemetry acquisition. |
| **Member 2** | Edge AI (`member2-edge-ai/`) | Microcontroller-based low-latency Physical AI fault inference, INT8 model quantization, and automated physical relay isolation. |
| **Member 3** | Backend & FL (`member3-backend/`) | Network-adaptive protocol selection (MQTT/CoAP/HTTP), offline SD card buffering, and compressed federated learning aggregation. |
| **Member 4** | Dashboard (`member4-dashboard/`) | Real-time 3D WebGL Digital Twin rendering, SHAP feature attribution explainability, and role-stratified UI views. |

## Tech Stack Summary per Component

- **Member 1 (IoT Collection)**: C/C++ (ESP-IDF / Arduino Framework), FreeRTOS, Kalman/Moving-Average Filtering algorithms, Hardware I2C/SPI Sensor Drivers.
- **Member 2 (Edge AI)**: Python (PyTorch/TensorFlow), TensorFlow Lite Micro / ESP-DL, INT8/FP16 Model Quantization, Hardware Relay Interlocks.
- **Member 3 (Backend & FL)**: Python (FastAPI/PyTorch FL), Node.js, MQTT Broker (EMQX/Mosquitto), PostgreSQL/TimescaleDB, Docker.
- **Member 4 (Dashboard)**: React / Next.js, TypeScript, Three.js / WebGL 3D, Tailwind CSS, Chart.js / Recharts, SHAP Visualization Tools.

## Instructions for Cloning and Setting Up the Repository

### Prerequisites
- Node.js (v18+) and npm
- Python (v3.9+) and `venv`
- Arduino IDE / PlatformIO for microcontroller flashing
- Git

### Cloning the Repository
```bash
git clone https://github.com/organization/SolarIoT-J26-IT-348.git
cd SolarIoT-J26-IT-348
```

### Component-Specific Setup Instructions

#### Member 1: IoT Collection (`member1-iot-collection/`)
```bash
cd member1-iot-collection/firmware
# Open firmware project in PlatformIO or Arduino IDE and compile/upload
```

#### Member 2: Edge AI (`member2-edge-ai/`)
```bash
cd member2-edge-ai
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
```

#### Member 3: Backend (`member3-backend/`)
```bash
cd member3-backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
```

#### Member 4: Dashboard (`member4-dashboard/`)
```bash
cd member4-dashboard
npm install
npm run dev
```

## Documentation Link
For full documentation including project proposals, system architecture diagrams, academic literature references, and presentation decks, please visit:
📁 [Project Documentation](docs/README.md)
