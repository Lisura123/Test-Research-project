#ifndef SENSOR_TYPES_H
#define SENSOR_TYPES_H

#include <cstdint>

namespace SolarIoT {

// Operating mode for sensor drivers
enum class SensorMode {
    MODE_SIMULATED,
    MODE_HARDWARE
};

// Raw telemetry readings directly from physical or mock sensors
struct RawSensorData {
    uint64_t timestamp_ms;
    
    // Electrical parameters
    float ina226_voltage_v;     // Panel bus voltage (V)
    float ina226_current_a;     // Primary bus current from INA226 (A)
    float acs712_current_a;     // Redundant current from ACS712 (A)
    
    // Environmental parameters
    float bme280_temp_c;        // Ambient temperature (°C)
    float bme280_humidity_pct;  // Ambient relative humidity (%)
    float bme280_pressure_hpa;  // Atmospheric pressure (hPa)
    
    // Irradiance proxy (from reference PV cell)
    float irradiance_pct;       // Irradiance level as percentage [0.0 - 100.0%]
    float irradiance_w_m2;      // Solar irradiance (W/m²)
    
    // Dust & Soiling
    float dust_density_ug_m3;   // Dust density (µg/m³) from GP2Y1014AU0F
    
    // Panel Surface Temperatures (Dual DS18B20 over OneWire)
    float panel_temp_top_c;     // Panel top surface temperature (°C)
    float panel_temp_bottom_c;  // Panel bottom surface temperature (°C)
};

// Abstract base class for all sensor drivers
class ISensor {
public:
    virtual ~ISensor() = default;
    virtual bool begin(SensorMode mode = SensorMode::MODE_SIMULATED) = 0;
    virtual bool read() = 0;
    virtual SensorMode getMode() const = 0;
};

} // namespace SolarIoT

#endif // SENSOR_TYPES_H
