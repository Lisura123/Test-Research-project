#ifndef PV_REFERENCE_SENSOR_H
#define PV_REFERENCE_SENSOR_H

#include "sensor_types.h"

namespace SolarIoT {

class PVReferenceSensor : public ISensor {
public:
    PVReferenceSensor();
    ~PVReferenceSensor() override = default;

    bool begin(SensorMode mode = SensorMode::MODE_SIMULATED) override;
    bool read() override;
    SensorMode getMode() const override { return mode_; }

    float getIrradiancePct() const { return irradiance_pct_; }
    float getIrradianceWm2() const { return irradiance_pct_ * 10.0f; } // 100% = 1000 W/m²

    void setMockTarget(float irradiance_pct, float noise_stddev = 0.5f);

private:
    SensorMode mode_{SensorMode::MODE_SIMULATED};
    float irradiance_pct_{80.0f};

    float target_irradiance_pct_{80.0f};
    float noise_stddev_{0.5f};
};

} // namespace SolarIoT

#endif // PV_REFERENCE_SENSOR_H
