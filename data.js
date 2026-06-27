/**
 * data.js - Deterministic Realistic Air Quality & Weather Dataset Generator
 * Implements CPCB & US EPA AQI Calculation and City Profiles
 */

// Simple Seedable Pseudo-Random Number Generator for deterministic dataset generation
function SeededRandom(seed) {
    this.seed = seed;
    this.next = function() {
        // LCG (Linear Congruential Generator) parameters
        this.seed = (this.seed * 9301 + 49297) % 233280;
        return this.seed / 233280;
    };
    // Box-Muller transform for normal distribution
    this.nextGaussian = function(mean = 0, stdDev = 1) {
        let u1 = this.next();
        let u2 = this.next();
        // Prevent log(0)
        if (u1 === 0) u1 = 0.0001;
        let randStdNormal = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
        return mean + stdDev * randStdNormal;
    };
}

// EPA Breakpoints for AQI calculation
const AQI_BREAKPOINTS = {
    pm25: [
        { bpLow: 0.0, bpHigh: 12.0, aqiLow: 0, aqiHigh: 50 },
        { bpLow: 12.1, bpHigh: 35.4, aqiLow: 51, aqiHigh: 100 },
        { bpLow: 35.5, bpHigh: 55.4, aqiLow: 101, aqiHigh: 150 },
        { bpLow: 55.5, bpHigh: 150.4, aqiLow: 151, aqiHigh: 200 },
        { bpLow: 150.5, bpHigh: 250.4, aqiLow: 201, aqiHigh: 300 },
        { bpLow: 250.5, bpHigh: 350.4, aqiLow: 301, aqiHigh: 400 },
        { bpLow: 350.5, bpHigh: 500.4, aqiLow: 401, aqiHigh: 500 }
    ],
    pm10: [
        { bpLow: 0, bpHigh: 54, aqiLow: 0, aqiHigh: 50 },
        { bpLow: 55, bpHigh: 154, aqiLow: 51, aqiHigh: 100 },
        { bpLow: 155, bpHigh: 254, aqiLow: 101, aqiHigh: 150 },
        { bpLow: 255, bpHigh: 354, aqiLow: 151, aqiHigh: 200 },
        { bpLow: 355, bpHigh: 424, aqiLow: 201, aqiHigh: 300 },
        { bpLow: 425, bpHigh: 504, aqiLow: 301, aqiHigh: 400 },
        { bpLow: 505, bpHigh: 604, aqiLow: 401, aqiHigh: 500 }
    ],
    o3: [ // ppm
        { bpLow: 0.000, bpHigh: 0.054, aqiLow: 0, aqiHigh: 50 },
        { bpLow: 0.055, bpHigh: 0.070, aqiLow: 51, aqiHigh: 100 },
        { bpLow: 0.071, bpHigh: 0.085, aqiLow: 101, aqiHigh: 150 },
        { bpLow: 0.086, bpHigh: 0.105, aqiLow: 151, aqiHigh: 200 },
        { bpLow: 0.106, bpHigh: 0.200, aqiLow: 201, aqiHigh: 300 },
        { bpLow: 0.201, bpHigh: 0.600, aqiLow: 301, aqiHigh: 500 }
    ],
    no2: [ // ppb
        { bpLow: 0, bpHigh: 53, aqiLow: 0, aqiHigh: 50 },
        { bpLow: 54, bpHigh: 100, aqiLow: 51, aqiHigh: 100 },
        { bpLow: 101, bpHigh: 360, aqiLow: 101, aqiHigh: 150 },
        { bpLow: 361, bpHigh: 649, aqiLow: 151, aqiHigh: 200 },
        { bpLow: 650, bpHigh: 1249, aqiLow: 201, aqiHigh: 300 },
        { bpLow: 1250, bpHigh: 2049, aqiLow: 301, aqiHigh: 500 }
    ],
    so2: [ // ppb
        { bpLow: 0, bpHigh: 35, aqiLow: 0, aqiHigh: 50 },
        { bpLow: 36, bpHigh: 75, aqiLow: 51, aqiHigh: 100 },
        { bpLow: 76, bpHigh: 185, aqiLow: 101, aqiHigh: 150 },
        { bpLow: 186, bpHigh: 304, aqiLow: 151, aqiHigh: 200 },
        { bpLow: 305, bpHigh: 604, aqiLow: 201, aqiHigh: 300 },
        { bpLow: 605, bpHigh: 1004, aqiLow: 301, aqiHigh: 500 }
    ],
    co: [ // ppm
        { bpLow: 0.0, bpHigh: 4.4, aqiLow: 0, aqiHigh: 50 },
        { bpLow: 4.5, bpHigh: 9.4, aqiLow: 51, aqiHigh: 100 },
        { bpLow: 9.5, bpHigh: 12.4, aqiLow: 101, aqiHigh: 150 },
        { bpLow: 12.5, bpHigh: 15.4, aqiLow: 151, aqiHigh: 200 },
        { bpLow: 15.5, bpHigh: 30.4, aqiLow: 201, aqiHigh: 300 },
        { bpLow: 30.5, bpHigh: 50.4, aqiLow: 301, aqiHigh: 500 }
    ]
};

