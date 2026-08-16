#ifndef DUST_SENSOR_H
#define DUST_SENSOR_H

#include "sensor_types.h"

namespace SolarIoT {

class DustSensor : public ISensor {
public:
    DustSensor();
    ~DustSensor() override = default;

    bool begin(SensorMode mode = SensorMode::MODE_SIMULATED) override;
    bool read() override;
    SensorMode getMode() const override { return mode_; }

    float getDustDensity() const { return dust_density_ug_m3_; }

    void setMockTarget(float dust_density_ug_m3, float noise_stddev = 2.0f);

private:
    SensorMode mode_{SensorMode::MODE_SIMULATED};
    float dust_density_ug_m3_{15.0f};

    float target_dust_density_{15.0f};
    float noise_stddev_{2.0f};
};

} // namespace SolarIoT

#endif // DUST_SENSOR_H
