# Signal Quality Filters Layer

1. **Folder Purpose**: This folder contains digital signal processing algorithms for noise reduction, drift estimation, and signal quality grading.
2. **Team Member Ownership**: Owned by Member 1 (Adaptive Multi-Sensor VFA Grading & Data Acquisition).
3. **Implemented Filters**:
   - `kalman_filter_1d.h / .cpp`: Reusable 1D Kalman filter for smoothing noisy voltage, current, temperature, and dust sensor signals.
   - `bias_kalman_filter.h / .cpp`: Dual-state bias-correction Kalman filter for tracking ACS712 zero-offset drift relative to the INA226 reference current.
