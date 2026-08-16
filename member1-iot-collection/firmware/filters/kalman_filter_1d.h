#ifndef KALMAN_FILTER_1D_H
#define KALMAN_FILTER_1D_H

namespace SolarIoT {

class KalmanFilter1D {
public:
    // Q: Process noise covariance, R: Measurement noise covariance, P: Initial error covariance
    KalmanFilter1D(float process_noise_q = 0.01f, float measurement_noise_r = 0.1f, float initial_p = 1.0f);
    
    void init(float initial_value);
    float update(float measurement);

    float getState() const { return x_; }
    float getCovariance() const { return p_; }

    void setParameters(float q, float r) { q_ = q; r_ = r; }

private:
    float x_{0.0f}; // Estimated state
    float p_{1.0f}; // Error covariance
    float q_{0.01f}; // Process noise covariance
    float r_{0.1f};  // Measurement noise covariance
    bool initialized_{false};
};

} // namespace SolarIoT

#endif // KALMAN_FILTER_1D_H
