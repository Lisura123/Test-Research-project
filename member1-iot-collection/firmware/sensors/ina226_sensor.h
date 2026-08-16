#ifndef INA226_SENSOR_H
#define INA226_SENSOR_H

#include "sensor_types.h"

namespace SolarIoT {

class INA226Sensor : public ISensor {
public:
    INA226Sensor();
    ~INA226Sensor() override = default;

    bool begin(SensorMode mode = SensorMode::MODE_SIMULATED) override;
    bool read() override;
    SensorMode getMode() const override { return mode_; }

    float getVoltage() const { return voltage_v_; }
    float getCurrent() const { return current_a_; }
    float getPower() const { return voltage_v_ * current_a_; }

    // Mock control helpers for testing
    void setMockTarget(float voltage_v, float current_a, float noise_stddev = 0.05f);

private:
    SensorMode mode_{SensorMode::MODE_SIMULATED};
    float voltage_v_{0.0f};
    float current_a_{0.0f};
    
    // Mock simulation state
    float target_voltage_{18.5f};
    float target_current_{5.2f};
    float noise_stddev_{0.05f};
};

} // namespace SolarIoT

#endif // INA226_SENSOR_H
