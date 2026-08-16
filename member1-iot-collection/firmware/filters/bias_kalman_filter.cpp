#include "bias_kalman_filter.h"

namespace SolarIoT {

BiasKalmanFilter::BiasKalmanFilter(float process_noise_q, float measurement_noise_r)
    : q_(process_noise_q), r_(measurement_noise_r) {}

void BiasKalmanFilter::init(float initial_bias) {
    estimated_bias_ = initial_bias;
    initialized_ = true;
}

float BiasKalmanFilter::update(float acs712_current, float ina226_current) {
    float observed_diff = acs712_current - ina226_current;
    
    if (!initialized_) {
        init(observed_diff);
        return estimated_bias_;
    }

    // Predict state (bias is assumed to evolve slowly)
    float p_prior = p_ + q_;

    // Measurement update
    float kalman_gain = p_prior / (p_prior + r_);
    estimated_bias_ = estimated_bias_ + kalman_gain * (observed_diff - estimated_bias_);
    p_ = (1.0f - kalman_gain) * p_prior;

    return estimated_bias_;
}

} // namespace SolarIoT
