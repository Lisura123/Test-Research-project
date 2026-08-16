#include "bme280_sensor.h"
#include <random>

namespace SolarIoT {

static std::mt19937 rng_bme(202);

BME280Sensor::BME280Sensor() = default;

bool BME280Sensor::begin(SensorMode mode) {
    mode_ = mode;
    temp_c_ = target_temp_;
    humidity_pct_ = target_humidity_;
    pressure_hpa_ = target_pressure_;
    return true;
}

void BME280Sensor::setMockTarget(float temp_c, float humidity_pct, float pressure_hpa) {
    target_temp_ = temp_c;
    target_humidity_ = humidity_pct;
    target_pressure_ = pressure_hpa;
}

bool BME280Sensor::read() {
    if (mode_ == SensorMode::MODE_SIMULATED) {
        std::normal_distribution<float> d_t(0.0f, 0.1f);
        std::normal_distribution<float> d_h(0.0f, 0.3f);
        std::normal_distribution<float> d_p(0.0f, 0.5f);
        temp_c_ = target_temp_ + d_t(rng_bme);
        humidity_pct_ = target_humidity_ + d_h(rng_bme);
        pressure_hpa_ = target_pressure_ + d_p(rng_bme);
        return true;
    }
    // Hardware stub
    return false;
}

} // namespace SolarIoT
