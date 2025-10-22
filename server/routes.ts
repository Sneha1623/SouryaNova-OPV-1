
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

      // Generate alerts
      const activeAlerts: any[] = [];

      if (currentReading.efficiencyPercent < 50) {
        activeAlerts.push({
          id: "alert-efficiency-critical",
          level: "error",
          type: "efficiency",
          title: "Critical: Low Panel Efficiency",
          message: `Current efficiency at ${currentReading.efficiencyPercent.toFixed(1)}%.`,
          details: "Efficiency has dropped below critical threshold",
          timestamp: new Date(),
          dismissed: false,
        });
      }

      if (currentReading.dustLevel > 7) {
        activeAlerts.push({
          id: "alert-dust-high",
          level: "warning",
          type: "dust",
          title: "High Dust Accumulation",
          message: `Dust level at ${currentReading.dustLevel.toFixed(1)}/10.`,
          details: "Schedule cleaning within 24 hours",
          timestamp: new Date(),
          dismissed: false,
        });
      }

      // Get top recommendations
      const recommendations = aiEngine.generateRecommendations(currentReading, weatherData);
      const topRecommendations = recommendations.slice(0, 3).map(rec => ({
        id: rec.id,
        timestamp: new Date(),
        title: rec.title,
        description: rec.description,
        type: rec.type,
        urgency: rec.urgency,
        impactScore: rec.impactScore,
        aiExplanation: rec.aiExplanation,
        implemented: false,
      }));
      
      const stats = {
        currentReading: {
          ...currentReading,
          id: 'current',
          timestamp: new Date(),
        },
        todayAverage: {
          energyOutput: currentReading.energyOutput * 0.95,
          efficiency: currentReading.efficiencyPercent * 0.97,
          sunlightIntensity: currentReading.sunlightIntensity * 0.96,
        },
        activeAlerts,
        topRecommendations,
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
        const timestamp = new Date(Date.now() - (timeRange * 60 * 60 * 1000 * i) / 30);
        
        // Apply weather influence
        const adjustedReading = {
          ...reading,
          id: `reading-${timestamp.getTime()}`,
          timestamp,
          temperature: weatherData.temperature + (Math.random() - 0.5) * 5,
          dustLevel: Math.min(10, reading.dustLevel + weatherData.dustFactor * (Math.random() * 0.5)),
        };
        
        readings.push(adjustedReading);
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
        id: rec.id,
        timestamp: new Date(),
        title: rec.title,
        description: rec.description,
        type: rec.type,
        urgency: rec.urgency,
        impactScore: rec.impactScore,
        aiExplanation: rec.aiExplanation,
        implemented: implementedIds.has(rec.id)
      }));

      res.json({ recommendations: enrichedRecommendations });
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch recommendations" });
    }
  });

  // Mark Recommendation as Implemented
  app.patch("/api/recommendations/:id/implement", (req: Request, res: Response) => {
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
      if (currentReading.efficiencyPercent < 50) {
        alerts.push({
          id: "alert-efficiency-critical",
          level: "error",
          type: "efficiency",
          title: "Critical: Low Panel Efficiency",
          message: `Current efficiency at ${currentReading.efficiencyPercent.toFixed(1)}%. Immediate cleaning recommended.`,
          details: "Efficiency has dropped below critical threshold",
          timestamp: new Date(),
          dismissed: false,
        });
      }

      // High dust accumulation
      if (currentReading.dustLevel > 7) {
        alerts.push({
          id: "alert-dust-high",
          level: "warning",
          type: "dust",
          title: "High Dust Accumulation Detected",
          message: `Dust level at ${currentReading.dustLevel.toFixed(1)}/10. Schedule cleaning within 24 hours.`,
          details: "Dust accumulation is affecting panel performance",
          timestamp: new Date(),
          dismissed: false,
        });
      }

      // Weather-based alert
      if (weatherData.dustFactor > 3) {
        alerts.push({
          id: "alert-weather-dust",
          level: "warning",
          type: "weather",
          title: "Weather Alert: High Dust Risk",
          message: `Current weather conditions indicate high dust accumulation risk. Wind speed: ${weatherData.windSpeed.toFixed(1)} m/s`,
          details: "Weather patterns suggest increased dust accumulation",
          timestamp: new Date(),
          dismissed: false,
        });
      }

      // Temperature warning
      if (currentReading.temperature > 45) {
        alerts.push({
          id: "alert-temp-high",
          level: "warning",
          type: "temperature",
          title: "High Temperature Warning",
          message: `Panel temperature at ${currentReading.temperature.toFixed(1)}°C. May affect efficiency.`,
          details: "High temperature may reduce panel efficiency",
          timestamp: new Date(),
          dismissed: false,
        });
      }

      res.json({ alerts });
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch alerts" });
    }
  });

  // Latest Sensor Reading
  app.get("/api/sensors/latest", async (req: Request, res: Response) => {
    try {
      const weatherData = await fetchWeatherData();
      const currentReading = simulator.generateReading();
      currentReading.temperature = weatherData.temperature;
      currentReading.dustLevel = Math.min(10, currentReading.dustLevel + weatherData.dustFactor);
      
      res.json({
        ...currentReading,
        id: 'latest',
        timestamp: new Date(),
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch latest sensor reading" });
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
        const timestamp = new Date(Date.now() - (24 * 60 * 60 * 1000 * i) / 30);
        historicalData.push({
          ...reading,
          id: `reading-${i}`,
          timestamp,
        });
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
        currentReading: {
          ...currentReading,
          id: 'current-reading',
          timestamp: new Date(),
        },
        recommendations: recommendations.map(rec => ({
          id: rec.id,
          timestamp: new Date(),
          type: rec.type,
          title: rec.title,
          description: rec.description,
          urgency: rec.urgency,
          impactScore: rec.impactScore,
          aiExplanation: rec.aiExplanation,
          implemented: false,
        })),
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

  // Analytics Data - Predictions and Performance Trends
  app.get("/api/analytics", async (req: Request, res: Response) => {
    try {
      const weatherData = await fetchWeatherData();
      const currentReading = simulator.generateReading();
      currentReading.temperature = weatherData.temperature;
      currentReading.dustLevel = Math.min(10, currentReading.dustLevel + weatherData.dustFactor);

      // Generate 7-day predictions
      const predictions = [];
      for (let i = 0; i < 7; i++) {
        const prediction = aiEngine.generatePredictions(currentReading, weatherData);
        predictions.push({
          ...prediction,
          id: `pred-${i}-${Date.now()}`,
          predictedDate: new Date(Date.now() + i * 24 * 60 * 60 * 1000),
        });
      }

      // Calculate degradation risk summary
      const degradationRiskSummary = {
        low: predictions.filter(p => p.degradationRisk === 'low').length,
        medium: predictions.filter(p => p.degradationRisk === 'medium').length,
        high: predictions.filter(p => p.degradationRisk === 'high').length,
      };

      // Performance trend data
      const performanceTrend = predictions.map((pred, index) => ({
        date: new Date(Date.now() + index * 24 * 60 * 60 * 1000).toISOString(),
        efficiency: pred.predictedEfficiency,
      }));

      res.json({
        predictions,
        performanceTrend,
        degradationRiskSummary,
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch analytics data" });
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
