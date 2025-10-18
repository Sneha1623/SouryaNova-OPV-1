import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { ChevronDown, Sparkles, Droplets, RotateCw, Wrench, Zap, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useState } from "react";
import type { Recommendation } from "@shared/schema";

interface RecommendationCardProps {
  recommendation: Recommendation;
  onImplement?: (id: string) => void;
}

export function RecommendationCard({
  recommendation,
  onImplement,
}: RecommendationCardProps) {
  const [isOpen, setIsOpen] = useState(false);

  const urgencyColors = {
    high: "bg-destructive text-destructive-foreground",
    medium: "bg-warning text-warning-foreground",
    low: "bg-muted text-muted-foreground",
  };

  const typeIcons = {
    cleaning: Droplets,
    tilt_adjustment: RotateCw,
    maintenance: Wrench,
    optimization: Zap,
  };

  return (
    <Card
      className={cn(
        "hover-elevate transition-all",
        recommendation.implemented && "opacity-60"
      )}
      data-testid={`recommendation-card-${recommendation.id}`}
    >
      <CardHeader className="flex flex-row flex-wrap items-start justify-between space-y-0 pb-3 gap-2">
        <div className="flex-1 space-y-1">
          <div className="flex items-center gap-2">
            {(() => {
              const IconComponent = typeIcons[recommendation.type as keyof typeof typeIcons];
              return <IconComponent className="h-5 w-5 text-primary" />;
            })()}
            <CardTitle className="text-base font-semibold">
              {recommendation.title}
            </CardTitle>
          </div>
        </div>
        <Badge
          className={cn(
            "no-default-hover-elevate no-default-active-elevate",
            urgencyColors[recommendation.urgency as keyof typeof urgencyColors]
          )}
        >
          {recommendation.urgency.toUpperCase()}
        </Badge>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground">
          {recommendation.description}
        </p>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground font-medium">Impact Score</span>
            <span className="font-bold font-mono" data-testid={`impact-score-${recommendation.id}`}>
              {recommendation.impactScore}/100
            </span>
          </div>
          <div className="w-full h-2 bg-muted rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-chart-1 to-chart-2 transition-all duration-500"
              style={{ width: `${recommendation.impactScore}%` }}
            />
          </div>
        </div>

        <Collapsible open={isOpen} onOpenChange={setIsOpen}>
          <CollapsibleTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className="w-full justify-start gap-2 hover-elevate active-elevate-2"
              data-testid="button-show-explanation"
            >
              <Sparkles className="h-4 w-4 text-chart-2" />
              <span>AI Explanation</span>
              <ChevronDown
                className={cn(
                  "ml-auto h-4 w-4 transition-transform",
                  isOpen && "rotate-180"
                )}
              />
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent className="mt-2 space-y-2">
            <div className="rounded-md bg-muted/50 p-3 text-sm">
              {recommendation.aiExplanation}
            </div>
          </CollapsibleContent>
        </Collapsible>
      </CardContent>
      {!recommendation.implemented && onImplement && (
        <CardFooter className="pt-0">
          <Button
            className="w-full"
            onClick={() => onImplement(recommendation.id)}
            data-testid="button-implement"
          >
            Mark as Implemented
          </Button>
        </CardFooter>
      )}
      {recommendation.implemented && (
        <CardFooter className="pt-0">
          <div className="w-full flex items-center justify-center gap-2 text-sm text-success font-medium">
            <CheckCircle2 className="h-4 w-4" />
            <span>Implemented</span>
          </div>
        </CardFooter>
      )}
    </Card>
  );
}
