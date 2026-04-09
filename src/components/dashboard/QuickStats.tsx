import { cn } from "@/lib/utils";
import { LucideIcon } from "lucide-react";

interface StatCardProps {
  icon: LucideIcon;
  label: string;
  value: string | number;
  change?: {
    value: number;
    positive: boolean;
  };
  className?: string;
}

export function StatCard({ icon: Icon, label, value, change, className }: StatCardProps) {
  return (
    <div className={cn(
      "rounded-xl bg-card shadow-card p-5 hover-lift",
      className
    )}>
      <div className="flex items-start justify-between mb-3">
        <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
          <Icon className="h-5 w-5 text-primary" />
        </div>
        {change && (
          <span className={cn(
            "text-xs font-medium px-2 py-1 rounded-full",
            change.positive 
              ? "bg-aqi-good/10 text-aqi-good" 
              : "bg-destructive/10 text-destructive"
          )}>
            {change.positive ? "+" : ""}{change.value}%
          </span>
        )}
      </div>
      <p className="text-2xl font-display font-bold">{value}</p>
      <p className="text-sm text-muted-foreground">{label}</p>
    </div>
  );
}

interface QuickStatsProps {
  stats: StatCardProps[];
  className?: string;
}

export function QuickStats({ stats, className }: QuickStatsProps) {
  return (
    <div className={cn("grid grid-cols-2 lg:grid-cols-4 gap-4", className)}>
      {stats.map((stat, index) => (
        <StatCard key={index} {...stat} />
      ))}
    </div>
  );
}
