import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Link, useLocation } from "wouter";
import {
  Search, Grid3x3, List, ChevronDown, AlertCircle,
  Plus, Home, Building2, Briefcase, Factory, CheckCircle2, Trash2, Pencil,
  Phone, Mail, Calendar, Info,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

type Panel = {
  id: string;
  panelNumber: number;
  name?: string | null;
  location: string;
  status: 'active' | 'maintenance' | 'offline' | 'damaged';
  healthScore: number;
  currentReading?: {
    energyOutput: number;
    efficiencyPercent: number;
    temperature: number;
    dustLevel: number;
    currentLevelMA: number;
  };
};

type PanelSummary = {
  total: number;
  active: number;
  maintenance: number;
  offline: number;
  damaged: number;
  averageHealth: number;
  averageEfficiency: number;
};

const TIERS = [
  {
    id: "essential",
    label: "Essential",
    description: "1-2 BHK; 1-2 kWp System",
    icon: Home,
    min: 2,
    max: 4,
    color: "text-blue-600 dark:text-blue-400",
    bg: "bg-blue-50 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800",
    selectedBg: "bg-blue-100 dark:bg-blue-900/50 border-blue-500",
    specs: {
      capacity: "1-2 kWp",
      monthlyBill: "₹800 - ₹2,500",
      roofArea: "100 - 200 sq. ft.",
      panelWattage: "550W Panels",
      subsidy: "₹78,000 (max)",
      features: "Lights, fans, TV, fridge",
    }
  },
  {
    id: "standard",
    label: "Standard",
    description: "2-3 BHK; 3-4 kWp System",
    icon: Building2,
    min: 6,
    max: 8,
    color: "text-green-600 dark:text-green-400",
    bg: "bg-green-50 dark:bg-green-950/30 border-green-200 dark:border-green-800",
    selectedBg: "bg-green-100 dark:bg-green-900/50 border-green-500",
    specs: {
      capacity: "3-4 kWp",
      monthlyBill: "₹2,500 - ₹5,000",
      roofArea: "300 - 400 sq. ft.",
      panelWattage: "550W Panels",
      subsidy: "₹78,000 (max)",
      features: "Includes 1 Air Conditioner",
    }
  },
  {
    id: "high-load",
    label: "High Load",
    description: "3-4 BHK; 5-6 kWp System",
    icon: Briefcase,
    min: 10,
    max: 12,
    color: "text-orange-600 dark:text-orange-400",
    bg: "bg-orange-50 dark:bg-orange-950/30 border-orange-200 dark:border-orange-800",
    selectedBg: "bg-orange-100 dark:bg-orange-900/50 border-orange-500",
    specs: {
      capacity: "5-6 kWp",
      monthlyBill: "₹5,000 - ₹8,500",
      roofArea: "500 - 600 sq. ft.",
      panelWattage: "550W Panels (N-Type TOPCon)",
      subsidy: "₹78,000 (capped)",
      features: "2-3 ACs, Geyser, EV charging",
    }
  },
  {
    id: "commercial",
    label: "Commercial",
    description: "Villas or Offices; 7-10 kWp System",
    icon: Factory,
    min: 14,
    max: 20,
    color: "text-purple-600 dark:text-purple-400",
    bg: "bg-purple-50 dark:bg-purple-950/30 border-purple-200 dark:border-purple-800",
    selectedBg: "bg-purple-100 dark:bg-purple-900/50 border-purple-500",
    specs: {
      capacity: "7-10 kWp",
      monthlyBill: "₹10,000+",
      roofArea: "700 - 1,000 sq. ft.",
      panelWattage: "550W Panels (N-Type TOPCon)",
      subsidy: "Custom subsidy (check eligibility)",
      features: "High day-time loads, multiple ACs",
    }
  },
];

export default function PanelsPage() {
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<string>('number');
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [selectedTier, setSelectedTier] = useState<typeof TIERS[0] | null>(null);
  const [panelCount, setPanelCount] = useState(1);
  const [addSuccess, setAddSuccess] = useState<number | null>(null);
  const [removePanelTarget, setRemovePanelTarget] = useState<Panel | null>(null);
  const [renamePanelTarget, setRenamePanelTarget] = useState<Panel | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const { toast } = useToast();
  const [, navigate] = useLocation();

  // Reset to 50 panels on first mount (removes any legacy 200-panel data)
  useEffect(() => {
    apiRequest("POST", "/api/panels/reset").catch(() => {});
  }, []);

  const { data, isLoading, error } = useQuery<{ panels: Panel[]; summary: PanelSummary }>({
    queryKey: ['/api/panels'],
    refetchInterval: 1000,
  });

  const addMutation = useMutation({
    mutationFn: (count: number) => apiRequest("POST", "/api/panels/bulk-add", { count }),
    onSuccess: (result: any) => {
      setAddSuccess(result.added);
      queryClient.invalidateQueries({ queryKey: ["/api/panels"] });
      toast({ title: `${result.added} panel${result.added !== 1 ? "s" : ""} added! Redirecting to payment...` });
      setTimeout(() => {
        setAddDialogOpen(false);
        setSelectedTier(null);
        setPanelCount(1);
        setAddSuccess(null);
        navigate("/payment");
      }, 1500);
    },
    onError: () => {
      toast({ title: "Failed to add panels", variant: "destructive" });
    },
  });

  const removeMutation = useMutation({
    mutationFn: (panel: Panel) => apiRequest("DELETE", `/api/panels/${panel.id}`),
    onSuccess: (_, panel) => {
      queryClient.invalidateQueries({ queryKey: ["/api/panels"] });
      toast({ title: `Panel ${panel.panelNumber} removed` });
      setRemovePanelTarget(null);
    },
    onError: (_, panel) => {
      toast({ title: `Failed to remove Panel ${panel.panelNumber}`, variant: "destructive" });
      setRemovePanelTarget(null);
    },
  });

  const renameMutation = useMutation({
    mutationFn: ({ panel, name }: { panel: Panel; name: string }) =>
      apiRequest("PATCH", `/api/panels/${panel.id}/name`, { name }),
    onSuccess: (_, { panel, name }) => {
      queryClient.invalidateQueries({ queryKey: ["/api/panels"] });
      queryClient.invalidateQueries({ queryKey: [`/api/panels/${panel.id}`] });
      toast({ title: `Panel ${panel.panelNumber} renamed to "${name || `Panel ${panel.panelNumber}`}"` });
      setRenamePanelTarget(null);
      setRenameValue('');
    },
    onError: (_, { panel }) => {
      toast({ title: `Failed to rename Panel ${panel.panelNumber}`, variant: "destructive" });
    },
  });

  const handleRenameOpen = (panel: Panel) => {
    setRenamePanelTarget(panel);
    setRenameValue(panel.name || '');
  };

  const handleRenameClose = () => {
    setRenamePanelTarget(null);
    setRenameValue('');
  };

  const handleRenameConfirm = () => {
    if (!renamePanelTarget) return;
    renameMutation.mutate({ panel: renamePanelTarget, name: renameValue });
  };

  const handleTierSelect = (tier: typeof TIERS[0]) => {
    setSelectedTier(tier);
    setPanelCount(tier.min);
    setAddSuccess(null);
  };

  const handleDialogClose = () => {
    setAddDialogOpen(false);
    setSelectedTier(null);
    setPanelCount(1);
    setAddSuccess(null);
  };

  const handleAdd = () => {
    if (!selectedTier) return;
    addMutation.mutate(panelCount);
  };

  if (error) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="text-center space-y-4">
          <AlertCircle className="h-12 w-12 text-destructive mx-auto" />
          <h2 className="text-xl font-semibold">Failed to load panels</h2>
          <p className="text-muted-foreground">Please try again later</p>
        </div>
      </div>
    );
  }

  const panels = data?.panels || [];
  const summary = data?.summary;

  let filteredPanels = panels.filter(panel => {
    const matchesSearch =
      panel.panelNumber.toString().includes(searchQuery) ||
      panel.location.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === 'all' || panel.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  filteredPanels = [...filteredPanels].sort((a, b) => {
    switch (sortBy) {
      case 'number': return a.panelNumber - b.panelNumber;
      case 'health-asc': return a.healthScore - b.healthScore;
      case 'health-desc': return b.healthScore - a.healthScore;
      case 'efficiency':
        return (b.currentReading?.efficiencyPercent || 0) - (a.currentReading?.efficiencyPercent || 0);
      default: return 0;
    }
  });

  const getHealthColor = (score: number) => {
    if (score >= 80) return 'bg-success';
    if (score >= 60) return 'bg-chart-3';
    if (score >= 40) return 'bg-warning';
    return 'bg-destructive';
  };

  const getHealthLabel = (score: number) => {
    if (score >= 80) return 'Excellent';
    if (score >= 60) return 'Good';
    if (score >= 40) return 'Fair';
    return 'Poor';
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return 'bg-success/10 text-success border-success/20';
      case 'maintenance': return 'bg-warning/10 text-warning border-warning/20';
      case 'offline': return 'bg-muted text-muted-foreground border-border';
      case 'damaged': return 'bg-destructive/10 text-destructive border-destructive/20';
      default: return 'bg-muted text-muted-foreground border-border';
    }
  };

  return (
    <div className="flex flex-col min-h-full p-6 gap-6">
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight" data-testid="heading-panels">
              Solar Panels
            </h1>
            <p className="text-muted-foreground mt-1">
              Monitor all {panels.length} panels across the farm
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="default"
              size="sm"
              onClick={() => { setAddDialogOpen(true); setAddSuccess(null); }}
              className="gap-1.5"
              data-testid="button-add-panels"
            >
              <Plus className="h-4 w-4" />
              Add Panels
            </Button>
            <Button
              variant={viewMode === 'grid' ? 'default' : 'outline'}
              size="icon"
              onClick={() => setViewMode('grid')}
              data-testid="button-view-grid"
            >
              <Grid3x3 className="h-4 w-4" />
            </Button>
            <Button
              variant={viewMode === 'list' ? 'default' : 'outline'}
              size="icon"
              onClick={() => setViewMode('list')}
              data-testid="button-view-list"
            >
              <List className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {summary && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs text-muted-foreground uppercase">Total</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold font-mono" data-testid="stat-total-panels">{summary.total}</p>
              </CardContent>
            </Card>
            <Card className="border-l-4 border-l-success">
              <CardHeader className="pb-2">
                <CardTitle className="text-xs text-muted-foreground uppercase">Active</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold font-mono text-success" data-testid="stat-active-panels">{summary.active}</p>
              </CardContent>
            </Card>
            <Card className="border-l-4 border-l-warning">
              <CardHeader className="pb-2">
                <CardTitle className="text-xs text-muted-foreground uppercase">Maintenance</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold font-mono text-warning" data-testid="stat-maintenance-panels">{summary.maintenance}</p>
              </CardContent>
            </Card>
            <Card className="border-l-4 border-l-muted">
              <CardHeader className="pb-2">
                <CardTitle className="text-xs text-muted-foreground uppercase">Offline</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold font-mono text-muted-foreground" data-testid="stat-offline-panels">{summary.offline}</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs text-muted-foreground uppercase">Avg Health</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold font-mono" data-testid="stat-avg-health">{summary.averageHealth.toFixed(0)}%</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs text-muted-foreground uppercase">Avg Efficiency</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold font-mono" data-testid="stat-avg-efficiency">{summary.averageEfficiency.toFixed(1)}%</p>
              </CardContent>
            </Card>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by panel number or location..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
              data-testid="input-search-panels"
            />
          </div>

          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-full sm:w-[180px]" data-testid="select-filter-status">
              <SelectValue placeholder="Filter by status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="maintenance">Maintenance</SelectItem>
              <SelectItem value="offline">Offline</SelectItem>
              <SelectItem value="damaged">Damaged</SelectItem>
            </SelectContent>
          </Select>

          <Select value={sortBy} onValueChange={setSortBy}>
            <SelectTrigger className="w-full sm:w-[180px]" data-testid="select-sort">
              <SelectValue placeholder="Sort by" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="number">Panel Number</SelectItem>
              <SelectItem value="health-desc">Health (High to Low)</SelectItem>
              <SelectItem value="health-asc">Health (Low to High)</SelectItem>
              <SelectItem value="efficiency">Efficiency</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Panel Grid / List */}
      <div className="flex-1 overflow-auto">
        {isLoading ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center space-y-4">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
              <p className="text-muted-foreground">Loading panels...</p>
            </div>
          </div>
        ) : filteredPanels.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center space-y-4">
              <p className="text-muted-foreground">No panels found matching your filters</p>
            </div>
          </div>
        ) : viewMode === 'grid' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-4 pb-4">
            {filteredPanels.map((panel) => (
              <div key={panel.id} className="group relative">
                <Link href={`/panels/${panel.id}`}>
                <Card
                  className="hover-elevate active-elevate-2 cursor-pointer h-full"
                  data-testid={`card-panel-${panel.panelNumber}`}
                >
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <CardTitle className="text-lg font-bold truncate">
                          {panel.name || `Panel ${panel.panelNumber}`}
                        </CardTitle>
                        <p className="text-xs text-muted-foreground mt-1 font-mono">
                          #{panel.panelNumber} · {panel.location}
                        </p>
                      </div>
                      <Badge
                        variant="outline"
                        className={cn("capitalize text-xs flex-shrink-0", getStatusColor(panel.status))}
                        data-testid={`badge-status-${panel.panelNumber}`}
                      >
                        {panel.status}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">Health Score</span>
                        <span className="font-semibold">{panel.healthScore.toFixed(0)}%</span>
                      </div>
                      <div className="w-full bg-muted rounded-full h-2">
                        <div
                          className={cn("h-2 rounded-full transition-all", getHealthColor(panel.healthScore))}
                          style={{ width: `${panel.healthScore}%` }}
                        />
                      </div>
                      <p className="text-xs text-center text-muted-foreground">
                        {getHealthLabel(panel.healthScore)}
                      </p>
                    </div>

                    {panel.currentReading && (
                      <div className="grid grid-cols-2 gap-2 pt-2 border-t">
                        <div>
                          <p className="text-xs text-muted-foreground">Power</p>
                          <p className="text-sm font-semibold font-mono">
                            {panel.currentReading.energyOutput.toFixed(1)}mW
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">Efficiency</p>
                          <p className="text-sm font-semibold font-mono">
                            {panel.currentReading.efficiencyPercent.toFixed(1)}%
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">Temp</p>
                          <p className="text-sm font-semibold font-mono">
                            {panel.currentReading.temperature.toFixed(1)}°C
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">Dust</p>
                          <p className="text-sm font-semibold font-mono">
                            {panel.currentReading.dustLevel.toFixed(1)}%
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">Current</p>
                          <p className="text-sm font-semibold font-mono">
                            {panel.currentReading.currentLevelMA?.toFixed(1) || "0.0"}mA
                          </p>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
                </Link>
                <div className="absolute top-2 right-2 invisible group-hover:visible flex gap-1">
                  <button
                    className="p-1.5 rounded-md bg-background border border-border text-muted-foreground hover:text-foreground hover:border-foreground/40 transition-colors"
                    onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleRenameOpen(panel); }}
                    data-testid={`button-rename-panel-${panel.panelNumber}`}
                    aria-label={`Rename panel ${panel.panelNumber}`}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    className="p-1.5 rounded-md bg-background border border-border text-muted-foreground hover:text-destructive hover:border-destructive/40 transition-colors"
                    onClick={(e) => { e.preventDefault(); e.stopPropagation(); setRemovePanelTarget(panel); }}
                    data-testid={`button-remove-panel-${panel.panelNumber}`}
                    aria-label={`Remove panel ${panel.panelNumber}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-2 pb-4">
            {filteredPanels.map((panel) => (
              <div key={panel.id} className="group relative">
              <Link href={`/panels/${panel.id}`}>
                <Card
                  className="hover-elevate active-elevate-2 cursor-pointer"
                  data-testid={`row-panel-${panel.panelNumber}`}
                >
                  <CardContent className="p-4">
                    <div className="flex items-center gap-4">
                      <div className="flex-shrink-0 w-40 min-w-0">
                        <p className="text-sm font-semibold truncate">{panel.name || `Panel ${panel.panelNumber}`}</p>
                        <p className="text-xs text-muted-foreground font-mono">#{panel.panelNumber} · {panel.location}</p>
                      </div>
                      <Badge
                        variant="outline"
                        className={cn("capitalize flex-shrink-0", getStatusColor(panel.status))}
                      >
                        {panel.status}
                      </Badge>
                      <div className="flex items-center gap-2 flex-shrink-0 w-32">
                        <div className="flex-1 bg-muted rounded-full h-2">
                          <div
                            className={cn("h-2 rounded-full transition-all", getHealthColor(panel.healthScore))}
                            style={{ width: `${panel.healthScore}%` }}
                          />
                        </div>
                        <span className="text-sm font-semibold font-mono w-12 text-right">
                          {panel.healthScore.toFixed(0)}%
                        </span>
                      </div>
                      {panel.currentReading && (
                        <div className="hidden lg:flex items-center gap-6 flex-shrink-0">
                          <div className="text-right">
                            <p className="text-xs text-muted-foreground">Power</p>
                            <p className="text-sm font-semibold font-mono">
                              {panel.currentReading.energyOutput.toFixed(1)}mW
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-xs text-muted-foreground">Efficiency</p>
                            <p className="text-sm font-semibold font-mono">
                              {panel.currentReading.efficiencyPercent.toFixed(1)}%
                            </p>
                          </div>
                        </div>
                      )}
                      <ChevronDown className="h-5 w-5 text-muted-foreground flex-shrink-0 -rotate-90" />
                      <div className="invisible group-hover:visible flex gap-1 flex-shrink-0">
                        <button
                          className="p-1.5 rounded-md border border-border text-muted-foreground hover:text-foreground hover:border-foreground/40 transition-colors"
                          onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleRenameOpen(panel); }}
                          data-testid={`button-rename-panel-row-${panel.panelNumber}`}
                          aria-label={`Rename panel ${panel.panelNumber}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          className="p-1.5 rounded-md border border-border text-muted-foreground hover:text-destructive hover:border-destructive/40 transition-colors"
                          onClick={(e) => { e.preventDefault(); e.stopPropagation(); setRemovePanelTarget(panel); }}
                          data-testid={`button-remove-panel-row-${panel.panelNumber}`}
                          aria-label={`Remove panel ${panel.panelNumber}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </Link>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── Add Panels Dialog ── */}
      <Dialog open={addDialogOpen} onOpenChange={handleDialogClose}>
        <DialogContent className="max-w-lg" data-testid="dialog-add-panels">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Plus className="h-5 w-5" />
              Add Solar Panels
            </DialogTitle>
          </DialogHeader>

          {addSuccess !== null ? (
            <div className="py-6 text-center space-y-3">
              <CheckCircle2 className="h-12 w-12 text-success mx-auto" />
              <p className="text-lg font-semibold">
                {addSuccess} panel{addSuccess !== 1 ? "s" : ""} added!
              </p>
              <p className="text-sm text-muted-foreground">
                New panels are now active and being monitored.
              </p>
              <Button onClick={handleDialogClose} className="mt-2">Done</Button>
            </div>
          ) : (
            <>
              <div className="space-y-3 py-2">
                <p className="text-sm text-muted-foreground">Select an installation scale:</p>

                <div className="grid grid-cols-2 gap-3">
                  {TIERS.map((tier) => {
                    const Icon = tier.icon;
                    const isSelected = selectedTier?.id === tier.id;
                    const isEnterprise = tier.id === "commercial";
                    return (
                      <button
                        key={tier.id}
                        data-testid={`tier-${tier.id}`}
                        onClick={() => handleTierSelect(tier)}
                        className={cn(
                          "rounded-md border p-4 text-left transition-colors w-full",
                          isSelected ? tier.selectedBg : tier.bg,
                          "hover-elevate"
                        )}
                      >
                        {isEnterprise ? (
                          <>
                            <div className={cn("flex items-center gap-2 mb-1", tier.color)}>
                              <Icon className="h-4 w-4 shrink-0" />
                              <span className="font-semibold text-sm">{tier.label}</span>
                            </div>
                            <span className="inline-block mb-1.5 rounded-sm bg-purple-100 dark:bg-purple-900/60 px-1.5 py-0.5 text-[10px] font-semibold text-purple-700 dark:text-purple-300 uppercase tracking-wide">
                              Enterprise
                            </span>
                            <p className="text-xs text-muted-foreground leading-snug">
                              {tier.description}
                            </p>
                            <p className={cn("flex items-center gap-1 text-xs font-medium mt-1.5", tier.color)}>
                              <Calendar className="h-3 w-3" />
                              Book a Demo
                            </p>
                          </>
                        ) : (
                          <>
                            <div className={cn("flex items-center gap-2 mb-1.5", tier.color)}>
                              <Icon className="h-4 w-4 shrink-0" />
                              <span className="font-semibold text-sm">{tier.label}</span>
                            </div>
                            <p className="text-xs text-muted-foreground leading-snug">
                              {tier.description}
                            </p>
                            <p className={cn("text-xs font-medium mt-1.5", tier.color)}>
                              {tier.min === tier.max ? `${tier.min}` : `${tier.min}–${tier.max}`} panels
                            </p>
                          </>
                        )}
                      </button>
                    );
                  })}
                </div>

                {selectedTier && selectedTier.id === "commercial" ? (
                  <div className="mt-4 rounded-md border border-purple-200 dark:border-purple-800 bg-purple-50 dark:bg-purple-950/30 p-4 space-y-4">
                    <div className="flex items-start gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-purple-100 dark:bg-purple-900/50">
                        <Info className="h-5 w-5 text-purple-600 dark:text-purple-400" />
                      </div>
                      <div>
                        <p className="font-semibold text-sm text-purple-900 dark:text-purple-100">
                          Enterprise / Commercial Plan
                        </p>
                        <p className="text-xs text-purple-700 dark:text-purple-300 mt-1 leading-relaxed">
                          Commercial-scale installations (7–10 kWp, 14–20 panels) require a custom
                          site survey and engineering assessment. Our team handles end-to-end
                          project planning, subsidy approvals, and grid connectivity.
                        </p>
                      </div>
                    </div>

                    <div className="space-y-2 text-xs text-purple-800 dark:text-purple-200">
                      <div className="flex items-center gap-2">
                        <Phone className="h-3.5 w-3.5 shrink-0" />
                        <span>Dedicated project manager assigned after demo</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Mail className="h-3.5 w-3.5 shrink-0" />
                        <span>Custom quote delivered within 48 hours</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Calendar className="h-3.5 w-3.5 shrink-0" />
                        <span>Free on-site assessment included</span>
                      </div>
                    </div>

                    <div className="border-t border-purple-200 dark:border-purple-700 pt-3">
                      <p className="text-xs text-muted-foreground">
                        To proceed, please book a free demo. Our enterprise team will contact you
                        within 24 hours to schedule a site visit and design your system.
                      </p>
                    </div>
                  </div>
                ) : selectedTier ? (
                  <div className="mt-4 space-y-3 rounded-md border bg-muted/30 p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">Number of panels</span>
                      <span
                        className="text-2xl font-bold font-mono tabular-nums"
                        data-testid="text-panel-count"
                      >
                        {panelCount}
                      </span>
                    </div>
                    <Slider
                      min={selectedTier.min}
                      max={selectedTier.max}
                      step={1}
                      value={[panelCount]}
                      onValueChange={([v]) => setPanelCount(v)}
                      data-testid="slider-panel-count"
                    />
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>{selectedTier.min}</span>
                      <span>{selectedTier.max}</span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Adding {panelCount} panel{panelCount !== 1 ? "s" : ""} to your farm
                      (new total: {panels.length + panelCount})
                    </p>
                  </div>
                ) : null}
              </div>

              <DialogFooter className="gap-2">
                <Button variant="outline" onClick={handleDialogClose}>
                  Cancel
                </Button>
                {selectedTier?.id === "commercial" ? (
                  <Button
                    onClick={() => { handleDialogClose(); navigate("/demo-booking"); }}
                    className="bg-purple-600 hover:bg-purple-700 text-white"
                    data-testid="button-book-enterprise-demo"
                  >
                    <Calendar className="h-4 w-4 mr-2" />
                    Book a Free Demo
                  </Button>
                ) : (
                  <Button
                    onClick={handleAdd}
                    disabled={!selectedTier || addMutation.isPending}
                    data-testid="button-confirm-add-panels"
                  >
                    {addMutation.isPending ? "Adding..." : `Add ${selectedTier ? panelCount : ""} Panels`}
                  </Button>
                )}
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* ── Remove Panel Confirmation ── */}
      <AlertDialog
        open={!!removePanelTarget}
        onOpenChange={(open) => { if (!open) setRemovePanelTarget(null); }}
      >
        <AlertDialogContent data-testid="dialog-confirm-remove">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <Trash2 className="h-5 w-5 text-destructive" />
              Remove Panel {removePanelTarget?.panelNumber}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove{" "}
              <span className="font-semibold text-foreground">
                Panel {removePanelTarget?.panelNumber}
              </span>{" "}
              ({removePanelTarget?.location}) from the farm. All associated readings,
              history, and data for this panel will be lost. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-remove">Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground"
              onClick={() => removePanelTarget && removeMutation.mutate(removePanelTarget)}
              disabled={removeMutation.isPending}
              data-testid="button-confirm-remove"
            >
              {removeMutation.isPending ? "Removing..." : "Remove Panel"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ── Rename Panel Dialog ── */}
      <Dialog open={!!renamePanelTarget} onOpenChange={(open) => !open && handleRenameClose()}>
        <DialogContent data-testid="dialog-rename-panel">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Pencil className="h-4 w-4" />
              Rename Panel #{renamePanelTarget?.panelNumber}
            </DialogTitle>
            <DialogDescription>
              Enter a custom name for this panel. Leave blank to use the default &ldquo;Panel {renamePanelTarget?.panelNumber}&rdquo;.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <Label htmlFor="rename-input">Panel name</Label>
            <Input
              id="rename-input"
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              placeholder={`Panel ${renamePanelTarget?.panelNumber}`}
              data-testid="input-rename-panel"
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleRenameConfirm();
                if (e.key === 'Escape') handleRenameClose();
              }}
              autoFocus
            />
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={handleRenameClose}>
              Cancel
            </Button>
            <Button
              onClick={handleRenameConfirm}
              disabled={renameMutation.isPending}
              data-testid="button-confirm-rename"
            >
              {renameMutation.isPending ? "Saving..." : "Save Name"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
