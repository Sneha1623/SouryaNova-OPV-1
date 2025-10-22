// Simulates IoT sensor data for solar panels
// Generates realistic sensor readings with environmental variations

export class SensorSimulator {
  private baselineEnergy: number = 250; // Base energy output in Watts
  private baselineSunlight: number = 250; // Base sunlight intensity in W/m²

  // Generate real-time sensor data
  generateSensorData(): {
    energyOutput: number;
    sunlightIntensity: number;
    temperature: number;
    dustLevel: number;
    tiltAngle: number;
    efficiencyPercent: number;
  } {
    const hour = new Date().getHours();

    // Sunlight intensity varies by time of day
    const sunlightIntensity = this.calculateSunlightIntensity(hour);

    // Temperature correlates with sunlight but has its own pattern
    const temperature = this.calculateTemperature(hour);

    // Dust accumulates gradually over time
    const dustLevel = this.calculateDustLevel();

    // Tilt angle (mostly static, but could be adjusted)
    const tiltAngle = 32 + (Math.random() - 0.5) * 2; // 31-33 degrees

    // Calculate effective sunlight after dust reduction
    const effectiveIntensity = sunlightIntensity * (1 - dustLevel / 10);

    // Calculate energy output based on conditions
    let energyOutput = this.baselineEnergy * (effectiveIntensity / this.baselineSunlight);

    // Temperature affects efficiency (optimal: 25°C, -0.5% per degree above)
    if (temperature > 25) {
      energyOutput *= 1 - ((temperature - 25) * 0.005);
    }

    // Add some realistic noise
    energyOutput *= 1 + (Math.random() - 0.5) * 0.05; // +/- 2.5%

    // Calculate efficiency percentage
    const maxPossibleOutput = this.baselineEnergy;
    const efficiencyPercent = (energyOutput / maxPossibleOutput) * 100;

    return {
      energyOutput: Math.max(0, energyOutput),
      sunlightIntensity: Math.max(0, sunlightIntensity),
      temperature: Math.max(15, Math.min(45, temperature)),
      dustLevel: Math.max(0, Math.min(10, dustLevel)),
      tiltAngle: Math.max(0, Math.min(90, tiltAngle)),
      efficiencyPercent: Math.max(0, Math.min(100, efficiencyPercent)),
    };
  }

  // Calculate sunlight intensity based on time of day
  private calculateSunlightIntensity(hour: number): number {
    // Peak sunlight at noon (12:00), minimal at night
    if (hour < 6 || hour >= 20) {
      return 0; // Night time
    }

    // Calculate sun elevation (simplified)
    const hoursFromNoon = Math.abs(hour - 12);
    const sunElevationFactor = Math.cos((hoursFromNoon / 6) * (Math.PI / 2));

    // Base intensity with sun elevation
    let intensity = this.baselineSunlight * sunElevationFactor;

    // Add weather variations (cloudy days, etc.)
    const weatherVariation = 1 + (Math.random() - 0.5) * 0.3; // +/- 15%
    intensity *= weatherVariation;

    // Add atmospheric effects
    const atmosphericNoise = (Math.random() - 0.5) * 20; // +/- 10 W/m²
    intensity += atmosphericNoise;

    return Math.max(0, intensity);
  }

  // Calculate temperature based on time of day and season
  private calculateTemperature(hour: number): number {
    // Base temperature (varies by season - simplified)
    const baseTemp = 25;

    // Daily variation (warmer in afternoon)
    let dailyVariation = 0;
    if (hour >= 6 && hour < 12) {
      // Morning: gradually warming
      dailyVariation = ((hour - 6) / 6) * 8;
    } else if (hour >= 12 && hour < 18) {
      // Afternoon: peak heat then cooling
      dailyVariation = 8 - ((hour - 12) / 6) * 5;
    } else if (hour >= 18 && hour < 22) {
      // Evening: cooling down
      dailyVariation = 3 - ((hour - 18) / 4) * 3;
    } else {
      // Night: cool
      dailyVariation = -2;
    }

    // Random weather variations
    const randomVariation = (Math.random() - 0.5) * 4; // +/- 2°C

    return baseTemp + dailyVariation + randomVariation;
  }

  // Calculate dust level (accumulates over time, random events)
  private calculateDustLevel(): number {
    // Simulate gradual dust accumulation
    // In a real system, this would track actual time since last cleaning
    const baseDust = 3; // Baseline dust level
    const randomDust = Math.random() * 5; // Random accumulation

    // Occasional dust events (wind, pollution)
    if (Math.random() < 0.1) {
      return baseDust + randomDust + 2; // Dust event
    }

    return baseDust + randomDust;
  }

  // Alias method for backward compatibility
  generateReading() {
    return this.generateSensorData();
  }

  // Generate historical data for charts
  generateHistoricalData(hours: number): Array<{
    timestamp: Date;
    energyOutput: number;
    sunlightIntensity: number;
    temperature: number;
    dustLevel: number;
    tiltAngle: number;
    efficiencyPercent: number;
  }> {
    const data = [];
    const now = new Date();

    for (let i = hours * 12; i >= 0; i--) {
      // Generate data every 5 minutes
      const timestamp = new Date(now.getTime() - i * 5 * 60 * 1000);
      const hour = timestamp.getHours();

      // Generate sensor data for that time
      const sunlightIntensity = this.calculateSunlightIntensity(hour);
      const temperature = this.calculateTemperature(hour);
      const dustLevel = this.calculateDustLevel();
      const tiltAngle = 32 + (Math.random() - 0.5) * 2;

      const effectiveIntensity = sunlightIntensity * (1 - dustLevel / 10);
      let energyOutput = this.baselineEnergy * (effectiveIntensity / this.baselineSunlight);

      if (temperature > 25) {
        energyOutput *= 1 - ((temperature - 25) * 0.005);
      }

      energyOutput *= 1 + (Math.random() - 0.5) * 0.05;

      const efficiencyPercent = (energyOutput / this.baselineEnergy) * 100;

      data.push({
        timestamp,
        energyOutput: Math.max(0, energyOutput),
        sunlightIntensity: Math.max(0, sunlightIntensity),
        temperature: Math.max(15, Math.min(45, temperature)),
        dustLevel: Math.max(0, Math.min(10, dustLevel)),
        tiltAngle: Math.max(0, Math.min(90, tiltAngle)),
        efficiencyPercent: Math.max(0, Math.min(100, efficiencyPercent)),
      });
    }

    return data;
  }
}

export const sensorSimulator = new SensorSimulator();
