import { useState, useEffect, useMemo } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
import { useAuth } from "@/hooks/useAuth";
import {
  getCarbonActivities,
  addCarbonActivity,
  deleteCarbonActivity,
} from "@/integrations/firebase/firestore";
import type { StoredActivity } from "@/integrations/firebase/firestore";
import {
  TRANSPORT_FACTORS,
  APPLIANCE_WATTS,
  FOOD_FACTORS,
  SHOPPING_FACTORS,
  TRAVEL_FACTORS,
  buildTransportActivity,
  buildEnergyActivity,
  buildFoodActivity,
  buildShoppingActivity,
  buildTravelActivity,
  computeCarbonSummary,
  computeBudgetStatus,
  computeWeeklyTrend,
  getDailyBreakdown,
  generateInsights,
} from "@/lib/carbonEngine";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import {
  Car, Zap, Utensils, ShoppingBag, Plane,
  Plus, Trash2, Loader2, Leaf, TrendingUp,
  TrendingDown, AlertTriangle, Lightbulb,
  ChevronRight, X, Info,
} from "lucide-react";
import { toast } from "sonner";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";

// ─────────────────────────────────────────────────────────────────────────────
// CATEGORY CONFIG
// ─────────────────────────────────────────────────────────────────────────────

const CATEGORIES = [
  { id: "transport", label: "Transport", icon: Car,       color: "text-blue-500",   bg: "bg-blue-500/10",   border: "border-blue-500/30" },
  { id: "energy",    label: "Energy",    icon: Zap,       color: "text-yellow-500", bg: "bg-yellow-500/10", border: "border-yellow-500/30" },
  { id: "food",      label: "Food",      icon: Utensils,  color: "text-green-500",  bg: "bg-green-500/10",  border: "border-green-500/30" },
  { id: "shopping",  label: "Shopping",  icon: ShoppingBag, color: "text-pink-500", bg: "bg-pink-500/10",   border: "border-pink-500/30" },
  { id: "travel",    label: "Travel",    icon: Plane,     color: "text-purple-500", bg: "bg-purple-500/10", border: "border-purple-500/30" },
] as const;

type CategoryId = typeof CATEGORIES[number]["id"];

// ─────────────────────────────────────────────────────────────────────────────
// PERIOD FILTER
// ─────────────────────────────────────────────────────────────────────────────

