import {
  type SensorReading,
  type InsertSensorReading,
  type Prediction,
  type InsertPrediction,
  type Recommendation,
  type InsertRecommendation,
  type Alert,
  type InsertAlert,
  type SystemHealth,
  type InsertSystemHealth,
} from "@shared/schema";
import { randomUUID } from "crypto";

export interface IStorage {
  // Sensor Readings
  getLatestReading(): Promise<SensorReading | undefined>;
  getReadingsByTimeRange(hours: number): Promise<SensorReading[]>;
  createReading(reading: InsertSensorReading): Promise<SensorReading>;

  // Predictions
  getPredictions(limit?: number): Promise<Prediction[]>;
  createPrediction(prediction: InsertPrediction): Promise<Prediction>;

  // Recommendations
  getRecommendations(): Promise<Recommendation[]>;
  getRecommendationById(id: string): Promise<Recommendation | undefined>;
  createRecommendation(recommendation: InsertRecommendation): Promise<Recommendation>;
  updateRecommendationImplemented(id: string, implemented: boolean): Promise<Recommendation | undefined>;

  // Alerts
  getActiveAlerts(): Promise<Alert[]>;
  createAlert(alert: InsertAlert): Promise<Alert>;
  dismissAlert(id: string): Promise<void>;

  // System Health
  getLatestSystemHealth(): Promise<SystemHealth | undefined>;
  createSystemHealth(health: InsertSystemHealth): Promise<SystemHealth>;
}

export class MemStorage implements IStorage {
  private sensorReadings: Map<string, SensorReading>;
  private predictions: Map<string, Prediction>;
  private recommendations: Map<string, Recommendation>;
  private alerts: Map<string, Alert>;
  private systemHealthRecords: Map<string, SystemHealth>;

  constructor() {
    this.sensorReadings = new Map();
    this.predictions = new Map();
    this.recommendations = new Map();
    this.alerts = new Map();
    this.systemHealthRecords = new Map();
  }

  // Sensor Readings
  async getLatestReading(): Promise<SensorReading | undefined> {
    const readings = Array.from(this.sensorReadings.values())
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    return readings[0];
  }

  async getReadingsByTimeRange(hours: number): Promise<SensorReading[]> {
    const cutoff = new Date(Date.now() - hours * 60 * 60 * 1000);
    return Array.from(this.sensorReadings.values())
      .filter((reading) => new Date(reading.timestamp) >= cutoff)
      .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
  }

  async createReading(insertReading: InsertSensorReading): Promise<SensorReading> {
    const id = randomUUID();
    const reading: SensorReading = {
      ...insertReading,
      id,
      timestamp: new Date(),
    };
    this.sensorReadings.set(id, reading);
    return reading;
  }

  // Predictions
  async getPredictions(limit: number = 10): Promise<Prediction[]> {
    return Array.from(this.predictions.values())
      .sort((a, b) => new Date(a.predictedDate).getTime() - new Date(b.predictedDate).getTime())
      .slice(0, limit);
  }

  async createPrediction(insertPrediction: InsertPrediction): Promise<Prediction> {
    const id = randomUUID();
    const prediction: Prediction = {
      ...insertPrediction,
      id,
      timestamp: new Date(),
    };
    this.predictions.set(id, prediction);
    return prediction;
  }

  // Recommendations
  async getRecommendations(): Promise<Recommendation[]> {
    return Array.from(this.recommendations.values())
      .sort((a, b) => {
        const urgencyOrder = { high: 3, medium: 2, low: 1 };
        const urgencyDiff =
          urgencyOrder[b.urgency as keyof typeof urgencyOrder] -
          urgencyOrder[a.urgency as keyof typeof urgencyOrder];
        if (urgencyDiff !== 0) return urgencyDiff;
        return b.impactScore - a.impactScore;
      });
  }

  async getRecommendationById(id: string): Promise<Recommendation | undefined> {
    return this.recommendations.get(id);
  }

  async createRecommendation(insertRecommendation: InsertRecommendation): Promise<Recommendation> {
    const id = randomUUID();
    const recommendation: Recommendation = {
      ...insertRecommendation,
      id,
      timestamp: new Date(),
      implemented: false,
    };
    this.recommendations.set(id, recommendation);
    return recommendation;
  }

  async updateRecommendationImplemented(
    id: string,
    implemented: boolean
  ): Promise<Recommendation | undefined> {
    const recommendation = this.recommendations.get(id);
    if (recommendation) {
      recommendation.implemented = implemented;
      this.recommendations.set(id, recommendation);
    }
    return recommendation;
  }

  // Alerts
  async getActiveAlerts(): Promise<Alert[]> {
    return Array.from(this.alerts.values())
      .filter((alert) => !alert.dismissed)
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }

  async createAlert(insertAlert: InsertAlert): Promise<Alert> {
    const id = randomUUID();
    const alert: Alert = {
      ...insertAlert,
      id,
      timestamp: new Date(),
      details: insertAlert.details ?? null,
      dismissed: false,
    };
    this.alerts.set(id, alert);
    return alert;
  }

  async dismissAlert(id: string): Promise<void> {
    const alert = this.alerts.get(id);
    if (alert) {
      alert.dismissed = true;
      this.alerts.set(id, alert);
    }
  }

  // System Health
  async getLatestSystemHealth(): Promise<SystemHealth | undefined> {
    const records = Array.from(this.systemHealthRecords.values())
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    return records[0];
  }

  async createSystemHealth(insertHealth: InsertSystemHealth): Promise<SystemHealth> {
    const id = randomUUID();
    const health: SystemHealth = {
      ...insertHealth,
      id,
      timestamp: new Date(),
      diagnosticMessage: insertHealth.diagnosticMessage ?? null,
    };
    this.systemHealthRecords.set(id, health);
    return health;
  }

  // Helper methods for recommendation tracking
  getImplementedRecommendations(): Set<string> {
    const implemented = new Set<string>();
    const entries = Array.from(this.recommendations.entries());
    for (const [id, rec] of entries) {
      if (rec.implemented) {
        implemented.add(id);
      }
    }
    return implemented;
  }

  markRecommendationImplemented(id: string): void {
    const rec = this.recommendations.get(id);
    if (rec) {
      rec.implemented = true;
      this.recommendations.set(id, rec);
    }
  }
}

export const storage = new MemStorage();
