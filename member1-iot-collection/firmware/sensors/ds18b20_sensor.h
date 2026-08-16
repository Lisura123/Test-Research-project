#ifndef DS18B20_SENSOR_H
#define DS18B20_SENSOR_H

#include "sensor_types.h"

namespace SolarIoT {

class DS18B20Sensor : public ISensor {
public:
    DS18B20Sensor();
    ~DS18B20Sensor() override = default;

    bool begin(SensorMode mode = SensorMode::MODE_SIMULATED) override;
    bool read() override;
    SensorMode getMode() const override { return mode_; }

    float getTempTop() const { return temp_top_c_; }
    float getTempBottom() const { return temp_bottom_c_; }

    void setMockTarget(float temp_top_c, float temp_bottom_c, float noise_stddev = 0.15f);

private:
    SensorMode mode_{SensorMode::MODE_SIMULATED};
    float temp_top_c_{42.0f};
    float temp_bottom_c_{38.0f};

    float target_temp_top_{42.0f};
    float target_temp_bottom_{38.0f};
    float noise_stddev_{0.15f};
};

} // namespace SolarIoT

#endif // DS18B20_SENSOR_H
