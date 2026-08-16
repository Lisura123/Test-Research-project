#include "entropy_weighting.h"
#include <numeric>
#include <cmath>
#include <algorithm>

namespace SolarIoT {

EntropyWeighting::EntropyWeighting(size_t window_size, float epsilon)
    : window_size_(window_size), epsilon_(epsilon) {
    window_ina226_.reserve(window_size_);
    window_acs712_.reserve(window_size_);
}

void EntropyWeighting::reset() {
    window_ina226_.clear();
    window_acs712_.clear();
    w_ina226_ = 0.5f;
    w_acs712_ = 0.5f;
    var_ina226_ = 0.01f;
    var_acs712_ = 0.01f;
}

float EntropyWeighting::computeVariance(const std::vector<float>& buf) const {
    if (buf.size() < 2) return 0.01f;
    float sum = std::accumulate(buf.begin(), buf.end(), 0.0f);
    float mean = sum / static_cast<float>(buf.size());
    float accum = 0.0f;
    for (float val : buf) {
        accum += (val - mean) * (val - mean);
    }
    return accum / static_cast<float>(buf.size() - 1);
}

float EntropyWeighting::update(float ina226_current, float acs712_corrected_current) {
    if (window_ina226_.size() >= window_size_) {
        window_ina226_.erase(window_ina226_.begin());
    }
    if (window_acs712_.size() >= window_size_) {
        window_acs712_.erase(window_acs712_.begin());
    }

    window_ina226_.push_back(ina226_current);
    window_acs712_.push_back(acs712_corrected_current);

    var_ina226_ = computeVariance(window_ina226_);
    var_acs712_ = computeVariance(window_acs712_);

    float inv_var_ina = 1.0f / (var_ina226_ + epsilon_);
    float inv_var_acs = 1.0f / (var_acs712_ + epsilon_);

    w_ina226_ = inv_var_ina / (inv_var_ina + inv_var_acs);
    w_acs712_ = 1.0f - w_ina226_;

    return (w_ina226_ * ina226_current) + (w_acs712_ * acs712_corrected_current);
}

} // namespace SolarIoT
