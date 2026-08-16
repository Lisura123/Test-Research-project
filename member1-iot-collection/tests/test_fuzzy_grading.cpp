#include "../firmware/fusion/fuzzy_grading.h"
#include <iostream>
#include <iomanip>
#include <cmath>

using namespace SolarIoT;

bool testFuzzyGradingRules() {
    std::cout << "\n[TEST] 3x3 Mamdani Fuzzy Logic Health Grading Engine Test...\n";

    FuzzyGradingEngine engine;

    // Test Case 1: Optimal Conditions (Irradiance 85%, Current 85%)
    FuzzyHealthResult r1 = engine.evaluate(85.0f, 85.0f);
    std::cout << "  Scenario 1 (G=85%, I=85%): Health = " << std::fixed << std::setprecision(1) 
              << r1.health_score << " [" << r1.status_label << "]\n";

    // Test Case 2: Genuine Soiling/Shading Fault (Irradiance 85%, Current 15%)
    FuzzyHealthResult r2 = engine.evaluate(85.0f, 15.0f);
    std::cout << "  Scenario 2 (G=85%, I=15%): Health = " << r2.health_score 
              << " [" << r2.status_label << "]\n";

    // Test Case 3: Normal Low Light (Irradiance 15%, Current 15%)
    FuzzyHealthResult r3 = engine.evaluate(15.0f, 15.0f);
    std::cout << "  Scenario 3 (G=15%, I=15%): Health = " << r3.health_score 
              << " [" << r3.status_label << "]\n";

    // Test Case 4: Physically Rare / Unexpected High Current Anomaly (Irradiance 15%, Current 85%)
    FuzzyHealthResult r4 = engine.evaluate(15.0f, 85.0f);
    std::cout << "  Scenario 4 (G=15%, I=85%): Health = " << r4.health_score 
              << " [" << r4.status_label << "]\n";

    bool c1_pass = (r1.health_score >= 88.0f);
    bool c2_pass = (r2.health_score <= 25.0f && r2.is_soiling_fault);
    bool c3_pass = (r3.health_score >= 70.0f && !r3.is_soiling_fault);
    bool c4_pass = (r4.health_score >= 40.0f && r4.health_score <= 55.0f && r4.is_sensor_anomaly);

    bool all_passed = c1_pass && c2_pass && c3_pass && c4_pass;
    if (all_passed) {
        std::cout << "  [PASS] All 4 fuzzy logic rule evaluation scenarios passed correctly.\n";
    } else {
        std::cout << "  [FAIL] One or more fuzzy logic rule evaluations failed.\n";
    }

    return all_passed;
}
