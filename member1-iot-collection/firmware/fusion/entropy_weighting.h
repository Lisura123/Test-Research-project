#ifndef ENTROPY_WEIGHTING_H
#define ENTROPY_WEIGHTING_H

#include <vector>
#include <cstddef>

namespace SolarIoT {

class EntropyWeighting {
public:
    explicit EntropyWeighting(size_t window_size = 10, float epsilon = 1e-4f);

    // Resets rolling variance history buffers
    void reset();

    // Inputs raw INA226 current and corrected ACS712 current, updates rolling window,
    // and returns fused current
    float update(float ina226_current, float acs712_corrected_current);

    float getWeightINA226() const { return w_ina226_; }
    float getWeightACS712() const { return w_acs712_; }
    float getVarianceINA226() const { return var_ina226_; }
    float getVarianceACS712() const { return var_acs712_; }

private:
    size_t window_size_{10};
    float epsilon_{1e-4f};

    std::vector<float> window_ina226_;
    std::vector<float> window_acs712_;

    float w_ina226_{0.5f};
    float w_acs712_{0.5f};
    float var_ina226_{0.01f};
    float var_acs712_{0.01f};

    float computeVariance(const std::vector<float>& buf) const;
};

} // namespace SolarIoT

#endif // ENTROPY_WEIGHTING_H
