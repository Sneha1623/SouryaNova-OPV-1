import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useQuery } from "@tanstack/react-query";
import { useWebSocket } from "@/hooks/use-websocket";
import { useEffect } from "react";
import { Activity, Zap, Sun, Thermometer, Droplets, TrendingUp, Brain } from "lucide-react";
import type { SensorReading } from "@shared/schema";

export function RealTimeSensorMonitor() {
  const { isConnected, latestData } = useWebSocket();
  
  const { data: latestReading, refetch } = useQuery<SensorReading>({
    queryKey: ['/api/sensors/latest'],
  });

  const { data: predictions } = useQuery<{
    predictedEfficiency: number;
    degradationRisk: 'low' | 'medium' | 'high';
    confidenceScore: number;
  }>({
    queryKey: ['/api/predictions/forecast'],
  });

  useEffect(() => {
    if (latestData) {
      refetch();
    }
  }, [latestData, refetch]);

  if (!latestReading) {
    return (
      <Card data-testid="card-sensor-monitor-loading">
        <CardContent className="p-6">
          <div className="h-40 animate-pulse bg-muted rounded-lg" />
        </CardContent>
      </Card>
    );
  }

  const getSensorStatus = (value: number, type: string): 'success' | 'warning' | 'error' => {
    if (type === 'efficiency') {
      if (value >= 75) return 'success';
      if (value >= 50) return 'warning';
      return 'error';
    }
    if (type === 'dust') {
      if (value <= 3) return 'success';
      if (value <= 6) return 'warning';
      return 'error';
    }
    if (type === 'temperature') {
      if (value >= 20 && value <= 35) return 'success';
      if (value >= 15 && value <= 40) return 'warning';
      return 'error';
    }
    return 'success';
  };

  const formatTimestamp = (timestamp: Date) => {
    return new Date(timestamp).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  };

  return (
    <Card data-testid="card-real-time-sensor-monitor" className="hover-elevate">
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-4">
        <div>
          <CardTitle className="flex items-center gap-2">
            <Activity className="h-5 w-5" />
            Real-Time Sensor Monitoring
          </CardTitle>
          <CardDescription>
            Live data from solar panel sensors with AI predictions
          </CardDescription>
        </div>
        <Badge variant={isConnected ? "default" : "secondary"} data-testid="badge-connection-status">
          {isConnected ? 'Live' : 'Offline'}
        </Badge>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>Last Updated</span>
          <span className="font-mono" data-testid="text-last-updated">
            {formatTimestamp(latestReading.timestamp)}
          </span>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Zap className="h-4 w-4 text-primary" />
              <span className="text-sm font-medium">Energy Output</span>
            </div>
            <div className="flex items-end gap-2">
              <span className="text-2xl font-bold" data-testid="text-energy-output">
                {latestReading.energyOutput.toFixed(2)}
              </span>
              <span className="text-sm text-muted-foreground mb-0.5">kW</span>
            </div>
            <Progress 
              value={(latestReading.energyOutput / 250) * 100} 
              className="h-2"
              data-testid="progress-energy"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Sun className="h-4 w-4 text-yellow-500" />
              <span className="text-sm font-medium">Sunlight Intensity</span>
            </div>
            <div className="flex items-end gap-2">
              <span className="text-2xl font-bold" data-testid="text-sunlight">
                {latestReading.sunlightIntensity.toFixed(0)}
              </span>
              <span className="text-sm text-muted-foreground mb-0.5">W/m²</span>
            </div>
            <Progress 
              value={(latestReading.sunlightIntensity / 1000) * 100} 
              className="h-2"
              data-testid="progress-sunlight"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Thermometer className="h-4 w-4 text-red-500" />
              <span className="text-sm font-medium">Temperature</span>
            </div>
            <div className="flex items-end gap-2">
              <span className="text-2xl font-bold" data-testid="text-temperature">
                {latestReading.temperature.toFixed(1)}
              </span>
              <span className="text-sm text-muted-foreground mb-0.5">°C</span>
            </div>
            <div className="flex items-center gap-2">
              <Badge 
                variant={getSensorStatus(latestReading.temperature, 'temperature') === 'success' ? 'default' : 'secondary'}
                data-testid="badge-temperature-status"
              >
                {getSensorStatus(latestReading.temperature, 'temperature')}
              </Badge>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Droplets className="h-4 w-4 text-blue-500" />
              <span className="text-sm font-medium">Dust Level</span>
            </div>
            <div className="flex items-end gap-2">
              <span className="text-2xl font-bold" data-testid="text-dust">
                {latestReading.dustLevel.toFixed(1)}
              </span>
              <span className="text-sm text-muted-foreground mb-0.5">/ 10</span>
            </div>
            <Progress 
              value={(latestReading.dustLevel / 10) * 100} 
              className="h-2"
              data-testid="progress-dust"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-green-500" />
              <span className="text-sm font-medium">Efficiency</span>
            </div>
            <div className="flex items-end gap-2">
              <span className="text-2xl font-bold" data-testid="text-efficiency">
                {latestReading.efficiencyPercent.toFixed(1)}
              </span>
              <span className="text-sm text-muted-foreground mb-0.5">%</span>
            </div>
            <div className="flex items-center gap-2">
              <Badge 
                variant={getSensorStatus(latestReading.efficiencyPercent, 'efficiency') === 'success' ? 'default' : 'secondary'}
                data-testid="badge-efficiency-status"
              >
                {getSensorStatus(latestReading.efficiencyPercent, 'efficiency')}
              </Badge>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-purple-500" />
              <span className="text-sm font-medium">Tilt Angle</span>
            </div>
            <div className="flex items-end gap-2">
              <span className="text-2xl font-bold" data-testid="text-tilt">
                {latestReading.tiltAngle.toFixed(1)}
              </span>
              <span className="text-sm text-muted-foreground mb-0.5">degrees</span>
            </div>
          </div>
        </div>

        {predictions && (
          <div className="pt-4 border-t space-y-3">
            <div className="flex items-center gap-2">
              <Brain className="h-4 w-4 text-primary" />
              <span className="text-sm font-semibold">AI Predictions</span>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <div className="space-y-1">
                <span className="text-xs text-muted-foreground">Predicted Efficiency</span>
                <div className="flex items-baseline gap-2">
                  <span className="text-lg font-bold" data-testid="text-predicted-efficiency">
                    {predictions.predictedEfficiency.toFixed(1)}%
                  </span>
                  <Badge variant="outline" className="text-xs" data-testid="badge-confidence">
                    {(predictions.confidenceScore * 100).toFixed(0)}% confidence
                  </Badge>
                </div>
              </div>
              <div className="space-y-1">
                <span className="text-xs text-muted-foreground">Degradation Risk</span>
                <div className="flex items-baseline gap-2">
                  <Badge 
                    variant={
                      predictions.degradationRisk === 'low' ? 'default' : 
                      predictions.degradationRisk === 'medium' ? 'secondary' : 
                      'destructive'
                    }
                    data-testid="badge-risk"
                  >
                    {predictions.degradationRisk}
                  </Badge>
                </div>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
