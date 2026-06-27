# EnviroCast: Air Quality Index (AQI) Forecasting & Analytics Dashboard

An interactive, client-side web application designed as an internship project to visualize, analyze, and forecast urban Air Quality Index (AQI). The dashboard utilizes statistical time-series forecasting models implemented directly in vanilla JavaScript to project AQI trends and pollutant concentrations, showing future projections alongside their corresponding uncertainty bounds.

---

## 🌟 Key Features

1. **Real-time AQI Gauge**: 
   - Speedometer gauge displaying current AQI based on the standard US EPA breakpoint formulas.
   - Breakdown of 6 core pollutants ($PM_{2.5}$, $PM_{10}$, $O_3$, $NO_2$, $SO_2$, $CO$) with color-coded classification indexes.
   - Dynamic health recommendation engine suggesting protective actions.

2. **Statistical Forecasting Engine**:
   - Offers 4 customizable time-series forecasting algorithms:
     - **Simple Exponential Smoothing (SES)**: For stable baselines with no trend/seasonality.
     - **Holt's Linear Trend**: Captures upward/downward growth trends.
     - **Holt-Winters (Additive Seasonality)**: Accounts for both trend and daily diurnal cycles ($period = 24$ hours).
     - **Linear Regression (Ordinary Least Squares)**: Projects long-term linear baseline trends.
   - **Hyperparameter Tuning**: Interactive sliders to adjust smoothing parameters ($\alpha$, $\beta$, $\gamma$) and forecast horizon in real-time.
   - **Confidence Intervals**: Renders the 95% uncertainty propagation envelope (error bounds).
   - **Error Metrics**: Displays real-time fit metrics including Mean Absolute Error (MAE) and Root Mean Squared Error (RMSE).

3. **Advanced Environmental Analytics**:
   - **Correlation Matrix**: Pearson correlation coefficients ($r$) illustrating relationships between meteorological parameters (Temp, Humidity, Wind Speed) and primary pollutants.
   - **Scatter Plots**: Visualizes correlations like Wind Speed vs. PM2.5 (stagnation/dispersion) and Temp vs. Ozone (photochemical reaction rates).
   - **Diurnal Heatmap**: A $7 \times 24$ grid mapping Hour of Day vs. Day of Week, highlighting peak pollution hours (rush hour spikes).

4. **Scenario Simulator (What-If Analysis)**:
   - Evaluates system stability and forecast adaptability.
   - Allows users to inject anomalies like "Wildfires", "Industrial Shutdowns", or "Traffic Lockdowns" into history to observe how models adapt to structural shocks.

5. **Methodology & Mathematics Section**:
   - An academic reference sheet displaying LaTeX formulas for AQI interpolation and time-series smoothing models.

---

## 🛠️ Technology Stack

- **Structure**: Semantic HTML5.
- **Styling**: Modern, responsive CSS3 featuring glassmorphism overlays, fluid grid layouts, and custom-defined dark-mode variables.
- **Logic**: Vanilla ES6+ JavaScript.
- **Data Visualization**: [Chart.js](https://www.chartjs.org/) (loaded via CDN) for responsive, animated graphs.
- **Math Formatting**: [MathJax](https://www.mathjax.org/) (loaded via CDN) to render mathematical equations.
- **Icons**: FontAwesome Icons (loaded via CDN).

---

## 📐 Mathematical Formulation

### 1. AQI Breakpoint Equation (US EPA standard)
For a concentration $C_p$ of pollutant $p$:
$$I_p = \frac{I_{Hi} - I_{Lo}}{BP_{Hi} - BP_{Lo}} \cdot (C_p - BP_{Lo}) + I_{Lo}$$
Where $BP_{Hi}$ and $BP_{Lo}$ represent the concentration breakpoints, and $I_{Hi}$, $I_{Lo}$ represent the corresponding AQI boundaries. The overall AQI is:
$$AQI = \max(I_{PM2.5}, I_{PM10}, I_{O3}, I_{NO2}, I_{SO2}, I_{CO})$$

### 2. Holt-Winters Additive Seasonality ($p = 24$ hours)
- **Level**: $L_t = \alpha (Y_t - S_{t-p}) + (1-\alpha)(L_{t-1} + T_{t-1})$
- **Trend**: $T_t = \beta (L_t - L_{t-1}) + (1-\beta)T_{t-1}$
- **Seasonal**: $S_t = \gamma (Y_t - L_{t-1} - T_{t-1}) + (1-\gamma)S_{t-p}$
- **Forecast**: $\hat{Y}_{t+h|t} = L_t + h T_t + S_{t+h-p(k+1)}$

---

## 📂 Project Directory Structure

```text
aqi-forecasting-dashboard/
│
├── index.html       # Single-page application markup & dashboard views
├── styles.css       # Core styling system (dark mode variables, glassmorphism, responsive grids)
├── data.js         # Seeded deterministic dataset generator & US EPA breakpoint formulas
├── forecast.js     # Forecasting models (SES, Holt, Holt-Winters, OLS, metrics)
├── app.js          # Controller coordinating views, sliders, and Chart.js instances
└── README.md        # Project documentation
```

---

## 🚀 How to Run the Project

Since this project is completely client-side and self-contained, **it requires no build steps or backend servers**. 

1. Ensure you have a modern web browser installed (e.g., Chrome, Edge, Safari, Firefox).
2. Simply double-click `index.html` to open it in your browser, or open it via a local file browser.
3. Select different cities from the header dropdown to view their datasets, adjust the forecasting models and sliders on the **Forecasting Model** tab, or run simulated disaster events on the **Scenario Simulator** tab.
INTERNID-CITS2508
