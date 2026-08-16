# Current Sensor Cross-Calibration Procedure (ACS712 vs INA226)

1. **Folder Purpose**: Details the zero-current offset calibration and online bias correction rules for the ACS712 analog current sensor cross-validated against the INA226.
2. **Team Member Ownership**: Owned by Member 1.
3. **Calibration & Bias Correction Procedure**:
   - **Baseline Zero-Current Offset**: Disconnect load current ($I = 0.00\text{ A}$) at $25^\circ\text{C}$ room temperature. Read raw ACS712 output voltage $V_{\text{out, zero}}$ (nominally $V_{cc} / 2 = 2.50\text{V}$). Record baseline bias $b_0 = V_{\text{out, zero}} - 2.50\text{V}$.
   - **Thermal Drift Tracking**: As ambient/panel temperature rises, ACS712 sensitivity drifts. The `BiasKalmanFilter` in `firmware/filters/` dynamically estimates $b_k = I_{\text{ACS}} - I_{\text{INA}}$ online.
   - **Corrected Current Output**:
     $$I_{\text{ACS, corrected}} = I_{\text{ACS, raw}} - \hat{b}_k$$
