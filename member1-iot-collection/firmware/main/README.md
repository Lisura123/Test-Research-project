# Main Firmware Sketch & Scheduler

1. **Folder Purpose**: This folder contains the main entry point sketch, multi-rate task scheduler, and pipeline orchestration code for the IoT microcontroller.
2. **Team Member Ownership**: Owned by Member 1 (Adaptive Multi-Sensor VFA Grading & Data Acquisition).
3. **Implemented Components**:
   - `main.h`: Configuration parameters, sampling loop intervals (100ms electrical, 500ms dust, 2000ms env/grading), and maximum expected panel output thresholds.
   - `main.cpp`: Main sketch entry point executing the multi-rate scheduling loop:
     - 10 Hz Electrical Sampling & 1D/Bias-Correction Kalman Filtering.
     - 2 Hz Optical Dust Density Sampling.
     - 0.5 Hz Dynamic Entropy Fusion, Mamdani Fuzzy Health Grading, and Telemetry Output.
