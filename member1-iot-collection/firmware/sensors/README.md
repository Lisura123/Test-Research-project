# Sensor Drivers Layer

1. **Folder Purpose**: This folder contains peripheral driver modules for the system's six sensors (INA226, ACS712, BME280, PV Reference Cell, GP2Y1014AU0F, and dual DS18B20).
2. **Team Member Ownership**: Owned by Member 1 (Adaptive Multi-Sensor VFA Grading & Data Acquisition).
3. **Implemented Drivers & Structures**:
   - `sensor_types.h`: Defines standard data structures (`RawSensorData`, `FilteredSensorData`) and the `ISensor` base interface supporting both `MODE_SIMULATED` and `MODE_HARDWARE`.
   - `ina226_sensor.h / .cpp`: I2C voltage & primary current sensor driver with mock telemetry generator.
   - `acs712_sensor.h / .cpp`: Analog redundant current sensor driver with configurable zero-offset drift simulation.
   - `bme280_sensor.h / .cpp`: I2C ambient temperature, humidity, and atmospheric pressure sensor driver.
   - `pv_reference_sensor.h / .cpp`: Reference PV cell irradiance proxy sensor driver (0–100% / 0–1000 W/m²).
   - `dust_sensor.h / .cpp`: GP2Y1014AU0F optical dust and soiling density sensor driver.
   - `ds18b20_sensor.h / .cpp`: Dual OneWire solar panel surface temperature sensor driver (top & bottom).
