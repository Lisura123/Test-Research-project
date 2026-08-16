# Dust & Soiling Sensor Calibration Procedure (GP2Y1014AU0F)

1. **Folder Purpose**: Documents zero-point baseline zeroing and voltage-to-particulate density ($\mu\text{g/m}^3$) conversion curves for the optical dust sensor.
2. **Team Member Ownership**: Owned by Member 1.
3. **Calibration Procedure**:
   - **Clean Glass Baseline ($V_{\text{clean}}$)**: Measure sensor output voltage in a dust-free enclosure or under clean glass conditions ($V_{\text{no\_dust}} \approx 0.60\text{V} - 0.90\text{V}$).
   - **Particulate Density Conversion Formula**:
     $$\text{Dust Density } (\mu\text{g/m}^3) = \frac{V_{\text{read}} - V_{\text{no\_dust}}}{K_{\text{sensitivity}}}$$
     where $K_{\text{sensitivity}} \approx 0.50\text{ V per } 100\,\mu\text{g/m}^3$.
   - **Threshold Mapping**: Dust density $> 50\,\mu\text{g/m}^3$ indicates noticeable panel surface soiling requiring maintenance intervention.