function filterByPeriod(activities: StoredActivity[], period: string): StoredActivity[] {
  const now = new Date();
  return activities.filter((a) => {
    const d = new Date(a.timestamp);
    if (period === "week") {
      const cutoff = new Date(now);
      cutoff.setDate(now.getDate() - 7);
      return d >= cutoff;
    }
    if (period === "month") {
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    }
    return true; // "all"
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// SMART FORM COMPONENT
// ─────────────────────────────────────────────────────────────────────────────

interface SmartFormProps {
  category: CategoryId;
  onLog: (result: ReturnType<typeof buildTransportActivity>) => Promise<void>;
  onCancel: () => void;
}

function SmartForm({ category, onLog, onCancel }: SmartFormProps) {
  const [saving, setSaving] = useState(false);

  // Transport state
  const [tMode, setTMode] = useState("bus");
  const [tDistance, setTDistance] = useState("");
  const [tIsReduction, setTIsReduction] = useState(false);
  const [tBaseline, setTBaseline] = useState("car");

  // Energy state
  const [eAppliance, setEAppliance] = useState("ac");
  const [eHours, setEHours] = useState("");
  const [eIsSaving, setEIsSaving] = useState(false);

  // Food state
  const [fMealType, setFMealType] = useState("vegetarian");
  const [fMeals, setFMeals] = useState("1");
  const [fIsReduction, setFIsReduction] = useState(false);
  const [fBaseline, setFBaseline] = useState("chicken");

  // Shopping state
  const [sCategory, setSCategory] = useState("clothing");
  const [sQty, setSQty] = useState("1");
  const [sIsReduction, setSIsReduction] = useState(false);
  const [sBaseline, setSBaseline] = useState("packaged_product");

  // Travel state
  const [tvMode, setTvMode] = useState("train");
  const [tvDistance, setTvDistance] = useState("");

  // ── Live preview calculation ──────────────────────────────────────────────
  const preview = useMemo(() => {
    try {
      if (category === "transport") {
        const d = parseFloat(tDistance) || 0;
        if (!d) return null;
        const a = buildTransportActivity(tMode, d, tIsReduction, tIsReduction ? tBaseline : undefined);
        return a;
      }
      if (category === "energy") {
        const h = parseFloat(eHours) || 0;
        if (!h) return null;
        return buildEnergyActivity(eAppliance, h, eIsSaving);
      }
      if (category === "food") {
        const m = parseInt(fMeals) || 0;
        if (!m) return null;
        return buildFoodActivity(fMealType, m, fIsReduction, fIsReduction ? fBaseline : undefined);
      }
      if (category === "shopping") {
        const q = parseInt(sQty) || 0;
        if (!q) return null;
        return buildShoppingActivity(sCategory, q, sIsReduction, sIsReduction ? sBaseline : undefined);
      }
      if (category === "travel") {
        const d = parseFloat(tvDistance) || 0;
        if (!d) return null;
        return buildTravelActivity(tvMode, d);
      }
    } catch {
      return null;
    }
    return null;
  }, [
    category,
    tMode, tDistance, tIsReduction, tBaseline,
    eAppliance, eHours, eIsSaving,
    fMealType, fMeals, fIsReduction, fBaseline,
    sCategory, sQty, sIsReduction, sBaseline,
    tvMode, tvDistance,
  ]);

  const handleLog = async () => {
    if (!preview) {
      toast.error("Please fill in all required fields.");
      return;
    }
    setSaving(true);
    try {
      await onLog(preview as ReturnType<typeof buildTransportActivity>);
    } finally {
      setSaving(false);
    }
  };

  const isGreen = preview?.isReduction || (preview?.carbonSaved ?? 0) > 0;

  return (
    <Card className="p-6 animate-scale-in border-2 border-primary/20 shadow-lg">
      <div className="flex items-center justify-between mb-5">
        <h3 className="font-display font-semibold text-lg">
          Log {CATEGORIES.find((c) => c.id === category)?.label} Activity
        </h3>
        <Button variant="ghost" size="icon" onClick={onCancel}>
          <X className="h-4 w-4" />
        </Button>
      </div>

      <div className="space-y-4">
        {/* ── TRANSPORT ─────────────────────────────────────────────────── */}
        {category === "transport" && (
          <>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Transport Mode</Label>
                <Select value={tMode} onValueChange={setTMode}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.keys(TRANSPORT_FACTORS).map((m) => (
                      <SelectItem key={m} value={m}>
                        {m.charAt(0).toUpperCase() + m.slice(1)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="tDistance">Distance (km)</Label>
                <Input
                  id="tDistance"
                  type="number"
                  min="0"
                  placeholder="e.g. 12"
                  value={tDistance}
                  onChange={(e) => setTDistance(e.target.value)}
                />
              </div>
            </div>

            <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-xl">
              <input
                type="checkbox"
                id="tReduction"
                checked={tIsReduction}
                onChange={(e) => setTIsReduction(e.target.checked)}
                className="rounded"
              />
              <Label htmlFor="tReduction" className="cursor-pointer text-sm">
                This is a green swap (e.g. took bus instead of car)
              </Label>
            </div>

            {tIsReduction && (
              <div>
                <Label>What would you have used instead?</Label>
                <Select value={tBaseline} onValueChange={setTBaseline}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.keys(TRANSPORT_FACTORS)
                      .filter((m) => m !== tMode)
                      .map((m) => (
                        <SelectItem key={m} value={m}>
                          {m.charAt(0).toUpperCase() + m.slice(1)}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </>
        )}

        {/* ── ENERGY ────────────────────────────────────────────────────── */}
        {category === "energy" && (
          <>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Appliance</Label>
                <Select value={eAppliance} onValueChange={setEAppliance}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(APPLIANCE_WATTS).map(([k, w]) => (
                      <SelectItem key={k} value={k}>
                        {k.replace(/_/g, " ")} ({w}W)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="eHours">Usage (hours)</Label>
                <Input
                  id="eHours"
                  type="number"
                  min="0"
                  step="0.5"
                  placeholder="e.g. 3"
                  value={eHours}
                  onChange={(e) => setEHours(e.target.value)}
                />
              </div>
            </div>

            <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-xl">
              <input
                type="checkbox"
                id="eSaving"
                checked={eIsSaving}
                onChange={(e) => setEIsSaving(e.target.checked)}
                className="rounded"
              />
              <Label htmlFor="eSaving" className="cursor-pointer text-sm">
                I saved energy (turned off / used solar)
              </Label>
            </div>
          </>
        )}

        {/* ── FOOD ──────────────────────────────────────────────────────── */}
        {category === "food" && (
          <>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Meal Type</Label>
                <Select value={fMealType} onValueChange={setFMealType}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.keys(FOOD_FACTORS).map((k) => (
                      <SelectItem key={k} value={k}>
                        {k.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="fMeals">Number of Meals</Label>
                <Input
                  id="fMeals"
                  type="number"
                  min="1"
                  placeholder="1"
                  value={fMeals}
                  onChange={(e) => setFMeals(e.target.value)}
                />
              </div>
            </div>

            <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-xl">
              <input
                type="checkbox"
                id="fReduction"
                checked={fIsReduction}
                onChange={(e) => setFIsReduction(e.target.checked)}
                className="rounded"
              />
              <Label htmlFor="fReduction" className="cursor-pointer text-sm">
                I chose this instead of a higher-carbon meal
              </Label>
            </div>

            {fIsReduction && (
              <div>
                <Label>What would you have eaten instead?</Label>
                <Select value={fBaseline} onValueChange={setFBaseline}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.keys(FOOD_FACTORS)
                      .filter((k) => k !== fMealType)
                      .map((k) => (
                        <SelectItem key={k} value={k}>
                          {k.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </>
        )}

        {/* ── SHOPPING ──────────────────────────────────────────────────── */}
        {category === "shopping" && (
          <>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Item Category</Label>
                <Select value={sCategory} onValueChange={setSCategory}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.keys(SHOPPING_FACTORS).map((k) => (
                      <SelectItem key={k} value={k}>
                        {k.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="sQty">Quantity</Label>
                <Input
                  id="sQty"
                  type="number"
                  min="1"
                  placeholder="1"
                  value={sQty}
                  onChange={(e) => setSQty(e.target.value)}
                />
              </div>
            </div>

            <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-xl">
              <input
                type="checkbox"
                id="sReduction"
                checked={sIsReduction}
                onChange={(e) => setSIsReduction(e.target.checked)}
                className="rounded"
              />
              <Label htmlFor="sReduction" className="cursor-pointer text-sm">
                I chose a greener alternative
              </Label>
            </div>

            {sIsReduction && (
              <div>
                <Label>What would you have bought instead?</Label>
                <Select value={sBaseline} onValueChange={setSBaseline}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.keys(SHOPPING_FACTORS)
                      .filter((k) => k !== sCategory)
                      .map((k) => (
                        <SelectItem key={k} value={k}>
                          {k.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </>
        )}

        {/* ── TRAVEL ────────────────────────────────────────────────────── */}
        {category === "travel" && (
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Mode of Travel</Label>
              <Select value={tvMode} onValueChange={setTvMode}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.keys(TRAVEL_FACTORS).map((m) => (
                    <SelectItem key={m} value={m}>
                      {m.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="tvDistance">Distance (km)</Label>
              <Input
                id="tvDistance"
                type="number"
                min="0"
                placeholder="e.g. 500"
                value={tvDistance}
                onChange={(e) => setTvDistance(e.target.value)}
              />
            </div>
          </div>
        )}

        {/* ── LIVE PREVIEW ──────────────────────────────────────────────── */}
        {preview && (
          <div className={cn(
            "rounded-xl p-4 border text-sm space-y-1",
            isGreen
              ? "bg-green-500/10 border-green-500/30 text-green-700 dark:text-green-400"
              : "bg-orange-500/10 border-orange-500/30 text-orange-700 dark:text-orange-400"
          )}>
            <p className="font-semibold flex items-center gap-2">
              {isGreen ? <Leaf className="h-4 w-4" /> : <TrendingUp className="h-4 w-4" />}
              {preview.label}
            </p>
            {preview.carbonEmission > 0 && (
              <p>🔴 Emission: <strong>{preview.carbonEmission} kg CO₂</strong></p>
            )}
            {preview.carbonSaved > 0 && (
              <p>🟢 Saved: <strong>{preview.carbonSaved} kg CO₂</strong></p>
            )}
            {preview.netImpact !== 0 && (
              <p>📊 Net: <strong>{preview.netImpact} kg CO₂</strong></p>
            )}
            <p className="text-xs opacity-70 flex items-center gap-1 mt-2">
              <Info className="h-3 w-3" /> Estimated values — not scientifically precise
            </p>
          </div>
        )}

        {/* ── ACTIONS ───────────────────────────────────────────────────── */}
        <div className="flex gap-3 pt-2">
          <Button onClick={handleLog} disabled={!preview || saving} className="bg-gradient-primary flex-1">
            {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Plus className="h-4 w-4 mr-2" />}
            Log Activity
          </Button>
          <Button variant="outline" onClick={onCancel}>Cancel</Button>
        </div>
      </div>
    </Card>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// MAIN PAGE
// ─────────────────────────────────────────────────────────────────────────────

export default function CarbonTracker() {
  const { user } = useAuth();
  const [activities, setActivities] = useState<StoredActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState<CategoryId | null>(null);
  const [period, setPeriod] = useState<"week" | "month" | "all">("week");

  // ── Data fetch ────────────────────────────────────────────────────────────
  useEffect(() => {
    if (user) fetchActivities();
    else setLoading(false);
  }, [user]);

  const fetchActivities = async () => {
    try {
      const data = await getCarbonActivities(user!.id);
      setActivities(data);
    } catch (err) {
      console.error("Error fetching activities:", err);
    } finally {
      setLoading(false);
    }
  };

  // ── Log activity ─────────────────────────────────────────────────────────
  const handleLog = async (result: ReturnType<typeof buildTransportActivity>) => {
    if (!user) return;
    await addCarbonActivity(user.id, result);
    toast.success(
      result.carbonSaved > 0
        ? `Saved ${result.carbonSaved} kg CO₂! 🌱`
        : `Logged ${result.carbonEmission} kg CO₂`
    );
    setActiveCategory(null);
    fetchActivities();
  };

  // ── Delete  ───────────────────────────────────────────────────────────────
  const handleDelete = async (id: string) => {
    await deleteCarbonActivity(id);
    toast.success("Activity removed");
    fetchActivities();
  };

  // ── Derived analytics ─────────────────────────────────────────────────────
  const filtered = useMemo(() => filterByPeriod(activities, period), [activities, period]);
  const summary = useMemo(() => computeCarbonSummary(filtered), [filtered]);
  const budget = useMemo(() => computeBudgetStatus(activities, 20), [activities]);
  const trend = useMemo(() => computeWeeklyTrend(activities), [activities]);
  const dailyData = useMemo(() => getDailyBreakdown(activities), [activities]);
  const insights = useMemo(() => generateInsights(summary, trend), [summary, trend]);

  // ── Unauthenticated state ─────────────────────────────────────────────────
  if (!user) {
    return (
      <MainLayout>
        <div className="flex flex-col items-center justify-center min-h-[60vh] text-center">
          <Leaf className="h-16 w-16 text-primary mb-6 animate-float" />
          <h1 className="font-display text-3xl font-bold mb-4">Carbon Tracker</h1>
          <p className="text-muted-foreground mb-6 max-w-md">
            Track your carbon footprint with smart, auto-calculated emission estimates.
          </p>
          <Button asChild className="bg-gradient-primary">
            <Link to="/auth">Sign In to Start Tracking</Link>
          </Button>
        </div>
      </MainLayout>
    );
  }

  if (loading) {
    return (
      <MainLayout>
        <div className="flex items-center justify-center min-h-[60vh]">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </MainLayout>
    );
  }

  const budgetColor =
    budget.status === "safe"
      ? "bg-green-500"
      : budget.status === "warning"
      ? "bg-yellow-500"
      : "bg-red-500";

  return (
    <MainLayout>
      <div className="space-y-6 animate-fade-in">

        {/* ── PAGE HEADER ─────────────────────────────────────────────────── */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-bold">Carbon Tracker</h1>
            <p className="text-muted-foreground mt-1">
              Smart, auto-calculated emission estimates for your daily activities
            </p>
          </div>
          <div className="flex gap-2">
            {(["week", "month", "all"] as const).map((p) => (
              <Button
                key={p}
                size="sm"
                variant={period === p ? "default" : "outline"}
                onClick={() => setPeriod(p)}
                className={period === p ? "bg-gradient-primary" : ""}
              >
                {p === "week" ? "This Week" : p === "month" ? "This Month" : "All Time"}
              </Button>
            ))}
          </div>
        </div>

        {/* ── SUMMARY CARDS ───────────────────────────────────────────────── */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card className="p-4">
            <div className="flex items-center gap-2 mb-1 text-muted-foreground">
              <TrendingUp className="h-4 w-4 text-red-500" />
              <span className="text-xs">Emissions</span>
            </div>
            <p className="font-display text-2xl font-bold">{summary.totalEmissions}</p>
            <p className="text-xs text-muted-foreground">kg CO₂</p>
          </Card>

          <Card className="p-4">
            <div className="flex items-center gap-2 mb-1 text-muted-foreground">
              <TrendingDown className="h-4 w-4 text-green-500" />
              <span className="text-xs">Saved</span>
            </div>
            <p className="font-display text-2xl font-bold text-green-500">{summary.totalSaved}</p>
            <p className="text-xs text-muted-foreground">kg CO₂</p>
          </Card>

          <Card className="p-4">
            <div className="flex items-center gap-2 mb-1 text-muted-foreground">
              <Leaf className="h-4 w-4 text-primary" />
              <span className="text-xs">Net Impact</span>
            </div>
            <p className={cn("font-display text-2xl font-bold", summary.netCarbon > 0 ? "text-red-500" : "text-green-500")}>
              {summary.netCarbon}
            </p>
            <p className="text-xs text-muted-foreground">kg CO₂</p>
          </Card>

          <Card className="p-4">
            <div className="flex items-center gap-2 mb-1 text-muted-foreground">
              <AlertTriangle className={cn("h-4 w-4", budget.status === "over_budget" ? "text-red-500" : budget.status === "warning" ? "text-yellow-500" : "text-green-500")} />
              <span className="text-xs">Weekly Budget</span>
            </div>
            <p className="font-display text-2xl font-bold">{budget.used}<span className="text-sm font-normal text-muted-foreground">/{budget.weeklyBudget}</span></p>
            <Progress value={Math.min(budget.percentUsed, 100)} className={cn("h-1.5 mt-2", budget.status === "over_budget" && "[&>div]:bg-red-500")} />
          </Card>
        </div>

        {/* ── TREND CHART + INSIGHTS ───────────────────────────────────────── */}
        <div className="grid lg:grid-cols-3 gap-4">
          <Card className="lg:col-span-2 p-5">
            <h3 className="font-display font-semibold mb-4">7-Day Carbon Trend</h3>
            <ResponsiveContainer width="100%" height={180}>
              <AreaChart data={dailyData}>
                <defs>
                  <linearGradient id="emissionGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="savedGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#22c55e" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip
                  contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }}
                  formatter={(v: number, name: string) => [`${v} kg`, name === "emission" ? "Emitted" : "Saved"]}
                />
                <Area type="monotone" dataKey="emission" stroke="#ef4444" fill="url(#emissionGrad)" strokeWidth={2} name="emission" />
                <Area type="monotone" dataKey="saved" stroke="#22c55e" fill="url(#savedGrad)" strokeWidth={2} name="saved" />
              </AreaChart>
            </ResponsiveContainer>
          </Card>

          <Card className="p-5">
            <h3 className="font-display font-semibold mb-4 flex items-center gap-2">
              <Lightbulb className="h-4 w-4 text-yellow-500" />
              Insights
            </h3>
            {insights.length > 0 ? (
              <ul className="space-y-3">
                {insights.map((ins, i) => (
                  <li key={i} className="text-sm text-muted-foreground flex items-start gap-2">
                    <ChevronRight className="h-4 w-4 text-primary flex-shrink-0 mt-0.5" />
                    {ins}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">Log activities to generate insights.</p>
            )}

            {trend.changed !== undefined || true ? (
              <div className={cn("mt-4 p-3 rounded-xl text-sm font-medium flex items-center gap-2",
                trend.improved ? "bg-green-500/10 text-green-700" : "bg-red-500/10 text-red-700"
              )}>
                {trend.improved ? <TrendingDown className="h-4 w-4" /> : <TrendingUp className="h-4 w-4" />}
                {trend.changeKg === 0
                  ? "Same as last week"
                  : trend.improved
                  ? `${Math.abs(trend.changeKg)} kg less than last week`
                  : `${Math.abs(trend.changeKg)} kg more than last week`}
              </div>
            ) : null}
          </Card>
        </div>

        {/* ── CATEGORY BUTTONS ────────────────────────────────────────────── */}
        <Card className="p-5">
          <h3 className="font-display font-semibold mb-4">Log New Activity</h3>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setActiveCategory(activeCategory === cat.id ? null : cat.id)}
                className={cn(
                  "p-4 rounded-xl border-2 transition-all flex flex-col items-center gap-2 hover:scale-[1.02]",
                  activeCategory === cat.id
                    ? `${cat.bg} ${cat.border} border-2`
                    : "border-border hover:border-primary/40"
                )}
              >
                <cat.icon className={cn("h-6 w-6", cat.color)} />
                <span className="text-sm font-medium">{cat.label}</span>
              </button>
            ))}
          </div>
        </Card>

        {/* ── SMART FORM ──────────────────────────────────────────────────── */}
        {activeCategory && (
          <SmartForm
            category={activeCategory}
            onLog={handleLog}
            onCancel={() => setActiveCategory(null)}
          />
        )}

        {/* ── ACTIVITY HISTORY ────────────────────────────────────────────── */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display font-semibold text-lg">Activity History</h3>
            <Badge variant="outline">{filtered.length} activities</Badge>
          </div>

          {filtered.length === 0 ? (
            <Card className="p-12 text-center">
              <Leaf className="h-12 w-12 mx-auto text-muted-foreground mb-4 opacity-40" />
              <p className="text-muted-foreground font-medium">No activities logged yet</p>
              <p className="text-sm text-muted-foreground mt-1">
                Pick a category above to log your first activity
              </p>
            </Card>
          ) : (
            <div className="space-y-2">
              {filtered.map((activity) => {
                const cat = CATEGORIES.find((c) => c.id === activity.category);
                const Icon = cat?.icon ?? Leaf;
                return (
                  <Card
                    key={activity.id}
                    className={cn(
                      "p-4 flex items-center gap-4 hover:shadow-md transition-all",
                      activity.isReduction && "border-green-500/20 bg-green-500/5"
                    )}
                  >
                    <div className={cn("w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0",
                      activity.isReduction ? "bg-green-500/20" : "bg-muted"
                    )}>
                      <Icon className={cn("h-5 w-5", activity.isReduction ? "text-green-500" : cat?.color ?? "text-muted-foreground")} />
                    </div>

                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{activity.label}</p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(activity.timestamp).toLocaleDateString("en-IN", {
                          weekday: "short", day: "numeric", month: "short",
                        })}
                      </p>
                    </div>

                    <div className="text-right flex-shrink-0">
                      {activity.carbonEmission > 0 && (
                        <p className="text-sm font-semibold text-red-500">
                          +{activity.carbonEmission} kg
                        </p>
                      )}
                      {activity.carbonSaved > 0 && (
                        <p className="text-sm font-semibold text-green-500">
                          -{activity.carbonSaved} kg
                        </p>
                      )}
                      <p className="text-xs text-muted-foreground">CO₂</p>
                    </div>

                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => activity.id && handleDelete(activity.id)}
                      className="text-muted-foreground hover:text-destructive flex-shrink-0"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </MainLayout>
  );
}
