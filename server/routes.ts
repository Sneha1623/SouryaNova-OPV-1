
import type { Express, Request, Response } from "express";
import { SensorSimulator } from "./sensor-simulator";
import { AIEngine } from "./ai-engine";
import { MemStorage } from "./storage";
import { pdfGenerator } from "./pdf-generator";
import type { SensorReading, Recommendation, Alert } from "../shared/schema";

const simulator = new SensorSimulator();
const aiEngine = new AIEngine();
const storage = new MemStorage();

// Weather API integration (OpenWeatherMap - free tier)
async function fetchWeatherData(lat: number = 28.6139, lon: number = 77.2090) {
  try {
    // Using Delhi coordinates as default
    const apiKey = process.env.WEATHER_API_KEY || 'demo'; // User should add their key
    const response = await fetch(
      `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${apiKey}&units=metric`
    );
    
    if (!response.ok) {
      // Fallback to simulated data if API fails
      return {
        temperature: 30 + Math.random() * 10,
        humidity: 40 + Math.random() * 30,
        dustFactor: Math.random() * 5, // 0-5 scale
        windSpeed: 5 + Math.random() * 10
      };
    }
    
    const data = await response.json();
    return {
      temperature: data.main.temp,
      humidity: data.main.humidity,
      dustFactor: data.main.pressure < 1010 ? 3 : 1, // Low pressure = more dust
      windSpeed: data.wind.speed
    };
  } catch (error) {
    // Fallback to simulated data
    return {
      temperature: 30 + Math.random() * 10,
      humidity: 40 + Math.random() * 30,
      dustFactor: Math.random() * 5,
      windSpeed: 5 + Math.random() * 10
    };
  }
}

