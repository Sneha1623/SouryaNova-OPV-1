import { AlertCircle, AlertTriangle, Info, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Alert } from "@shared/schema";

interface AlertBannerProps {
  alert: Alert;
  onDismiss?: (id: string) => void;
}

export function AlertBanner({ alert, onDismiss }: AlertBannerProps) {
  const levelConfig = {
    error: {
      icon: AlertCircle,
      bgClass: "bg-destructive/10 border-destructive/20",
      iconClass: "text-destructive",
      titleClass: "text-destructive",
    },
    warning: {
      icon: AlertTriangle,
      bgClass: "bg-warning/10 border-warning/20",
      iconClass: "text-warning",
      titleClass: "text-warning",
    },
    info: {
      icon: Info,
      bgClass: "bg-chart-3/10 border-chart-3/20",
      iconClass: "text-chart-3",
      titleClass: "text-chart-3",
    },
  };

  const config = levelConfig[alert.level as keyof typeof levelConfig];
  const Icon = config.icon;

  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-md border p-4",
        config.bgClass
      )}
      data-testid={`alert-${alert.level}`}
    >
      <Icon className={cn("h-5 w-5 mt-0.5", config.iconClass)} />
      <div className="flex-1 space-y-1">
        <p className={cn("font-semibold", config.titleClass)}>
          {alert.message}
        </p>
        <p className="text-sm text-muted-foreground">{alert.details}</p>
        <p className="text-xs text-muted-foreground">
          {new Date(alert.timestamp).toLocaleTimeString()}
        </p>
      </div>
      {onDismiss && (
        <Button
          variant="ghost"
          size="icon"
          className="h-6 w-6 hover-elevate active-elevate-2"
          onClick={() => onDismiss(alert.id)}
          data-testid="button-dismiss-alert"
        >
          <X className="h-4 w-4" />
        </Button>
      )}
    </div>
  );
}
