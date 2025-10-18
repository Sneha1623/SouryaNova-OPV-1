import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";

export default function Settings() {
  const [threshold, setThreshold] = useState([75]);
  const [autoClean, setAutoClean] = useState(true);
  const [notifications, setNotifications] = useState(true);
  const { toast } = useToast();

  const handleSave = () => {
    toast({
      title: "Settings saved",
      description: "Your preferences have been updated successfully.",
    });
  };

  return (
    <div className="space-y-6" data-testid="page-settings">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">
          Configure system preferences and automation thresholds
        </p>
      </div>

      <div className="grid gap-6 max-w-2xl">
        <Card>
          <CardHeader>
            <CardTitle>Performance Thresholds</CardTitle>
            <CardDescription>
              Set alert thresholds for system performance monitoring
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label htmlFor="efficiency-threshold">Efficiency Alert Threshold</Label>
                <span className="text-sm font-mono font-bold">{threshold[0]}%</span>
              </div>
              <Slider
                id="efficiency-threshold"
                value={threshold}
                onValueChange={setThreshold}
                min={50}
                max={95}
                step={5}
                className="w-full"
                data-testid="slider-threshold"
              />
              <p className="text-xs text-muted-foreground">
                Alert when efficiency drops below this threshold
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Automation Settings</CardTitle>
            <CardDescription>
              Configure automatic cleaning and maintenance actions
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="auto-clean">Automatic Cleaning</Label>
                <p className="text-xs text-muted-foreground">
                  Trigger cleaning when dust levels exceed threshold
                </p>
              </div>
              <Switch
                id="auto-clean"
                checked={autoClean}
                onCheckedChange={setAutoClean}
                data-testid="switch-auto-clean"
              />
            </div>

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="notifications">Alert Notifications</Label>
                <p className="text-xs text-muted-foreground">
                  Receive real-time notifications for critical alerts
                </p>
              </div>
              <Switch
                id="notifications"
                checked={notifications}
                onCheckedChange={setNotifications}
                data-testid="switch-notifications"
              />
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end">
          <Button onClick={handleSave} data-testid="button-save-settings">
            Save Settings
          </Button>
        </div>
      </div>
    </div>
  );
}
