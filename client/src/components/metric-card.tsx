import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import { cn } from "@/lib/utils";

interface MetricCardProps {
  title: string;
  value: string | number;
  unit?: string;
  trend?: {
    value: number;
    direction: "up" | "down" | "neutral";
  };
  status?: "success" | "warning" | "error" | "normal";
  icon?: React.ReactNode;
  testId?: string;
}

export function MetricCard({
  title,
  value,
  unit,
  trend,
  status = "normal",
  icon,
  testId,
}: MetricCardProps) {
  const statusColors = {
    success: "border-l-success",
    warning: "border-l-warning",
    error: "border-l-destructive",
    normal: "border-l-primary",
  };

  const TrendIcon =
    trend?.direction === "up"
      ? TrendingUp
      : trend?.direction === "down"
        ? TrendingDown
        : Minus;

  const trendColor =
    status === "success"
      ? "text-success"
      : status === "warning"
        ? "text-warning"
        : status === "error"
          ? "text-destructive"
          : "text-muted-foreground";

  return (
    <Card
      className={cn("border-l-4", statusColors[status])}
      data-testid={testId}
    >
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 gap-2">
        <CardTitle className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
          {title}
        </CardTitle>
        {icon && <div className="text-muted-foreground">{icon}</div>}
      </CardHeader>
      <CardContent>
        <div className="flex items-baseline gap-2">
          <div className="text-3xl font-bold font-mono" data-testid={`metric-value-${testId}`}>
            {value}
          </div>
          {unit && (
            <div className="text-sm text-muted-foreground font-medium">
              {unit}
            </div>
          )}
        </div>
        {trend && (
          <div className="mt-2 flex items-center gap-1 text-sm">
            <TrendIcon className={cn("h-4 w-4", trendColor)} />
            <span className={cn("font-medium", trendColor)}>
              {Math.abs(trend.value)}%
            </span>
            <span className="text-muted-foreground text-xs">vs last hour</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
