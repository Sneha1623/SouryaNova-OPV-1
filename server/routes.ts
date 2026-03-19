
import type { Express, Request, Response } from "express";
import { sensorSimulator } from "./sensor-simulator";
import { wokwiSimulator } from "./wokwi-integration";
import { AIEngine } from "./ai-engine";
import { storage } from "./storage";
import { pdfGenerator } from "./pdf-generator";
import type { SensorReading, Recommendation, Alert } from "../shared/schema";
import { GoogleGenerativeAI } from "@google/generative-ai";
import Groq from "groq-sdk";

const aiEngine = new AIEngine();

// Weather API integration (OpenWeatherMap - free tier)
async function fetchWeatherData(lat: number = 28.6139, lon: number = 77.2090) {
  try {
    const apiKey = process.env.WEATHER_API_KEY || 'demo';
    const response = await fetch(
      `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${apiKey}&units=metric`
    );
    
    if (!response.ok) {
      return {
        temperature: 30 + Math.random() * 10,
        humidity: 40 + Math.random() * 30,
        dustFactor: Math.random() * 5,
        windSpeed: 5 + Math.random() * 10,
        condition: 'Clear',
      };
    }
    
    const data = await response.json();
    return {
      temperature: data.main.temp,
      humidity: data.main.humidity,
      dustFactor: data.main.pressure < 1010 ? 3 : 1,
      windSpeed: data.wind.speed,
      condition: data.weather[0]?.main || 'Clear',
    };
  } catch (error) {
    return {
      temperature: 30 + Math.random() * 10,
      humidity: 40 + Math.random() * 30,
      dustFactor: Math.random() * 5,
      windSpeed: 5 + Math.random() * 10,
      condition: 'Clear',
    };
  }
}

