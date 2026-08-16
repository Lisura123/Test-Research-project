#ifndef FUZZY_GRADING_H
#define FUZZY_GRADING_H

namespace SolarIoT {

// Struct containing output evaluation result
struct FuzzyHealthResult {
    float health_score;         // Continuous score [0.0 - 100.0]
    const char* status_label;   // Human-readable status label
    bool is_soiling_fault;      // Flag indicating high-irradiance low-current fault
    bool is_sensor_anomaly;     // Flag indicating physically rare / inconsistent combination
};

class FuzzyGradingEngine {
public:
    FuzzyGradingEngine() = default;

    // Evaluates fused current (as % of expected max) and irradiance (%)
    // Returns continuous health score [0 - 100] and status details
    FuzzyHealthResult evaluate(float irradiance_pct, float current_pct) const;

private:
    // Triangular membership function helper
    static float triangleMF(float x, float a, float b, float c);
    // Trapezoidal membership function helper
    static float trapezoidMF(float x, float a, float b, float c, float d);
};

} // namespace SolarIoT

#endif // FUZZY_GRADING_H
