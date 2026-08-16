# Labeled Condition Datasets Repository

1. **Folder Purpose**: Storage directory for curated solar panel telemetry datasets annotated with ground-truth operational states and fault classifications.
2. **Team Member Ownership**: Owned by Member 1.
3. **Data Format Specification**:
   - Files stored as CSV (`labeled_dataset_YYYYMMDD.csv`).
   - Header fields: `timestamp_ms, filtered_voltage_v, fused_current_a, irradiance_pct, dust_density_ug_m3, health_score, fault_label, condition_category`.
   - Categories: `OPTIMAL_OPERATION`, `NORMAL_LOW_LIGHT`, `MINOR_SOILING`, `SEVERE_SOILING_FAULT`, `PARTIAL_SHADING`, `SENSOR_ANOMALY`.
   - Used for validating Mamdani fuzzy logic grading accuracy and passing labeled datasets to Member 2 (Edge AI) for model training.
