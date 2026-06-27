/**
 * forecast.js - Time Series Forecasting Models
 * Implements SES, Holt's Linear, Holt-Winters (Additive), and OLS Linear Regression.
 * Calculates fit metrics (MAE, RMSE) and prediction confidence intervals.
 */

const ForecastingEngine = {
    /**
     * Simple Exponential Smoothing (SES)
     * Suitable for data with no clear trend or seasonality.
     */
    ses: function(data, alpha, forecastSteps) {
        const n = data.length;
        const fitted = new Array(n);
        
        // Initialization: set level to first data point
        let level = data[0];
        fitted[0] = level;
        
        for (let t = 1; t < n; t++) {
            level = alpha * data[t] + (1 - alpha) * level;
            fitted[t] = level;
        }
        
        // Forecast: flat line projection
        const forecast = new Array(forecastSteps);
        for (let h = 0; h < forecastSteps; h++) {
            forecast[h] = level;
        }
        
        const metrics = this.calculateMetrics(data, fitted);
        const confidenceIntervals = this.calculateConfidenceIntervals(metrics.rmse, forecastSteps);
        
        return { fitted, forecast, metrics, confidenceIntervals };
    },

    /**
     * Holt's Linear Trend (Double Exponential Smoothing)
     * Suitable for data with a trend but no seasonality.
     */
    holt: function(data, alpha, beta, forecastSteps) {
        const n = data.length;
        const fitted = new Array(n);
        
        // Initial values
        let level = data[0];
        let trend = data[1] - data[0];
        fitted[0] = level;
        
        for (let t = 1; t < n; t++) {
            const prevLevel = level;
            level = alpha * data[t] + (1 - alpha) * (prevLevel + trend);
            trend = beta * (level - prevLevel) + (1 - beta) * trend;
            fitted[t] = level;
        }
        
        // Forecast: level + h * trend
        const forecast = new Array(forecastSteps);
        for (let h = 0; h < forecastSteps; h++) {
            forecast[h] = level + (h + 1) * trend;
        }
        
        const metrics = this.calculateMetrics(data, fitted);
        const confidenceIntervals = this.calculateConfidenceIntervals(metrics.rmse, forecastSteps);
        
        return { fitted, forecast, metrics, confidenceIntervals };
    },

    /**
     * Holt-Winters Additive Seasonality (Triple Exponential Smoothing)
     * Captures level, trend, and seasonal pattern (e.g. daily cycle of 24 hours).
     */
    holtWinters: function(data, alpha, beta, gamma, period, forecastSteps) {
        const n = data.length;
        if (n < period * 2) {
            // Fall back to Holt's if we don't have enough data
            return this.holt(data, alpha, beta, forecastSteps);
        }
        
        const fitted = new Array(n);
        
        // 1. Initialize Level and Trend
        let sum = 0;
        for (let i = 0; i < period; i++) {
            sum += data[i];
        }
        let level = sum / period;
        
        let trendSum = 0;
        for (let i = 0; i < period; i++) {
            trendSum += (data[i + period] - data[i]) / period;
        }
        let trend = trendSum / period;
        
        // 2. Initialize Seasonals
        const seasonal = new Array(n + forecastSteps);
        for (let i = 0; i < period; i++) {
            seasonal[i] = data[i] - level;
        }
        
        fitted[0] = level + seasonal[0];
        
        // 3. Smoothing loop
        for (let t = 1; t < n; t++) {
            const prevLevel = level;
            const prevTrend = trend;
            
            // Adjust index for seasonal matching
            const sIdx = t - period;
            
            // Smoothed level
            level = alpha * (data[t] - seasonal[t - period]) + (1 - alpha) * (prevLevel + prevTrend);
            
            // Smoothed trend
            trend = beta * (level - prevLevel) + (1 - beta) * prevTrend;
            
            // Smoothed seasonal
            seasonal[t] = gamma * (data[t] - level) + (1 - gamma) * seasonal[t - period];
            
            fitted[t] = level + trend + seasonal[t];
        }
        
        // 4. Forecast projection
        const forecast = new Array(forecastSteps);
        for (let h = 0; h < forecastSteps; h++) {
            const sIdx = n + h - period;
            // Project the seasonal component forward
            seasonal[n + h] = seasonal[n + h - period];
            
            forecast[h] = level + (h + 1) * trend + seasonal[n + h];
        }
        
        const metrics = this.calculateMetrics(data, fitted);
        const confidenceIntervals = this.calculateConfidenceIntervals(metrics.rmse, forecastSteps);
        
        return { fitted, forecast, metrics, confidenceIntervals };
    },

    /**
     * Ordinary Least Squares (OLS) Linear Regression
     * Fits a straight line to the dataset.
     */
    linearRegression: function(data, forecastSteps) {
        const n = data.length;
        const fitted = new Array(n);
        
        // Calculate sums for regression line equation: y = m*x + c
        let sumX = 0;
        let sumY = 0;
        let sumXY = 0;
        let sumXX = 0;
        
        for (let x = 0; x < n; x++) {
            sumX += x;
            sumY += data[x];
            sumXY += x * data[x];
            sumXX += x * x;
        }
        
        const m = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
        const c = (sumY - m * sumX) / n;
        
        // Generate fitted values
        for (let x = 0; x < n; x++) {
            fitted[x] = m * x + c;
        }
        
        // Generate forecast
        const forecast = new Array(forecastSteps);
        for (let h = 0; h < forecastSteps; h++) {
            const x = n + h;
            forecast[h] = m * x + c;
        }
        
        const metrics = this.calculateMetrics(data, fitted);
        const confidenceIntervals = this.calculateConfidenceIntervals(metrics.rmse, forecastSteps);
        
        return { fitted, forecast, metrics, confidenceIntervals };
    },

    /**
     * Calculates model evaluation metrics: MAE (Mean Absolute Error) and RMSE (Root Mean Squared Error)
     */
    calculateMetrics: function(actual, fitted) {
        let absErrorSum = 0;
        let sqErrorSum = 0;
        const n = actual.length;
        
        for (let i = 0; i < n; i++) {
            const error = actual[i] - fitted[i];
            absErrorSum += Math.abs(error);
            sqErrorSum += error * error;
        }
        
        return {
            mae: parseFloat((absErrorSum / n).toFixed(2)),
            rmse: parseFloat(Math.sqrt(sqErrorSum / n).toFixed(2))
        };
    },

    /**
     * Calculates 95% confidence intervals for future forecasts.
     * The uncertainty (variance) propagates over time. Standard error increases by sqrt(h).
     */
    calculateConfidenceIntervals: function(rmse, steps) {
        const upper = new Array(steps);
        const lower = new Array(steps);
        
        // Z-score for 95% confidence interval is 1.96
        const z = 1.96;
        
        for (let h = 0; h < steps; h++) {
            // Standard error of the forecast grows with the square root of the step distance
            const se = rmse * Math.sqrt(h + 1);
            const margin = z * se;
            
            upper[h] = margin;
            lower[h] = margin;
        }
        
        return { upper, lower };
    }
};
