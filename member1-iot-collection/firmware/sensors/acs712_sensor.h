#ifndef ACS712_SENSOR_H
#define ACS712_SENSOR_H

#include "sensor_types.h"

namespace SolarIoT {

class ACS712Sensor : public ISensor {
public:
    ACS712Sensor();
    ~ACS712Sensor() override = default;

    bool begin(SensorMode mode = SensorMode::MODE_SIMULATED) override;
    bool read() override;
    SensorMode getMode() const override { return mode_; }

    float getCurrent() const { return current_a_; }
    float getRawBias() const { return simulated_bias_; }

    // Mock control helpers for testing
    void setMockTarget(float current_a, float bias_a = 0.0f, float noise_stddev = 0.08f);
    void setDrift(float bias_a);

private:
    SensorMode mode_{SensorMode::MODE_SIMULATED};
    float current_a_{0.0f};

    // Mock simulation state
    float target_current_{5.2f};
    float simulated_bias_{0.0f};  // Slowly varying offset/bias (A)
    float noise_stddev_{0.08f};
};

} // namespace SolarIoT

#endif // ACS712_SENSOR_H