// Calculate linear interpolation for AQI based on pollutant value
function calculatePollutantAQI(pollutant, value) {
    const bps = AQI_BREAKPOINTS[pollutant];
    if (!bps) return 0;
    
    // Cap value at max breakpoint
    const maxBp = bps[bps.length - 1];
    let val = Math.max(0, value);
    if (val > maxBp.bpHigh) {
        val = maxBp.bpHigh;
    }
    
    for (let bp of bps) {
        if (val >= bp.bpLow && val <= bp.bpHigh) {
            const aqi = ((bp.aqiHigh - bp.aqiLow) / (bp.bpHigh - bp.bpLow)) * (val - bp.bpLow) + bp.aqiLow;
            return Math.round(aqi);
        }
    }
    return 0;
}

// Map AQI to category description and color
function getAQICategory(aqi) {
    if (aqi <= 50) return { category: "Good", class: "aqi-good", color: "#10b981", textColor: "#ffffff" };
    if (aqi <= 100) return { category: "Moderate", class: "aqi-moderate", color: "#f59e0b", textColor: "#1e1e1e" };
    if (aqi <= 150) return { category: "Unhealthy for Sensitive Groups", class: "aqi-sensitive", color: "#f97316", textColor: "#ffffff" };
    if (aqi <= 200) return { category: "Unhealthy", class: "aqi-unhealthy", color: "#ef4444", textColor: "#ffffff" };
    if (aqi <= 300) return { category: "Very Unhealthy", class: "aqi-very-unhealthy", color: "#8b5cf6", textColor: "#ffffff" };
    return { category: "Hazardous", class: "aqi-hazardous", color: "#7f1d1d", textColor: "#ffffff" };
}

// City profiles with baselines and seasonal properties
const CITY_PROFILES = {
    delhi: {
        name: "New Delhi",
        country: "India",
        seed: 42,
        baseTemp: 26,      // Yearly average temp
        tempAmplitude: 14, // Seasonal variation
        baseHumid: 60,
        baseWind: 8,       // km/h (Lower wind speed = higher stagnation)
        baselinePm25: 120, // High baseline PM2.5 (ug/m3)
        baselinePm10: 190,
        baselineO3: 0.035, // ppm
        baselineNo2: 38,   // ppb
        baselineSo2: 12,   // ppb
        baselineCo: 1.4,   // ppm
        pm25SeasonalShift: 95, // Higher pollution in winter (Nov-Jan)
        pm10SeasonalShift: 110,
        weatherCorrelation: {
            temp: 0.1,      // warm weather slightly increases PM2.5 dust
            humid: 0.25,    // higher humidity causes secondary aerosol formation
            wind: -0.65     // strong wind disperses PM2.5 heavily
        }
    },
    newyork: {
        name: "New York",
        country: "United States",
        seed: 123,
        baseTemp: 13,
        tempAmplitude: 12,
        baseHumid: 65,
        baseWind: 16,
        baselinePm25: 9.8,
        baselinePm10: 18.0,
        baselineO3: 0.042, // Solar photochemistry creates ozone in summer
        baselineNo2: 16,
        baselineSo2: 1.2,
        baselineCo: 0.35,
        pm25SeasonalShift: 2.5,
        pm10SeasonalShift: 4.0,
        weatherCorrelation: {
            temp: 0.2,
            humid: 0.1,
            wind: -0.5
        }
    },
    london: {
        name: "London",
        country: "United Kingdom",
        seed: 789,
        baseTemp: 11,
        tempAmplitude: 8,
        baseHumid: 75,
        baseWind: 18,
        baselinePm25: 11.5,
        baselinePm10: 22.0,
        baselineO3: 0.032,
        baselineNo2: 24, // Relatively high vehicle emissions
        baselineSo2: 2.1,
        baselineCo: 0.45,
        pm25SeasonalShift: 3.5,
        pm10SeasonalShift: 5.0,
        weatherCorrelation: {
            temp: 0.05,
            humid: 0.15,
            wind: -0.55
        }
    },
    beijing: {
        name: "Beijing",
        country: "China",
        seed: 555,
        baseTemp: 13,
        tempAmplitude: 15,
        baseHumid: 55,
        baseWind: 10,
        baselinePm25: 48.0,
        baselinePm10: 82.0,
        baselineO3: 0.048,
        baselineNo2: 32,
        baselineSo2: 5.5,
        baselineCo: 0.9,
        pm25SeasonalShift: 30.0,
        pm10SeasonalShift: 45.0,
        weatherCorrelation: {
            temp: -0.1,
            humid: 0.3,
            wind: -0.6
        }
    },
    sydney: {
        name: "Sydney",
        country: "Australia",
        seed: 888,
        baseTemp: 18,
        tempAmplitude: 5,
        baseHumid: 68,
        baseWind: 15,
        baselinePm25: 7.2,
        baselinePm10: 14.5,
        baselineO3: 0.028,
        baselineNo2: 10.0,
        baselineSo2: 0.8,
        baselineCo: 0.25,
        pm25SeasonalShift: 1.5,
        pm10SeasonalShift: 2.0,
        weatherCorrelation: {
            temp: 0.15,
            humid: -0.05,
            wind: -0.4
        }
    }
};

