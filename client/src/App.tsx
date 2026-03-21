import { Switch, Route, useLocation, Redirect } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { ThemeProvider } from "@/components/theme-provider";
import { ThemeToggle } from "@/components/theme-toggle";
import { AQIHeaderBadge } from "@/components/aqi-header-badge";
import { CityProvider } from "@/contexts/city-context";
import { AuthProvider, useAuth } from "@/contexts/auth-context";
import Dashboard from "@/pages/dashboard";
import Analytics from "@/pages/analytics";
import Recommendations from "@/pages/recommendations";
import SystemHealthPage from "@/pages/system-health";
import Settings from "@/pages/settings";
import CostAnalysis from "@/pages/cost-analysis";
import Reports from "@/pages/reports";
import PanelsPage from "@/pages/panels";
import PanelDetailPage from "@/pages/panel-detail";
import PaymentPage from "@/pages/payment";
import DemoBookingPage from "@/pages/demo-booking";
import LoginPage from "@/pages/login";
import SignupPage from "@/pages/signup";
import NotFound from "@/pages/not-found";

function ProtectedRoute({ component: Component }: { component: React.ComponentType }) {
  const { user, isLoading } = useAuth();
  if (isLoading) return null;
  if (!user) return <Redirect to="/login" />;
  return <Component />;
}

function AuthRoute({ component: Component }: { component: React.ComponentType }) {
  const { user, isLoading } = useAuth();
  if (isLoading) return null;
  if (user) return <Redirect to="/" />;
  return <Component />;
}

function AppShell() {
  const { user, isLoading } = useAuth();
  const [location] = useLocation();

  const isAuthPage = location === "/login" || location === "/signup";

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-muted-foreground text-sm">Loading...</div>
      </div>
    );
  }

  if (isAuthPage) {
    return (
      <Switch>
        <Route path="/login" component={() => <AuthRoute component={LoginPage} />} />
        <Route path="/signup" component={() => <AuthRoute component={SignupPage} />} />
      </Switch>
    );
  }

  if (!user) {
    return <Redirect to="/login" />;
  }

  return (
    <SidebarProvider style={{ "--sidebar-width": "20rem", "--sidebar-width-icon": "4rem" } as React.CSSProperties}>
      <div className="flex h-screen w-full">
        <AppSidebar />
        <div className="flex flex-col flex-1 overflow-hidden">
          <header className="glass-header px-4 py-2">
            <div className="flex items-center justify-between gap-3">
              <SidebarTrigger data-testid="button-sidebar-toggle" />
              <div className="flex items-center gap-3 flex-1 justify-end">
                <AQIHeaderBadge />
                <ThemeToggle />
              </div>
            </div>
          </header>
          <main className="flex-1 overflow-auto">
            <div className="container mx-auto max-w-screen-2xl">
              <Switch>
                <Route path="/" component={Dashboard} />
                <Route path="/panels" component={PanelsPage} />
                <Route path="/panels/:id" component={PanelDetailPage} />
                <Route path="/analytics" component={Analytics} />
                <Route path="/recommendations" component={Recommendations} />
                <Route path="/system-health" component={SystemHealthPage} />
                <Route path="/settings" component={Settings} />
                <Route path="/cost-analysis" component={CostAnalysis} />
                <Route path="/reports" component={Reports} />
                <Route path="/payment" component={PaymentPage} />
                <Route path="/demo-booking" component={DemoBookingPage} />
                <Route component={NotFound} />
              </Switch>
            </div>
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <CityProvider>
        <ThemeProvider defaultTheme="light" storageKey="solar-optimizer-theme">
          <TooltipProvider>
            <AuthProvider>
              <AppShell />
              <Toaster />
            </AuthProvider>
          </TooltipProvider>
        </ThemeProvider>
      </CityProvider>
    </QueryClientProvider>
  );
}

export default App;
