/**
 * app.js - Main Application Controller
 * Coordinates UI states, integrates forecasting models, manages Chart.js instances,
 * and handles advanced analytics matrices (correlations and diurnal heatmaps).
 */

document.addEventListener("DOMContentLoaded", () => {
    App.init();
});

const App = {
    // Current state
    state: {
        activeView: "dashboard",
        currentCity: "delhi",
        historicalData: [],
        scenario: null, // { type: 'wildfire'|'lockdown'|'industrial_shutdown', intensity: 1.5 }
        trendParameter: "aqi",
        forecastModel: "hw", // 'hw'|'holt'|'ses'|'lr'
        forecastHorizon: 3, // in days
        modelParams: {
            alpha: 0.20,
            beta: 0.10,
            gamma: 0.15
        },
        scatterType: "wind_pm25"
    },

    // Chart.js instances
    charts: {
        historical: null,
        forecast: null,
        scatter: null,
        sim: null
    },

    // Initialization entry point
    init: function() {
        this.setupNavigation();
        this.setupEventListeners();
        this.setupLogin();
    },

    // Handle credentials check
    setupLogin: function() {
        const loginForm = document.getElementById("login-form");
        const loginScreen = document.getElementById("login-screen");
        const appWrapper = document.getElementById("app-wrapper");
        const loginError = document.getElementById("login-error");

        loginForm.addEventListener("submit", (e) => {
            e.preventDefault();
            const u = document.getElementById("username").value.trim();
            const p = document.getElementById("password").value.trim();

            if (u === "admin" && p === "admin123") {
                // Success!
                loginScreen.style.display = "none";
                appWrapper.style.display = "grid";
                
                // Initialize and render all dashboard features
                this.loadCityData();
                this.updateDashboard();
                this.updateSliderDisplays();
                this.changeView("dashboard");
            } else {
                // Error feedback
                loginError.style.display = "flex";
                // Quick shake animation
                const card = document.querySelector(".login-card");
                card.style.animation = "none";
                setTimeout(() => {
                    card.style.animation = "loginShake 0.4s ease";
                }, 10);
            }
        });
    },

    // UI Tab Navigation handler
    setupNavigation: function() {
        const navItems = document.querySelectorAll(".nav-item");
        navItems.forEach(item => {
            item.addEventListener("click", (e) => {
                const targetView = item.getAttribute("data-view");
                
                // Update active link styling
                navItems.forEach(nav => nav.classList.remove("active"));
                item.classList.add("active");
                
                // Swap views
                this.changeView(targetView);
            });
        });
    },

    // Attach DOM event listeners
    setupEventListeners: function() {
        // City selector
        document.getElementById("city-selector").addEventListener("change", (e) => {
            this.state.currentCity = e.target.value;
            this.loadCityData();
            this.refreshActiveView();
        });

        // Dashboard trend selector
        document.getElementById("trend-parameter").addEventListener("change", (e) => {
            this.state.trendParameter = e.target.value;
            this.updateHistoricalTrendChart();
        });

        // Forecast model selector
        const modelButtons = document.querySelectorAll(".btn-model-select");
        modelButtons.forEach(btn => {
            btn.addEventListener("click", () => {
                modelButtons.forEach(b => b.classList.remove("active"));
                btn.classList.add("active");
                this.state.forecastModel = btn.getAttribute("data-model");
                this.toggleModelParameterControls();
                this.updateForecastView();
            });
        });

        // Forecast parameter sliders
        document.getElementById("slider-alpha").addEventListener("input", (e) => {
            this.state.modelParams.alpha = parseFloat(e.target.value);
            document.getElementById("val-alpha").textContent = this.state.modelParams.alpha.toFixed(2);
            this.updateForecastView();
        });
        document.getElementById("slider-beta").addEventListener("input", (e) => {
            this.state.modelParams.beta = parseFloat(e.target.value);
            document.getElementById("val-beta").textContent = this.state.modelParams.beta.toFixed(2);
            this.updateForecastView();
        });
        document.getElementById("slider-gamma").addEventListener("input", (e) => {
            this.state.modelParams.gamma = parseFloat(e.target.value);
            document.getElementById("val-gamma").textContent = this.state.modelParams.gamma.toFixed(2);
            this.updateForecastView();
        });
        document.getElementById("slider-horizon").addEventListener("input", (e) => {
            this.state.forecastHorizon = parseInt(e.target.value);
            document.getElementById("val-horizon").textContent = this.state.forecastHorizon;
            this.updateForecastView();
        });

        // Analytics scatter parameters selector
        document.getElementById("scatter-parameter").addEventListener("change", (e) => {
            this.state.scatterType = e.target.value;
            this.updateScatterPlot();
        });

        // Scenario simulator selection
        const simCards = document.querySelectorAll(".sim-card");
        simCards.forEach(card => {
            card.addEventListener("click", () => {
                simCards.forEach(c => c.classList.remove("active"));
                card.classList.add("active");
            });
        });

        // Scenario intensity slider
        document.getElementById("slider-sim-intensity").addEventListener("input", (e) => {
            document.getElementById("val-sim-intensity").textContent = parseFloat(e.target.value).toFixed(2);
        });

        // Scenario action buttons
        document.getElementById("btn-apply-sim").addEventListener("click", () => {
            const activeSimCard = document.querySelector(".sim-card.active");
            const simType = activeSimCard.getAttribute("data-scenario");
            const intensity = parseFloat(document.getElementById("slider-sim-intensity").value);
            
            if (simType === "none") {
                this.state.scenario = null;
            } else {
                this.state.scenario = { type: simType, intensity };
            }
            
            this.loadCityData();
            this.updateSimulatorView();
            // Also refresh other dashboards to reflect simulated adjustments
            this.updateDashboard(); 
        });

        document.getElementById("btn-reset-sim").addEventListener("click", () => {
            // Reset UI components
            const simCards = document.querySelectorAll(".sim-card");
            simCards.forEach(c => c.classList.remove("active"));
            document.querySelector('.sim-card[data-scenario="none"]').classList.add("active");
            
            document.getElementById("slider-sim-intensity").value = "1.50";
            document.getElementById("val-sim-intensity").textContent = "1.50";
            
            this.state.scenario = null;
            this.loadCityData();
            this.updateSimulatorView();
            this.updateDashboard();
        });
    },

    // Load or generate data based on current state
    loadCityData: function() {
        // Generate 90 days of hourly data (2160 data points)
        this.state.historicalData = generateHistoricalData(this.state.currentCity, 90, this.state.scenario);
    },

    // Swap view panel visibility
    changeView: function(viewId) {
        this.state.activeView = viewId;
        
        // Hide all views
        document.querySelectorAll(".view-panel").forEach(panel => {
            panel.classList.remove("active");
        });
        
        // Show target view
        const targetPanel = document.getElementById("view-" + viewId);
        if (targetPanel) {
            targetPanel.classList.add("active");
        }
        
        // Customize headers
        const titleEl = document.getElementById("page-title");
        const descEl = document.getElementById("page-description");
        
        if (viewId === "dashboard") {
            titleEl.textContent = "AQI Dashboard & Insights";
            descEl.textContent = "Real-time analysis and historical monitoring profiles.";
            this.updateDashboard();
        } else if (viewId === "forecast") {
            titleEl.textContent = "Time Series Forecast Model";
            descEl.textContent = "Compute statistical future projections using client-side algorithms.";
            this.toggleModelParameterControls();
            this.updateForecastView();
        } else if (viewId === "analytics") {
            titleEl.textContent = "Advanced Environmental Analytics";
            descEl.textContent = "Evaluate statistical correlations and atmospheric dispersion maps.";
            this.updateAnalyticsView();
        } else if (viewId === "simulator") {
            titleEl.textContent = "What-If Scenario Simulator";
            descEl.textContent = "Inject atmospheric pollution anomalies to evaluate forecasting resilience.";
            this.updateSimulatorView();
        } else if (viewId === "methodology") {
            titleEl.textContent = "Project Methodology & Mathematics";
            descEl.textContent = "Standard chemical guidelines and statistical forecast formulations.";
            // Trigger MathJax re-render in case it was loaded dynamically
            if (window.MathJax) {
                MathJax.typesetPromise();
            }
        }
    },

    // Helper to refresh charts when city changes
    refreshActiveView: function() {
        this.changeView(this.state.activeView);
    },

    // Dynamic slider visual indicator updates
    updateSliderDisplays: function() {
        document.getElementById("val-alpha").textContent = this.state.modelParams.alpha.toFixed(2);
        document.getElementById("val-beta").textContent = this.state.modelParams.beta.toFixed(2);
        document.getElementById("val-gamma").textContent = this.state.modelParams.gamma.toFixed(2);
        document.getElementById("val-horizon").textContent = this.state.forecastHorizon;
    },

    // Show/Hide sliders based on selected model
    toggleModelParameterControls: function() {
        const m = this.state.forecastModel;
        const alphaEl = document.getElementById("group-alpha");
        const betaEl = document.getElementById("group-beta");
        const gammaEl = document.getElementById("group-gamma");
        
        // Hide all parameter sliders by default
        alphaEl.style.display = "none";
        betaEl.style.display = "none";
        gammaEl.style.display = "none";
        
        if (m === "ses") {
            alphaEl.style.display = "flex";
        } else if (m === "holt") {
            alphaEl.style.display = "flex";
            betaEl.style.display = "flex";
        } else if (m === "hw") {
            alphaEl.style.display = "flex";
            betaEl.style.display = "flex";
            gammaEl.style.display = "flex";
        }
        
        // Linear regression needs no parameters
    },

    // -------------------------------------------------------------
    // DASHBOARD VIEW LOGIC
    // -------------------------------------------------------------
    updateDashboard: function() {
        const data = this.state.historicalData;
        if (data.length === 0) return;
        
        // Get the latest reading (the current state)
        const latest = data[data.length - 1];
        
        // 1. Weather widgets
        document.getElementById("weather-temp").textContent = `${latest.temp}°C`;
        document.getElementById("weather-humidity").textContent = `${latest.humidity}%`;
        document.getElementById("weather-wind").textContent = `${latest.windSpeed} km/h`;
        
        // 2. AQI speedometer gauge
        document.getElementById("aqi-value").textContent = latest.aqi;
        const cat = getAQICategory(latest.aqi);
        const catEl = document.getElementById("aqi-category");
        catEl.textContent = cat.category;
        catEl.className = "gauge-aqi-category " + cat.class;
        catEl.style.backgroundColor = cat.color;
        catEl.style.color = cat.textColor;
        
        // Rotate gauge needle: AQI range 0-500 maps to -90deg to 90deg (180deg sweep)
        const needle = document.getElementById("gauge-needle");
        const cappedAqi = Math.min(500, Math.max(0, latest.aqi));
        const rotation = -90 + (cappedAqi / 500) * 180;
        needle.style.transform = `translateX(-50%) rotate(${rotation}deg)`;
        
        // SVG track fill dashoffset
        const path = document.getElementById("gauge-fill");
        const maxOffset = 282.7; // circumference of semicircle (pi * r = 3.14 * 90 ≈ 282.7)
        const progress = cappedAqi / 500;
        path.style.strokeDashoffset = maxOffset - (progress * maxOffset);
        
        // 3. Update main pollutants
        this.updatePollutantBox("pm25", latest.pm25, latest.aqiPm25, 150.4); // Standard threshold caps
        this.updatePollutantBox("pm10", latest.pm10, latest.aqiPm10, 254.0);
        this.updatePollutantBox("o3", latest.o3, latest.aqiO3, 0.105);
        this.updatePollutantBox("no2", latest.no2, latest.aqiNo2, 100.0);
        this.updatePollutantBox("so2", latest.so2, latest.aqiSo2, 75.0);
        this.updatePollutantBox("co", latest.co, latest.aqiCo, 9.4);
        
        // 4. Update health recommendations
        const adviceObj = getHealthAdvice(latest.aqi);
        document.getElementById("health-title").textContent = adviceObj.title;
        
        const healthIcon = document.getElementById("health-icon");
        healthIcon.className = "fa-solid " + adviceObj.icon;
        document.getElementById("health-icon-bg").style.backgroundColor = cat.color + "25"; // transparent accent
        document.getElementById("health-icon-bg").style.color = cat.color;
        
        const tipsEl = document.getElementById("health-tips");
        tipsEl.innerHTML = "";
        adviceObj.advice.forEach(tip => {
            const li = document.createElement("li");
            li.textContent = tip;
            // set accent color for icon bullet
            li.style.setProperty('--primary', cat.color);
            tipsEl.appendChild(li);
        });
        
        // 5. Redraw historical trend chart
        this.updateHistoricalTrendChart();
    },

    updatePollutantBox: function(id, val, subAqi, standardCap) {
        document.getElementById(`val-${id}`).textContent = val;
        document.getElementById(`aqi-${id}`).textContent = `AQI ${subAqi}`;
        
        // Fill progress bar (capped at standard threshold)
        const fill = document.getElementById(`fill-${id}`);
        const pct = Math.min(100, (val / standardCap) * 100);
        fill.style.width = `${pct}%`;
        
        // Set bar color based on sub-AQI
        const pollutantCat = getAQICategory(subAqi);
        fill.style.backgroundColor = pollutantCat.color;
    },

    updateHistoricalTrendChart: function() {
        const ctx = document.getElementById("historicalChart").getContext("2d");
        const param = this.state.trendParameter;
        
        // Extract last 30 days of hourly data, take daily averages to make the trend clean
        const days = 30;
        const totalHours = days * 24;
        const sliceData = this.state.historicalData.slice(-totalHours);
        
        const dailyAverages = [];
        const labels = [];
        
        for (let d = 0; d < days; d++) {
            const daySlice = sliceData.slice(d * 24, (d + 1) * 24);
            if (daySlice.length === 0) continue;
            
            let sum = 0;
            daySlice.forEach(h => sum += h[param]);
            
            dailyAverages.push(parseFloat((sum / daySlice.length).toFixed(param === "co" || param === "o3" ? 3 : 1)));
            
            // Generate simple label (e.g. June 15)
            const dateObj = new Date(daySlice[0].timestamp);
            labels.push(dateObj.toLocaleDateString("en-US", { month: "short", day: "numeric" }));
        }
        
        // Destroy existing instance to prevent overlapping hover bugs
        if (this.charts.historical) {
            this.charts.historical.destroy();
        }
        
        let labelName = "AQI Value";
        let colorTheme = "#3B82F6";
        if (param === "pm25") { labelName = "PM2.5 (µg/m³)"; colorTheme = "#10B981"; }
        if (param === "pm10") { labelName = "PM10 (µg/m³)"; colorTheme = "#F59E0B"; }
        if (param === "o3") { labelName = "O3 (ppm)"; colorTheme = "#8B5CF6"; }
        if (param === "no2") { labelName = "NO2 (ppb)"; colorTheme = "#EF4444"; }
        
        this.charts.historical = new Chart(ctx, {
            type: "line",
            data: {
                labels: labels,
                datasets: [{
                    label: labelName,
                    data: dailyAverages,
                    borderColor: colorTheme,
                    backgroundColor: colorTheme + "1a", // light transparent fill
                    borderWidth: 3,
                    fill: true,
                    tension: 0.3,
                    pointRadius: 4,
                    pointHoverRadius: 6,
                    pointBackgroundColor: colorTheme,
                    pointBorderColor: "#0B0F19",
                    pointBorderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false }
                },
                scales: {
                    x: {
                        grid: { color: "rgba(255, 255, 255, 0.03)" },
                        ticks: { color: "#9CA3AF", font: { size: 10 } }
                    },
                    y: {
                        grid: { color: "rgba(255, 255, 255, 0.05)" },
                        ticks: { color: "#9CA3AF", font: { size: 10 } }
                    }
                }
            }
        });
    },

    // -------------------------------------------------------------
    // FORECASTING VIEW LOGIC
    // -------------------------------------------------------------
    updateForecastView: function() {
        const ctx = document.getElementById("forecastChart").getContext("2d");
        const model = this.state.forecastModel;
        const horizonDays = this.state.forecastHorizon;
        const horizonHours = horizonDays * 24;
        const params = this.state.modelParams;
        
        // We train the model on the last 30 days of hourly data (720 points)
        const trainHours = 30 * 24;
        const trainData = this.state.historicalData.slice(-trainHours).map(h => h.aqi);
        
        let result;
        if (model === "ses") {
            result = ForecastingEngine.ses(trainData, params.alpha, horizonHours);
            document.getElementById("model-badge").textContent = `Simple Exponential Smoothing (α = ${params.alpha.toFixed(2)})`;
        } else if (model === "holt") {
            result = ForecastingEngine.holt(trainData, params.alpha, params.beta, horizonHours);
            document.getElementById("model-badge").textContent = `Holt's Linear Trend (α = ${params.alpha.toFixed(2)}, β = ${params.beta.toFixed(2)})`;
        } else if (model === "hw") {
            result = ForecastingEngine.holtWinters(trainData, params.alpha, params.beta, params.gamma, 24, horizonHours);
            document.getElementById("model-badge").textContent = `Holt-Winters Additive Model (α = ${params.alpha.toFixed(2)}, β = ${params.beta.toFixed(2)}, γ = ${params.gamma.toFixed(2)})`;
        } else {
            result = ForecastingEngine.linearRegression(trainData, horizonHours);
            document.getElementById("model-badge").textContent = "Linear Regression (Ordinary Least Squares)";
        }
        
        // Update stats metrics
        document.getElementById("metric-mae").textContent = result.metrics.mae;
        document.getElementById("metric-rmse").textContent = result.metrics.rmse;
        
        // Prepare chart visual data:
        // We display the last 5 days of history (120 points) + forecasted hours
        const displayHistoryHours = 5 * 24;
        const fullHistory = this.state.historicalData.slice(-displayHistoryHours);
        
        const historyLabels = fullHistory.map(h => {
            const d = new Date(h.timestamp);
            return d.toLocaleDateString("en-US", { month: "short", day: "numeric" }) + " " + d.getHours() + ":00";
        });
        
        // Generate forecast time labels
        const lastTime = new Date(fullHistory[fullHistory.length - 1].timestamp);
        const forecastLabels = [];
        for (let i = 1; i <= horizonHours; i++) {
            const nextTime = new Date(lastTime.getTime() + i * 60 * 60 * 1000);
            forecastLabels.push(nextTime.toLocaleDateString("en-US", { month: "short", day: "numeric" }) + " " + nextTime.getHours() + ":00");
        }
        
        const allLabels = [...historyLabels, ...forecastLabels];
        
        // Datasets
        // 1. Actual historical values
        const actualDatasetData = fullHistory.map(h => h.aqi);
        // Pad forecast range with null
        for (let i = 0; i < horizonHours; i++) actualDatasetData.push(null);
        
        // 2. Fitted values (aligned with history)
        // We align fitted values to history display.
        // The result.fitted array contains fits for the entire training set.
        // We extract the last 'displayHistoryHours' of the fitted array.
        const fittedDisplay = result.fitted.slice(-displayHistoryHours);
        const fittedDatasetData = [...fittedDisplay];
        // Connect the last fitted value to the first forecast value visually
        fittedDatasetData.push(result.forecast[0]); 
        for (let i = 1; i < horizonHours; i++) fittedDatasetData.push(null);
        
        // 3. Forecast values (aligned with forecast range)
        const forecastDatasetData = new Array(displayHistoryHours).fill(null);
        // Connect the last actual value to the first forecast value visually
        forecastDatasetData[displayHistoryHours - 1] = fullHistory[fullHistory.length - 1].aqi;
        result.forecast.forEach(f => forecastDatasetData.push(Math.max(0, Math.round(f))));
        
        // 4. Shaded Confidence Interval limits
        const upperCI = new Array(displayHistoryHours).fill(null);
        const lowerCI = new Array(displayHistoryHours).fill(null);
        
        // Connect first point to actual level
        upperCI[displayHistoryHours - 1] = fullHistory[fullHistory.length - 1].aqi;
        lowerCI[displayHistoryHours - 1] = fullHistory[fullHistory.length - 1].aqi;
        
        result.forecast.forEach((f, idx) => {
            const upperVal = Math.round(f + result.confidenceIntervals.upper[idx]);
            const lowerVal = Math.max(0, Math.round(f - result.confidenceIntervals.lower[idx]));
            upperCI.push(upperVal);
            lowerCI.push(lowerVal);
        });
        
        if (this.charts.forecast) {
            this.charts.forecast.destroy();
        }
        
        this.charts.forecast = new Chart(ctx, {
            type: "line",
            data: {
                labels: allLabels,
                datasets: [
                    {
                        label: "Historical Actual",
                        data: actualDatasetData,
                        borderColor: "#9CA3AF",
                        borderWidth: 2,
                        pointRadius: 0,
                        fill: false
                    },
                    {
                        label: "Model Training Fit",
                        data: fittedDatasetData,
                        borderColor: "rgba(16, 185, 129, 0.6)",
                        borderDash: [5, 5],
                        borderWidth: 2,
                        pointRadius: 0,
                        fill: false
                    },
                    {
                        label: "Model Forecast Projection",
                        data: forecastDatasetData,
                        borderColor: "#3B82F6",
                        borderWidth: 3,
                        pointRadius: 0,
                        fill: false
                    },
                    {
                        label: "Upper Bound 95%",
                        data: upperCI,
                        borderColor: "transparent",
                        pointRadius: 0,
                        fill: false
                    },
                    {
                        label: "Confidence Interval (95%)",
                        data: lowerCI,
                        borderColor: "transparent",
                        backgroundColor: "rgba(59, 130, 246, 0.12)",
                        pointRadius: 0,
                        fill: "-1" // fill area to Upper Bound
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        labels: { color: "#F3F4F6", boxWidth: 15, font: { size: 10 } }
                    }
                },
                scales: {
                    x: {
                        grid: { color: "rgba(255, 255, 255, 0.02)" },
                        ticks: {
                            color: "#9CA3AF",
                            font: { size: 8 },
                            maxTicksLimit: 12
                        }
                    },
                    y: {
                        grid: { color: "rgba(255, 255, 255, 0.05)" },
                        ticks: { color: "#9CA3AF", font: { size: 10 } }
                    }
                }
            }
        });
    },

    // -------------------------------------------------------------
    // ADVANCED ANALYTICS VIEW LOGIC
    // -------------------------------------------------------------
    updateAnalyticsView: function() {
        this.renderCorrelationMatrix();
        this.updateScatterPlot();
        this.renderDiurnalHeatmap();
    },

    renderCorrelationMatrix: function() {
        const container = document.getElementById("corr-matrix-container");
        container.innerHTML = "";
        
        const variables = ["Temp", "Humid", "Wind", "PM2.5", "PM10", "Ozone"];
        const keys = ["temp", "humidity", "windSpeed", "pm25", "pm10", "o3"];
        
        // 1. Render Top Header cells
        // Empty top-left cell
        const emptyCell = document.createElement("div");
        emptyCell.className = "corr-header-cell";
        container.appendChild(emptyCell);
        
        variables.forEach(v => {
            const cell = document.createElement("div");
            cell.className = "corr-header-cell";
            cell.textContent = v;
            container.appendChild(cell);
        });
        
        // 2. Compute and render row cells
        for (let r = 0; r < keys.length; r++) {
            const label = document.createElement("div");
            label.className = "corr-row-label";
            label.textContent = variables[r];
            container.appendChild(label);
            
            const array1 = this.state.historicalData.map(h => h[keys[r]]);
            
            for (let c = 0; c < keys.length; c++) {
                const array2 = this.state.historicalData.map(h => h[keys[c]]);
                const coeff = this.calculateCorrelation(array1, array2);
                
                const cell = document.createElement("div");
                cell.className = "corr-cell";
                cell.textContent = coeff.toFixed(2);
                
                // Color cell based on correlation coefficient
                // positive = red hue, negative = blue hue, neutral = dark transparent
                let bg = "rgba(255,255,255,0.03)";
                let txt = "var(--text-secondary)";
                if (coeff > 0.05) {
                    bg = `rgba(239, 68, 68, ${coeff * 0.75})`;
                    txt = "#ffffff";
                } else if (coeff < -0.05) {
                    bg = `rgba(59, 130, 246, ${Math.abs(coeff) * 0.75})`;
                    txt = "#ffffff";
                }
                
                cell.style.backgroundColor = bg;
                cell.style.color = txt;
                container.appendChild(cell);
            }
        }
    },

    // Pearson Correlation coefficient calculation
    calculateCorrelation: function(x, y) {
        const n = x.length;
        if (n === 0) return 0;
        
        let sumX = 0, sumY = 0, sumXY = 0, sumXX = 0, sumYY = 0;
        
        for (let i = 0; i < n; i++) {
            sumX += x[i];
            sumY += y[i];
            sumXY += x[i] * y[i];
            sumXX += x[i] * x[i];
            sumYY += y[i] * y[i];
        }
        
        const num = (n * sumXY) - (sumX * sumY);
        const den = Math.sqrt(((n * sumXX) - (sumX * sumX)) * ((n * sumYY) - (sumY * sumY)));
        
        if (den === 0) return 0;
        return num / den;
    },

    updateScatterPlot: function() {
        const ctx = document.getElementById("scatterChart").getContext("2d");
        const type = this.state.scatterType;
        
        let xKey, yKey, xLabel, yLabel, dotColor;
        
        if (type === "wind_pm25") {
            xKey = "windSpeed";
            yKey = "pm25";
            xLabel = "Wind Speed (km/h)";
            yLabel = "PM2.5 (µg/m³)";
            dotColor = "rgba(16, 185, 129, 0.4)";
        } else if (type === "temp_o3") {
            xKey = "temp";
            yKey = "o3";
            xLabel = "Temperature (°C)";
            yLabel = "Ozone (ppm)";
            dotColor = "rgba(139, 92, 246, 0.4)";
        } else {
            xKey = "humidity";
            yKey = "pm25";
            xLabel = "Relative Humidity (%)";
            yLabel = "PM2.5 (µg/m³)";
            dotColor = "rgba(59, 130, 246, 0.4)";
        }
        
        // Take a sub-sample of historical data (e.g. 240 hours = last 10 days) to keep scatter visual clean
        const samples = this.state.historicalData.slice(-240).map(h => ({
            x: h[xKey],
            y: h[yKey]
        }));
        
        if (this.charts.scatter) {
            this.charts.scatter.destroy();
        }
        
        this.charts.scatter = new Chart(ctx, {
            type: "scatter",
            data: {
                datasets: [{
                    label: "Observations",
                    data: samples,
                    backgroundColor: dotColor,
                    borderColor: "transparent",
                    pointRadius: 5,
                    pointHoverRadius: 7
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false }
                },
                scales: {
                    x: {
                        grid: { color: "rgba(255,255,255,0.03)" },
                        ticks: { color: "#9CA3AF" },
                        title: { display: true, text: xLabel, color: "#9CA3AF", font: { size: 10 } }
                    },
                    y: {
                        grid: { color: "rgba(255,255,255,0.03)" },
                        ticks: { color: "#9CA3AF" },
                        title: { display: true, text: yLabel, color: "#9CA3AF", font: { size: 10 } }
                    }
                }
            }
        });
    },

    renderDiurnalHeatmap: function() {
        const grid = document.getElementById("diurnal-grid-container");
        grid.innerHTML = "";
        
        const header = document.getElementById("diurnal-hours-header");
        header.innerHTML = "";
        
        // Render Hour indicators (0 to 23)
        const emptyLbl = document.createElement("div");
        emptyLbl.style.width = "60px";
        header.appendChild(emptyLbl);
        
        for (let h = 0; h < 24; h++) {
            const hCell = document.createElement("div");
            hCell.className = "diurnal-hour-label";
            // Show alternate hour numbers to save space
            hCell.textContent = h % 4 === 0 ? `${h}h` : "";
            header.appendChild(hCell);
        }
        
        const daysOfWeek = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
        
        // Compute matrix averages: Day of Week (0-6) x Hour of Day (0-23)
        const matrix = Array.from({ length: 7 }, () => Array(24).fill(0));
        const counts = Array.from({ length: 7 }, () => Array(24).fill(0));
        
        this.state.historicalData.forEach(item => {
            const dateObj = new Date(item.timestamp);
            const d = dateObj.getDay();
            const h = dateObj.getHours();
            
            matrix[d][h] += item.aqi;
            counts[d][h]++;
        });
        
        // Render Row by Row
        for (let d = 0; d < 7; d++) {
            const row = document.createElement("div");
            row.className = "diurnal-grid";
            
            const dayLabel = document.createElement("div");
            dayLabel.className = "diurnal-label";
            dayLabel.textContent = daysOfWeek[d];
            row.appendChild(dayLabel);
            
            for (let h = 0; h < 24; h++) {
                const avgAqi = counts[d][h] > 0 ? Math.round(matrix[d][h] / counts[d][h]) : 0;
                
                const cell = document.createElement("div");
                cell.className = "diurnal-cell";
                cell.setAttribute("title", `${daysOfWeek[d]} ${h}:00 - Avg AQI: ${avgAqi}`);
                
                // Color codes based on standard EPA categories
                const catObj = getAQICategory(avgAqi);
                cell.style.backgroundColor = catObj.color;
                
                // Custom opacity based on AQI value inside its category bounds
                // to add smooth gradations to the heatmap
                let opacity = 0.35 + (avgAqi % 100) / 200;
                if (avgAqi > 300) opacity = 1.0;
                cell.style.opacity = opacity;
                
                row.appendChild(cell);
            }
            grid.appendChild(row);
        }
    },

    // -------------------------------------------------------------
    // SCENARIO SIMULATOR VIEW LOGIC
    // -------------------------------------------------------------
    updateSimulatorView: function() {
        const ctx = document.getElementById("simChart").getContext("2d");
        
        // We compare two trends over the last 30 days:
        // 1. Normal baseline (which we generate on-the-fly with scenario=null)
        // 2. Current active dataset (which might have a scenario injected)
        const days = 30;
        const hours = days * 24;
        
        const baselineData = generateHistoricalData(this.state.currentCity, days, null);
        const currentData = this.state.historicalData.slice(-hours);
        
        const labels = currentData.map((h, idx) => {
            if (idx % 24 === 0) {
                const d = new Date(h.timestamp);
                return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
            }
            return "";
        });
        
        const baselineAqi = baselineData.map(h => h.aqi);
        const scenarioAqi = currentData.map(h => h.aqi);
        
        if (this.charts.sim) {
            this.charts.sim.destroy();
        }
        
        const activeSimCard = document.querySelector(".sim-card.active");
        const scenarioName = activeSimCard ? activeSimCard.querySelector(".sim-title").textContent : "Active Preset";
        
        this.charts.sim = new Chart(ctx, {
            type: "line",
            data: {
                labels: labels,
                datasets: [
                    {
                        label: "Normal Trend (Baseline)",
                        data: baselineAqi,
                        borderColor: "rgba(156, 163, 175, 0.4)",
                        borderWidth: 2,
                        pointRadius: 0,
                        fill: false
                    },
                    {
                        label: `Modified Trend (${scenarioName})`,
                        data: scenarioAqi,
                        borderColor: this.state.scenario ? "#EF4444" : "#3B82F6",
                        borderWidth: 3,
                        pointRadius: 0,
                        fill: false
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        labels: { color: "#F3F4F6", font: { size: 10 } }
                    }
                },
                scales: {
                    x: {
                        grid: { color: "rgba(255,255,255,0.02)" },
                        ticks: { color: "#9CA3AF" }
                    },
                    y: {
                        grid: { color: "rgba(255,255,255,0.05)" },
                        ticks: { color: "#9CA3AF" }
                    }
                }
            }
        });
    }
};
