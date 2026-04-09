import { cn } from "@/lib/utils";
import { Leaf, TrendingDown, TrendingUp, Target } from "lucide-react";

interface CarbonSummaryCardProps {
  totalCarbon: number;
  carbonSaved: number;
  streak: number;
  ecoScore: number;
  className?: string;
}

export function CarbonSummaryCard({
  totalCarbon,
  carbonSaved,
  streak,
  ecoScore,
  className,
}: CarbonSummaryCardProps) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl bg-gradient-primary text-white shadow-lg hover-lift p-6",
        className
      )}
    >
      {/* Decorative circles */}
      <div className="absolute -right-8 -top-8 w-32 h-32 bg-white/10 rounded-full" />
      <div className="absolute -right-4 -bottom-4 w-24 h-24 bg-white/10 rounded-full" />

      <div className="relative">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-12 h-12 rounded-xl bg-white/20 flex items-center justify-center">
            <Leaf className="h-6 w-6" />
          </div>
          <div>
            <p className="text-white/80 text-sm">Carbon Footprint</p>
            <h3 className="font-display font-bold text-xl">This Month</h3>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="bg-white/10 rounded-xl p-4">
            <div className="flex items-center gap-2 mb-1">
              <TrendingUp className="h-4 w-4 text-white/70" />
              <span className="text-xs text-white/70">Emissions</span>
            </div>
            <p className="font-display font-bold text-2xl">
              {totalCarbon.toFixed(1)}
              <span className="text-sm font-normal ml-1">kg CO₂</span>
            </p>
          </div>

          <div className="bg-white/10 rounded-xl p-4">
            <div className="flex items-center gap-2 mb-1">
              <TrendingDown className="h-4 w-4 text-white/70" />
              <span className="text-xs text-white/70">Saved</span>
            </div>
            <p className="font-display font-bold text-2xl">
              {carbonSaved.toFixed(1)}
              <span className="text-sm font-normal ml-1">kg CO₂</span>
            </p>
          </div>

          <div className="bg-white/10 rounded-xl p-4">
            <div className="flex items-center gap-2 mb-1">
              <Target className="h-4 w-4 text-white/70" />
              <span className="text-xs text-white/70">Eco Score</span>
            </div>
            <p className="font-display font-bold text-2xl">{ecoScore}</p>
          </div>

          <div className="bg-white/10 rounded-xl p-4">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-lg">🔥</span>
              <span className="text-xs text-white/70">Streak</span>
            </div>
            <p className="font-display font-bold text-2xl">
              {streak}
              <span className="text-sm font-normal ml-1">days</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
