import { cn } from "@/lib/utils";
import { Trophy, Medal, Crown } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";

interface LeaderboardUser {
  id: string;
  username: string;
  avatar_url?: string;
  eco_score: number;
  total_carbon_saved: number;
}

interface LeaderboardPreviewProps {
  users: LeaderboardUser[];
  className?: string;
}

export function LeaderboardPreview({ users, className }: LeaderboardPreviewProps) {
  const getRankIcon = (rank: number) => {
    switch (rank) {
      case 0:
        return <Crown className="h-5 w-5 text-yellow-500" />;
      case 1:
        return <Medal className="h-5 w-5 text-gray-400" />;
      case 2:
        return <Medal className="h-5 w-5 text-amber-600" />;
      default:
        return <span className="font-bold text-muted-foreground">#{rank + 1}</span>;
    }
  };

  return (
    <div className={cn("rounded-2xl bg-card shadow-card p-6", className)}>
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-accent/20 flex items-center justify-center">
            <Trophy className="h-5 w-5 text-accent" />
          </div>
          <div>
            <h3 className="font-display font-semibold text-lg">Leaderboard</h3>
            <p className="text-sm text-muted-foreground">Top eco warriors</p>
          </div>
        </div>
        <Button variant="ghost" size="sm" asChild>
          <Link to="/leaderboard">View All</Link>
        </Button>
      </div>

      <div className="space-y-3">
        {users.slice(0, 5).map((user, index) => (
          <div
            key={user.id}
            className={cn(
              "flex items-center gap-4 p-3 rounded-xl transition-colors",
              index === 0 && "bg-yellow-500/10",
              index === 1 && "bg-gray-500/10",
              index === 2 && "bg-amber-500/10"
            )}
          >
            <div className="w-8 flex items-center justify-center">
              {getRankIcon(index)}
            </div>
            <Avatar className="h-10 w-10">
              <AvatarImage src={user.avatar_url} />
              <AvatarFallback className="bg-primary/10 text-primary font-semibold">
                {user.username?.charAt(0).toUpperCase() || "U"}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <p className="font-medium truncate">{user.username || "Anonymous"}</p>
              <p className="text-xs text-muted-foreground">
                {user.total_carbon_saved.toFixed(1)} kg CO₂ saved
              </p>
            </div>
            <div className="text-right">
              <p className="font-display font-bold text-primary">{user.eco_score}</p>
              <p className="text-xs text-muted-foreground">pts</p>
            </div>
          </div>
        ))}

        {users.length === 0 && (
          <div className="text-center py-8 text-muted-foreground">
            <Trophy className="h-12 w-12 mx-auto mb-3 opacity-20" />
            <p>No eco warriors yet</p>
            <p className="text-sm">Start tracking to join the leaderboard!</p>
          </div>
        )}
      </div>
    </div>
  );
}
