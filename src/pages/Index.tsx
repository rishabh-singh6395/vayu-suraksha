import { useState, useEffect, useMemo } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
import { AQICard } from "@/components/dashboard/AQICard";
import { LeaderboardPreview } from "@/components/dashboard/LeaderboardPreview";
import {
  getLeaderboard,
  getProfileByUserId,
  getCarbonActivities,
  upsertProfile,
} from "@/integrations/firebase/firestore";
import type { ProfileData, StoredActivity } from "@/integrations/firebase/firestore";
import { useAuth } from "@/hooks/useAuth";
import {
  computeCarbonSummary,
  computeBudgetStatus,
  computeWeeklyTrend,
  getDailyBreakdown,
  generateInsights,
} from "@/lib/carbonEngine";
import { Wind, Leaf, Users, TrendingDown, TrendingUp, Target, Lightbulb, ChevronRight, AlertTriangle } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";

interface LeaderboardProfile {
  id: string;
  username: string | null;
  avatar_url: string | null;
  eco_score: number | null;
  total_carbon_saved: number | null;
  streak_days: number | null;
}

export default function Index() {
  const { user } = useAuth();
  const [leaderboard, setLeaderboard] = useState<LeaderboardProfile[]>([]);
  const [userProfile, setUserProfile] = useState<ProfileData | null>(null);
  const [activities, setActivities] = useState<StoredActivity[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, [user]);

  const fetchData = async () => {
    try {
      const profiles = await getLeaderboard("eco_score", 5);
      setLeaderboard(profiles.map((p) => ({
        id: p.id || "",
        username: p.username,
        avatar_url: p.avatar_url,
        eco_score: p.eco_score,
        total_carbon_saved: p.total_carbon_saved,
        streak_days: p.streak_days,
      })));

      if (user) {
        // Auto-create profile on first login
        let profile = await getProfileByUserId(user.id);
        if (!profile) {
          await upsertProfile(user.id, {
            user_id: user.id,
            full_name: user.user_metadata?.full_name || null,
            username: null,
            avatar_url: null,
            location_city: null,
            location_country: null,
            total_carbon_saved: 0,
            eco_score: 0,
            streak_days: 0,
            weekly_budget: 20,
            badges: [],
          });
          profile = await getProfileByUserId(user.id);
        }
        setUserProfile(profile);

        const acts = await getCarbonActivities(user.id);
        setActivities(acts);
      }
    } catch (error) {
      console.error("Error fetching data:", error);
    } finally {
      setLoading(false);
    }
  };

  // ── Analytics derived from user's real activities ────────────────────────
  const weekActivities = useMemo(() => {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 7);
    return activities.filter((a) => new Date(a.timestamp) >= cutoff);
  }, [activities]);

  const summary = useMemo(() => computeCarbonSummary(weekActivities), [weekActivities]);
  const budget = useMemo(() => computeBudgetStatus(activities, userProfile?.weekly_budget ?? 20), [activities, userProfile]);
  const trend = useMemo(() => computeWeeklyTrend(activities), [activities]);
  const dailyData = useMemo(() => getDailyBreakdown(activities), [activities]);
  const insights = useMemo(() => generateInsights(summary, trend), [summary, trend]);

  const recentActivities = activities.slice(0, 5);

  const stats = [
    {
      icon: TrendingUp,
      label: "Emissions (week)",
      value: `${summary.totalEmissions} kg`,
      color: "text-red-500",
      bg: "bg-red-500/10",
    },
    {
      icon: TrendingDown,
      label: "Carbon Saved",
      value: `${summary.totalSaved} kg`,
      color: "text-green-500",
      bg: "bg-green-500/10",
    },
    {
      icon: Target,
      label: "Eco Score",
      value: userProfile?.eco_score ?? 0,
      color: "text-primary",
      bg: "bg-primary/10",
    },
    {
      icon: Users,
      label: "Community",
      value: `${leaderboard.length} warriors`,
      color: "text-purple-500",
      bg: "bg-purple-500/10",
    },
  ];

  return (
    <MainLayout>
      <div className="space-y-6 animate-fade-in">

        {/* ── HEADER ──────────────────────────────────────────────────────── */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-bold">
              {user
                ? `Welcome back${userProfile?.username ? `, ${userProfile.username}` : ""}! 🌱`
                : "Vayu Suraksha"}
            </h1>
            <p className="text-muted-foreground mt-1">
              Monitor air quality and track your environmental impact
            </p>
          </div>
          {!user && (
            <Button asChild className="bg-gradient-primary">
              <Link to="/auth">Get Started</Link>
            </Button>
          )}
        </div>

        {/* ── QUICK STATS ─────────────────────────────────────────────────── */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {stats.map((stat) => (
            <Card key={stat.label} className="p-5 hover-lift">
              <div className={cn("w-10 h-10 rounded-lg flex items-center justify-center mb-3", stat.bg)}>
                <stat.icon className={cn("h-5 w-5", stat.color)} />
              </div>
              <p className="font-display text-2xl font-bold">{stat.value}</p>
              <p className="text-sm text-muted-foreground">{stat.label}</p>
            </Card>
          ))}
        </div>

        {/* ── CARBON BUDGET + AQI SNAPSHOT ────────────────────────────────── */}
        <div className="grid lg:grid-cols-2 gap-4">
          {/* Carbon Budget */}
          <Card className="p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-display font-semibold">Weekly Carbon Budget</h3>
                <p className="text-sm text-muted-foreground">
                  {budget.used} / {budget.weeklyBudget} kg CO₂ used
                </p>
              </div>
              <span className={cn(
                "text-sm font-semibold px-3 py-1 rounded-full",
                budget.status === "safe" && "bg-green-500/10 text-green-600",
                budget.status === "warning" && "bg-yellow-500/10 text-yellow-600",
                budget.status === "over_budget" && "bg-red-500/10 text-red-600",
              )}>
                {budget.status === "safe" ? "On Track" : budget.status === "warning" ? "Watch Out" : "Over Budget!"}
              </span>
            </div>

            <Progress
              value={Math.min(budget.percentUsed, 100)}
              className={cn("h-3 mb-3",
                budget.status === "over_budget" && "[&>div]:bg-red-500",
                budget.status === "warning" && "[&>div]:bg-yellow-500",
              )}
            />

            <div className="flex justify-between text-xs text-muted-foreground">
              <span>0 kg</span>
              <span className={cn("font-medium", budget.remaining < 0 ? "text-red-500" : "text-green-500")}>
                {budget.remaining >= 0
                  ? `${budget.remaining} kg remaining`
                  : `${Math.abs(budget.remaining)} kg over limit`}
              </span>
              <span>{budget.weeklyBudget} kg</span>
            </div>

            {budget.status === "over_budget" && (
              <div className="mt-3 flex items-start gap-2 text-xs text-red-600 bg-red-500/10 p-3 rounded-lg">
                <AlertTriangle className="h-3 w-3 mt-0.5 flex-shrink-0" />
                You've exceeded your weekly carbon budget. Try switching to greener alternatives.
              </div>
            )}
          </Card>

          {/* AQI snapshot (static card pointing to Monitor) */}
          <Card className="p-6 bg-gradient-to-br from-primary/5 to-secondary/5 relative overflow-hidden">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                <Wind className="h-5 w-5 text-primary" />
              </div>
              <div>
                <h3 className="font-display font-semibold">Air Quality</h3>
                <p className="text-xs text-muted-foreground">Affects your eco-choices today</p>
              </div>
            </div>
            <p className="text-sm text-muted-foreground mb-4">
              Check live AQI data for your location to get smart eco recommendations — whether to
              cycle, walk, or use public transport today.
            </p>
            <Button asChild size="sm" className="bg-gradient-primary">
              <Link to="/monitor">View Live AQI →</Link>
            </Button>
          </Card>
        </div>

        {/* ── 7-DAY CHART + INSIGHTS ───────────────────────────────────────── */}
        <div className="grid lg:grid-cols-3 gap-4">
          <Card className="lg:col-span-2 p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display font-semibold">7-Day Carbon Trend</h3>
              <div className="flex items-center gap-4 text-xs text-muted-foreground">
                <span className="flex items-center gap-1"><span className="w-3 h-1 bg-red-400 rounded" /> Emitted</span>
                <span className="flex items-center gap-1"><span className="w-3 h-1 bg-green-400 rounded" /> Saved</span>
              </div>
            </div>
            <ResponsiveContainer width="100%" height={200}>
              <AreaChart data={dailyData}>
                <defs>
                  <linearGradient id="emG" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#ef4444" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="svG" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#22c55e" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip
                  contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }}
                  formatter={(v: number, name: string) => [`${v} kg CO₂`, name === "emission" ? "Emitted" : "Saved"]}
                />
                <Area type="monotone" dataKey="emission" stroke="#ef4444" fill="url(#emG)" strokeWidth={2} name="emission" />
                <Area type="monotone" dataKey="saved" stroke="#22c55e" fill="url(#svG)" strokeWidth={2} name="saved" />
              </AreaChart>
            </ResponsiveContainer>
          </Card>

          <Card className="p-5">
            <h3 className="font-display font-semibold mb-4 flex items-center gap-2">
              <Lightbulb className="h-4 w-4 text-yellow-500" />
              Smart Insights
            </h3>
            {insights.length > 0 ? (
              <ul className="space-y-3">
                {insights.map((ins, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-muted-foreground">
                    <ChevronRight className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
                    {ins}
                  </li>
                ))}
              </ul>
            ) : user ? (
              <div className="text-center py-6">
                <Leaf className="h-8 w-8 mx-auto text-muted-foreground opacity-40 mb-2" />
                <p className="text-sm text-muted-foreground">Log activities to see smart insights here.</p>
                <Button asChild size="sm" variant="outline" className="mt-3">
                  <Link to="/carbon">Start Tracking</Link>
                </Button>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Sign in to see your personal insights.</p>
            )}
          </Card>
        </div>

        {/* ── RECENT ACTIVITIES + LEADERBOARD ─────────────────────────────── */}
        <div className="grid lg:grid-cols-2 gap-4">
          {/* Recent Activities */}
          <Card className="p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display font-semibold">Recent Activities</h3>
              <Button asChild variant="ghost" size="sm">
                <Link to="/carbon">View All</Link>
              </Button>
            </div>
            {recentActivities.length > 0 ? (
              <div className="space-y-2">
                {recentActivities.map((a) => (
                  <div
                    key={a.id}
                    className={cn(
                      "flex items-center gap-3 p-3 rounded-xl text-sm",
                      a.isReduction ? "bg-green-500/5 border border-green-500/20" : "bg-muted/50"
                    )}
                  >
                    <div className={cn("w-2 h-2 rounded-full", a.isReduction ? "bg-green-500" : "bg-red-400")} />
                    <span className="flex-1 truncate">{a.label}</span>
                    <span className={cn("font-semibold text-xs", a.isReduction ? "text-green-500" : "text-red-400")}>
                      {a.isReduction ? `-${a.carbonSaved}` : `+${a.carbonEmission}`} kg
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-6 text-muted-foreground">
                <Leaf className="h-8 w-8 mx-auto opacity-30 mb-2" />
                <p className="text-sm">{user ? "No activities yet. Start logging!" : "Sign in to track activities."}</p>
              </div>
            )}
          </Card>

          {/* Leaderboard preview */}
          <LeaderboardPreview
            users={leaderboard.map((p) => ({
              id: p.id,
              username: p.username || "Anonymous",
              avatar_url: p.avatar_url || undefined,
              eco_score: p.eco_score || 0,
              total_carbon_saved: p.total_carbon_saved || 0,
            }))}
          />
        </div>
      </div>
    </MainLayout>
  );
}
