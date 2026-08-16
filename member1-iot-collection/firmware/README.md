# IoT Firmware Sub-system

1. **Folder Purpose**: Root directory for embedded micro-code, sensor drivers, signal processing filters, dynamic fusion, and fuzzy health grading engines.
2. **Team Member Ownership**: Owned by Member 1 (Adaptive Multi-Sensor VFA Grading & Data Acquisition).
3. **Subdirectories**:
   - `sensors/`: Hardware driver modules for INA226, ACS712, BME280, PV Reference Cell, GP2Y1014AU0F dust, and dual DS18B20 sensors (supporting both simulated and hardware modes).
   - `filters/`: 1D Kalman Filter for signal smoothing and Bias-Correction Dual Kalman Filter for tracking ACS712 zero-offset drift relative to INA226.
   - `fusion/`: Rolling-variance Entropy Weighting engine and 3x3 Mamdani Fuzzy Logic Health Grading Engine (0–100 continuous score).
   - `main/`: Main entry point and multi-rate task scheduler (10Hz / 2Hz / 0.5Hz loops).
