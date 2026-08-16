#include "kalman_filter_1d.h"

namespace SolarIoT {

KalmanFilter1D::KalmanFilter1D(float process_noise_q, float measurement_noise_r, float initial_p)
    : q_(process_noise_q), r_(measurement_noise_r), p_(initial_p) {}

void KalmanFilter1D::init(float initial_value) {
    x_ = initial_value;
    initialized_ = true;
}

float KalmanFilter1D::update(float measurement) {
    if (!initialized_) {
        init(measurement);
        return x_;
    }

    // Prediction step
    // x_k|k-1 = x_k-1|k-1
    float p_prior = p_ + q_;

    // Measurement update step
    float kalman_gain = p_prior / (p_prior + r_);
    x_ = x_ + kalman_gain * (measurement - x_);
    p_ = (1.0f - kalman_gain) * p_prior;

    return x_;
}

} // namespace SolarIoT