export function registerRoutes(app: Express) {
  // Dashboard Stats with Weather Integration
  app.get("/api/dashboard/stats", async (req: Request, res: Response) => {
    try {
      const weatherData = await fetchWeatherData();
      const currentReading = simulator.generateReading();
      
      // Adjust sensor readings based on actual weather
      currentReading.temperature = weatherData.temperature;
      currentReading.dustLevel = Math.min(10, currentReading.dustLevel + weatherData.dustFactor);
      
      const stats = {
        currentReading,
        weatherConditions: {
          temperature: weatherData.temperature,
          humidity: weatherData.humidity,
          windSpeed: weatherData.windSpeed,
          dustRisk: weatherData.dustFactor > 2 ? 'High' : 'Low'
        },
        systemStatus: currentReading.efficiency > 75 ? "optimal" : 
                     currentReading.efficiency > 50 ? "warning" : "critical",
        lastUpdate: new Date().toISOString(),
      };

      res.json(stats);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch dashboard stats" });
    }
  });

  // Historical Data (30 data points for graphs)
  app.get("/api/dashboard/history", async (req: Request, res: Response) => {
    try {
      const weatherData = await fetchWeatherData();
      const timeRange = parseInt(req.query.range as string) || 24; // hours
      const readings: SensorReading[] = [];

      for (let i = 0; i < 30; i++) {
        const reading = simulator.generateReading();
        reading.timestamp = new Date(Date.now() - (timeRange * 60 * 60 * 1000 * i) / 30).toISOString();
        
        // Apply weather influence
        reading.temperature = weatherData.temperature + (Math.random() - 0.5) * 5;
        reading.dustLevel = Math.min(10, reading.dustLevel + weatherData.dustFactor * (Math.random() * 0.5));
        
        readings.push(reading);
      }

      res.json({ readings: readings.reverse() });
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch historical data" });
    }
  });

  // Predictions with Weather-Enhanced AI
  app.get("/api/predictions/forecast", async (req: Request, res: Response) => {
    try {
      const weatherData = await fetchWeatherData();
      const currentReading = simulator.generateReading();
      currentReading.temperature = weatherData.temperature;
      currentReading.dustLevel = Math.min(10, currentReading.dustLevel + weatherData.dustFactor);
      
      const predictions = aiEngine.generatePredictions(currentReading, weatherData);
      res.json(predictions);
    } catch (error) {
      res.status(500).json({ error: "Failed to generate predictions" });
    }
  });

  // Smart Recommendations with Priority Scoring
  app.get("/api/recommendations", async (req: Request, res: Response) => {
    try {
      const weatherData = await fetchWeatherData();
      const currentReading = simulator.generateReading();
      currentReading.temperature = weatherData.temperature;
      currentReading.dustLevel = Math.min(10, currentReading.dustLevel + weatherData.dustFactor);
      
      const recommendations = aiEngine.generateRecommendations(currentReading, weatherData);
      
      // Get implemented status from storage
      const implementedIds = storage.getImplementedRecommendations();
      const enrichedRecommendations = recommendations.map(rec => ({
        ...rec,
        implemented: implementedIds.has(rec.id)
      }));

      res.json({ recommendations: enrichedRecommendations });
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch recommendations" });
    }
  });

  // Mark Recommendation as Implemented
  app.post("/api/recommendations/:id/implement", (req: Request, res: Response) => {
    try {
      const id = req.params.id;
      storage.markRecommendationImplemented(id);
      res.json({ success: true, message: "Recommendation marked as implemented" });
    } catch (error) {
      res.status(500).json({ error: "Failed to implement recommendation" });
    }
  });

  // Alerts System
  app.get("/api/alerts", async (req: Request, res: Response) => {
    try {
      const weatherData = await fetchWeatherData();
      const currentReading = simulator.generateReading();
      currentReading.temperature = weatherData.temperature;
      currentReading.dustLevel = Math.min(10, currentReading.dustLevel + weatherData.dustFactor);
      
      const alerts: Alert[] = [];

      // Critical efficiency alert
      if (currentReading.efficiency < 50) {
        alerts.push({
          id: "alert-efficiency-critical",
          type: "error",
          title: "Critical: Low Panel Efficiency",
          message: `Current efficiency at ${currentReading.efficiency.toFixed(1)}%. Immediate cleaning recommended.`,
          timestamp: new Date().toISOString(),
        });
      }

      // High dust accumulation
      if (currentReading.dustLevel > 7) {
        alerts.push({
          id: "alert-dust-high",
          type: "warning",
          title: "High Dust Accumulation Detected",
          message: `Dust level at ${currentReading.dustLevel.toFixed(1)}/10. Schedule cleaning within 24 hours.`,
          timestamp: new Date().toISOString(),
        });
      }

      // Weather-based alert
      if (weatherData.dustFactor > 3) {
        alerts.push({
          id: "alert-weather-dust",
          type: "warning",
          title: "Weather Alert: High Dust Risk",
          message: `Current weather conditions indicate high dust accumulation risk. Wind speed: ${weatherData.windSpeed.toFixed(1)} m/s`,
          timestamp: new Date().toISOString(),
        });
      }

      // Temperature warning
      if (currentReading.temperature > 45) {
        alerts.push({
          id: "alert-temp-high",
          type: "warning",
          title: "High Temperature Warning",
          message: `Panel temperature at ${currentReading.temperature.toFixed(1)}°C. May affect efficiency.`,
          timestamp: new Date().toISOString(),
        });
      }

      res.json({ alerts });
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch alerts" });
    }
  });

  // System Health Check
  app.get("/api/system-health", (req: Request, res: Response) => {
    try {
      const health = {
        sensors: {
          energyMeter: { status: "online", lastUpdate: new Date().toISOString() },
          irradianceSensor: { status: "online", lastUpdate: new Date().toISOString() },
          temperatureSensor: { status: "online", lastUpdate: new Date().toISOString() },
          dustSensor: { status: Math.random() > 0.1 ? "online" : "offline", lastUpdate: new Date().toISOString() },
          tiltSensor: { status: "online", lastUpdate: new Date().toISOString() },
          weatherAPI: { status: "online", lastUpdate: new Date().toISOString() },
        },
        systemUptime: Math.floor(Math.random() * 720) + 1, // hours
        dataQuality: 95 + Math.random() * 5, // percentage
      };

      res.json(health);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch system health" });
    }
  });

  // Generate PDF Report
  app.get("/api/reports/generate", async (req: Request, res: Response) => {
    try {
      const weatherData = await fetchWeatherData();
      const currentReading = simulator.generateReading();
      currentReading.temperature = weatherData.temperature;
      currentReading.dustLevel = Math.min(10, currentReading.dustLevel + weatherData.dustFactor);

      const predictions = aiEngine.generatePredictions(currentReading, weatherData);
      const recommendations = aiEngine.generateRecommendations(currentReading, weatherData);
      
      const historicalData: SensorReading[] = [];
      for (let i = 0; i < 30; i++) {
        const reading = simulator.generateReading();
        reading.timestamp = new Date(Date.now() - (24 * 60 * 60 * 1000 * i) / 30).toISOString();
        historicalData.push(reading);
      }

      // Cost analysis
      const avgEnergyOutput = 250;
      const currentOutput = currentReading.energyOutput;
      const costPerUnit = 8;
      const hoursPerDay = 8;
      const daysPerMonth = 30;
      
      const potentialMonthlyGeneration = (avgEnergyOutput * hoursPerDay * daysPerMonth) / 1000;
      const actualMonthlyGeneration = (currentOutput * hoursPerDay * daysPerMonth) / 1000;
      const monthlyLoss = (potentialMonthlyGeneration - actualMonthlyGeneration) * costPerUnit;
      
      const cleaningCost = 500;
      const cleaningsPerMonth = Math.ceil(currentReading.dustLevel / 3);
      const totalCleaningCost = cleaningCost * cleaningsPerMonth;
      const netSavings = monthlyLoss - totalCleaningCost;

      const costAnalysis = {
        monthlyAnalysis: {
          potentialRevenue: potentialMonthlyGeneration * costPerUnit,
          actualRevenue: actualMonthlyGeneration * costPerUnit,
          energyLoss: monthlyLoss,
          cleaningCost: totalCleaningCost,
          netSavings: Math.max(0, netSavings),
          roi: netSavings > 0 ? ((netSavings / totalCleaningCost) * 100).toFixed(1) : "0"
        },
        recommendations: {
          optimalCleaningFrequency: cleaningsPerMonth,
          estimatedAnnualSavings: netSavings * 12
        }
      };

      const reportData = {
        currentReading,
        recommendations,
        predictions,
        historicalData,
        costAnalysis,
        weatherData
      };

      const pdfBuffer = await pdfGenerator.generateReport(reportData);

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename=solar-report-${Date.now()}.pdf`);
      res.send(pdfBuffer);
    } catch (error) {
      console.error('PDF generation error:', error);
      res.status(500).json({ error: "Failed to generate PDF report" });
    }
  });

  // Cost-Benefit Analysis - NEW FEATURE
  app.get("/api/analytics/cost-benefit", async (req: Request, res: Response) => {
    try {
      const weatherData = await fetchWeatherData();
      const currentReading = simulator.generateReading();
      
      // Calculate monthly savings
      const avgEnergyOutput = 250; // watts average
      const currentOutput = currentReading.energyOutput;
      const lossPercentage = ((avgEnergyOutput - currentOutput) / avgEnergyOutput) * 100;
      
      const costPerUnit = 8; // ₹8 per kWh (India average)
      const hoursPerDay = 8; // sunlight hours
      const daysPerMonth = 30;
      
      const potentialMonthlyGeneration = (avgEnergyOutput * hoursPerDay * daysPerMonth) / 1000; // kWh
      const actualMonthlyGeneration = (currentOutput * hoursPerDay * daysPerMonth) / 1000;
      const monthlyLoss = (potentialMonthlyGeneration - actualMonthlyGeneration) * costPerUnit;
      
      const cleaningCost = 500; // ₹500 per cleaning
      const cleaningsPerMonth = Math.ceil(currentReading.dustLevel / 3);
      const totalCleaningCost = cleaningCost * cleaningsPerMonth;
      
      const netSavings = monthlyLoss - totalCleaningCost;

      res.json({
        monthlyAnalysis: {
          potentialRevenue: potentialMonthlyGeneration * costPerUnit,
          actualRevenue: actualMonthlyGeneration * costPerUnit,
          energyLoss: monthlyLoss,
          cleaningCost: totalCleaningCost,
          netSavings: Math.max(0, netSavings),
          roi: netSavings > 0 ? ((netSavings / totalCleaningCost) * 100).toFixed(1) : "0"
        },
        recommendations: {
          optimalCleaningFrequency: cleaningsPerMonth,
          estimatedAnnualSavings: netSavings * 12
        }
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to calculate cost-benefit analysis" });
    }
  });
}
