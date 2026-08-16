#include "main.h"
#include "../sensors/ina226_sensor.h"
#include "../sensors/acs712_sensor.h"
#include "../sensors/bme280_sensor.h"
#include "../sensors/pv_reference_sensor.h"
#include "../sensors/dust_sensor.h"
#include "../sensors/ds18b20_sensor.h"

#include "../filters/kalman_filter_1d.h"
#include "../filters/bias_kalman_filter.h"

#include "../fusion/entropy_weighting.h"
#include "../fusion/fuzzy_grading.h"

#include <iostream>
#include <iomanip>
#include <chrono>
#include <thread>

using namespace SolarIoT;

// Global System Configuration
static SystemConfig config;

// Global Sensor Objects
static INA226Sensor ina226;
static ACS712Sensor acs712;
static BME280Sensor bme280;
static PVReferenceSensor pv_ref;
static DustSensor dust_sensor;
static DS18B20Sensor ds18b20;

// Global Filters
static KalmanFilter1D kf_voltage(0.01f, 0.1f);
static KalmanFilter1D kf_ina_current(0.01f, 0.1f);
static KalmanFilter1D kf_dust(0.05f, 0.5f);
static BiasKalmanFilter bias_kf_acs(0.001f, 0.05f);

// Global Fusion & Grading Engines
static EntropyWeighting entropy_fusion(10);
static FuzzyGradingEngine fuzzy_engine;

// State variables
static float filtered_voltage = 0.0f;
static float filtered_ina_current = 0.0f;
static float acs_bias_estimate = 0.0f;
static float acs_corrected_current = 0.0f;
static float filtered_dust = 0.0f;

void systemSetup() {
    std::cout << "========================================================\n";
    std::cout << "SolarIoT-J26-IT-348 Member 1 IoT Firmware Initializing\n";
    std::cout << "Adaptive Multi-Sensor VFA Grading & Data Acquisition\n";
    std::cout << "========================================================\n";

    SensorMode mode = config.use_simulated_sensors ? SensorMode::MODE_SIMULATED : SensorMode::MODE_HARDWARE;
    
    ina226.begin(mode);
    acs712.begin(mode);
    bme280.begin(mode);
    pv_ref.begin(mode);
    dust_sensor.begin(mode);
    ds18b20.begin(mode);

    // Initial targets for simulation demo
    ina226.setMockTarget(18.2f, 5.5f, 0.08f);
    acs712.setMockTarget(5.5f, +0.45f, 0.12f); // ACS712 has +0.45A offset drift
    pv_ref.setMockTarget(85.0f, 0.5f);         // 85% irradiance
    dust_sensor.setMockTarget(12.0f, 1.5f);     // 12 ug/m3 dust

    kf_voltage.init(18.2f);
    kf_ina_current.init(5.5f);
    kf_dust.init(12.0f);
    bias_kf_acs.init(0.45f);

    std::cout << "All sensor modules & signal processing filters initialized.\n\n";
}

void processElectricalSampling() {
    ina226.read();
    acs712.read();
    pv_ref.read();

    // 1D Kalman smoothing on INA226 channels
    filtered_voltage = kf_voltage.update(ina226.getVoltage());
    filtered_ina_current = kf_ina_current.update(ina226.getCurrent());

    // Bias-correction Kalman filter tracking ACS712 offset drift
    acs_bias_estimate = bias_kf_acs.update(acs712.getCurrent(), filtered_ina_current);
    acs_corrected_current = bias_kf_acs.getCorrectedACS712Current(acs712.getCurrent());
}

void processDustSampling() {
    dust_sensor.read();
    filtered_dust = kf_dust.update(dust_sensor.getDustDensity());
}

void processEnvAndGrading() {
    bme280.read();
    ds18b20.read();

    // 1. Dynamic Entropy Weighting Fusion on Current Channels
    float fused_current = entropy_fusion.update(filtered_ina_current, acs_corrected_current);

    // 2. Compute Input Ratios for Fuzzy Logic Engine
    float irradiance_pct = pv_ref.getIrradiancePct();
    float current_pct = (fused_current / config.expected_max_current_a) * 100.0f;

    // 3. Evaluate Continuous Health Score via 3x3 Mamdani Fuzzy Engine
    FuzzyHealthResult health_res = fuzzy_engine.evaluate(irradiance_pct, current_pct);

    // 4. Structured Telemetry Output
    std::cout << "--------------------------------------------------------\n";
    std::cout << "[Telemetry Cycle]\n";
    std::cout << "  Voltage (Filtered)    : " << std::fixed << std::setprecision(2) << filtered_voltage << " V\n";
    std::cout << "  INA226 Current (Filtered): " << filtered_ina_current << " A\n";
    std::cout << "  ACS712 Raw Current    : " << acs712.getCurrent() << " A (Drift Est: " << acs_bias_estimate << " A)\n";
    std::cout << "  ACS712 Corrected      : " << acs_corrected_current << " A\n";
    std::cout << "  Entropy Weights       : INA226=" << std::setprecision(3) << entropy_fusion.getWeightINA226()
              << ", ACS712=" << entropy_fusion.getWeightACS712() << "\n";
    std::cout << "  Fused Current         : " << std::setprecision(2) << fused_current << " A (" << current_pct << "% of max)\n";
    std::cout << "  Irradiance Proxy      : " << irradiance_pct << " % (" << pv_ref.getIrradianceWm2() << " W/m²)\n";
    std::cout << "  Dust Density          : " << filtered_dust << " µg/m³\n";
    std::cout << "  Surface Temp Top/Bot  : " << ds18b20.getTempTop() << " °C / " << ds18b20.getTempBottom() << " °C\n";
    std::cout << "  >> HEALTH SCORE       : " << std::setprecision(1) << health_res.health_score << " / 100 [" << health_res.status_label << "]\n";
    std::cout << "--------------------------------------------------------\n";
}

int main() {
    systemSetup();

    // Run 5 cycles as a validation demonstration
    for (int cycle = 1; cycle <= 5; ++cycle) {
        // Simulate dynamic fault on cycle 4 (e.g. sudden soiling fault: High Irradiance + Low Current)
        if (cycle == 4) {
            std::cout << "\n[SIMULATION EVENT]: Injecting Soiling Fault (High Irradiance=85%, Drop Current=1.2A)\n";
            ina226.setMockTarget(17.5f, 1.2f);
            acs712.setMockTarget(1.2f, +0.45f);
        }

        // Execute high-frequency electrical sampling (10 iterations ~ 100ms each)
        for (int i = 0; i < 10; ++i) {
            processElectricalSampling();
        }
        processDustSampling();
        processEnvAndGrading();
    }

    return 0;
}