export function registerRoutes(app: Express) {
  //==============================================
  // AUTH ROUTES
  //==============================================

  app.post("/api/auth/register", async (req: Request, res: Response) => {
    try {
      const { name, email, password } = req.body;
      if (!name || !email || !password)
        return res.status(400).json({ message: "Name, email and password are required" });
      if (password.length < 6)
        return res.status(400).json({ message: "Password must be at least 6 characters" });
      const user = await storage.createUser(name, email, password);
      const token = await storage.createSession(user.id);
      return res.json({ user, token });
    } catch (err: any) {
      return res.status(409).json({ message: err.message || "Registration failed" });
    }
  });

  app.post("/api/auth/login", async (req: Request, res: Response) => {
    try {
      const { email, password } = req.body;
      if (!email || !password)
        return res.status(400).json({ message: "Email and password are required" });
      const user = await storage.findUserByEmail(email);
      if (!user) return res.status(401).json({ message: "Invalid email or password" });
      const { createHash } = await import("crypto");
      const hash = createHash("sha256").update(password + "solar-optimizer-salt").digest("hex");
      if (hash !== user.passwordHash)
        return res.status(401).json({ message: "Invalid email or password" });
      const token = await storage.createSession(user.id);
      const { passwordHash: _, ...pub } = user;
      return res.json({ user: pub, token });
    } catch (err: any) {
      return res.status(500).json({ message: "Login failed" });
    }
  });

  app.get("/api/auth/me", async (req: Request, res: Response) => {
    try {
      const token = req.headers.authorization?.replace("Bearer ", "");
      if (!token) return res.status(401).json({ message: "Not authenticated" });
      const user = await storage.getSessionUser(token);
      if (!user) return res.status(401).json({ message: "Session expired" });
      return res.json({ user });
    } catch {
      return res.status(500).json({ message: "Server error" });
    }
  });

  app.post("/api/auth/logout", async (req: Request, res: Response) => {
    try {
      const token = req.headers.authorization?.replace("Bearer ", "");
      if (token) await storage.deleteSession(token);
      return res.json({ ok: true });
    } catch {
      return res.status(500).json({ message: "Server error" });
    }
  });

  //==============================================
  // INITIALIZATION ROUTE
  //==============================================

  // Initialize 50 panels if they don't exist
  app.post("/api/init/panels", async (req: Request, res: Response) => {
    try {
      const existingPanels = await storage.getAllPanels();
      
      if (existingPanels.length >= 50) {
        return res.json({ 
          message: "Panels already initialized",
          count: existingPanels.length 
        });
      }

      // Create 50 panels
      for (let i = 1; i <= 50; i++) {
        // Determine location based on grid layout (10x5 grid)
        const row = Math.ceil(i / 10);
        const col = ((i - 1) % 10) + 1;
        const location = `Row ${String(row).padStart(2, '0')}, Col ${String(col).padStart(2, '0')}`;
        
        // Determine status (most active, some in maintenance)
        let status: 'active' | 'maintenance' | 'offline' | 'damaged' = 'active';
        const rand = Math.random();
        if (rand < 0.05) status = 'maintenance';
        else if (rand < 0.07) status = 'offline';
        else if (rand < 0.08) status = 'damaged';

        const panel = await storage.createPanel({
          panelNumber: i,
          location,
        });
        
        // Update status if not active
        if (status !== 'active') {
          await storage.updatePanelStatus(panel.id, status);
        }
      }

      res.json({ 
        message: "Successfully initialized 50 panels",
        count: 50 
      });
    } catch (error) {
      console.error('Error initializing panels:', error);
      res.status(500).json({ error: "Failed to initialize panels" });
    }
  });

  // Reset all panels to exactly 50
  app.post("/api/panels/reset", async (req: Request, res: Response) => {
    try {
      await storage.deleteAllPanels();
      
      for (let i = 1; i <= 50; i++) {
        const row = Math.ceil(i / 10);
        const col = ((i - 1) % 10) + 1;
        const location = `Row ${String(row).padStart(2, '0')}, Col ${String(col).padStart(2, '0')}`;
        
        let status: 'active' | 'maintenance' | 'offline' | 'damaged' = 'active';
        const rand = Math.random();
        if (rand < 0.05) status = 'maintenance';
        else if (rand < 0.07) status = 'offline';
        else if (rand < 0.08) status = 'damaged';

        const panel = await storage.createPanel({ panelNumber: i, location });
        if (status !== 'active') {
          await storage.updatePanelStatus(panel.id, status);
        }
      }

      res.json({ message: "Reset to 50 panels", count: 50 });
    } catch (error) {
      console.error('Error resetting panels:', error);
      res.status(500).json({ error: "Failed to reset panels" });
    }
  });

  //==============================================
  // BLYNK POLLING SERVICE
  //==============================================
  const BLYNK_TOKEN = "a-g0bQ4pZWknhT_DZZDSDrqWpYq1Q4CK";
  let lastDustLevel = 0;
  let lastCurrentLevelMA = 0;
  let lastEnergyOutput = 0;

  setInterval(async () => {
    try {
      // 1. Get dust level (v1)
      const dustResponse = await fetch(`https://blynk.cloud/external/api/get?token=${BLYNK_TOKEN}&v1`);
      if (dustResponse.ok) {
        const dustVal = await dustResponse.text();
        const dustLevel = parseFloat(dustVal);

        if (!isNaN(dustLevel)) {
          lastDustLevel = dustLevel;

          // 2. Logic for automatic cleaning control (v0)
          const cleaningState = dustLevel >= 70 ? "1" : "0";
          await fetch(`https://blynk.cloud/external/api/update?token=${BLYNK_TOKEN}&v0=${cleaningState}`);
        }
      }

      // 3. Get current level (v2)
      const currentResponse = await fetch(`https://blynk.cloud/external/api/get?token=${BLYNK_TOKEN}&v2`);
      if (currentResponse.ok) {
        const currentVal = await currentResponse.text();
        const currentLevel = parseFloat(currentVal);
        if (!isNaN(currentLevel)) {
          lastCurrentLevelMA = currentLevel;
        }
      }

      // 4. Get energy output (v3)
      const energyResponse = await fetch(`https://blynk.cloud/external/api/get?token=${BLYNK_TOKEN}&v3`);
      if (energyResponse.ok) {
        const energyVal = await energyResponse.text();
        const energyOutput = parseFloat(energyVal);
        if (!isNaN(energyOutput)) {
          lastEnergyOutput = energyOutput;
        }
      }
    } catch (error) {
      // Silently handle polling errors
    }
  }, 1000); // 1-second interval as requested

  //==============================================
  // PANEL MANAGEMENT ROUTES
  //==============================================

  // Get all panels with current readings (Grid View)
  app.get("/api/panels", async (req: Request, res: Response) => {
    try {
      const panels = await storage.getPanelsWithCurrentReadings();
      
      // Calculate summary stats
      const summary = {
        total: panels.length,
        active: panels.filter(p => p.status === 'active').length,
        maintenance: panels.filter(p => p.status === 'maintenance').length,
        offline: panels.filter(p => p.status === 'offline').length,
        damaged: panels.filter(p => p.status === 'damaged').length,
        averageHealth: panels.reduce((sum, p) => sum + p.healthScore, 0) / panels.length,
        averageEfficiency: panels.reduce((sum, p) => sum + (p.currentReading?.efficiencyPercent || 0), 0) / panels.length,
      };

      res.json({ panels, summary });
    } catch (error) {
      console.error('Error fetching panels:', error);
      res.status(500).json({ error: "Failed to fetch panels" });
    }
  });

  // Bulk-add panels by tier
  app.post("/api/panels/bulk-add", async (req: Request, res: Response) => {
    try {
      const { count } = req.body;
      if (!count || typeof count !== "number" || count < 1 || count > 500) {
        return res.status(400).json({ error: "count must be a number between 1 and 500" });
      }

      const existing = await storage.getAllPanels();
      const nextNumber = existing.length > 0
        ? Math.max(...existing.map((p) => p.panelNumber)) + 1
        : 1;

      const created: any[] = [];
      for (let i = 0; i < count; i++) {
        const panelNumber = nextNumber + i;
        const row = Math.ceil(panelNumber / 20);
        const col = ((panelNumber - 1) % 20) + 1;
        const panel = await storage.createPanel({
          panelNumber,
          location: `Row ${String(row).padStart(2, "0")}, Col ${String(col).padStart(2, "0")}`,
        });
        created.push(panel);
      }

      res.json({ success: true, added: created.length, panels: created });
    } catch (error) {
      console.error("Error bulk-adding panels:", error);
      res.status(500).json({ error: "Failed to add panels" });
    }
  });

  // Get individual panel details
  app.get("/api/panels/:id", async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const panelDetail = await storage.getPanelDetail(id);

      if (!panelDetail) {
        return res.status(404).json({ error: "Panel not found" });
      }

      // Use the last polled levels instead of a new fetch to be more efficient
      if (panelDetail.currentReading) {
        panelDetail.currentReading.dustLevel = lastDustLevel;
        (panelDetail.currentReading as any).currentLevelMA = lastCurrentLevelMA;
        panelDetail.currentReading.energyOutput = lastEnergyOutput;
      }

      res.json(panelDetail);
    } catch (error) {
      console.error('Error fetching panel detail:', error);
      res.status(500).json({ error: "Failed to fetch panel details" });
    }
  });

  // Rename a panel
  app.patch("/api/panels/:id/name", async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const { name } = req.body;
      if (typeof name !== "string") {
        return res.status(400).json({ error: "name must be a string" });
      }
      const panel = await storage.renamePanel(id, name);
      if (!panel) {
        return res.status(404).json({ error: "Panel not found" });
      }
      res.json(panel);
    } catch (error) {
      console.error("Error renaming panel:", error);
      res.status(500).json({ error: "Failed to rename panel" });
    }
  });

  // Delete a panel
  app.delete("/api/panels/:id", async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const panel = await storage.getPanelById(id);
      if (!panel) {
        return res.status(404).json({ error: "Panel not found" });
      }
      await storage.deletePanel(id);
      res.json({ success: true, deleted: id });
    } catch (error) {
      console.error("Error deleting panel:", error);
      res.status(500).json({ error: "Failed to delete panel" });
    }
  });

  // Generate sensor reading for a specific panel (Using Wokwi Simulator)
  app.post("/api/panels/:id/reading", async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const panel = await storage.getPanelById(id);
      
      if (!panel) {
        return res.status(404).json({ error: "Panel not found" });
      }

      // Get real-time data from Wokwi IoT Simulator
      const wokwiData = wokwiSimulator.getSensorData(id);
      
      if (!wokwiData) {
        return res.status(503).json({ error: "Wokwi simulator not ready" });
      }

      const weatherData = await fetchWeatherData();
      
      // Calculate efficiency from hardware data
      const efficiencyPercent = (wokwiData.energyOutput / 250) * 100;

      const reading = await storage.createReading({
        panelId: id,
        energyOutput: lastEnergyOutput,
        sunlightIntensity: wokwiData.sunlightIntensity,
        temperature: wokwiData.temperature,
        dustLevel: lastDustLevel,
        dustStatus: lastDustLevel > 2000 ? "DUSTY / NIGHT" : "CLEAN / DAY",
        tiltAngle: wokwiData.tiltAngle,
        efficiencyPercent: Math.min(100, Math.max(0, efficiencyPercent)),
        currentLevelMA: lastCurrentLevelMA,
        powerOutputMW: lastEnergyOutput * 1000,
        overload: lastCurrentLevelMA > 800,
        sweepEnable: lastDustLevel > 2000,
        autoMode: true,
      });

      res.json(reading);
    } catch (error) {
      console.error('Error creating panel reading:', error);
      res.status(500).json({ error: "Failed to create panel reading" });
    }
  });

  // Get real-time Wokwi simulator status
  app.get("/api/wokwi/status", (req: Request, res: Response) => {
    res.json({
      connected: wokwiSimulator.isSimulatorConnected(),
      timestamp: new Date().toISOString(),
      message: "Wokwi IoT Simulator Status",
    });
  });

  // Generate readings for all panels
  app.post("/api/panels/readings/generate-all", async (req: Request, res: Response) => {
    try {
      const panels = await storage.getAllPanels();
      const weatherData = await fetchWeatherData();
      const createdReadings = [];

      for (const panel of panels) {
        const sensorData = sensorSimulator.generateSensorData(panel.id);
        
        sensorData.temperature = weatherData.temperature + (Math.random() - 0.5) * 3;
        sensorData.dustLevel = Math.min(10, sensorData.dustLevel + weatherData.dustFactor * 0.3);

        const reading = await storage.createReading({
          panelId: panel.id,
          energyOutput: sensorData.energyOutput,
          sunlightIntensity: sensorData.sunlightIntensity,
          temperature: sensorData.temperature,
          dustLevel: sensorData.dustLevel,
          dustStatus: sensorData.dustStatus,
          tiltAngle: sensorData.tiltAngle,
          efficiencyPercent: sensorData.efficiencyPercent,
          currentLevelMA: sensorData.currentLevelMA,
          powerOutputMW: sensorData.powerOutputMW,
          overload: sensorData.overload,
          sweepEnable: sensorData.sweepEnable,
          autoMode: sensorData.autoMode,
        });

        createdReadings.push(reading);
      }

      res.json({ 
        message: `Generated ${createdReadings.length} readings`,
        count: createdReadings.length,
      });
    } catch (error) {
      console.error('Error generating all panel readings:', error);
      res.status(500).json({ error: "Failed to generate panel readings" });
    }
  });

  //==============================================
  // DASHBOARD ROUTES (Farm-wide Overview)
  //==============================================

  app.get("/api/dashboard/stats", async (req: Request, res: Response) => {
    try {
      const weatherData = await fetchWeatherData();
      const panels = await storage.getPanelsWithCurrentReadings();
      
      // Calculate farm-wide averages
      const totalEnergyOutput = panels.reduce((sum, p) => 
        sum + (p.currentReading?.energyOutput || 0), 0);
      const avgEfficiency = panels.reduce((sum, p) => 
        sum + (p.currentReading?.efficiencyPercent || 0), 0) / panels.length;
      const avgHealthScore = panels.reduce((sum, p) => sum + p.healthScore, 0) / panels.length;
      
      // Count panels needing maintenance
      const panelsNeedingMaintenance = panels.filter(p => 
        p.healthScore < 70 || (p.currentReading?.dustLevel || 0) > 7
      ).length;

      const activePanels = panels.filter(p => p.status === 'active').length;

      // Create a farm-wide "reading" for compatibility
      const farmReading = {
        id: 'farm-wide',
        panelId: 'farm-wide',
        timestamp: new Date(),
        energyOutput: totalEnergyOutput,
        sunlightIntensity: panels.reduce((sum, p) => 
          sum + (p.currentReading?.sunlightIntensity || 0), 0) / panels.length,
        temperature: weatherData.temperature,
        dustLevel: panels.reduce((sum, p) => 
          sum + (p.currentReading?.dustLevel || 0), 0) / panels.length,
        dustStatus: "UNKNOWN",
        tiltAngle: 32,
        efficiencyPercent: avgEfficiency,
        currentLevelMA: 0,
        powerOutputMW: 0,
        overload: false,
        sweepEnable: false,
        autoMode: true,
      };

      // Generate alerts for critical panels
      const activeAlerts: any[] = [];
      const criticalPanels = panels.filter(p => (p.currentReading?.efficiencyPercent || 100) < 50);
      if (criticalPanels.length > 0) {
        activeAlerts.push({
          id: "alert-efficiency-critical",
          panelId: null,
          level: "error",
          type: "efficiency",
          title: `${criticalPanels.length} Panels with Critical Efficiency`,
          message: `${criticalPanels.length} panels are operating below 50% efficiency.`,
          details: "Immediate inspection recommended",
          timestamp: new Date(),
          dismissed: false,
        });
      }

      const dustyPanels = panels.filter(p => (p.currentReading?.dustLevel || 0) > 7);
      if (dustyPanels.length > 0) {
        activeAlerts.push({
          id: "alert-dust-high",
          panelId: null,
          level: "warning",
          type: "dust",
          title: `${dustyPanels.length} Panels Need Cleaning`,
          message: `${dustyPanels.length} panels have high dust accumulation.`,
          details: "Schedule cleaning within 24 hours",
          timestamp: new Date(),
          dismissed: false,
        });
      }

      // Get top recommendations
      const recommendations = aiEngine.generateRecommendations(farmReading, weatherData);
      const topRecommendations = recommendations.slice(0, 3).map(rec => ({
        id: rec.id,
        panelId: null,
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
        currentReading: farmReading,
        todayAverage: {
          energyOutput: totalEnergyOutput * 0.95,
          efficiency: avgEfficiency * 0.97,
          sunlightIntensity: farmReading.sunlightIntensity * 0.96,
        },
        activeAlerts,
        topRecommendations,
        totalPanels: panels.length,
        activePanels,
        panelsNeedingMaintenance,
        averageHealthScore: avgHealthScore,
      };

      res.json(stats);
    } catch (error) {
      console.error('Error fetching dashboard stats:', error);
      res.status(500).json({ error: "Failed to fetch dashboard stats" });
    }
  });

  app.get("/api/dashboard/history", async (req: Request, res: Response) => {
    try {
      const timeRange = parseInt(req.query.range as string) || 24;
      const panelId = req.query.panelId as string;
      
      if (panelId) {
        // Get history for a specific panel
        const readings = await storage.getReadingsByPanel(panelId, timeRange);
        res.json({ readings });
      } else {
        // Get aggregated history for all panels
        const weatherData = await fetchWeatherData();
        const readings: SensorReading[] = [];

        for (let i = 0; i < 30; i++) {
          const timestamp = new Date(Date.now() - (timeRange * 60 * 60 * 1000 * i) / 30);
          const sensorData = sensorSimulator.generateSensorData();
          
          readings.push({
            id: `reading-${timestamp.getTime()}`,
            panelId: 'farm-average',
            timestamp,
            energyOutput: sensorData.energyOutput * 200, // Scale for 200 panels
            sunlightIntensity: sensorData.sunlightIntensity,
            temperature: weatherData.temperature + (Math.random() - 0.5) * 5,
            dustLevel: Math.min(10, sensorData.dustLevel + weatherData.dustFactor * 0.5),
            dustStatus: "CLEAN / DAY",
            tiltAngle: 32,
            efficiencyPercent: sensorData.efficiencyPercent,
            currentLevelMA: 0,
            powerOutputMW: 0,
            overload: false,
            sweepEnable: false,
            autoMode: true,
          } as any);
        }

        res.json({ readings: readings.reverse() });
      }
    } catch (error) {
      console.error('Error fetching historical data:', error);
      res.status(500).json({ error: "Failed to fetch historical data" });
    }
  });

  //==============================================
  // PREDICTIONS & ANALYTICS
  //==============================================

  app.get("/api/predictions/forecast", async (req: Request, res: Response) => {
    try {
      const panelId = req.query.panelId as string;
      const weatherData = await fetchWeatherData();
      
      if (panelId) {
        // Get forecast for a specific panel
        const latestReading = await storage.getLatestReadingByPanel(panelId);
        if (!latestReading) {
          return res.status(404).json({ error: "No readings found for panel" });
        }
        
        const predictions = aiEngine.generatePredictions(latestReading, weatherData);
        res.json(predictions);
      } else {
        // Get farm-wide forecast
        const panels = await storage.getPanelsWithCurrentReadings();
        const avgEfficiency = panels.reduce((sum, p) => 
          sum + (p.currentReading?.efficiencyPercent || 0), 0) / panels.length;
        
        const farmReading = {
          efficiencyPercent: avgEfficiency,
          dustLevel: panels.reduce((sum, p) => 
            sum + (p.currentReading?.dustLevel || 0), 0) / panels.length,
          temperature: weatherData.temperature,
          dustStatus: "UNKNOWN",
          powerOutputMW: 0,
          overload: false,
          sweepEnable: false,
          autoMode: true,
        };
        
        const predictions = aiEngine.generatePredictions(farmReading as any, weatherData);
        res.json(predictions);
      }
    } catch (error) {
      console.error('Error generating predictions:', error);
      res.status(500).json({ error: "Failed to generate predictions" });
    }
  });

  app.get("/api/analytics", async (req: Request, res: Response) => {
    try {
      const weatherData = await fetchWeatherData();
      const panels = await storage.getPanelsWithCurrentReadings();
      
      const avgEfficiency = panels.reduce((sum, p) => 
        sum + (p.currentReading?.efficiencyPercent || 0), 0) / panels.length;
      
      const farmReading = {
        efficiencyPercent: avgEfficiency,
        dustLevel: panels.reduce((sum, p) => 
          sum + (p.currentReading?.dustLevel || 0), 0) / panels.length,
        temperature: weatherData.temperature,
        energyOutput: panels.reduce((sum, p) => 
          sum + (p.currentReading?.energyOutput || 0), 0),
        sunlightIntensity: panels.reduce((sum, p) => 
          sum + (p.currentReading?.sunlightIntensity || 0), 0) / panels.length,
        dustStatus: "UNKNOWN",
        powerOutputMW: 0,
        overload: false,
        sweepEnable: false,
        autoMode: true,
      };

      // Generate 7-day predictions
      const predictions = [];
      for (let i = 0; i < 7; i++) {
        const prediction = aiEngine.generatePredictions(farmReading as any, weatherData);
        predictions.push({
          ...prediction,
          id: `pred-${i}-${Date.now()}`,
          panelId: null,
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
      console.error('Error fetching analytics:', error);
      res.status(500).json({ error: "Failed to fetch analytics data" });
    }
  });

  //==============================================
  // RECOMMENDATIONS
  //==============================================

  app.get("/api/recommendations", async (req: Request, res: Response) => {
    try {
      const panelId = req.query.panelId as string;
      const weatherData = await fetchWeatherData();
      
      if (panelId) {
        // Get recommendations for a specific panel
        const latestReading = await storage.getLatestReadingByPanel(panelId);
        if (!latestReading) {
          return res.status(404).json({ recommendations: [] });
        }
        
        const recommendations = aiEngine.generateRecommendations(latestReading, weatherData);
        
        const enrichedRecommendations = recommendations.map(rec => ({
          id: rec.id,
          panelId,
          timestamp: new Date(),
          title: rec.title,
          description: rec.description,
          type: rec.type,
          urgency: rec.urgency,
          impactScore: rec.impactScore,
          aiExplanation: rec.aiExplanation,
          implemented: false // AI-generated recommendations start as not implemented
        }));

        res.json({ recommendations: enrichedRecommendations });
      } else {
        // Get farm-wide recommendations
        const panels = await storage.getPanelsWithCurrentReadings();
        const farmReading = {
          dustLevel: panels.reduce((sum, p) => 
            sum + (p.currentReading?.dustLevel || 0), 0) / panels.length,
          temperature: weatherData.temperature,
          tiltAngle: 32,
          efficiencyPercent: panels.reduce((sum, p) => 
            sum + (p.currentReading?.efficiencyPercent || 0), 0) / panels.length,
          sunlightIntensity: panels.reduce((sum, p) => 
            sum + (p.currentReading?.sunlightIntensity || 0), 0) / panels.length,
        };
        
        const recommendations = aiEngine.generateRecommendations(farmReading, weatherData);
        
        const enrichedRecommendations = recommendations.map(rec => ({
          id: rec.id,
          panelId: null,
          timestamp: new Date(),
          title: rec.title,
          description: rec.description,
          type: rec.type,
          urgency: rec.urgency,
          impactScore: rec.impactScore,
          aiExplanation: rec.aiExplanation,
          implemented: false // AI-generated recommendations start as not implemented
        }));

        res.json({ recommendations: enrichedRecommendations });
      }
    } catch (error) {
      console.error('Error fetching recommendations:', error);
      res.status(500).json({ error: "Failed to fetch recommendations" });
    }
  });

  app.patch("/api/recommendations/:id/implement", async (req: Request, res: Response) => {
    try {
      const id = req.params.id;
      await storage.updateRecommendationImplemented(id, true);
      res.json({ success: true, message: "Recommendation marked as implemented" });
    } catch (error) {
      res.status(500).json({ error: "Failed to implement recommendation" });
    }
  });

  //==============================================
  // ALERTS
  //==============================================

  app.get("/api/alerts", async (req: Request, res: Response) => {
    try {
      const panelId = req.query.panelId as string;
      const weatherData = await fetchWeatherData();
      const panels = await storage.getPanelsWithCurrentReadings();
      
      const alerts: Alert[] = [];

      if (panelId) {
        // Get alerts for a specific panel
        const panel = panels.find(p => p.id === panelId);
        if (panel && panel.currentReading) {
          if (panel.currentReading.efficiencyPercent < 50) {
            alerts.push({
              id: `alert-efficiency-${panelId}`,
              panelId,
              level: "error",
              type: "efficiency",
              title: "Critical: Low Panel Efficiency",
              message: `Panel ${panel.panelNumber} efficiency at ${panel.currentReading.efficiencyPercent.toFixed(1)}%.`,
              details: "Immediate inspection recommended",
              timestamp: new Date(),
              dismissed: false,
            });
          }

          if (panel.currentReading.dustLevel > 7) {
            alerts.push({
              id: `alert-dust-${panelId}`,
              panelId,
              level: "warning",
              type: "dust",
              title: "High Dust Accumulation",
              message: `Panel ${panel.panelNumber} dust level at ${panel.currentReading.dustLevel.toFixed(1)}/10.`,
              details: "Schedule cleaning within 24 hours",
              timestamp: new Date(),
              dismissed: false,
            });
          }

          if (panel.currentReading.temperature > 40) {
            alerts.push({
              id: `alert-temp-${panelId}`,
              panelId,
              level: "warning",
              type: "temperature",
              title: "High Temperature",
              message: `Panel ${panel.panelNumber} temperature at ${panel.currentReading.temperature.toFixed(1)}°C.`,
              details: "Consider cooling or ventilation",
              timestamp: new Date(),
              dismissed: false,
            });
          }
        }
      } else {
        // Get farm-wide alerts
        const criticalPanels = panels.filter(p => (p.currentReading?.efficiencyPercent || 100) < 50);
        if (criticalPanels.length > 0) {
          alerts.push({
            id: "alert-efficiency-critical",
            panelId: null,
            level: "error",
            type: "efficiency",
            title: `${criticalPanels.length} Panels with Critical Efficiency`,
            message: `${criticalPanels.length} panels are operating below 50% efficiency.`,
            details: `Panels: ${criticalPanels.slice(0, 5).map(p => p.panelNumber).join(', ')}${criticalPanels.length > 5 ? '...' : ''}`,
            timestamp: new Date(),
            dismissed: false,
          });
        }

        const dustyPanels = panels.filter(p => (p.currentReading?.dustLevel || 0) > 7);
        if (dustyPanels.length > 0) {
          alerts.push({
            id: "alert-dust-high",
            panelId: null,
            level: "warning",
            type: "dust",
            title: `${dustyPanels.length} Panels Need Cleaning`,
            message: `${dustyPanels.length} panels have high dust accumulation.`,
            details: `Panels: ${dustyPanels.slice(0, 5).map(p => p.panelNumber).join(', ')}${dustyPanels.length > 5 ? '...' : ''}`,
            timestamp: new Date(),
            dismissed: false,
          });
        }

        const hotPanels = panels.filter(p => (p.currentReading?.temperature || 0) > 40);
        if (hotPanels.length > 0) {
          alerts.push({
            id: "alert-temperature-high",
            panelId: null,
            level: "warning",
            type: "temperature",
            title: `${hotPanels.length} Panels Running Hot`,
            message: `${hotPanels.length} panels are operating above 40°C.`,
            details: `Panels: ${hotPanels.slice(0, 5).map(p => p.panelNumber).join(', ')}${hotPanels.length > 5 ? '...' : ''}`,
            timestamp: new Date(),
            dismissed: false,
          });
        }
      }

      res.json({ alerts });
    } catch (error) {
      console.error('Error fetching alerts:', error);
      res.status(500).json({ error: "Failed to fetch alerts" });
    }
  });

  //==============================================
  // SENSORS
  //==============================================

  app.get("/api/sensors/latest", async (req: Request, res: Response) => {
    try {
      const panelId = req.query.panelId as string;
      const weatherData = await fetchWeatherData();
      
      if (panelId) {
        const latestReading = await storage.getLatestReadingByPanel(panelId);
        if (!latestReading) {
          return res.status(404).json({ error: "No readings found for panel" });
        }
        res.json(latestReading);
      } else {
        // Get farm-wide average
        const panels = await storage.getPanelsWithCurrentReadings();
        const farmReading = {
          id: 'farm-average',
          panelId: 'farm-average',
          timestamp: new Date(),
          energyOutput: panels.reduce((sum, p) => 
            sum + (p.currentReading?.energyOutput || 0), 0),
          sunlightIntensity: panels.reduce((sum, p) => 
            sum + (p.currentReading?.sunlightIntensity || 0), 0) / panels.length,
          temperature: weatherData.temperature,
          dustLevel: panels.reduce((sum, p) => 
            sum + (p.currentReading?.dustLevel || 0), 0) / panels.length,
          tiltAngle: 32,
          efficiencyPercent: panels.reduce((sum, p) => 
            sum + (p.currentReading?.efficiencyPercent || 0), 0) / panels.length,
        };
        res.json(farmReading);
      }
    } catch (error) {
      console.error('Error fetching latest sensor data:', error);
      res.status(500).json({ error: "Failed to fetch latest sensor reading" });
    }
  });

  //==============================================
  // SYSTEM HEALTH
  //==============================================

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
        systemUptime: Math.floor(Math.random() * 720) + 1,
        dataQuality: 95 + Math.random() * 5,
      };

      res.json(health);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch system health" });
    }
  });

  //==============================================
  // AUTO TILT SETTINGS
  //==============================================

  app.get("/api/settings/auto-tilt", async (req: Request, res: Response) => {
    try {
      const settings = await storage.getAutoTiltSettings();
      res.json(settings);
    } catch (error) {
      console.error('Error fetching auto-tilt settings:', error);
      res.status(500).json({ error: "Failed to fetch auto-tilt settings" });
    }
  });

  app.put("/api/settings/auto-tilt", async (req: Request, res: Response) => {
    try {
      const settings = req.body;
      const updated = await storage.updateAutoTiltSettings(settings);
      res.json(updated);
    } catch (error) {
      console.error('Error updating auto-tilt settings:', error);
      res.status(500).json({ error: "Failed to update auto-tilt settings" });
    }
  });

  //==============================================
  // COST-BENEFIT ANALYSIS
  //==============================================

  app.get("/api/analytics/cost-benefit", async (req: Request, res: Response) => {
    try {
      const weatherData = await fetchWeatherData();
      const panels = await storage.getPanelsWithCurrentReadings();
      
      const totalCurrentOutput = panels.reduce((sum, p) => 
        sum + (p.currentReading?.energyOutput || 0), 0);
      const avgEnergyOutput = 250; // watts average per panel
      const totalPotentialOutput = avgEnergyOutput * panels.length;
      
      const costPerUnit = 8; // ₹8 per kWh
      const hoursPerDay = 8;
      const daysPerMonth = 30;
      
      const potentialMonthlyGeneration = (totalPotentialOutput * hoursPerDay * daysPerMonth) / 1000;
      const actualMonthlyGeneration = (totalCurrentOutput * hoursPerDay * daysPerMonth) / 1000;
      const monthlyLoss = (potentialMonthlyGeneration - actualMonthlyGeneration) * costPerUnit;
      
      // Calculate cleaning cost based on panels needing cleaning
      const panelsNeedingCleaning = panels.filter(p => (p.currentReading?.dustLevel || 0) > 5).length;
      const cleaningCostPerPanel = 50; // ₹50 per panel
      const totalCleaningCost = panelsNeedingCleaning * cleaningCostPerPanel;
      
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
          optimalCleaningFrequency: Math.ceil(panelsNeedingCleaning / panels.length * 4), // times per month
          estimatedAnnualSavings: netSavings * 12,
          panelsNeedingCleaning,
        }
      });
    } catch (error) {
      console.error('Error calculating cost-benefit:', error);
      res.status(500).json({ error: "Failed to calculate cost-benefit analysis" });
    }
  });

  //==============================================
  // PDF REPORT GENERATION
  //==============================================

  app.get("/api/reports/generate", async (req: Request, res: Response) => {
    try {
      const weatherData = await fetchWeatherData();
      const panels = await storage.getPanelsWithCurrentReadings();
      
      // Use farm-wide averages for the report
      const farmReading: SensorReading = {
        id: 'farm-wide',
        panelId: 'farm-wide',
        timestamp: new Date(),
        energyOutput: panels.reduce((sum, p) => 
          sum + (p.currentReading?.energyOutput || 0), 0),
        sunlightIntensity: panels.reduce((sum, p) => 
          sum + (p.currentReading?.sunlightIntensity || 0), 0) / panels.length,
        temperature: weatherData.temperature,
        dustLevel: panels.reduce((sum, p) => 
          sum + (p.currentReading?.dustLevel || 0), 0) / panels.length,
        tiltAngle: 32,
        efficiencyPercent: panels.reduce((sum, p) => 
          sum + (p.currentReading?.efficiencyPercent || 0), 0) / panels.length,
        currentLevelMA: 0,
      };

      const predictions = aiEngine.generatePredictions(farmReading, weatherData);
      const recommendations = aiEngine.generateRecommendations(farmReading, weatherData);
      
      // Add panel-specific recommendations for high-priority panels
      const criticalPanels = panels
        .filter(p => p.healthScore < 70 || (p.currentReading?.efficiencyPercent || 100) < 60)
        .sort((a, b) => a.healthScore - b.healthScore)
        .slice(0, 10);

      const panelRecommendations = criticalPanels.map(p => ({
        id: `rec-panel-${p.id}`,
        panelId: p.id,
        timestamp: new Date(),
        type: 'maintenance' as const,
        title: `Panel ${p.panelNumber} Needs Attention`,
        description: `Health Score: ${p.healthScore.toFixed(0)}%. Efficiency: ${(p.currentReading?.efficiencyPercent || 0).toFixed(1)}%. Located at ${p.location}.`,
        urgency: p.healthScore < 50 ? 'high' as const : 'medium' as const,
        impactScore: 100 - p.healthScore,
        aiExplanation: `Panel ${p.panelNumber} is underperforming based on health metrics.`,
        implemented: false,
      }));

      const allRecommendations = [
        ...recommendations.map(rec => ({
          id: rec.id,
          panelId: null,
          timestamp: new Date(),
          type: rec.type,
          title: rec.title,
          description: rec.description,
          urgency: rec.urgency,
          impactScore: rec.impactScore,
          aiExplanation: rec.aiExplanation,
          implemented: false,
        })),
        ...panelRecommendations,
      ].sort((a, b) => {
        const urgencyOrder = { high: 3, medium: 2, low: 1 };
        const urgencyDiff = urgencyOrder[b.urgency] - urgencyOrder[a.urgency];
        if (urgencyDiff !== 0) return urgencyDiff;
        return b.impactScore - a.impactScore;
      });

      // Historical data (simplified for performance)
      const historicalData: SensorReading[] = [];
      for (let i = 0; i < 30; i++) {
        const timestamp = new Date(Date.now() - (24 * 60 * 60 * 1000 * i) / 30);
        const sensorData = sensorSimulator.generateSensorData();
        historicalData.push({
          id: `reading-${i}`,
          panelId: 'farm-wide',
          timestamp,
          energyOutput: sensorData.energyOutput,
          sunlightIntensity: sensorData.sunlightIntensity,
          temperature: sensorData.temperature,
          dustLevel: sensorData.dustLevel,
          tiltAngle: sensorData.tiltAngle,
          efficiencyPercent: sensorData.efficiencyPercent,
          currentLevelMA: 0,
        });
      }

      // Cost analysis
      const totalCurrentOutput = panels.reduce((sum, p) => 
        sum + (p.currentReading?.energyOutput || 0), 0);
      const avgEnergyOutput = 250 * panels.length;
      const costPerUnit = 8;
      const hoursPerDay = 8;
      const daysPerMonth = 30;
      
      const potentialMonthlyGeneration = (avgEnergyOutput * hoursPerDay * daysPerMonth) / 1000;
      const actualMonthlyGeneration = (totalCurrentOutput * hoursPerDay * daysPerMonth) / 1000;
      const monthlyLoss = (potentialMonthlyGeneration - actualMonthlyGeneration) * costPerUnit;
      
      const panelsNeedingCleaning = panels.filter(p => (p.currentReading?.dustLevel || 0) > 5).length;
      const cleaningCostPerPanel = 50;
      const totalCleaningCost = panelsNeedingCleaning * cleaningCostPerPanel;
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
          optimalCleaningFrequency: Math.ceil(panelsNeedingCleaning / panels.length * 4),
          estimatedAnnualSavings: netSavings * 12
        }
      };

      const reportData = {
        currentReading: farmReading,
        recommendations: allRecommendations.slice(0, 10),
        predictions: {
          ...predictions,
          forecast: Array.from({ length: 7 }, (_, i) => ({
            date: new Date(Date.now() + (i + 1) * 24 * 60 * 60 * 1000),
            efficiency: predictions.predictedEfficiency - i * 0.5,
            confidence: predictions.confidenceScore * (1 - i * 0.05),
          })),
          degradationRisk: predictions.degradationRisk,
          nextCleaningDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
          estimatedRecovery: 15,
        },
        historicalData,
        costAnalysis,
        weatherData: {
          ...weatherData,
          condition: weatherData.condition || 'Clear',
        }
      };

      const pdfBuffer = await pdfGenerator.generateReport(reportData);

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename=solar-farm-report-${Date.now()}.pdf`);
      res.send(pdfBuffer);
    } catch (error) {
      console.error('PDF generation error:', error);
      res.status(500).json({ error: "Failed to generate PDF report" });
    }
  });

  //==============================================
  // AWS LAMBDA AI INTEGRATION
  //==============================================

  // Call AWS Lambda for AI-powered solar recommendations
  app.post("/api/ai/lambda-advice", async (req: Request, res: Response) => {
    try {
      // Extract all available sensor variables
      const {
        voltage = 48,
        ldr_diff,
        dustLevel = 0,
        dustStatus = 'UNKNOWN',
        efficiency = 85,
        efficiencyPercent,
        temperature = 30,
        energyOutput = 0,
        sunlightIntensity = 0,
        currentLevelMA = 0,
        powerOutputMW = 0,
        overload = false,
        sweepEnable = false,
        autoMode = true,
        tiltAngle = 32,
      } = req.body;

      // Prepare comprehensive data for Lambda with all sensor variables
      const lambdaPayload = {
        voltage,
        ldr_diff: ldr_diff || dustLevel * 100 || 0,
        dustLevel,
        dustStatus,
        efficiency: efficiencyPercent || efficiency,
        temperature,
        energyOutput,
        sunlightIntensity,
        currentLevelMA,
        powerOutputMW,
        overload,
        sweepEnable,
        autoMode,
        tiltAngle,
      };

      // Log all variables being sent for debugging
      console.log('Complete Lambda payload:', JSON.stringify(lambdaPayload, null, 2));

      console.log('Lambda payload ready:', lambdaPayload);

      // Get Lambda URL with validation
      let lambdaUrl = process.env.AWS_LAMBDA_URL || 'https://b32srcnf7k.execute-api.ap-southeast-2.amazonaws.com/default/SouryaNova-Brain';
      
      // Ensure URL has proper scheme
      if (!lambdaUrl.startsWith('http://') && !lambdaUrl.startsWith('https://')) {
        lambdaUrl = 'https://' + lambdaUrl;
      }

      console.log('Calling Lambda at:', lambdaUrl);

      // Try to call AWS Lambda with timeout
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 8000); // 8 second timeout

      try {
        const response = await fetch(lambdaUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(lambdaPayload),
          signal: controller.signal,
        });

        clearTimeout(timeoutId);

        if (!response.ok) {
          throw new Error(`Lambda returned status ${response.status}`);
        }

        const lambdaResult = await response.json();
        
        // Extract advice from Lambda response (handles multiple response formats)
        let advice = '';
        if (typeof lambdaResult.body === 'string') {
          const bodyData = JSON.parse(lambdaResult.body);
          advice = bodyData.souryanova_analysis || bodyData.advice || 'Unable to generate AI advice.';
        } else if (lambdaResult.souryanova_analysis) {
          advice = lambdaResult.souryanova_analysis;
        } else if (lambdaResult.advice) {
          advice = lambdaResult.advice;
        } else {
          advice = 'Unable to generate AI advice at this time.';
        }

        console.log('Lambda advice received:', advice);

        res.json({
          success: true,
          advice: advice,
          source: 'AWS-Lambda-SouryaNova-Brain',
          timestamp: new Date().toISOString(),
          receivedData: lambdaPayload,
        });
      } catch (fetchError) {
        clearTimeout(timeoutId);
        
        // Always use local AI fallback if Lambda fails
        console.log('Lambda unavailable - using local AI engine');
        
        // Create a sensor reading object from the payload
        const sensorReading = {
          id: 'temp',
          panelId: 'farm-wide',
          timestamp: new Date(),
          energyOutput: energyOutput,
          sunlightIntensity: sunlightIntensity,
          temperature: temperature,
          dustLevel: dustLevel,
          dustStatus: dustStatus,
          tiltAngle: tiltAngle,
          efficiencyPercent: efficiency,
          currentLevelMA: currentLevelMA,
          powerOutputMW: powerOutputMW,
          overload: overload,
          sweepEnable: sweepEnable,
          autoMode: autoMode,
        };

        // Get AI recommendations using local engine
        const weatherData = {
          temperature: temperature,
          humidity: 50,
          dustFactor: dustLevel / 10,
          windSpeed: 5,
          condition: 'Clear',
        };

        const recommendations = aiEngine.generateRecommendations(sensorReading, weatherData);
        
        // Format recommendations as AI advice
        let aiAdvice = 'SouryaNova AI Analysis:\n\n';
        recommendations.forEach((rec, index) => {
          aiAdvice += `${index + 1}. ${rec.title}\n`;
          aiAdvice += `   ${rec.description}\n`;
          aiAdvice += `   Impact: ${rec.impactScore}/100 | Urgency: ${rec.urgency}\n`;
          aiAdvice += `   Explanation: ${rec.aiExplanation}\n\n`;
        });

        res.json({
          success: true,
          advice: aiAdvice,
          source: 'Local-AI-Engine',
          isLocalMode: true,
          timestamp: new Date().toISOString(),
          receivedData: lambdaPayload,
          note: 'Using local AI engine. To use AWS Lambda + HuggingFace: Set HF_API_KEY environment variable in Lambda console.',
        });
      }
    } catch (error) {
      console.error('Lambda AI error:', error);
      const errorMsg = error instanceof Error ? error.message : String(error);
      
      res.status(500).json({
        success: false,
        error: "Failed to get AI advice from AWS Lambda",
        errorMessage: errorMsg,
        setupInstructions: [
          "1. Create HuggingFace account: https://huggingface.co",
          "2. Get API key from: https://huggingface.co/settings/tokens",
          "3. Add to AWS Lambda environment: HF_API_KEY=your_token",
          "4. Set AWS_LAMBDA_URL environment variable (or use default endpoint)",
          "5. Restart this application",
          "6. For now, the app will use demo mode with fallback recommendations"
        ],
      });
    }
  });

  // ============================================================
  // RULE-BASED FALLBACK: generate structured recommendations
  // from sensor data without any external API
  // ============================================================
  function buildRuleBasedAdvice(
    dustLevel: number,
    temperature: number,
    efficiency: number,
    energyOutput: number,
    sunlightIntensity: number,
    tiltAngle: number,
    aqiPm25: number | null,
    aqiCity: string | null
  ) {
    const actions: { p: string; a: string; impact: string }[] = [];

    // Dust / AQI driven cleaning priority
    const dustHigh = dustLevel > 60;
    const dustMed = dustLevel > 30;
    const aqiHigh = aqiPm25 !== null && aqiPm25 > 100;
    if (dustHigh || aqiHigh) {
      actions.push({ p: "HIGH", a: "Clean panels immediately", impact: "Restore 8-15% efficiency" });
    } else if (dustMed) {
      actions.push({ p: "MED", a: "Schedule panel cleaning this week", impact: "Recover 4-8% efficiency" });
    } else {
      actions.push({ p: "LOW", a: "Perform routine panel surface check", impact: "Maintain current output" });
    }

    // Temperature derating
    if (temperature > 50) {
      actions.push({ p: "HIGH", a: "Improve airflow & panel ventilation", impact: "Reduce thermal loss 5-10%" });
    } else if (temperature > 40) {
      actions.push({ p: "MED", a: "Monitor panel temperature closely", impact: "Prevent output derating" });
    } else {
      actions.push({ p: "LOW", a: "Check inverter cooling system", impact: "Ensure stable operation" });
    }

    // Tilt optimisation (optimal for India ≈ 15-25°)
    const tiltOff = Math.abs(tiltAngle - 20);
    if (tiltOff > 10) {
      actions.push({ p: "MED", a: `Adjust tilt angle to ~20°`, impact: "Gain 5-12% annual output" });
    } else if (efficiency < 75) {
      actions.push({ p: "HIGH", a: "Inspect panels for shading or faults", impact: "Recover lost generation" });
    } else {
      actions.push({ p: "LOW", a: "Review monthly yield vs forecast", impact: "Identify seasonal trends" });
    }

    // Derived metrics
    const effLossPct = +(Math.max(0, 100 - efficiency)).toFixed(1);
    const daysToClear = dustHigh ? 1 : dustMed ? 5 : aqiHigh ? 3 : 14;
    const aqiLabel = aqiPm25 === null ? null
      : aqiPm25 > 200 ? "Very poor air quality accelerating dust buildup"
      : aqiPm25 > 100 ? "Moderate pollution reducing panel output"
      : "Air quality acceptable; monitor regularly";

    const summaryParts: string[] = [];
    if (efficiency < 75) summaryParts.push("Low efficiency detected");
    else if (efficiency < 88) summaryParts.push("Efficiency below optimal");
    else summaryParts.push("Performance is within range");
    if (dustHigh) summaryParts.push("urgent cleaning required");
    else if (dustMed) summaryParts.push("cleaning soon recommended");
    if (temperature > 45) summaryParts.push("thermal management needed");

    return {
      actions: actions.slice(0, 3),
      eff_loss_pct: effLossPct,
      days_to_clean: daysToClear,
      ...(aqiLabel ? { aqi_summary: aqiLabel } : {}),
      summary: summaryParts.join("; "),
    };
  }

  // ============================================================
  // AI ADVICE — Groq → Gemini → Rule-based fallback chain
  // ============================================================
  app.post("/api/ai/hf-advice", async (req: Request, res: Response) => {
    const {
      dustLevel = 0,
      temperature = 30,
      efficiency = 85,
      energyOutput = 0,
      sunlightIntensity = 0,
      tiltAngle = 32,
      aqiPm25 = null,
      aqiCity = null,
    } = req.body;

    const inputData: Record<string, number | string | null> = {
      dust: dustLevel,
      temp_c: temperature,
      eff_pct: efficiency,
      energy_w: energyOutput,
      sun_wm2: sunlightIntensity,
      tilt_deg: tiltAngle,
    };
    if (aqiPm25 !== null) {
      inputData.aqi_pm25 = aqiPm25;
      inputData.aqi_city = aqiCity;
    }

    const prompt = `You are a solar panel optimization AI. Input is JSON sensor data. Output ONLY a JSON object matching this exact schema — no extra text:
{"actions":[{"p":"HIGH|MED|LOW","a":"<action under 10 words>","impact":"<impact under 8 words>"},{"p":"...","a":"...","impact":"..."},{"p":"...","a":"...","impact":"..."}],"eff_loss_pct":<number>,"days_to_clean":<integer>${aqiPm25 !== null ? ',"aqi_summary":"<AQI impact under 12 words>"' : ''},"summary":"<overall assessment under 15 words>"}

Input: ${JSON.stringify(inputData)}`;

    // ── 1. Try Groq (fastest, generous free tier) ──────────────
    const groqKey = process.env.GROQ_API_KEY;
    if (groqKey) {
      try {
        const groq = new Groq({ apiKey: groqKey });
        const completion = await groq.chat.completions.create({
          model: "llama-3.3-70b-versatile",
          messages: [{ role: "user", content: prompt }],
          temperature: 0.3,
          max_tokens: 400,
          response_format: { type: "json_object" },
        });
        const raw = completion.choices[0]?.message?.content?.trim() ?? "";
        const parsed = JSON.parse(raw);
        return res.json({
          success: true,
          advice: parsed,
          source: "Groq AI (Llama 3.3)",
          timestamp: new Date().toISOString(),
        });
      } catch (error) {
        const errMsg = error instanceof Error ? error.message : String(error);
        console.warn("Groq AI unavailable, trying Gemini:", errMsg.slice(0, 80));
      }
    }

    // ── 2. Try Gemini (fallback if Groq unavailable) ───────────
    const googleApiKey = process.env.GOOGLE_AI_API_KEY;
    if (googleApiKey) {
      try {
        const genAI = new GoogleGenerativeAI(googleApiKey);
        const model = genAI.getGenerativeModel(
          {
            model: "gemini-2.0-flash",
            generationConfig: {
              responseMimeType: "application/json",
              maxOutputTokens: 400,
              temperature: 0.3,
            },
          },
          { apiVersion: "v1beta" }
        );
        const result = await model.generateContent(prompt);
        const raw = result.response.text().trim();
        const parsed = JSON.parse(raw);
        return res.json({
          success: true,
          advice: parsed,
          source: "Gemini AI",
          timestamp: new Date().toISOString(),
        });
      } catch (error) {
        const errMsg = error instanceof Error ? error.message : String(error);
        console.warn("Gemini AI unavailable, using rule-based fallback:", errMsg.slice(0, 80));
      }
    }

    // ── 3. Rule-based fallback — always works ──────────────────
    const advice = buildRuleBasedAdvice(
      dustLevel, temperature, efficiency, energyOutput,
      sunlightIntensity, tiltAngle, aqiPm25, aqiCity
    );

    return res.json({
      success: true,
      advice,
      source: "Rule-based Analysis",
      timestamp: new Date().toISOString(),
    });
  });

  // ============================================================
  // AQI DATA ROUTE — WAQI API: search-then-fetch with city-name matching
  // ============================================================

  // Verified WAQI station UIDs for Indian cities (tested and confirmed correct)
  const INDIAN_CITY_UIDS: Record<string, number> = {
    "Delhi": 2556,         // R.K. Puram, Delhi
    "Mumbai": 12464,       // Sion, Mumbai
    "Bangalore": 3758,     // Peenya, Bangalore
    "Bengaluru": 3758,
    "Chennai": 11279,      // Velachery Res. Area, Chennai
    "Hyderabad": 11284,    // Central University, Hyderabad
    "Kolkata": 9068,       // Victoria, Kolkata
    "Pune": 3761,          // Lohegaon, Pune
    "Ahmedabad": 8192,     // Maninagar, Ahmedabad
    "Jaipur": 11308,       // Adarsh Nagar, Jaipur
    "Lucknow": 8673,       // Lalbagh, Lucknow
    "Kanpur": 8187,        // Nehru Nagar, Kanpur
    "Nagpur": 12444,       // Opp GPO Civil Lines, Nagpur
    "Patna": 8674,         // IGSC Planetarium Complex, Patna
    "Indore": 12437,       // Chhoti Gwaltoli, Indore
    "Bhopal": 12429,       // T T Nagar, Bhopal
    "Agra": 13753,             // Sector-3B Avas Vikas Colony, Agra
    "Varanasi": 13690,         // Maldahiya, Varanasi
    "Coimbatore": 14124,       // PSG College, Coimbatore
    "Gurgaon": 8685,           // Vikas Sadan, Gurgaon
    "Visakhapatnam": 12443,    // GVM Corporation, Visakhapatnam
  };

  app.get("/api/aqi", async (req: Request, res: Response) => {
    try {
      const city = (req.query.city as string) || "Delhi";
      const waqiToken = process.env.WAQI_TOKEN || "demo";

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);

      try {
        // Use city name directly in the feed URL — this works correctly with
        // both the demo token and real tokens, unlike station UIDs which the
        // demo token ignores and returns wrong city data.
        const feedUrl = `https://api.waqi.info/feed/${encodeURIComponent(city)}/?token=${waqiToken}`;

        console.log(`[AQI] Fetching: ${feedUrl}`);
        const aqResponse = await fetch(feedUrl, {
          headers: { Accept: "application/json" },
          signal: controller.signal,
        });
        clearTimeout(timeoutId);

        if (!aqResponse.ok) throw new Error(`WAQI feed returned ${aqResponse.status}`);

        const aqData = await aqResponse.json();

        if (aqData.status !== "ok") {
          return res.json({
            success: false,
            city,
            error: `No AQI station found for "${city}".`,
            pm25: null,
            aqi: null,
          });
        }

        const data = aqData.data;
        const aqiValue: number = data.aqi;
        const pm25Value: number | null = data.iaqi?.pm25?.v ?? null;
        const stationName: string = data.city?.name || city;
        const lastUpdated: string = data.time?.s || "";

        console.log(`[AQI] Result for "${city}": AQI=${aqiValue}, station="${stationName}"`);

        const pm25 = pm25Value !== null ? pm25Value : derivePM25FromAQI(aqiValue);
        const aqiCategory = getAQICategory(aqiValue);

        return res.json({
          success: true,
          city,
          stationName,
          lastUpdated,
          pm25: Number(pm25.toFixed(1)),
          aqi: aqiValue,
          category: aqiCategory.category,
          color: aqiCategory.color,
          maintenanceRisk: getMaintenanceRisk(pm25),
        });
      } catch (fetchErr) {
        clearTimeout(timeoutId);
        throw fetchErr;
      }
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : String(error);
      console.error("AQI fetch error:", errMsg);
      return res.status(500).json({
        success: false,
        error: errMsg,
        pm25: null,
        aqi: null,
      });
    }
  });

  // ============================================================
  // AQI AI EXPLANATION ROUTE — HuggingFace Mistral for AQI impact
  // ============================================================
  app.post("/api/aqi/ai-explain", async (req: Request, res: Response) => {
    try {
      const {
        city = "Delhi",
        pm25 = 0,
        aqi = 0,
        category = "Unknown",
        dustLevel = 0,
        efficiency = 85,
        temperature = 30,
      } = req.body;

      const buildFallbackExplanation = () => {
        const sevenDayDust = Math.min(10, dustLevel + (pm25 / 35) * 2.5);
        const efficiencyLoss = ((sevenDayDust - dustLevel) / 10) * 20;
        return `At PM2.5 of ${pm25} µg/m³ (AQI ${aqi} — ${category}) in ${city}, fine particulate matter settles on solar panel surfaces, blocking light absorption. Over 7 days, dust accumulation will rise from ${Number(dustLevel).toFixed(1)}/10 to ~${sevenDayDust.toFixed(1)}/10, reducing efficiency by ~${efficiencyLoss.toFixed(1)}%. ${pm25 > 55 ? "Current AQI is Poor — clean panels every 2-3 days to prevent significant power loss." : pm25 > 35 ? "Moderate AQI — clean panels every 5-7 days to maintain optimal output." : "AQI is acceptable — standard weekly cleaning schedule is sufficient."} Without cleaning over 7 days, output could drop by up to ${efficiencyLoss.toFixed(0)}%.`;
      };

      const groqKey = process.env.GROQ_API_KEY;

      if (groqKey) {
        try {
          const groq = new Groq({ apiKey: groqKey });
          const completion = await groq.chat.completions.create({
            model: "llama-3.3-70b-versatile",
            messages: [
              {
                role: "system",
                content: "You are a solar panel maintenance expert. Give concise, data-driven 7-day forecasts of how air quality affects solar panel efficiency. Always include specific numbers for efficiency loss and recommended cleaning frequency.",
              },
              {
                role: "user",
                content: `Current air quality in ${city}: PM2.5 = ${pm25} µg/m³, AQI = ${aqi} (${category}). Solar panel status: dust level ${dustLevel}/10, efficiency ${efficiency}%, temperature ${temperature}°C.\n\nIn 3-4 sentences, forecast: (1) how this PM2.5 level will affect dust buildup on panels over 7 days, (2) estimated efficiency loss if panels are not cleaned, and (3) recommended cleaning frequency. Be specific with numbers.`,
              },
            ],
            max_tokens: 200,
            temperature: 0.5,
          });

          const text = completion.choices[0]?.message?.content?.trim() || "";
          if (text) {
            return res.json({
              success: true,
              explanation: text,
              source: "Groq AI (Llama 3.3)",
              city,
              pm25,
              aqi,
              isFallback: false,
            });
          }
        } catch (groqErr) {
          console.error("Groq AQI explain error:", groqErr instanceof Error ? groqErr.message : groqErr);
        }
      }

      return res.json({
        success: true,
        explanation: buildFallbackExplanation(),
        source: "Rule-Based Analysis",
        city,
        pm25,
        aqi,
        isFallback: true,
      });
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : String(error);
      console.error("AQI AI explain error:", errMsg);
      const { pm25 = 0, city = "city", aqi = 0, dustLevel = 0 } = req.body;
      const sevenDayDust = Math.min(10, dustLevel + (pm25 / 35) * 2.5);
      const efficiencyLoss = ((sevenDayDust - dustLevel) / 10) * 20;
      return res.json({
        success: true,
        explanation: `At PM2.5 of ${pm25} µg/m³ in ${city}, panels will accumulate dust over 7 days, estimated efficiency loss: ${efficiencyLoss.toFixed(1)}%. ${pm25 > 55 ? "Clean every 2-3 days." : pm25 > 35 ? "Clean every 5-7 days." : "Weekly cleaning is sufficient."}`,
        source: "Rule-Based Analysis",
        city,
        pm25,
        aqi,
        isFallback: true,
      });
    }
  });

  // ============================================================
  // AQI CITIES LIST ROUTE — common Indian cities with AQI monitoring
  // ============================================================
  app.get("/api/aqi/cities", (_req: Request, res: Response) => {
    res.json({
      cities: [
        "Delhi", "Mumbai", "Kolkata", "Chennai", "Bangalore",
        "Hyderabad", "Ahmedabad", "Pune", "Jaipur", "Lucknow",
        "Kanpur", "Nagpur", "Patna", "Indore", "Bhopal",
        "Gurgaon", "Visakhapatnam", "Agra", "Varanasi", "Coimbatore",
      ],
    });
  });
}

