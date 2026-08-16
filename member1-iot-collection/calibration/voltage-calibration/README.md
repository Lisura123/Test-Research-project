# Voltage Sensor Calibration Procedure (INA226)

1. **Folder Purpose**: Holds calibration procedures, scale factor formulas, and reference voltage lookup rules for the INA226 voltage bus module.
2. **Team Member Ownership**: Owned by Member 1.
3. **Calibration Procedure**:
   - **Zero-Offset Check**: Connect bus terminals to 0.00V reference power supply and record reading $V_{\text{raw, zero}}$.
   - **Two-Point Span Scaling**: Connect a calibrated digital multimeter (DMM) in parallel with a 18.00V reference supply.
   - **Scale Factor Formula**:
     $$\text{Scale Multiplier} = \frac{V_{\text{DMM}}}{V_{\text{INA226, raw}}}$$
   - **Linear Compensation**: Adjust `target_voltage_` scaling factors in `ina226_sensor.cpp` or upload to INA226 calibration register `0x05`.
