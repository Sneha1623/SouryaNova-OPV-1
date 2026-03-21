import {
  Home, TrendingUp, Lightbulb, Activity, Settings, BarChart3,
  Grid3x3, FileText, CreditCard, Calendar, LogOut, User, ChevronRight,
} from "lucide-react";
import { Link, useLocation } from "wouter";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
} from "@/components/ui/sidebar";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/auth-context";
import { useToast } from "@/hooks/use-toast";

const menuItems = [
  { title: "Dashboard",     url: "/",             icon: Home,      testId: "link-dashboard" },
  { title: "Solar Panels",  url: "/panels",        icon: Grid3x3,   testId: "link-panels" },
  { title: "Analytics",     url: "/analytics",     icon: TrendingUp,testId: "link-analytics" },
  { title: "Recommendations",url: "/recommendations",icon: Lightbulb,testId: "link-recommendations" },
  { title: "System Health", url: "/system-health", icon: Activity,  testId: "link-system-health" },
  { title: "Cost Analysis", url: "/cost-analysis", icon: BarChart3, testId: "link-cost-analysis" },
  { title: "Reports",       url: "/reports",       icon: FileText,  testId: "link-reports" },
];

const actionItems = [
  { title: "Payment & Pricing", url: "/payment",      icon: CreditCard, testId: "link-payment" },
  { title: "Book Demo",         url: "/demo-booking", icon: Calendar,   testId: "link-demo-booking" },
];

function getInitials(name: string) {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

export function AppSidebar() {
  const [location, navigate] = useLocation();
  const { user, logout } = useAuth();
  const { toast } = useToast();

  const handleLogout = async () => {
    await logout();
    navigate("/login");
    toast({ title: "Signed out", description: "You have been logged out successfully." });
  };

  return (
    <Sidebar>
      {/* ── Brand Header ── */}
      <SidebarHeader className="p-4 pb-0">
        <div className="flex items-center gap-3 px-2 py-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-md bg-[#ffcc00] shrink-0">
            <svg className="h-5 w-5 text-primary-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
            </svg>
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold truncate">Solar Optimizer</h2>
            <p className="text-xs text-muted-foreground truncate">AI-Powered Monitoring</p>
          </div>
        </div>

        {/* ── User Profile Card ── */}
        {user && (
          <div className="mx-2 mt-3 mb-2 rounded-md border bg-muted/40 p-3">
            <div className="flex items-center gap-3">
              <Avatar className="h-9 w-9 shrink-0">
                <AvatarFallback className="text-xs font-semibold bg-primary/10 text-primary">
                  {getInitials(user.name)}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium truncate" data-testid="text-user-name">{user.name}</p>
                <p className="text-xs text-muted-foreground truncate" data-testid="text-user-email">{user.email}</p>
              </div>
            </div>
            {user.plan && (
              <div className="mt-2 flex items-center justify-between">
                <span className="text-xs text-muted-foreground">Active plan</span>
                <span className="text-xs font-semibold text-primary capitalize">{user.plan}</span>
              </div>
            )}
            <Button
              size="sm"
              variant="outline"
              className="w-full mt-2 h-7 text-xs gap-1.5"
              onClick={handleLogout}
              data-testid="button-logout"
            >
              <LogOut className="h-3 w-3" />
              Sign Out
            </Button>
          </div>
        )}
      </SidebarHeader>

      {/* ── Navigation ── */}
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Navigation
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {menuItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild isActive={location === item.url}>
                    <Link href={item.url} data-testid={item.testId}>
                      <item.icon className="h-4 w-4" />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Actions
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {actionItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild isActive={location === item.url}>
                    <Link href={item.url} data-testid={item.testId}>
                      <item.icon className="h-4 w-4" />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      {/* ── Footer ── */}
      <SidebarFooter className="p-4">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild isActive={location === "/settings"}>
              <Link href="/settings" data-testid="link-settings">
                <Settings className="h-4 w-4" />
                <span>Settings</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
