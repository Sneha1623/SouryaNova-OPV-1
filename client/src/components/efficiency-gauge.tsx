import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface EfficiencyGaugeProps {
  value: number;
  label: string;
  testId?: string;
}

export function EfficiencyGauge({ value, label, testId }: EfficiencyGaugeProps) {
  const percentage = Math.min(Math.max(value, 0), 100);
  const circumference = 2 * Math.PI * 45; // radius = 45
  const strokeDashoffset = circumference - (percentage / 100) * circumference;

  const getColor = (val: number) => {
    if (val >= 75) return "text-success";
    if (val >= 50) return "text-warning";
    return "text-destructive";
  };

  const getStrokeColor = (val: number) => {
    if (val >= 75) return "stroke-success";
    if (val >= 50) return "stroke-warning";
    return "stroke-destructive";
  };

  return (
    <Card data-testid={testId}>
      <CardHeader>
        <CardTitle className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
          {label}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col items-center justify-center">
        <div className="relative h-32 w-32">
          <svg className="h-32 w-32 -rotate-90 transform">
            <circle
              className="text-muted/20"
              strokeWidth="8"
              stroke="currentColor"
              fill="transparent"
              r="45"
              cx="64"
              cy="64"
            />
            <circle
              className={cn(
                "transition-all duration-500 ease-out",
                getStrokeColor(percentage)
              )}
              strokeWidth="8"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              stroke="currentColor"
              fill="transparent"
              r="45"
              cx="64"
              cy="64"
            />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="text-center">
              <div
                className={cn(
                  "text-3xl font-bold font-mono",
                  getColor(percentage)
                )}
                data-testid={`gauge-value-${testId}`}
              >
                {percentage.toFixed(1)}
              </div>
              <div className="text-xs text-muted-foreground">%</div>
            </div>
          </div>
        </div>
        <div className="mt-3 flex items-center gap-2">
          <div
            className={cn(
              "h-2 w-2 rounded-full",
              percentage >= 75
                ? "bg-success animate-pulse"
                : percentage >= 50
                  ? "bg-warning animate-pulse"
                  : "bg-destructive animate-pulse"
            )}
          />
          <span className="text-xs font-medium text-muted-foreground">
            {percentage >= 75 ? "Optimal" : percentage >= 50 ? "Warning" : "Critical"}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
