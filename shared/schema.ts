import { sql } from "drizzle-orm";
import { pgTable, text, varchar, real, timestamp, integer, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Solar Panel Schema - Individual panel information
export const panels = pgTable("panels", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  panelNumber: integer("panel_number").notNull().unique(), // 1-200
  name: text("name"), // Custom user-defined name, e.g. "Rooftop North A"
  location: text("location").notNull(), // e.g., "Row 1, Col 5" or "A-12"
  installDate: timestamp("install_date").notNull().defaultNow(),
  healthScore: real("health_score").notNull().default(100), // 0-100
  status: text("status").notNull().default('active'), // 'active' | 'maintenance' | 'offline' | 'damaged'
  lastMaintenance: timestamp("last_maintenance"),
  notes: text("notes"),
});

// Sensor Reading Schema - Real-time IoT data per panel
export const sensorReadings = pgTable("sensor_readings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  panelId: varchar("panel_id").notNull(), // Foreign key to panels
  timestamp: timestamp("timestamp").notNull().defaultNow(),
  energyOutput: real("energy_output").notNull(), // in Watts
  sunlightIntensity: real("sunlight_intensity").notNull(), // in W/m²
  temperature: real("temperature").notNull(), // in °C
  dustLevel: real("dust_level").notNull(), // Analog reading from ESP32
  dustStatus: text("dust_status").notNull().default("UNKNOWN"), // "DUSTY / NIGHT" | "CLEAN / DAY"
  tiltAngle: real("tilt_angle").notNull(), // in degrees
  efficiencyPercent: real("efficiency_percent").notNull(), // calculated efficiency %
  currentLevelMA: real("current_level_ma").notNull().default(0), // in mA
  powerOutputMW: real("power_output_mw").notNull().default(0), // in mW
  overload: boolean("overload").notNull().default(false),
  sweepEnable: boolean("sweep_enable").notNull().default(false),
  autoMode: boolean("auto_mode").notNull().default(true),
});

// AI Prediction Schema - Forecasted performance per panel
export const predictions = pgTable("predictions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  panelId: varchar("panel_id").notNull(), // Foreign key to panels
  timestamp: timestamp("timestamp").notNull().defaultNow(),
  predictedDate: timestamp("predicted_date").notNull(),
  predictedEfficiency: real("predicted_efficiency").notNull(),
  degradationRisk: text("degradation_risk").notNull(), // 'low' | 'medium' | 'high'
  confidenceScore: real("confidence_score").notNull(), // 0-1
  factors: text("factors").notNull(), // JSON string of contributing factors
});

// Smart Recommendation Schema - Per panel or system-wide
export const recommendations = pgTable("recommendations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  panelId: varchar("panel_id"), // null means system-wide recommendation
  timestamp: timestamp("timestamp").notNull().defaultNow(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  type: text("type").notNull(), // 'cleaning' | 'tilt_adjustment' | 'maintenance' | 'optimization'
  urgency: text("urgency").notNull(), // 'low' | 'medium' | 'high'
  impactScore: real("impact_score").notNull(), // 0-100
  aiExplanation: text("ai_explanation").notNull(),
  implemented: boolean("implemented").notNull().default(false),
});

// Alert Schema
export const alerts = pgTable("alerts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  panelId: varchar("panel_id"), // null means system-wide alert
  timestamp: timestamp("timestamp").notNull().defaultNow(),
  level: text("level").notNull(), // 'info' | 'warning' | 'error'
  type: text("type").notNull(), // type of alert
  title: text("title").notNull(), // alert title
  message: text("message").notNull(),
  details: text("details"),
  dismissed: boolean("dismissed").notNull().default(false),
});

// System Health Schema
export const systemHealth = pgTable("system_health", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  timestamp: timestamp("timestamp").notNull().defaultNow(),
  sensorStatus: text("sensor_status").notNull(), // 'online' | 'offline' | 'degraded'
  lastUpdate: timestamp("last_update").notNull(),
  diagnosticMessage: text("diagnostic_message"),
});

