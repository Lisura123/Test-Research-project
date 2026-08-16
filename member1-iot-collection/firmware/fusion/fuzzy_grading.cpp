#include "fuzzy_grading.h"
#include <algorithm>
#include <cmath>

namespace SolarIoT {

float FuzzyGradingEngine::triangleMF(float x, float a, float b, float c) {
    if (x <= a || x >= c) return 0.0f;
    if (x == b) return 1.0f;
    if (x < b) return (x - a) / (b - a);
    return (c - x) / (c - b);
}

float FuzzyGradingEngine::trapezoidMF(float x, float a, float b, float c, float d) {
    if (x <= a || x >= d) return 0.0f;
    if (x >= b && x <= c) return 1.0f;
    if (x < b) return (x - a) / (b - a);
    return (d - x) / (d - c);
}

FuzzyHealthResult FuzzyGradingEngine::evaluate(float irradiance_pct, float current_pct) const {
    float g = std::clamp(irradiance_pct, 0.0f, 100.0f);
    float i = std::clamp(current_pct, 0.0f, 100.0f);

    // Membership functions for Irradiance (G)
    float g_low = trapezoidMF(g, -10.0f, 0.0f, 25.0f, 45.0f);
    float g_med = triangleMF(g, 25.0f, 50.0f, 75.0f);
    float g_high = trapezoidMF(g, 55.0f, 75.0f, 100.0f, 110.0f);

    // Membership functions for Fused Current (I)
    float i_low = trapezoidMF(i, -10.0f, 0.0f, 25.0f, 45.0f);
    float i_med = triangleMF(i, 25.0f, 50.0f, 75.0f);
    float i_high = trapezoidMF(i, 55.0f, 75.0f, 100.0f, 110.0f);

    // Mamdani Rule Firing Strengths (AND = min)
    // Rule 1: G=High, I=High -> OPTIMAL (95)
    float w1 = std::min(g_high, i_high);
    // Rule 2: G=High, I=Med  -> MODERATE (55)
    float w2 = std::min(g_high, i_med);
    // Rule 3: G=High, I=Low  -> SOILING FAULT (15)
    float w3 = std::min(g_high, i_low);
    // Rule 4: G=Med,  I=High -> SENSOR ANOMALY (50) [Physically rare combination]
    float w4 = std::min(g_med, i_high);
    // Rule 5: G=Med,  I=Med  -> MODERATE NORMAL (65)
    float w5 = std::min(g_med, i_med);
    // Rule 6: G=Med,  I=Low  -> PARTIAL FAULT (30)
    float w6 = std::min(g_med, i_low);
    // Rule 7: G=Low,  I=High -> SENSOR ANOMALY (45) [Physically rare combination]
    float w7 = std::min(g_low, i_high);
    // Rule 8: G=Low,  I=Med  -> NORMAL LOW-LIGHT (80)
    float w8 = std::min(g_low, i_med);
    // Rule 9: G=Low,  I=Low  -> NORMAL LOW-LIGHT (75) [Environmental variation, NOT a fault]
    float w9 = std::min(g_low, i_low);

    // Consequent Singleton / Centroid Values
    float c1 = 95.0f;
    float c2 = 55.0f;
    float c3 = 15.0f;
    float c4 = 50.0f;
    float c5 = 65.0f;
    float c6 = 30.0f;
    float c7 = 45.0f;
    float c8 = 80.0f;
    float c9 = 75.0f;

    float numerator = (w1*c1) + (w2*c2) + (w3*c3) + (w4*c4) + (w5*c5) + (w6*c6) + (w7*c7) + (w8*c8) + (w9*c9);
    float denominator = w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9;

    float health_score = 75.0f; // Default baseline if zero activation
    if (denominator > 1e-5f) {
        health_score = numerator / denominator;
    }

    FuzzyHealthResult result;
    result.health_score = health_score;
    result.is_soiling_fault = (w3 > 0.3f);
    result.is_sensor_anomaly = (w4 > 0.3f || w7 > 0.3f);

    if (result.is_soiling_fault) {
        result.status_label = "SOILING / SHADING FAULT";
    } else if (result.is_sensor_anomaly) {
        result.status_label = "UNEXPECTED SENSOR ANOMALY";
    } else if (health_score >= 85.0f) {
        result.status_label = "OPTIMAL";
    } else if (health_score >= 70.0f) {
        result.status_label = "NORMAL LOW-LIGHT";
    } else if (health_score >= 50.0f) {
        result.status_label = "MODERATE DEGRADATION";
    } else {
        result.status_label = "FAULT DEGRADED";
    }

    return result;
}

} // namespace SolarIoT
