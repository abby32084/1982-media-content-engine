import { Link, useLocation } from "wouter";
import { useClerk, useUser } from "@clerk/react";
import { useTenant } from "@/lib/tenant-context";
import { 
  LayoutDashboard, 
  Lightbulb, 
  CheckSquare, 
  Film, 
  Calendar, 
  BarChart, 
  Settings,
  LogOut,
  ChevronDown
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/ideas", label: "Ideas", icon: Lightbulb },
  { href: "/approval", label: "Approval", icon: CheckSquare },
  { href: "/studio", label: "Studio", icon: Film },
  { href: "/calendar", label: "Calendar", icon: Calendar },
  { href: "/performance", label: "Performance", icon: BarChart },
  { href: "/settings", label: "Settings", icon: Settings },
];

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { signOut } = useClerk();
  const { user } = useUser();
  const { activeTenant, tenants, setActiveTenantId } = useTenant();

  return (
    <div className="min-h-[100dvh] flex flex-col bg-background">
      {/* Header */}
      <header className="h-14 border-b border-border bg-card flex items-center justify-between px-6 shrink-0">
        <div className="flex items-center gap-6">
          <div className="font-bold text-lg tracking-tight flex items-center gap-2">
            <img src={`${import.meta.env.BASE_URL.replace(/\/$/, "")}/logo.svg`} alt="1982" className="w-6 h-6 rounded" />
            1982 Media
          </div>
          
          <div className="h-6 w-px bg-border mx-2" />

          {/* Tenant Switcher */}
          <DropdownMenu>
            <DropdownMenuTrigger className="flex items-center gap-2 text-sm font-medium hover:text-primary outline-none data-[state=open]:text-primary">
              {activeTenant?.tenantDisplayName || "Select Workspace"}
              <ChevronDown className="h-4 w-4 text-muted-foreground" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-[200px]">
              {tenants.map(t => (
                <DropdownMenuItem 
                  key={t.tenantId} 
                  onClick={() => setActiveTenantId(t.tenantId)}
                  className={t.tenantId === activeTenant?.tenantId ? "bg-muted" : ""}
                >
                  {t.tenantDisplayName}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <div className="flex items-center gap-4 text-sm">
          <span className="text-muted-foreground">{user?.primaryEmailAddress?.emailAddress}</span>
          <button onClick={() => signOut()} className="text-muted-foreground hover:text-foreground p-1" title="Sign Out">
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar */}
        <aside className="w-64 border-r border-border bg-card flex flex-col shrink-0">
          <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = location === item.href;
              return (
                <Link key={item.href} href={item.href} className={`flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors ${isActive ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}>
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </aside>

        {/* Main Content */}
        <main className="flex-1 overflow-y-auto bg-muted/30">
          {children}
        </main>
      </div>
    </div>
  );
}
