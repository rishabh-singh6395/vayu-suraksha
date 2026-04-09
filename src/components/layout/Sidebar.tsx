import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";
import {
  Wind,
  BarChart3,
  Trophy,
  MessageSquare,
  MapPin,
  User,
  LogOut,
  Menu,
  X,
  Leaf,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";

const navItems = [
  { icon: Wind, label: "Dashboard", path: "/" },
  { icon: MapPin, label: "Realtime Monitor", path: "/monitor" },
  { icon: Leaf, label: "Carbon Tracker", path: "/carbon" },
  { icon: Trophy, label: "Leaderboard", path: "/leaderboard" },
  { icon: MessageSquare, label: "AI Assistant", path: "/assistant" },
];

export function Sidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const location = useLocation();
  const { user, signOut } = useAuth();

  return (
    <>
      {/* Mobile overlay */}
      {!collapsed && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={() => setCollapsed(true)}
        />
      )}

      {/* Mobile toggle button */}
      <Button
        variant="ghost"
        size="icon"
        className="fixed top-4 left-4 z-50 lg:hidden bg-card shadow-lg"
        onClick={() => setCollapsed(!collapsed)}
      >
        {collapsed ? <Menu className="h-5 w-5" /> : <X className="h-5 w-5" />}
      </Button>

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed left-0 top-0 z-40 h-screen bg-sidebar text-sidebar-foreground transition-all duration-300 ease-out",
          "flex flex-col",
          collapsed ? "-translate-x-full lg:translate-x-0 lg:w-20" : "w-64",
          "lg:relative lg:translate-x-0"
        )}
      >
        {/* Logo */}
        <div className="flex items-center gap-3 p-6 border-b border-sidebar-border">
          <div className="w-10 h-10 rounded-xl bg-gradient-primary flex items-center justify-center shadow-glow">
            <Wind className="h-5 w-5 text-white" />
          </div>
          {!collapsed && (
            <div className="animate-fade-in">
              <h1 className="font-display font-bold text-lg text-white">
                Vayu Suraksha
              </h1>
              <p className="text-xs text-sidebar-foreground/60">
                Air Quality Monitor
              </p>
            </div>
          )}
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-4 space-y-2 overflow-y-auto scrollbar-thin">
          {navItems.map((item) => {
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={cn(
                  "flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200",
                  "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                  isActive &&
                    "bg-sidebar-primary text-sidebar-primary-foreground shadow-glow",
                  collapsed && "justify-center px-3"
                )}
              >
                <item.icon className="h-5 w-5 flex-shrink-0" />
                {!collapsed && (
                  <span className="font-medium animate-fade-in">
                    {item.label}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* User section */}
        <div className="p-4 border-t border-sidebar-border">
          {user ? (
            <div className="space-y-2">
              <Link
                to="/profile"
                className={cn(
                  "flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200",
                  "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                  collapsed && "justify-center px-3"
                )}
              >
                <User className="h-5 w-5 flex-shrink-0" />
                {!collapsed && (
                  <span className="font-medium animate-fade-in truncate">
                    Profile
                  </span>
                )}
              </Link>
              <button
                onClick={signOut}
                className={cn(
                  "flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200 w-full",
                  "hover:bg-destructive/20 hover:text-destructive",
                  collapsed && "justify-center px-3"
                )}
              >
                <LogOut className="h-5 w-5 flex-shrink-0" />
                {!collapsed && (
                  <span className="font-medium animate-fade-in">Logout</span>
                )}
              </button>
            </div>
          ) : (
            <Link
              to="/auth"
              className={cn(
                "flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200",
                "bg-sidebar-primary text-sidebar-primary-foreground shadow-glow",
                collapsed && "justify-center px-3"
              )}
            >
              <User className="h-5 w-5 flex-shrink-0" />
              {!collapsed && (
                <span className="font-medium animate-fade-in">Sign In</span>
              )}
            </Link>
          )}
        </div>

        {/* Collapse toggle (desktop) */}
        <Button
          variant="ghost"
          size="sm"
          className="hidden lg:flex absolute -right-3 top-1/2 -translate-y-1/2 h-6 w-6 rounded-full bg-sidebar-accent border border-sidebar-border"
          onClick={() => setCollapsed(!collapsed)}
        >
          <Menu className="h-3 w-3" />
        </Button>
      </aside>
    </>
  );
}
