import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Wind, MapPin } from "lucide-react";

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
  "Surat", "Vadodara", "Agra", "Varanasi", "Coimbatore",
];

export function AQIHeaderBadge() {
  const [selectedCity, setSelectedCity] = useState("Delhi");

  const { data: aqiData } = useQuery<AQIData>({
    queryKey: ["/api/aqi", selectedCity],
    queryFn: async () => {
      const response = await fetch(`/api/aqi?city=${encodeURIComponent(selectedCity)}`);
      return response.json();
    },
    staleTime: 5 * 60 * 1000,
    refetchInterval: 10 * 60 * 1000,
    refetchIntervalInBackground: false,
  });

  return (
    <div className="flex items-center gap-2" data-testid="header-aqi-badge">
      <div className="flex items-center gap-1.5">
        <MapPin className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
        <Select value={selectedCity} onValueChange={setSelectedCity}>
          <SelectTrigger
            className="h-8 border-0 bg-transparent px-1 text-sm font-medium shadow-none focus:ring-0 gap-1 w-auto"
            data-testid="select-header-city"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {CITIES.map((city) => (
              <SelectItem key={city} value={city} className="text-sm">
                {city}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {aqiData?.success && aqiData.aqi !== null && (
        <div
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium"
          style={{
            borderColor: aqiData.color + "60",
            backgroundColor: aqiData.color + "18",
            color: aqiData.color === "#ffff00" ? "hsl(var(--foreground))" : aqiData.color,
          }}
          data-testid="header-aqi-pill"
          title={`PM2.5: ${aqiData.pm25} µg/m³ — ${aqiData.category}`}
        >
          <Wind className="h-3 w-3 shrink-0" />
          <span>AQI {aqiData.aqi}</span>
          <span className="opacity-60 hidden sm:inline">· PM2.5 {aqiData.pm25}</span>
        </div>
      )}
    </div>
  );
}
