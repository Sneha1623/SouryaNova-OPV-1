import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Wind, Sparkles, AlertTriangle, RefreshCw, Loader2 } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";

interface AQIData {
  success: boolean;
  city: string;
  pm25: number | null;
  aqi: number | null;
  category: string;
  color: string;
  maintenanceRisk: { level: string; daysToClean: number };
  stationName?: string;
  lastUpdated?: string;
  error?: string;
}

interface AQIExplanation {
  success: boolean;
  explanation: string;
  source: string;
  isFallback?: boolean;
}

const CITIES = [
  "Delhi", "Mumbai", "Kolkata", "Chennai", "Bangalore",
  "Hyderabad", "Ahmedabad", "Pune", "Jaipur", "Lucknow",
  "Kanpur", "Nagpur", "Patna", "Indore", "Bhopal",
  "Surat", "Vadodara", "Agra", "Varanasi", "Coimbatore",
];

interface AQIWidgetProps {
  compact?: boolean;
  dustLevel?: number;
  efficiency?: number;
  temperature?: number;
}

export function AQIWidget({ compact = false, dustLevel = 0, efficiency = 85, temperature = 30 }: AQIWidgetProps) {
  const [selectedCity, setSelectedCity] = useState("Delhi");
  const [explanation, setExplanation] = useState<AQIExplanation | null>(null);
  const [explaining, setExplaining] = useState(false);

  const { data: aqiData, isLoading, refetch, isFetching } = useQuery<AQIData>({
    queryKey: ["/api/aqi", selectedCity],
    queryFn: async () => {
      const response = await fetch(`/api/aqi?city=${encodeURIComponent(selectedCity)}`);
      return response.json();
    },
    staleTime: 5 * 60 * 1000,
  });

  const handleCityChange = (city: string) => {
    setSelectedCity(city);
    setExplanation(null);
  };

  const handleExplain = async () => {
    if (!aqiData?.success) return;
    setExplaining(true);
    try {
      const result = await apiRequest("POST", "/api/aqi/ai-explain", {
        city: selectedCity,
        pm25: aqiData.pm25,
        aqi: aqiData.aqi,
        category: aqiData.category,
        dustLevel,
        efficiency,
        temperature,
      });
      setExplanation(result);
    } catch {
      setExplanation({
        success: false,
        explanation: "Could not generate AI explanation. Please try again.",
        source: "error",
      });
    } finally {
      setExplaining(false);
    }
  };

  const getAQIBadgeVariant = (category: string): "default" | "secondary" | "destructive" | "outline" => {
    if (!category) return "secondary";
    if (category === "Good") return "default";
    if (category === "Moderate") return "outline";
    return "destructive";
  };

  const getRiskColor = (level: string) => {
    if (level === "Low") return "text-green-600 dark:text-green-400";
    if (level === "Moderate") return "text-yellow-600 dark:text-yellow-400";
    if (level === "High") return "text-orange-600 dark:text-orange-400";
    return "text-red-600 dark:text-red-400";
  };

  if (compact) {
    return (
      <Card data-testid="widget-aqi-compact">
        <CardHeader className="pb-2 flex flex-row items-center justify-between gap-2">
          <CardTitle className="text-sm font-semibold flex items-center gap-1.5">
            <Wind className="h-4 w-4" />
            Air Quality Index
          </CardTitle>
          <Select value={selectedCity} onValueChange={handleCityChange}>
            <SelectTrigger className="h-7 text-xs w-28" data-testid="select-aqi-city-compact">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CITIES.map((city) => (
                <SelectItem key={city} value={city} className="text-xs">
                  {city}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardHeader>
        <CardContent className="space-y-2 pt-0">
          {isLoading || isFetching ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-3 w-3 animate-spin" />
              Fetching AQI...
            </div>
          ) : aqiData?.success ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-baseline gap-1.5">
                  <span className="text-2xl font-bold" style={{ color: aqiData.color }}>
                    {aqiData.aqi}
                  </span>
                  <span className="text-xs text-muted-foreground">AQI</span>
                </div>
                <Badge variant={getAQIBadgeVariant(aqiData.category)} className="text-xs">
                  {aqiData.category}
                </Badge>
              </div>
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>PM2.5: <span className="font-medium text-foreground">{aqiData.pm25} µg/m³</span></span>
                <span className={`font-medium ${getRiskColor(aqiData.maintenanceRisk?.level)}`}>
                  {aqiData.maintenanceRisk?.level} risk
                </span>
              </div>
              {aqiData.maintenanceRisk && (
                <p className="text-xs text-muted-foreground">
                  Clean panels every <span className="font-semibold text-foreground">{aqiData.maintenanceRisk.daysToClean} day{aqiData.maintenanceRisk.daysToClean !== 1 ? "s" : ""}</span>
                </p>
              )}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">{aqiData?.error || "No data available"}</p>
          )}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card data-testid="widget-aqi-full">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
        <CardTitle className="text-base font-semibold flex items-center gap-2">
          <Wind className="h-5 w-5" />
          Air Quality Index (AQI)
        </CardTitle>
        <div className="flex items-center gap-2 flex-wrap">
          <Select value={selectedCity} onValueChange={handleCityChange}>
            <SelectTrigger className="w-36" data-testid="select-aqi-city">
              <SelectValue placeholder="Select city" />
            </SelectTrigger>
            <SelectContent>
              {CITIES.map((city) => (
                <SelectItem key={city} value={city}>
                  {city}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            size="icon"
            variant="outline"
            onClick={() => refetch()}
            disabled={isFetching}
            data-testid="button-aqi-refresh"
          >
            <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {isLoading ? (
          <div className="flex items-center gap-2 text-muted-foreground py-4">
            <Loader2 className="h-4 w-4 animate-spin" />
            Fetching AQI data for {selectedCity}...
          </div>
        ) : !aqiData?.success ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground py-2">
            <AlertTriangle className="h-4 w-4 text-yellow-500" />
            {aqiData?.error || "No AQI data available for this city."}
          </div>
        ) : (
          <>
            <div className="flex items-start justify-between gap-4 flex-wrap">
              <div className="space-y-1">
                <div className="flex items-baseline gap-2">
                  <span
                    className="text-4xl font-bold"
                    style={{ color: aqiData.color }}
                    data-testid="text-aqi-value"
                  >
                    {aqiData.aqi}
                  </span>
                  <span className="text-sm text-muted-foreground">AQI</span>
                </div>
                <Badge variant={getAQIBadgeVariant(aqiData.category)} data-testid="badge-aqi-category">
                  {aqiData.category}
                </Badge>
              </div>

              <div className="space-y-2 text-sm">
                <div className="flex justify-between gap-6">
                  <span className="text-muted-foreground">PM2.5</span>
                  <span className="font-semibold" data-testid="text-pm25">{aqiData.pm25} µg/m³</span>
                </div>
                <div className="flex justify-between gap-6">
                  <span className="text-muted-foreground">Maintenance Risk</span>
                  <span className={`font-semibold ${getRiskColor(aqiData.maintenanceRisk?.level)}`} data-testid="text-maintenance-risk">
                    {aqiData.maintenanceRisk?.level}
                  </span>
                </div>
                <div className="flex justify-between gap-6">
                  <span className="text-muted-foreground">Clean Panels Every</span>
                  <span className="font-semibold" data-testid="text-clean-days">
                    {aqiData.maintenanceRisk?.daysToClean} day{aqiData.maintenanceRisk?.daysToClean !== 1 ? "s" : ""}
                  </span>
                </div>
                {aqiData.lastUpdated && (
                  <div className="flex justify-between gap-6">
                    <span className="text-muted-foreground">Updated</span>
                    <span className="font-medium text-xs text-right">{aqiData.lastUpdated.split(" ")[0]}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="border-t pt-3 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <p className="text-sm text-muted-foreground">
                  {aqiData.pm25! > 55
                    ? `High PM2.5 (${aqiData.pm25} µg/m³) will significantly increase dust accumulation on panels.`
                    : aqiData.pm25! > 35
                    ? `Moderate PM2.5 (${aqiData.pm25} µg/m³) — monitor panel cleanliness closely.`
                    : `PM2.5 acceptable (${aqiData.pm25} µg/m³) — standard maintenance schedule applies.`}
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleExplain}
                  disabled={explaining}
                  data-testid="button-aqi-explain"
                  className="gap-1.5 shrink-0"
                >
                  {explaining ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  AI Explain (7-day)
                </Button>
              </div>

              {explanation && (
                <div className="rounded-md border bg-muted/40 p-3 space-y-1.5">
                  <div className="flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 text-primary" />
                    <span className="text-xs font-medium">
                      AI Analysis — 7-Day Impact
                    </span>
                    {explanation.isFallback && (
                      <Badge variant="outline" className="text-xs ml-auto">
                        Rule-based
                      </Badge>
                    )}
                  </div>
                  <p className="text-sm leading-relaxed text-muted-foreground" data-testid="text-aqi-explanation">
                    {explanation.explanation}
                  </p>
                  <p className="text-xs text-muted-foreground/60">
                    Source: {explanation.source}
                  </p>
                </div>
              )}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
