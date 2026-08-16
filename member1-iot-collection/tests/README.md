# Unit Test Suite

1. **Folder Purpose**: Holds native C++ unit tests and synthetic signal generators verifying signal quality filters, dynamic entropy weighting, and Mamdani fuzzy logic health grading.
2. **Team Member Ownership**: Owned by Member 1 (Adaptive Multi-Sensor VFA Grading & Data Acquisition).
3. **Test Components**:
   - `test_runner.cpp`: Main test runner executable entry point.
   - `test_kalman_filter.cpp`: Validates 1D Kalman noise reduction (printing raw vs filtered variance) and bias-correction ACS712 zero-offset tracking.
   - `test_entropy_weighting.cpp`: Verifies reliability weight shifting away from noisy/drifting ACS712 current channel towards INA226.
   - `test_fuzzy_grading.cpp`: Evaluates 3x3 Mamdani Fuzzy Engine outputs across optimal, soiling fault, low-light normal, and unexpected sensor anomaly conditions.

4. **How to Run Tests (Native C++)**:
   ```bash
   g++ -std=c++17 -I. \
       member1-iot-collection/tests/test_runner.cpp \
       member1-iot-collection/tests/test_kalman_filter.cpp \
       member1-iot-collection/tests/test_entropy_weighting.cpp \
       member1-iot-collection/tests/test_fuzzy_grading.cpp \
       member1-iot-collection/firmware/filters/*.cpp \
       member1-iot-collection/firmware/fusion/*.cpp \
       -o member1-iot-collection/tests/run_tests
   ./member1-iot-collection/tests/run_tests
   ```
