#ifndef BIAS_KALMAN_FILTER_H
#define BIAS_KALMAN_FILTER_H

namespace SolarIoT {

class BiasKalmanFilter {
public:
    // Process noise q_bias for slowly varying bias, measurement noise r_diff for current difference
    BiasKalmanFilter(float process_noise_q = 0.001f, float measurement_noise_r = 0.05f);

    void init(float initial_bias = 0.0f);
    
    // Updates bias estimate using current ACS712 reading vs reference INA226 reading
    float update(float acs712_current, float ina226_current);

    float getEstimatedBias() const { return estimated_bias_; }
    float getCorrectedACS712Current(float raw_acs712_current) const {
        return raw_acs712_current - estimated_bias_;
    }

private:
    float estimated_bias_{0.0f};
    float p_{0.5f};
    float q_{0.001f}; // Process noise for bias drift
    float r_{0.05f};  // Measurement noise
    bool initialized_{false};
};

} // namespace SolarIoT

#endif // BIAS_KALMAN_FILTER_H
