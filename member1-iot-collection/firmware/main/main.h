#ifndef MAIN_H
#define MAIN_H

#include <cstdint>

namespace SolarIoT {

struct SystemConfig {
    // Sensor operational mode
    bool use_simulated_sensors{true};

    // Sensor sampling intervals (milliseconds)
    uint32_t electrical_sample_interval_ms{100};   // 10 Hz (INA226, ACS712, PV reference)
    uint32_t dust_sample_interval_ms{500};         // 2 Hz (GP2Y1014AU0F dust sensor)
    uint32_t env_grading_sample_interval_ms{2000}; // 0.5 Hz (BME280, DS18B20, Fusion & Fuzzy Grading)

    // Expected maximum parameters for percentage calculations
    float expected_max_current_a{10.0f};  // 10A max panel output
    float expected_max_voltage_v{24.0f};  // 24V max panel bus voltage
};

} // namespace SolarIoT

#endif // MAIN_H
