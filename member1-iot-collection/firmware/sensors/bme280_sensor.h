#ifndef BME280_SENSOR_H
#define BME280_SENSOR_H

#include "sensor_types.h"

namespace SolarIoT {

class BME280Sensor : public ISensor {
public:
    BME280Sensor();
    ~BME280Sensor() override = default;

    bool begin(SensorMode mode = SensorMode::MODE_SIMULATED) override;
    bool read() override;
    SensorMode getMode() const override { return mode_; }

    float getTemperature() const { return temp_c_; }
    float getHumidity() const { return humidity_pct_; }
    float getPressure() const { return pressure_hpa_; }

    void setMockTarget(float temp_c, float humidity_pct, float pressure_hpa);

private:
    SensorMode mode_{SensorMode::MODE_SIMULATED};
    float temp_c_{25.0f};
    float humidity_pct_{50.0f};
    float pressure_hpa_{1013.25f};

    float target_temp_{25.0f};
    float target_humidity_{50.0f};
    float target_pressure_{1013.25f};
};

} // namespace SolarIoT

#endif // BME280_SENSOR_H
