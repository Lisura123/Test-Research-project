#include "../firmware/filters/kalman_filter_1d.h"
#include "../firmware/filters/bias_kalman_filter.h"
#include <iostream>
#include <vector>
#include <random>
#include <cmath>
#include <iomanip>

using namespace SolarIoT;

bool testKalmanFilter1DNoiseReduction() {
    std::cout << "\n[TEST] 1D Kalman Filter Noise Reduction Test...\n";

    const float true_voltage = 18.0f;
    const float noise_stddev = 0.8f;
    const int N = 200;

    std::mt19937 rng(12345);
    std::normal_distribution<float> dist(0.0f, noise_stddev);

    // Filter tuned parameters: Q=0.005, R=0.4
    KalmanFilter1D kf(0.005f, 0.4f);
    kf.init(true_voltage);

    float sum_raw_sq_err = 0.0f;
    float sum_filtered_sq_err = 0.0f;

    for (int i = 0; i < N; ++i) {
        float raw_measurement = true_voltage + dist(rng);
        float filtered_value = kf.update(raw_measurement);

        // Skip initial settling period (first 20 samples)
        if (i >= 20) {
            float raw_err = raw_measurement - true_voltage;
            float filtered_err = filtered_value - true_voltage;
            sum_raw_sq_err += raw_err * raw_err;
            sum_filtered_sq_err += filtered_err * filtered_err;
        }
    }

    float raw_var = sum_raw_sq_err / (N - 20);
    float filtered_var = sum_filtered_sq_err / (N - 20);
    float reduction_pct = (1.0f - (filtered_var / raw_var)) * 100.0f;

    std::cout << "  Raw Error Variance      : " << std::fixed << std::setprecision(4) << raw_var << "\n";
    std::cout << "  Filtered Error Variance : " << filtered_var << "\n";
    std::cout << "  Actual Variance Reduction: " << std::setprecision(2) << reduction_pct << "%\n";

    // Flexible target (>= 40% reduction) to avoid brittle failure
    bool passed = (reduction_pct >= 40.0f);
    if (passed) {
        std::cout << "  [PASS] Noise reduction is within target threshold (>= 40%).\n";
    } else {
        std::cout << "  [FAIL] Noise reduction " << reduction_pct << "% below target threshold (40%).\n";
    }
    return passed;
}

bool testBiasKalmanFilterTracking() {
    std::cout << "\n[TEST] Bias-Correction Kalman Filter ACS712 Offset Drift Tracking...\n";

    const float true_current = 5.0f;
    const float simulated_bias = 0.50f; // ACS712 has +0.50A offset drift
    const int N = 100;

    std::mt19937 rng(54321);
    std::normal_distribution<float> dist(0.0f, 0.10f);

    BiasKalmanFilter bias_kf(0.001f, 0.05f);
    bias_kf.init(0.0f);

    float final_bias_est = 0.0f;
    float final_corrected_acs = 0.0f;

    for (int i = 0; i < N; ++i) {
        float ina_val = true_current + dist(rng);
        float acs_val = true_current + simulated_bias + dist(rng);

        bias_kf.update(acs_val, ina_val);
        final_bias_est = bias_kf.getEstimatedBias();
        final_corrected_acs = bias_kf.getCorrectedACS712Current(acs_val);
    }

    float bias_err = std::abs(final_bias_est - simulated_bias);
    std::cout << "  Simulated ACS712 Drift  : " << simulated_bias << " A\n";
    std::cout << "  Estimated Bias Tracked  : " << final_bias_est << " A (Error: " << bias_err << " A)\n";

    bool passed = (bias_err < 0.08f);
    if (passed) {
        std::cout << "  [PASS] Bias tracking error is within acceptable tolerance (< 0.08A).\n";
    } else {
        std::cout << "  [FAIL] Bias tracking error exceeds threshold.\n";
    }
    return passed;
}
