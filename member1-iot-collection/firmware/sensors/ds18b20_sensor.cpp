#include "ds18b20_sensor.h"
#include <random>

namespace SolarIoT {

static std::mt19937 rng_ds(505);

DS18B20Sensor::DS18B20Sensor() = default;

bool DS18B20Sensor::begin(SensorMode mode) {
    mode_ = mode;
    temp_top_c_ = target_temp_top_;
    temp_bottom_c_ = target_temp_bottom_;
    return true;
}

void DS18B20Sensor::setMockTarget(float temp_top_c, float temp_bottom_c, float noise_stddev) {
    target_temp_top_ = temp_top_c;
    target_temp_bottom_ = temp_bottom_c;
    noise_stddev_ = noise_stddev;
}

bool DS18B20Sensor::read() {
    if (mode_ == SensorMode::MODE_SIMULATED) {
        std::normal_distribution<float> dist(0.0f, noise_stddev_);
        temp_top_c_ = target_temp_top_ + dist(rng_ds);
        temp_bottom_c_ = target_temp_bottom_ + dist(rng_ds);
        return true;
    }
    // Hardware OneWire read stub
    return false;
}

} // namespace SolarIoT