// ============================================================
// HELPER FUNCTIONS: AQI CALCULATION
// ============================================================

function derivePM25FromAQI(aqi: number): number {
  // Reverse mapping: approximate PM2.5 from AQI
  const breakpoints = [
    { pmLow: 0, pmHigh: 12.0, aqiLow: 0, aqiHigh: 50 },
    { pmLow: 12.1, pmHigh: 35.4, aqiLow: 51, aqiHigh: 100 },
    { pmLow: 35.5, pmHigh: 55.4, aqiLow: 101, aqiHigh: 150 },
    { pmLow: 55.5, pmHigh: 150.4, aqiLow: 151, aqiHigh: 200 },
    { pmLow: 150.5, pmHigh: 250.4, aqiLow: 201, aqiHigh: 300 },
    { pmLow: 250.5, pmHigh: 500.4, aqiLow: 301, aqiHigh: 500 },
  ];
  const bp = breakpoints.find((b) => aqi >= b.aqiLow && aqi <= b.aqiHigh);
  if (!bp) return aqi > 300 ? 300 : 0;
  return ((bp.pmHigh - bp.pmLow) / (bp.aqiHigh - bp.aqiLow)) * (aqi - bp.aqiLow) + bp.pmLow;
}

function calculateAQIFromPM25(pm25: number): number {
  // US EPA PM2.5 to AQI breakpoints
  const breakpoints = [
    { pmLow: 0, pmHigh: 12.0, aqiLow: 0, aqiHigh: 50 },
    { pmLow: 12.1, pmHigh: 35.4, aqiLow: 51, aqiHigh: 100 },
    { pmLow: 35.5, pmHigh: 55.4, aqiLow: 101, aqiHigh: 150 },
    { pmLow: 55.5, pmHigh: 150.4, aqiLow: 151, aqiHigh: 200 },
    { pmLow: 150.5, pmHigh: 250.4, aqiLow: 201, aqiHigh: 300 },
    { pmLow: 250.5, pmHigh: 500.4, aqiLow: 301, aqiHigh: 500 },
  ];

  const bp = breakpoints.find((b) => pm25 >= b.pmLow && pm25 <= b.pmHigh);
  if (!bp) return pm25 > 500 ? 500 : 0;

  const aqi =
    ((bp.aqiHigh - bp.aqiLow) / (bp.pmHigh - bp.pmLow)) *
      (pm25 - bp.pmLow) +
    bp.aqiLow;

  return Math.round(aqi);
}

function getAQICategory(aqi: number): { category: string; color: string } {
  if (aqi <= 50) return { category: "Good", color: "#00e400" };
  if (aqi <= 100) return { category: "Moderate", color: "#ffff00" };
  if (aqi <= 150) return { category: "Unhealthy for Sensitive Groups", color: "#ff7e00" };
  if (aqi <= 200) return { category: "Unhealthy", color: "#ff0000" };
  if (aqi <= 300) return { category: "Very Unhealthy", color: "#8f3f97" };
  return { category: "Hazardous", color: "#7e0023" };
}

function getMaintenanceRisk(pm25: number): { level: string; daysToClean: number } {
  if (pm25 <= 12) return { level: "Low", daysToClean: 14 };
  if (pm25 <= 35) return { level: "Moderate", daysToClean: 7 };
  if (pm25 <= 55) return { level: "High", daysToClean: 4 };
  if (pm25 <= 150) return { level: "Very High", daysToClean: 2 };
  return { level: "Critical", daysToClean: 1 };
}
