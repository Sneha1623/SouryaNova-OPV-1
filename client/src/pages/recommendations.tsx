import { useQuery, useMutation } from "@tanstack/react-query";
import { RecommendationCard } from "@/components/recommendation-card";
import { AQIWidget } from "@/components/aqi-widget";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import type { Recommendation } from "@shared/schema";
import {
  Sparkles,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Wind,
  Zap,
  Thermometer,
  Droplets,
  Lightbulb,
} from "lucide-react";
import { useCityContext } from "@/contexts/city-context";

interface GeminiAction {
  p: "HIGH" | "MED" | "LOW";
  a: string;
  impact: string;
}

interface GeminiAdvice {
  actions: GeminiAction[];
  eff_loss_pct: number;
  days_to_clean: number;
  aqi_summary?: string;
  summary: string;
}

interface HFAdvice {
  success: boolean;
  advice: GeminiAdvice | null;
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

export default function Recommendations() {
  const [urgencyFilter, setUrgencyFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const { globalCity } = useCityContext();
  const [selectedCity, setSelectedCity] = useState(() => globalCity);
  const [hfResponse, setHfResponse] = useState<HFAdvice | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const { toast } = useToast();

  const { data, isLoading } = useQuery<{ recommendations: Recommendation[] }>({
    queryKey: ["/api/recommendations"],
  });

  const { data: dashboardData } = useQuery({
    queryKey: ["/api/dashboard/stats"],
  });

  const { data: aqiData } = useQuery<AQIData>({
    queryKey: ["/api/aqi", selectedCity],
    queryFn: async () => {
      const response = await fetch(`/api/aqi?city=${encodeURIComponent(selectedCity)}`);
      return response.json();
    },
    staleTime: 0,
    gcTime: 0,
  });

  const recommendations = data?.recommendations || [];
  const currentReading = (dashboardData as any)?.currentReading;

  const getHFAdvice = async () => {
    setAiLoading(true);
    try {
      const res = await apiRequest("POST", "/api/ai/hf-advice", {
        dustLevel: currentReading?.dustLevel || 0,
        temperature: currentReading?.temperature || 30,
        efficiency: currentReading?.efficiencyPercent || 85,
        energyOutput: currentReading?.energyOutput || 0,
        sunlightIntensity: currentReading?.sunlightIntensity || 0,
        tiltAngle: currentReading?.tiltAngle || 32,
        aqiPm25: aqiData?.success ? aqiData.pm25 : null,
        aqiCity: aqiData?.success ? selectedCity : null,
        context: "recommendations",
      });
      const result = await res.json();
      setHfResponse(result);
      if (result.success) {
        const isRuleBased = result.source === "Rule-based Analysis";
        toast({
          title: isRuleBased ? "Smart Analysis Ready" : "AI Analysis Ready",
          description: isRuleBased
            ? "Recommendations generated from live sensor data"
            : `${result.source} has analyzed your solar data`,
        });
      } else if (result.needsKey) {
        toast({
          title: "Google AI API Key Required",
          description: "Add GOOGLE_AI_API_KEY to your environment secrets",
          variant: "destructive",
        });
      } else {
        toast({ title: "AI Unavailable", description: result.error || "Could not reach Google AI", variant: "destructive" });
      }
    } catch {
      toast({ title: "Error", description: "Failed to get AI analysis", variant: "destructive" });
    } finally {
      setAiLoading(false);
    }
  };

  const implementMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("PATCH", `/api/recommendations/${id}/implement`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/recommendations"] });
      toast({ title: "Success", description: "Recommendation marked as implemented" });
    },
  });

  const filtered = recommendations.filter((rec) => {
    if (urgencyFilter !== "all" && rec.urgency !== urgencyFilter) return false;
    if (typeFilter !== "all" && rec.type !== typeFilter) return false;
    return true;
  });

  const sortedRecommendations = [...filtered].sort((a, b) => {
    const urgencyOrder = { high: 3, medium: 2, low: 1 };
    const urgencyDiff =
      urgencyOrder[b.urgency as keyof typeof urgencyOrder] -
      urgencyOrder[a.urgency as keyof typeof urgencyOrder];
    if (urgencyDiff !== 0) return urgencyDiff;
    return b.impactScore - a.impactScore;
  });

  const stats = {
    total: recommendations.length,
    high: recommendations.filter((r) => r.urgency === "high").length,
    implemented: recommendations.filter((r) => r.implemented).length,
  };

