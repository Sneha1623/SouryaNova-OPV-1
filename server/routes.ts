import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { sensorSimulator } from "./sensor-simulator";
import { aiEngine } from "./ai-engine";
import type { DashboardStats, HistoricalData, AnalyticsData } from "@shared/schema";

export async function registerRoutes(app: Express): Promise<Server> {
  // Initialize with some sensor data
  const initializeData = async () => {
    // Create initial sensor reading
    const sensorData = sensorSimulator.generateSensorData();
    await storage.createReading(sensorData);

    // Generate historical data
    const historicalData = sensorSimulator.generateHistoricalData(24);
    for (const data of historicalData) {
      await storage.createReading(data);
    }

    // Generate AI predictions
    const currentHour = new Date().getHours();
    const forecast = aiEngine.generateForecast(sensorData.efficiencyPercent);
    for (const prediction of forecast) {
      await storage.createPrediction({
        predictedDate: prediction.date,
        predictedEfficiency: prediction.predictedEfficiency,
        degradationRisk: prediction.degradationRisk,
        confidenceScore: prediction.confidenceScore,
        factors: prediction.factors,
      });
    }

    // Generate recommendations based on current conditions
    const recommendations = aiEngine.generateRecommendations(sensorData);
    for (const rec of recommendations) {
      await storage.createRecommendation(rec);
    }

    // Create system health record
    await storage.createSystemHealth({
      sensorStatus: "online",
      lastUpdate: new Date(),
      diagnosticMessage: "All sensors operating normally",
    });

    // Check for alerts based on current readings
    if (sensorData.efficiencyPercent < 75) {
      await storage.createAlert({
        level: sensorData.efficiencyPercent < 50 ? "error" : "warning",
        message: "Efficiency Below Threshold",
        details: `Current efficiency is ${sensorData.efficiencyPercent.toFixed(1)}%. System performance is ${sensorData.efficiencyPercent < 50 ? "critically" : "moderately"} degraded.`,
      });
    }

    if (sensorData.dustLevel > 7) {
      await storage.createAlert({
        level: "warning",
        message: "High Dust Level Detected",
        details: `Dust accumulation is at ${sensorData.dustLevel.toFixed(1)}/10. Panel cleaning recommended to restore optimal performance.`,
      });
    }

    if (sensorData.temperature > 35) {
      await storage.createAlert({
        level: "info",
        message: "Elevated Panel Temperature",
        details: `Panel temperature is ${sensorData.temperature.toFixed(1)}°C. Consider improving ventilation to optimize efficiency.`,
      });
    }
  };

  // Initialize data on startup
  await initializeData();

  // Periodically update sensor readings (every 30 seconds in production, keep shorter for demo)
  setInterval(async () => {
    const sensorData = sensorSimulator.generateSensorData();
    await storage.createReading(sensorData);
  }, 30000); // 30 seconds

  // Dashboard endpoints
  app.get("/api/dashboard/stats", async (req, res) => {
    try {
      const currentReading = await storage.getLatestReading();
      if (!currentReading) {
        return res.status(404).json({ message: "No sensor data available" });
      }

      const last24hReadings = await storage.getReadingsByTimeRange(24);
      const todayAverage = {
        energyOutput:
          last24hReadings.reduce((sum, r) => sum + r.energyOutput, 0) /
          last24hReadings.length,
        efficiency:
          last24hReadings.reduce((sum, r) => sum + r.efficiencyPercent, 0) /
          last24hReadings.length,
        sunlightIntensity:
          last24hReadings.reduce((sum, r) => sum + r.sunlightIntensity, 0) /
          last24hReadings.length,
      };

      const activeAlerts = await storage.getActiveAlerts();
      const allRecommendations = await storage.getRecommendations();
      const topRecommendations = allRecommendations.slice(0, 3);

      const stats: DashboardStats = {
        currentReading,
        todayAverage,
        activeAlerts: activeAlerts.slice(0, 3),
        topRecommendations,
      };

      res.json(stats);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch dashboard stats" });
    }
  });

  app.get("/api/dashboard/history", async (req, res) => {
    try {
      const timeRange = (req.query.range as string) || "24h";
      const hours = timeRange === "1h" ? 1 : timeRange === "6h" ? 6 : timeRange === "7d" ? 168 : 24;

      const readings = await storage.getReadingsByTimeRange(hours);

      const historicalData: HistoricalData = {
        readings,
        timeRange: timeRange as any,
      };

      res.json(historicalData);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch historical data" });
    }
  });

  // Analytics endpoints
  app.get("/api/analytics", async (req, res) => {
    try {
      const predictions = await storage.getPredictions(30);

      const last7dReadings = await storage.getReadingsByTimeRange(168);
      const performanceTrend = last7dReadings
        .filter((_, index) => index % 12 === 0) // Sample every hour
        .map((reading) => ({
          date: new Date(reading.timestamp).toISOString().split("T")[0],
          efficiency: reading.efficiencyPercent,
        }));

      const degradationRiskSummary = predictions.reduce(
        (acc, pred) => {
          const risk = pred.degradationRisk as 'low' | 'medium' | 'high';
          acc[risk]++;
          return acc;
        },
        { low: 0, medium: 0, high: 0 }
      );

      const analyticsData: AnalyticsData = {
        predictions,
        performanceTrend,
        degradationRiskSummary,
      };

      res.json(analyticsData);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch analytics data" });
    }
  });

  // Recommendations endpoints
  app.get("/api/recommendations", async (req, res) => {
    try {
      const recommendations = await storage.getRecommendations();
      res.json(recommendations);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch recommendations" });
    }
  });

  app.patch("/api/recommendations/:id/implement", async (req, res) => {
    try {
      const { id } = req.params;
      const updated = await storage.updateRecommendationImplemented(id, true);

      if (!updated) {
        return res.status(404).json({ message: "Recommendation not found" });
      }

      res.json(updated);
    } catch (error) {
      res.status(500).json({ message: "Failed to update recommendation" });
    }
  });

  // System Health endpoints
  app.get("/api/system-health", async (req, res) => {
    try {
      const health = await storage.getLatestSystemHealth();
      if (!health) {
        return res.status(404).json({ message: "No system health data available" });
      }
      res.json(health);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch system health" });
    }
  });

  app.get("/api/sensors/latest", async (req, res) => {
    try {
      const reading = await storage.getLatestReading();
      if (!reading) {
        return res.status(404).json({ message: "No sensor data available" });
      }
      res.json(reading);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch latest sensor reading" });
    }
  });

  // Alerts endpoints
  app.get("/api/alerts", async (req, res) => {
    try {
      const alerts = await storage.getActiveAlerts();
      res.json(alerts);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch alerts" });
    }
  });

  app.post("/api/alerts/:id/dismiss", async (req, res) => {
    try {
      const { id } = req.params;
      await storage.dismissAlert(id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ message: "Failed to dismiss alert" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
