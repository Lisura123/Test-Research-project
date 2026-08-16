#include "pv_reference_sensor.h"
#include <random>
#include <algorithm>

namespace SolarIoT {

static std::mt19937 rng_pv(303);

PVReferenceSensor::PVReferenceSensor() = default;

bool PVReferenceSensor::begin(SensorMode mode) {
    mode_ = mode;
    irradiance_pct_ = target_irradiance_pct_;
    return true;
}

void PVReferenceSensor::setMockTarget(float irradiance_pct, float noise_stddev) {
    target_irradiance_pct_ = irradiance_pct;
    noise_stddev_ = noise_stddev;
}

bool PVReferenceSensor::read() {
    if (mode_ == SensorMode::MODE_SIMULATED) {
        std::normal_distribution<float> dist(0.0f, noise_stddev_);
        irradiance_pct_ = std::clamp(target_irradiance_pct_ + dist(rng_pv), 0.0f, 100.0f);
        return true;
    }
    // Hardware stub
    return false;
}

} // namespace SolarIoT
