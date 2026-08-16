#include "../firmware/fusion/entropy_weighting.h"
#include <iostream>
#include <random>
#include <iomanip>

using namespace SolarIoT;

bool testEntropyWeightingShift() {
    std::cout << "\n[TEST] Entropy-Based Dynamic Reliability Weighting Test...\n";

    EntropyWeighting fusion(10);
    fusion.reset();

    std::mt19937 rng(999);
    std::normal_distribution<float> dist_ina(0.0f, 0.05f); // Low noise on INA226
    std::normal_distribution<float> dist_acs_noisy(0.0f, 0.80f); // High noise/spike on ACS712

    float true_current = 4.0f;

    // Phase 1: Both sensors stable
    for (int i = 0; i < 15; ++i) {
        float i_ina = true_current + dist_ina(rng);
        float i_acs = true_current + dist_ina(rng);
        fusion.update(i_ina, i_acs);
    }
    float w_ina_normal = fusion.getWeightINA226();
    float w_acs_normal = fusion.getWeightACS712();

    std::cout << "  Normal Conditions  -> INA226 Weight: " << std::fixed << std::setprecision(3) 
              << w_ina_normal << ", ACS712 Weight: " << w_acs_normal << "\n";

    // Phase 2: Inject noise/spikes into ACS712 channel
    for (int i = 0; i < 15; ++i) {
        float i_ina = true_current + dist_ina(rng);
        float i_acs = true_current + dist_acs_noisy(rng);
        fusion.update(i_ina, i_acs);
    }
    float w_ina_noisy_acs = fusion.getWeightINA226();
    float w_acs_noisy_acs = fusion.getWeightACS712();

    std::cout << "  Noisy ACS712 Phase -> INA226 Weight: " << w_ina_noisy_acs 
              << ", ACS712 Weight: " << w_acs_noisy_acs << "\n";

    bool passed = (w_ina_noisy_acs > 0.75f && w_acs_noisy_acs < 0.25f);
    if (passed) {
        std::cout << "  [PASS] Reliability weighting dynamically shifted trust to stable INA226 channel (>75%).\n";
    } else {
        std::cout << "  [FAIL] Entropy weighting did not shift sufficiently.\n";
    }
    return passed;
}
