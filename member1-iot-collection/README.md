# Member 1: Adaptive Multi-Sensor VFA Grading & Data Acquisition

1. **Folder Purpose**: Master component directory for Member 1's sub-module, housing mockable sensor drivers, 1D and bias-correction Kalman signal filters, entropy-based dynamic reliability weighting, 3x3 Mamdani fuzzy logic health grading engine, calibration guides, dataset format specs, and unit tests.
2. **Team Member Ownership**: Member 1 (Adaptive Multi-Sensor VFA Grading & Data Acquisition Specialist).
3. **Implemented Architecture**:
   - `firmware/sensors/`: 6 sensor drivers (`ina226`, `acs712`, `bme280`, `pv_reference`, `dust`, `ds18b20`) with dual `MODE_SIMULATED` and `MODE_HARDWARE` interfaces defined in `sensor_types.h`.
   - `firmware/filters/`: `KalmanFilter1D` for signal smoothing and `BiasKalmanFilter` for ACS712 vs INA226 zero-offset drift tracking.
   - `firmware/fusion/`: `EntropyWeighting` dynamic current channel fusion and `FuzzyGradingEngine` Mamdani 3x3 rule engine returning continuous 0–100 solar panel health score.
   - `firmware/main/`: Multi-rate sketch scheduler (10Hz / 2Hz / 0.5Hz loops) orchestrating the sensing -> filtering -> fusion -> grading pipeline.
   - `calibration/`: Calibration specifications and procedure steps for voltage (INA226), current (ACS712 vs INA226), and optical dust sensors (GP2Y1014AU0F).
   - `datasets/`: Format specifications for raw CSV telemetry dumps (`raw-logs/`) and fault-annotated datasets (`labeled-conditions/`).
   - `tests/`: Native C++ unit test suite covering Kalman noise reduction, bias tracking, entropy weight shift, and fuzzy logic rule evaluation.
