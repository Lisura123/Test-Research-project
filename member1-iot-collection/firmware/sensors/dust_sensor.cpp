#include "dust_sensor.h"
#include <random>
#include <algorithm>

namespace SolarIoT {

static std::mt19937 rng_dust(404);

DustSensor::DustSensor() = default;

bool DustSensor::begin(SensorMode mode) {
    mode_ = mode;
    dust_density_ug_m3_ = target_dust_density_;
    return true;
}

void DustSensor::setMockTarget(float dust_density_ug_m3, float noise_stddev) {
    target_dust_density_ = dust_density_ug_m3;
    noise_stddev_ = noise_stddev;
}

bool DustSensor::read() {
    if (mode_ == SensorMode::MODE_SIMULATED) {
        std::normal_distribution<float> dist(0.0f, noise_stddev_);
        dust_density_ug_m3_ = std::max(0.0f, target_dust_density_ + dist(rng_dust));
        return true;
    }
    // Hardware pulse control + ADC read stub
    return false;
}

} // namespace SolarIoT