// Auto Tilt Settings Schema
export const autoTiltSettings = pgTable("auto_tilt_settings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  enabled: boolean("enabled").notNull().default(false),
  mode: text("mode").notNull().default('time_based'), // 'time_based' | 'ai_optimized' | 'manual'
  minTiltAngle: real("min_tilt_angle").notNull().default(15), // minimum angle in degrees
  maxTiltAngle: real("max_tilt_angle").notNull().default(60), // maximum angle in degrees
  adjustmentInterval: integer("adjustment_interval").notNull().default(60), // minutes
  useWeatherData: boolean("use_weather_data").notNull().default(true),
  aggressiveness: text("aggressiveness").notNull().default('moderate'), // 'conservative' | 'moderate' | 'aggressive'
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Insert Schemas
export const insertPanelSchema = createInsertSchema(panels).omit({
  id: true,
  installDate: true,
  healthScore: true,
  status: true,
});

export const insertSensorReadingSchema = createInsertSchema(sensorReadings).omit({
  id: true,
  timestamp: true,
});

export const insertPredictionSchema = createInsertSchema(predictions).omit({
  id: true,
  timestamp: true,
});

export const insertRecommendationSchema = createInsertSchema(recommendations).omit({
  id: true,
  timestamp: true,
  implemented: true,
});

export const insertAlertSchema = createInsertSchema(alerts).omit({
  id: true,
  timestamp: true,
  dismissed: true,
});

export const insertSystemHealthSchema = createInsertSchema(systemHealth).omit({
  id: true,
  timestamp: true,
});

export const insertAutoTiltSettingsSchema = createInsertSchema(autoTiltSettings).omit({
  id: true,
  updatedAt: true,
});

// TypeScript Types
export type Panel = typeof panels.$inferSelect;
export type InsertPanel = z.infer<typeof insertPanelSchema>;

export type SensorReading = typeof sensorReadings.$inferSelect;
export type InsertSensorReading = z.infer<typeof insertSensorReadingSchema>;

export type Prediction = typeof predictions.$inferSelect;
export type InsertPrediction = z.infer<typeof insertPredictionSchema>;

export type Recommendation = typeof recommendations.$inferSelect;
export type InsertRecommendation = z.infer<typeof insertRecommendationSchema>;

export type Alert = typeof alerts.$inferSelect;
export type InsertAlert = z.infer<typeof insertAlertSchema>;

export type SystemHealth = typeof systemHealth.$inferSelect;
export type InsertSystemHealth = z.infer<typeof insertSystemHealthSchema>;

export type AutoTiltSettings = typeof autoTiltSettings.$inferSelect;
export type InsertAutoTiltSettings = z.infer<typeof insertAutoTiltSettingsSchema>;

// Extended Types with Relations
export type PanelWithCurrentReading = Panel & {
  currentReading?: SensorReading;
  activeAlerts?: number;
  recommendations?: number;
};

export type PanelDetail = Panel & {
  currentReading?: SensorReading;
  recentReadings: SensorReading[];
  predictions: Prediction[];
  recommendations: Recommendation[];
  alerts: Alert[];
};

// API Response Types
export type DashboardStats = {
  currentReading: SensorReading;
  todayAverage: {
    energyOutput: number;
    efficiency: number;
    sunlightIntensity: number;
  };
  activeAlerts: Alert[];
  topRecommendations: Recommendation[];
  totalPanels: number;
  activePanels: number;
  panelsNeedingMaintenance: number;
  averageHealthScore: number;
};

export type HistoricalData = {
  readings: SensorReading[];
  timeRange: '1h' | '6h' | '24h' | '7d' | '30d';
};

export type AnalyticsData = {
  predictions: Prediction[];
  performanceTrend: {
    date: string;
    efficiency: number;
  }[];
  degradationRiskSummary: {
    low: number;
    medium: number;
    high: number;
  };
};

// Panel Grid/List Response Types
export type PanelGridData = {
  panels: PanelWithCurrentReading[];
  summary: {
    total: number;
    active: number;
    maintenance: number;
    offline: number;
    damaged: number;
    averageHealth: number;
    averageEfficiency: number;
  };
};

// Health Score Calculation Factors
export type HealthScoreFactors = {
  efficiencyScore: number; // 0-40 points
  dustScore: number; // 0-30 points
  temperatureScore: number; // 0-30 points
  totalScore: number; // 0-100
};
