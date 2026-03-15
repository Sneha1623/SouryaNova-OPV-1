import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { AQIWidget } from "@/components/aqi-widget";
import {
  Sparkles,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Wind,
  Zap,
  Thermometer,
  Droplets,
} from "lucide-react";
import { useState } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCityContext } from "@/contexts/city-context";

interface HFAdvice {
  success: boolean;
  advice: string | null;
  source: string;
  timestamp?: string;
  error?: string;
  needsKey?: boolean;
}

interface AQIData {
  success: boolean;
  city: string;
  pm25: number | null;
  aqi: number | null;
  category: string;
  color: string;
  maintenanceRisk: { level: string; daysToClean: number };
  error?: string;
}

const CITIES = [
  "Delhi", "Mumbai", "Kolkata", "Chennai", "Bangalore",
  "Hyderabad", "Ahmedabad", "Pune", "Jaipur", "Lucknow",
  "Kanpur", "Nagpur", "Patna", "Indore", "Bhopal",
  "Gurgaon", "Visakhapatnam", "Agra", "Varanasi", "Coimbatore",
];

export default function AIRecommendations() {
  const [isLoading, setIsLoading] = useState(false);
  const [hfResponse, setHfResponse] = useState<HFAdvice | null>(null);
  const { globalCity } = useCityContext();
  const [selectedCity, setSelectedCity] = useState(() => globalCity);
  const { toast } = useToast();

  const { data: dashboardData } = useQuery({
    queryKey: ["/api/dashboard/stats"],
  });

  const { data: aqiData } = useQuery<AQIData>({
    queryKey: ["/api/aqi", selectedCity],
    queryFn: async () => {
      console.log(`[AI Recommendations] Fetching AQI for: ${selectedCity}`);
      const response = await fetch(`/api/aqi?city=${encodeURIComponent(selectedCity)}`);
      return response.json();
    },
    staleTime: 0,
    gcTime: 0,
  });

  const getHFAdvice = async () => {
    setIsLoading(true);
    try {
      const currentReading = (dashboardData as any)?.currentReading;
      if (!currentReading) {
        toast({
          title: "Error",
          description: "No sensor data available",
          variant: "destructive",
        });
        setIsLoading(false);
        return;
      }

      const result = await apiRequest("POST", "/api/ai/hf-advice", {
        dustLevel: currentReading.dustLevel || 0,
        temperature: currentReading.temperature || 30,
        efficiency: currentReading.efficiencyPercent || 85,
        energyOutput: currentReading.energyOutput || 0,
        sunlightIntensity: currentReading.sunlightIntensity || 0,
        tiltAngle: currentReading.tiltAngle || 32,
        aqiPm25: aqiData?.success ? aqiData.pm25 : null,
        aqiCity: aqiData?.success ? selectedCity : null,
      });

      setHfResponse(result);

      if (result.success) {
        toast({
          title: "AI Advice Generated",
          description: "HuggingFace Mistral AI has provided recommendations",
        });
      } else if (result.needsKey) {
        toast({
          title: "API Key Required",
          description: "Please set your HuggingFace API key (HF_API_KEY) to use AI recommendations",
          variant: "destructive",
        });
      } else {
        toast({
          title: "AI Unavailable",
          description: result.error || "Could not reach AI",
          variant: "destructive",
        });
      }
    } catch {
      toast({
        title: "Error",
        description: "Failed to get AI advice",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const currentReading = (dashboardData as any)?.currentReading;

  return (
    <div className="space-y-6 p-6" data-testid="page-ai-recommendations">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <Sparkles className="h-6 w-6 text-primary" />
          <h1 className="text-2xl font-bold tracking-tight">AI Recommendations</h1>
        </div>
        <p className="text-sm text-muted-foreground">
          Powered by HuggingFace Mistral-7B — real-time solar optimization with AQI-aware analysis
        </p>
      </div>

      {/* Current Sensor Status */}
      {currentReading && (
        <Card data-testid="card-sensor-status">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold text-muted-foreground">
              Current Panel Status
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Zap className="h-3 w-3" />
                  Efficiency
                </div>
                <p className="text-xl font-bold" data-testid="text-efficiency">
                  {currentReading.efficiencyPercent?.toFixed(1)}%
                </p>
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Thermometer className="h-3 w-3" />
                  Temperature
                </div>
                <p className="text-xl font-bold" data-testid="text-temperature">
                  {currentReading.temperature?.toFixed(1)}°C
                </p>
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Droplets className="h-3 w-3" />
                  Dust Level
                </div>
                <p className="text-xl font-bold" data-testid="text-dust">
                  {currentReading.dustLevel?.toFixed(1)}/10
                </p>
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Wind className="h-3 w-3" />
                  AQI (PM2.5)
                </div>
                <p
                  className="text-xl font-bold"
                  style={{ color: aqiData?.success ? aqiData.color : undefined }}
                  data-testid="text-aqi-summary"
                >
                  {aqiData?.success ? `${aqiData.aqi} (${aqiData.pm25} µg/m³)` : "—"}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* AQI City Selector + Generate button row */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <Wind className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm text-muted-foreground">AQI City:</span>
          <Select value={selectedCity} onValueChange={setSelectedCity}>
            <SelectTrigger className="w-36" data-testid="select-ai-aqi-city">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CITIES.map((city) => (
                <SelectItem key={city} value={city}>
                  {city}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {aqiData?.success && (
          <Badge
            variant="outline"
            style={{ borderColor: aqiData.color, color: aqiData.color }}
            data-testid="badge-aqi-status"
          >
            {aqiData.category} — AQI {aqiData.aqi}
          </Badge>
        )}

        <Button
          onClick={getHFAdvice}
          disabled={isLoading}
          size="default"
          className="gap-2"
          data-testid="button-get-hf-advice"
        >
          {isLoading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Sparkles className="h-4 w-4" />
          )}
          {isLoading ? "Generating AI Advice..." : "Get AI Recommendations"}
        </Button>
      </div>

      {/* HuggingFace Response */}
      {hfResponse && (
        <Card data-testid="card-ai-response">
          <CardContent className="pt-5 space-y-3">
            <div className="flex items-center gap-2 flex-wrap">
              {hfResponse.success ? (
                <CheckCircle2 className="h-4 w-4 text-green-600 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 text-red-500 shrink-0" />
              )}
              <span className="text-sm font-medium">
                {hfResponse.success ? "AI Recommendations Ready" : "AI Unavailable"}
              </span>
              {hfResponse.source && (
                <Badge variant="secondary" className="text-xs ml-auto">
                  {hfResponse.source}
                </Badge>
              )}
            </div>

            {hfResponse.success && hfResponse.advice ? (
              <div className="rounded-md bg-muted/40 border p-4">
                <p
                  className="text-sm leading-relaxed whitespace-pre-wrap"
                  data-testid="text-ai-advice"
                >
                  {hfResponse.advice}
                </p>
              </div>
            ) : hfResponse.needsKey ? (
              <div className="rounded-md bg-yellow-50 dark:bg-yellow-950/20 border border-yellow-200 dark:border-yellow-900 p-4 space-y-2">
                <p className="text-sm font-medium text-yellow-800 dark:text-yellow-200">
                  HuggingFace API Key Required
                </p>
                <p className="text-sm text-yellow-700 dark:text-yellow-300">
                  To use AI recommendations, add your HuggingFace API key:
                </p>
                <ol className="text-sm text-yellow-700 dark:text-yellow-300 list-decimal pl-5 space-y-1">
                  <li>Visit <strong>huggingface.co/settings/tokens</strong> and create a free account</li>
                  <li>Generate an API token (free tier works)</li>
                  <li>Add <code className="bg-yellow-100 dark:bg-yellow-900 px-1 rounded">HF_API_KEY</code> to your environment secrets</li>
                  <li>Restart the app and try again</li>
                </ol>
              </div>
            ) : (
              <div className="rounded-md bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900 p-3">
                <p className="text-sm text-red-700 dark:text-red-300">
                  {hfResponse.error || "Could not generate AI advice. Please try again."}
                </p>
              </div>
            )}

            {hfResponse.timestamp && (
              <p className="text-xs text-muted-foreground">
                Generated at {new Date(hfResponse.timestamp).toLocaleTimeString()}
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {/* Full AQI Widget with AI Explanation */}
      <AQIWidget
        city={selectedCity}
        dustLevel={currentReading?.dustLevel}
        efficiency={currentReading?.efficiencyPercent}
        temperature={currentReading?.temperature}
      />
    </div>
  );
}