/**
 * Generates historical hourly data for the past 90 days.
 * Includes diurnal variations (rush hours), seasonal patterns, weather effects, and noise.
 * @param {string} cityId - Key of city profile ('delhi', 'newyork', etc.)
 * @param {number} durationDays - Default 90 days
 * @param {object} scenario - Optional scenario parameters to apply to the historical data
 */
function generateHistoricalData(cityId, durationDays = 90, scenario = null) {
    const profile = CITY_PROFILES[cityId];
    if (!profile) return [];

    const rng = new SeededRandom(profile.seed);
    const data = [];
    
    // Current time back to start of period
    const endDate = new Date("2026-06-27T12:00:00Z"); // Anchor time
    const startDate = new Date(endDate.getTime() - durationDays * 24 * 60 * 60 * 1000);
    
    for (let i = 0; i < durationDays * 24; i++) {
        const time = new Date(startDate.getTime() + i * 60 * 60 * 1000);
        const dayOfYear = getDayOfYear(time);
        const hour = time.getHours();
        
        // 1. Weather simulation
        // Temperature: Annual sinusoidal trend + daily cycle + noise
        const seasonalTempOffset = -profile.tempAmplitude * Math.cos(2 * Math.PI * (dayOfYear - 15) / 365); // Coldest in winter (Jan)
        const dailyTempOffset = 5.0 * Math.sin(2 * Math.PI * (hour - 8) / 24); // Warmest at 2 PM (14:00)
        const temp = profile.baseTemp + seasonalTempOffset + dailyTempOffset + rng.nextGaussian(0, 1.5);
        
        // Humidity: Inversely related to temperature + noise
        const humidityBase = profile.baseHumid - (dailyTempOffset * 2.5);
        const humidity = Math.min(95, Math.max(10, humidityBase + rng.nextGaussian(0, 5)));
        
        // Wind speed: Random walk with hourly gust spikes
        const windBase = profile.baseWind + 4.0 * Math.sin(2 * Math.PI * (hour - 12) / 24); // Windiest in afternoon
        const windSpeed = Math.max(1.5, windBase + rng.nextGaussian(0, 3.0));
        
        // 2. Pollutant simulation
        // Stagnation factor: lower wind speed = more accumulated pollution
        const dispersionFactor = 1.0 / (1.0 + 0.05 * (windSpeed - profile.baseWind));
        
        // Diurnal emission spikes (Rush hour traffic at 8-10 AM, 6-9 PM)
        let trafficSpike = 0;
        if (hour >= 7 && hour <= 10) {
            trafficSpike = 1.6 - 0.2 * (hour - 8.5) * (hour - 8.5); // Peak at 8:30 AM
        } else if (hour >= 17 && hour <= 21) {
            trafficSpike = 1.8 - 0.15 * (hour - 19) * (hour - 19); // Peak at 7 PM
        } else if (hour >= 23 || hour <= 4) {
            trafficSpike = 0.4; // Low night emission
        } else {
            trafficSpike = 0.7; // Normal day baseline
        }
        
        // Seasonal factor (agricultural burning, domestic heating, etc.)
        // Nov-Jan has highest factor in Delhi/Beijing
        const seasonalPollutionFactor = 1.0 - 0.4 * Math.cos(2 * Math.PI * (dayOfYear - 15) / 365); 
        
        // Base concentration generation
        let pm25 = (profile.baselinePm25 + profile.pm25SeasonalShift * (seasonalPollutionFactor - 0.5)) * dispersionFactor * trafficSpike;
        pm25 += rng.nextGaussian(0, pm25 * 0.15); // Add variance
        pm25 = Math.max(1.5, pm25);
        
        let pm10 = (profile.baselinePm10 + profile.pm10SeasonalShift * (seasonalPollutionFactor - 0.5)) * dispersionFactor * trafficSpike;
        pm10 += rng.nextGaussian(0, pm10 * 0.18);
        pm10 = Math.max(3.0, pm10);
        
        // Ozone: Photo-chemical creation. Higher during hot, sunny afternoons (12 PM - 5 PM)
        let o3SolarFactor = Math.max(0, Math.sin(2 * Math.PI * (hour - 7) / 24));
        if (hour < 7 || hour > 19) o3SolarFactor = 0; // No sun at night
        let o3 = (profile.baselineO3 * (1.0 + 0.03 * (temp - profile.baseTemp))) * (0.3 + 1.7 * o3SolarFactor);
        o3 += rng.nextGaussian(0, o3 * 0.1);
        o3 = Math.max(0.002, o3);
        
        // Vehicle emissions: NO2 and CO
        let no2 = profile.baselineNo2 * trafficSpike * dispersionFactor;
        no2 += rng.nextGaussian(0, no2 * 0.15);
        no2 = Math.max(1.0, no2);
        
        let co = profile.baselineCo * trafficSpike * dispersionFactor;
        co += rng.nextGaussian(0, co * 0.15);
        co = Math.max(0.05, co);
        
        // SO2: Industrial emission
        let so2 = profile.baselineSo2 * dispersionFactor * (0.8 + 0.4 * rng.next());
        so2 = Math.max(0.1, so2);
        
        // 3. Apply Scenario modifications if specified
        if (scenario) {
            // Apply modifiers to specific intervals
            const totalHours = durationDays * 24;
            // Let's say scenario runs in the last 15 days of the history
            const scenarioStartHour = totalHours - 15 * 24;
            if (i >= scenarioStartHour) {
                if (scenario.type === "wildfire") {
                    // Wildfire: massive spike in PM2.5, PM10, CO. Moderate spike in SO2, NO2. Drop in Ozone (smoke blocks sun)
                    const progress = (i - scenarioStartHour) / (15 * 24); // 0 to 1
                    // Fire intensity peaks in the middle and slowly subsides
                    const intensity = Math.sin(progress * Math.PI) * scenario.intensity; 
                    
                    pm25 += 180 * intensity * (0.7 + 0.3 * rng.next());
                    pm10 += 250 * intensity * (0.7 + 0.3 * rng.next());
                    co += 3.5 * intensity;
                    no2 += 25 * intensity;
                    o3 = o3 * (1.0 - 0.5 * intensity); // Smoke coverage blocks sun
                } else if (scenario.type === "industrial_shutdown") {
                    // Industrial shutdown: 40% reduction in SO2, 30% reduction in NO2 and PM10/PM2.5
                    const reduction = scenario.efficiency || 0.4;
                    pm25 *= (1.0 - 0.25 * reduction);
                    pm10 *= (1.0 - 0.35 * reduction);
                    so2 *= (1.0 - 0.5 * reduction);
                    no2 *= (1.0 - 0.3 * reduction);
                    co *= (1.0 - 0.2 * reduction);
                } else if (scenario.type === "lockdown") {
                    // Traffic Lockdown: 60% reduction in vehicle emissions (NO2, CO, PM2.5), but O3 might increase slightly (less titration)
                    const intensity = scenario.intensity || 0.6;
                    pm25 *= (1.0 - 0.4 * intensity);
                    pm10 *= (1.0 - 0.3 * intensity);
                    no2 *= (1.0 - 0.65 * intensity);
                    co *= (1.0 - 0.5 * intensity);
                    o3 *= (1.0 + 0.15 * intensity); // Ozone titration effect
                }
            }
        }
        
        // 4. Calculate Sub-AQIs and overall AQI
        const aqiPm25 = calculatePollutantAQI("pm25", pm25);
        const aqiPm10 = calculatePollutantAQI("pm10", pm10);
        const aqiO3 = calculatePollutantAQI("o3", o3);
        const aqiNo2 = calculatePollutantAQI("no2", no2);
        const aqiSo2 = calculatePollutantAQI("so2", so2);
        const aqiCo = calculatePollutantAQI("co", co);
        
        const aqiMap = {
            "PM2.5": aqiPm25,
            "PM10": aqiPm10,
            "O3": aqiO3,
            "NO2": aqiNo2,
            "SO2": aqiSo2,
            "CO": aqiCo
        };
        
        // Find dominant pollutant (highest AQI sub-index)
        let dominantPollutant = "PM2.5";
        let aqi = aqiPm25;
        for (const [pollutant, subAqi] of Object.entries(aqiMap)) {
            if (subAqi > aqi) {
                aqi = subAqi;
                dominantPollutant = pollutant;
            }
        }
        
        data.push({
            timestamp: time.toISOString(),
            temp: parseFloat(temp.toFixed(1)),
            humidity: Math.round(humidity),
            windSpeed: parseFloat(windSpeed.toFixed(1)),
            pm25: parseFloat(pm25.toFixed(1)),
            pm10: parseFloat(pm10.toFixed(1)),
            o3: parseFloat(o3.toFixed(4)),
            no2: parseFloat(no2.toFixed(1)),
            so2: parseFloat(so2.toFixed(1)),
            co: parseFloat(co.toFixed(2)),
            aqi: aqi,
            dominantPollutant: dominantPollutant,
            aqiPm25,
            aqiPm10,
            aqiO3,
            aqiNo2,
            aqiSo2,
            aqiCo
        });
    }
    
    return data;
}

