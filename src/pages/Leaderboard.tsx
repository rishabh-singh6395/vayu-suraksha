import { useState, useEffect } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
import { getLeaderboard } from "@/integrations/firebase/firestore";
import type { ProfileData } from "@/integrations/firebase/firestore";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Trophy, Medal, Crown, Leaf, Target, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";

interface LeaderboardUser {
  id: string;
  username: string | null;
  full_name: string | null;
  avatar_url: string | null;
  eco_score: number | null;
  total_carbon_saved: number | null;
  streak_days: number | null;
}

export default function Leaderboard() {
  const [users, setUsers] = useState<LeaderboardUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [sortBy, setSortBy] = useState<"eco_score" | "total_carbon_saved" | "streak_days">("eco_score");

  useEffect(() => {
    fetchLeaderboard();
  }, [sortBy]);

  const fetchLeaderboard = async () => {
    try {
      const data = await getLeaderboard(sortBy, 50);
      setUsers(
        data.map((p) => ({
          id: p.id || "",
          username: p.username,
          full_name: p.full_name,
          avatar_url: p.avatar_url,
          eco_score: p.eco_score,
          total_carbon_saved: p.total_carbon_saved,
          streak_days: p.streak_days,
        }))
      );
    } catch (error) {
      console.error("Error fetching leaderboard:", error);
    } finally {
      setLoading(false);
    }
  };

  const getRankIcon = (rank: number) => {
    switch (rank) {
      case 0:
        return <Crown className="h-6 w-6 text-yellow-500" />;
      case 1:
        return <Medal className="h-6 w-6 text-gray-400" />;
      case 2:
        return <Medal className="h-6 w-6 text-amber-600" />;
      default:
        return (
          <span className="w-6 h-6 rounded-full bg-muted flex items-center justify-center text-sm font-bold">
            {rank + 1}
          </span>
        );
    }
  };

  const getRankStyle = (rank: number) => {
    switch (rank) {
      case 0:
        return "bg-gradient-to-r from-yellow-500/20 to-amber-500/20 border-yellow-500/30";
      case 1:
        return "bg-gradient-to-r from-gray-500/20 to-slate-500/20 border-gray-500/30";
      case 2:
        return "bg-gradient-to-r from-amber-600/20 to-orange-600/20 border-amber-600/30";
      default:
        return "";
    }
  };

  const getStatIcon = () => {
    switch (sortBy) {
      case "eco_score":
        return Target;
      case "total_carbon_saved":
        return Leaf;
      case "streak_days":
        return TrendingUp;
    }
  };

  const getStatValue = (user: LeaderboardUser) => {
    switch (sortBy) {
      case "eco_score":
        return `${user.eco_score || 0} pts`;
      case "total_carbon_saved":
        return `${(user.total_carbon_saved || 0).toFixed(1)} kg`;
      case "streak_days":
        return `${user.streak_days || 0} days`;
    }
  };

  const StatIcon = getStatIcon();

  return (
    <MainLayout>
      <div className="space-y-6 animate-fade-in">
        {/* Header */}
        <div className="text-center max-w-2xl mx-auto">
          <div className="w-16 h-16 rounded-2xl bg-gradient-primary flex items-center justify-center mx-auto mb-4 shadow-glow">
            <Trophy className="h-8 w-8 text-white" />
          </div>
          <h1 className="font-display text-3xl font-bold">Leaderboard</h1>
          <p className="text-muted-foreground mt-2">
            Compete with eco-warriors worldwide and climb the ranks
          </p>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="eco_score" className="w-full" onValueChange={(v) => setSortBy(v as typeof sortBy)}>
          <TabsList className="grid w-full max-w-md mx-auto grid-cols-3">
            <TabsTrigger value="eco_score" className="flex items-center gap-2">
              <Target className="h-4 w-4" />
              <span className="hidden sm:inline">Eco Score</span>
            </TabsTrigger>
            <TabsTrigger value="total_carbon_saved" className="flex items-center gap-2">
              <Leaf className="h-4 w-4" />
              <span className="hidden sm:inline">Carbon Saved</span>
            </TabsTrigger>
            <TabsTrigger value="streak_days" className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4" />
              <span className="hidden sm:inline">Streak</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value={sortBy} className="mt-6">
            {/* Top 3 Podium */}
            {users.length >= 3 && (
              <div className="flex justify-center items-end gap-4 mb-8">
                {/* Second Place */}
                <div className="text-center animate-fade-in animation-delay-100">
                  <Avatar className="h-16 w-16 mx-auto mb-2 ring-4 ring-gray-400/30">
                    <AvatarImage src={users[1]?.avatar_url || undefined} />
                    <AvatarFallback className="bg-gray-500/20 text-gray-600 font-bold text-xl">
                      {users[1]?.username?.charAt(0).toUpperCase() || "2"}
                    </AvatarFallback>
                  </Avatar>
                  <Medal className="h-6 w-6 mx-auto text-gray-400 mb-1" />
                  <p className="font-medium text-sm truncate max-w-[100px]">
                    {users[1]?.username || "Anonymous"}
                  </p>
                  <p className="text-xs text-muted-foreground">{getStatValue(users[1])}</p>
                </div>

                {/* First Place */}
                <div className="text-center -mt-8 animate-fade-in">
                  <div className="relative">
                    <Avatar className="h-20 w-20 mx-auto mb-2 ring-4 ring-yellow-500/50 shadow-lg">
                      <AvatarImage src={users[0]?.avatar_url || undefined} />
                      <AvatarFallback className="bg-yellow-500/20 text-yellow-700 font-bold text-2xl">
                        {users[0]?.username?.charAt(0).toUpperCase() || "1"}
                      </AvatarFallback>
                    </Avatar>
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                      <Crown className="h-8 w-8 text-yellow-500" />
                    </div>
                  </div>
                  <p className="font-bold truncate max-w-[120px]">
                    {users[0]?.username || "Anonymous"}
                  </p>
                  <p className="text-sm text-primary font-medium">{getStatValue(users[0])}</p>
                </div>

                {/* Third Place */}
                <div className="text-center animate-fade-in animation-delay-200">
                  <Avatar className="h-16 w-16 mx-auto mb-2 ring-4 ring-amber-600/30">
                    <AvatarImage src={users[2]?.avatar_url || undefined} />
                    <AvatarFallback className="bg-amber-600/20 text-amber-700 font-bold text-xl">
                      {users[2]?.username?.charAt(0).toUpperCase() || "3"}
                    </AvatarFallback>
                  </Avatar>
                  <Medal className="h-6 w-6 mx-auto text-amber-600 mb-1" />
                  <p className="font-medium text-sm truncate max-w-[100px]">
                    {users[2]?.username || "Anonymous"}
                  </p>
                  <p className="text-xs text-muted-foreground">{getStatValue(users[2])}</p>
                </div>
              </div>
            )}

            {/* Full Leaderboard */}
            <div className="max-w-2xl mx-auto space-y-3">
              {users.map((user, index) => (
                <Card
                  key={user.id}
                  className={cn(
                    "p-4 flex items-center gap-4 transition-all hover:shadow-md",
                    getRankStyle(index),
                    "animate-fade-in"
                  )}
                  style={{ animationDelay: `${index * 50}ms` }}
                >
                  <div className="w-8 flex justify-center">
                    {getRankIcon(index)}
                  </div>

                  <Avatar className="h-12 w-12">
                    <AvatarImage src={user.avatar_url || undefined} />
                    <AvatarFallback className="bg-primary/10 text-primary font-semibold">
                      {user.username?.charAt(0).toUpperCase() || "U"}
                    </AvatarFallback>
                  </Avatar>

                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">
                      {user.username || user.full_name || "Anonymous"}
                    </p>
                    <div className="flex items-center gap-4 text-sm text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Target className="h-3 w-3" />
                        {user.eco_score || 0} pts
                      </span>
                      <span className="flex items-center gap-1">
                        <Leaf className="h-3 w-3" />
                        {(user.total_carbon_saved || 0).toFixed(1)} kg
                      </span>
                      {(user.streak_days || 0) > 0 && (
                        <span className="flex items-center gap-1">
                          🔥 {user.streak_days} days
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="flex items-center gap-2 text-primary">
                      <StatIcon className="h-4 w-4" />
                      <span className="font-display font-bold text-lg">
                        {getStatValue(user)}
                      </span>
                    </div>
                  </div>
                </Card>
              ))}

              {users.length === 0 && !loading && (
                <Card className="p-12 text-center">
                  <Trophy className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">No eco warriors yet</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    Be the first to join the leaderboard!
                  </p>
                </Card>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </MainLayout>
  );
}
