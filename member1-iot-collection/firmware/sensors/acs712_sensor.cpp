#include "acs712_sensor.h"
#include <random>
#include <algorithm>

namespace SolarIoT {

static std::mt19937 rng_acs(101);

ACS712Sensor::ACS712Sensor() = default;

bool ACS712Sensor::begin(SensorMode mode) {
    mode_ = mode;
    current_a_ = target_current_ + simulated_bias_;
    return true;
}

void ACS712Sensor::setMockTarget(float current_a, float bias_a, float noise_stddev) {
    target_current_ = current_a;
    simulated_bias_ = bias_a;
    noise_stddev_ = noise_stddev;
}

void ACS712Sensor::setDrift(float bias_a) {
    simulated_bias_ = bias_a;
}

bool ACS712Sensor::read() {
    if (mode_ == SensorMode::MODE_SIMULATED) {
        std::normal_distribution<float> dist(0.0f, noise_stddev_);
        // ACS712 reading includes true current + simulated drift/bias + noise
        current_a_ = std::max(0.0f, target_current_ + simulated_bias_ + dist(rng_acs));
        return true;
    }
    // Hardware mode stub (ESP32 ADC read)
    return false;
}

} // namespace SolarIoT