// Helper to get day of year (1-365)
function getDayOfYear(date) {
    const start = new Date(date.getFullYear(), 0, 0);
    const diff = date - start;
    const oneDay = 1000 * 60 * 60 * 24;
    return Math.floor(diff / oneDay);
}

// Health advices based on AQI level
const HEALTH_ADVICES = {
    good: {
        title: "Air Quality is Good",
        icon: "fa-smile",
        advice: [
            "Air quality is satisfactory, and air pollution poses little or no risk.",
            "It is a great day for outdoor physical activities and exercises.",
            "Ventilate your home and let in fresh air."
        ]
    },
    moderate: {
        title: "Air Quality is Moderate",
        icon: "fa-meh-blank",
        advice: [
            "Air quality is acceptable; however, there may be a risk for some people, particularly those who are unusually sensitive to air pollution.",
            "Active children and adults, and people with respiratory disease, such as asthma, should limit prolonged outdoor exertion.",
            "Close windows if you begin to feel chest irritation or throat tickles."
        ]
    },
    sensitive: {
        title: "Unhealthy for Sensitive Groups",
        icon: "fa-frown-open",
        advice: [
            "Members of sensitive groups may experience health effects. The general public is less likely to be affected.",
            "People with lung disease, older adults, and children should reduce prolonged or heavy outdoor exertion.",
            "Keep air purifiers running on auto-mode indoors if available."
        ]
    },
    unhealthy: {
        title: "Air Quality is Unhealthy",
        icon: "fa-frown",
        advice: [
            "Everyone may begin to experience health effects; members of sensitive groups may experience more serious health effects.",
            "People with lung disease, heart disease, older adults, and children should avoid prolonged or heavy outdoor exertion. Everyone else should reduce outdoor activity.",
            "Wear an N95 mask if you need to go outdoors for extended periods."
        ]
    },
    veryUnhealthy: {
        title: "Air Quality is Very Unhealthy",
        icon: "fa-dizzy",
        advice: [
            "Health alert: Everyone may experience more serious health effects.",
            "People with lung or heart disease, older adults, and children should avoid all outdoor physical activity. Everyone else should avoid prolonged or heavy outdoor exertion.",
            "Keep windows shut. Use air purifiers on high speed indoors."
        ]
    },
    hazardous: {
        title: "Air Quality is Hazardous!",
        icon: "fa-skull-crossbones",
        advice: [
            "Emergency conditions: The entire population is more likely to be affected by severe respiratory irritation.",
            "Everyone should avoid all outdoor physical activity. Remain indoors in a clean room.",
            "Keep all windows closed tightly. Run air purifiers, and wear N95/KN95 masks if forced to go outside."
        ]
    }
};

function getHealthAdvice(aqi) {
    if (aqi <= 50) return HEALTH_ADVICES.good;
    if (aqi <= 100) return HEALTH_ADVICES.moderate;
    if (aqi <= 150) return HEALTH_ADVICES.sensitive;
    if (aqi <= 200) return HEALTH_ADVICES.unhealthy;
    if (aqi <= 300) return HEALTH_ADVICES.veryUnhealthy;
    return HEALTH_ADVICES.hazardous;
}