  return (
    <div className="space-y-6 p-6" data-testid="page-recommendations">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Recommendations</h1>
          <p className="text-sm text-muted-foreground">
            AI-powered optimization suggestions with real-time AQI-aware analysis
          </p>
        </div>
      </div>

      <Tabs defaultValue="recommendations">
        <TabsList>
          <TabsTrigger value="recommendations" data-testid="tab-recommendations">
            <Lightbulb className="h-4 w-4 mr-1.5" />
            Smart Recommendations
          </TabsTrigger>
          <TabsTrigger value="ai" data-testid="tab-ai">
            <Sparkles className="h-4 w-4 mr-1.5" />
            AI &amp; AQI Analysis
          </TabsTrigger>
        </TabsList>

        {/* ── Tab 1: Smart Recommendations ── */}
        <TabsContent value="recommendations" className="space-y-4 mt-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="text-sm">
                {stats.total} Total
              </Badge>
              <Badge variant="outline" className="text-sm bg-destructive/10 text-destructive border-destructive/20">
                {stats.high} High Priority
              </Badge>
              <Badge variant="outline" className="text-sm bg-success/10 text-success border-success/20">
                {stats.implemented} Implemented
              </Badge>
            </div>
            <div className="ml-auto flex gap-2">
              <Select value={urgencyFilter} onValueChange={setUrgencyFilter}>
                <SelectTrigger className="w-[140px]" data-testid="filter-urgency">
                  <SelectValue placeholder="Urgency" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Urgency</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="low">Low</SelectItem>
                </SelectContent>
              </Select>
              <Select value={typeFilter} onValueChange={setTypeFilter}>
                <SelectTrigger className="w-[160px]" data-testid="filter-type">
                  <SelectValue placeholder="Type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  <SelectItem value="cleaning">Cleaning</SelectItem>
                  <SelectItem value="tilt_adjustment">Tilt Adjustment</SelectItem>
                  <SelectItem value="maintenance">Maintenance</SelectItem>
                  <SelectItem value="optimization">Optimization</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {isLoading ? (
            <div className="grid gap-4">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="h-48 bg-card animate-pulse rounded-lg" />
              ))}
            </div>
          ) : sortedRecommendations.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="rounded-full bg-muted p-6 mb-4">
                <svg className="h-12 w-12 text-muted-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold mb-1">No recommendations found</h3>
              <p className="text-sm text-muted-foreground max-w-md">
                Your system is performing optimally. Check back later for new suggestions.
              </p>
            </div>
          ) : (
            <div className="grid gap-4">
              {sortedRecommendations.map((recommendation) => (
                <RecommendationCard
                  key={recommendation.id}
                  recommendation={recommendation}
                  onImplement={(id) => implementMutation.mutate(id)}
                />
              ))}
            </div>
          )}
        </TabsContent>

        {/* ── Tab 2: AI & AQI Analysis ── */}
        <TabsContent value="ai" className="space-y-4 mt-4">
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
                    <SelectItem key={city} value={city}>{city}</SelectItem>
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
              disabled={aiLoading}
              size="default"
              className="gap-2"
              data-testid="button-get-hf-advice"
            >
              {aiLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              {aiLoading ? "Generating..." : "Get AI Recommendations"}
            </Button>
          </div>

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
                    {hfResponse.success
                      ? hfResponse.source === "Rule-based Analysis"
                        ? "Smart Analysis Ready"
                        : "AI Recommendations Ready"
                      : "Analysis Unavailable"}
                  </span>
                  {hfResponse.source && (
                    <Badge variant="secondary" className="text-xs ml-auto">
                      {hfResponse.source}
                    </Badge>
                  )}
                </div>

                {hfResponse.success && hfResponse.advice ? (
                  <div className="space-y-3" data-testid="text-ai-advice">
                    <p className="text-sm text-muted-foreground italic">{hfResponse.advice.summary}</p>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="rounded-md bg-muted/40 border p-3 text-center">
                        <p className="text-xs text-muted-foreground mb-1">Efficiency Loss (no action)</p>
                        <p className="text-lg font-bold text-destructive">{hfResponse.advice.eff_loss_pct}%</p>
                      </div>
                      <div className="rounded-md bg-muted/40 border p-3 text-center">
                        <p className="text-xs text-muted-foreground mb-1">Days to Next Clean</p>
                        <p className="text-lg font-bold text-warning">{hfResponse.advice.days_to_clean}d</p>
                      </div>
                    </div>

                    {hfResponse.advice.aqi_summary && (
                      <div className="rounded-md border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/20 px-3 py-2 flex items-center gap-2">
                        <Wind className="h-3.5 w-3.5 text-blue-500 shrink-0" />
                        <p className="text-xs text-blue-700 dark:text-blue-300">{hfResponse.advice.aqi_summary}</p>
                      </div>
                    )}

                    <div className="space-y-2">
                      {hfResponse.advice.actions.map((action, i) => {
                        const priorityStyles: Record<string, string> = {
                          HIGH: "border-destructive/40 bg-destructive/5 text-destructive",
                          MED: "border-warning/40 bg-warning/5 text-warning",
                          LOW: "border-border bg-muted/30 text-muted-foreground",
                        };
                        const badgeStyle = priorityStyles[action.p] || priorityStyles.LOW;
                        return (
                          <div key={i} className="flex items-start gap-3 rounded-md border p-3">
                            <span className={`text-xs font-bold px-1.5 py-0.5 rounded border shrink-0 ${badgeStyle}`}>
                              {action.p}
                            </span>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium">{action.a}</p>
                              <p className="text-xs text-muted-foreground">{action.impact}</p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : hfResponse.needsKey ? (
                  <div className="rounded-md bg-yellow-50 dark:bg-yellow-950/20 border border-yellow-200 dark:border-yellow-900 p-4 space-y-2">
                    <p className="text-sm font-medium text-yellow-800 dark:text-yellow-200">Google AI API Key Required</p>
                    <p className="text-sm text-yellow-700 dark:text-yellow-300">
                      To use AI recommendations, add your Google AI API key:
                    </p>
                    <ol className="text-sm text-yellow-700 dark:text-yellow-300 list-decimal pl-5 space-y-1">
                      <li>Go to <strong>aistudio.google.com</strong> and sign in</li>
                      <li>Click <strong>Get API key</strong> → Create API key</li>
                      <li>Add <code className="bg-yellow-100 dark:bg-yellow-900 px-1 rounded">GOOGLE_AI_API_KEY</code> to your Secrets</li>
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

          <AQIWidget
            city={selectedCity}
            dustLevel={currentReading?.dustLevel}
            efficiency={currentReading?.efficiencyPercent}
            temperature={currentReading?.temperature}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
