#include <iostream>

// Declarations of individual test functions
bool testKalmanFilter1DNoiseReduction();
bool testBiasKalmanFilterTracking();
bool testEntropyWeightingShift();
bool testFuzzyGradingRules();

int main() {
    std::cout << "========================================================\n";
    std::cout << " SolarIoT Member 1: Native C++ Unit Test Suite Runner  \n";
    std::cout << "========================================================\n";

    int total_tests = 4;
    int passed_tests = 0;

    if (testKalmanFilter1DNoiseReduction()) passed_tests++;
    if (testBiasKalmanFilterTracking()) passed_tests++;
    if (testEntropyWeightingShift()) passed_tests++;
    if (testFuzzyGradingRules()) passed_tests++;

    std::cout << "\n========================================================\n";
    std::cout << " TEST SUMMARY: " << passed_tests << " / " << total_tests << " Test Suites Passed.\n";
    std::cout << "========================================================\n";

    return (passed_tests == total_tests) ? 0 : 1;
}
