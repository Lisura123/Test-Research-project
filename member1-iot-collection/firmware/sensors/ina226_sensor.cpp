#include "ina226_sensor.h"
#include <random>
#include <algorithm>

namespace SolarIoT {

static std::mt19937 rng(42);

INA226Sensor::INA226Sensor() = default;

bool INA226Sensor::begin(SensorMode mode) {
    mode_ = mode;
    voltage_v_ = target_voltage_;
    current_a_ = target_current_;
    return true;
}

void INA226Sensor::setMockTarget(float voltage_v, float current_a, float noise_stddev) {
    target_voltage_ = voltage_v;
    target_current_ = current_a;
    noise_stddev_ = noise_stddev;
}

bool INA226Sensor::read() {
    if (mode_ == SensorMode::MODE_SIMULATED) {
        std::normal_distribution<float> dist(0.0f, noise_stddev_);
        voltage_v_ = std::max(0.0f, target_voltage_ + dist(rng));
        current_a_ = std::max(0.0f, target_current_ + dist(rng));
        return true;
    }
    // Hardware mode stub (ESP32 I2C INA226 read)
    return false;
}

} // namespace SolarIoT
