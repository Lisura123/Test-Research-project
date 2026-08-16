# Sensor Fusion & Health Grading Layer

1. **Folder Purpose**: This folder contains sensor fusion logic combining redundant telemetry channels and the Mamdani fuzzy logic health grading engine.
2. **Team Member Ownership**: Owned by Member 1 (Adaptive Multi-Sensor VFA Grading & Data Acquisition).
3. **Implemented Fusion & Grading Modules**:
   - `entropy_weighting.h / .cpp`: Dynamic reliability weighting engine that combines INA226 and ACS712 current channels based on rolling variance, automatically discounting drifting/noisy sensors.
   - `fuzzy_grading.h / .cpp`: 3x3 Mamdani Fuzzy Logic Engine taking fused current (%) and irradiance (%) as inputs to calculate a continuous solar panel health score (0–100). Features custom rule handling for rare sensor anomalies ($G=\text{Low/Med}, I=\text{High}$) and distinguishes low-irradiance environmental conditions from true soiling/shading faults.
