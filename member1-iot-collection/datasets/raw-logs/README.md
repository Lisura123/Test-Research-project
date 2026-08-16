# Raw Telemetry Logs Repository

1. **Folder Purpose**: Storage directory for unprocessed, high-frequency raw telemetry stream logs collected directly from physical/simulated microcontroller sensors.
2. **Team Member Ownership**: Owned by Member 1.
3. **Data Format Specification**:
   - Files stored as CSV (`raw_telemetry_YYYYMMDD_HHMMSS.csv`).
   - Header fields: `timestamp_ms, voltage_v, ina226_current_a, acs712_current_a, bme280_temp_c, bme280_humidity_pct, bme280_pressure_hpa, irradiance_pct, dust_density_ug_m3, panel_temp_top_c, panel_temp_bottom_c`.
   - Used as ground-truth raw input data for filter tuning and offline algorithm validation.
