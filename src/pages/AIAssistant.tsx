import { useState, useRef, useEffect, useCallback } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
import { useAuth } from "@/hooks/useAuth";
import { getCarbonActivities, getProfileByUserId } from "@/integrations/firebase/firestore";
import type { StoredActivity } from "@/integrations/firebase/firestore";
import { getGeminiResponse } from "@/lib/ecoAI";
import type { AssistantContext } from "@/lib/ecoAI";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import {
  Send, Loader2, Bot, User, Sparkles,
  Leaf, Wind, HelpCircle, MapPin, TrendingDown,
  Zap, Bike, Utensils, Target, RefreshCw, KeyRound,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import ReactMarkdown from "react-markdown";
import { Link } from "react-router-dom";

// ─────────────────────────────────────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────────────────────────────────────

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
}

// ─────────────────────────────────────────────────────────────────────────────
// QUICK PROMPTS
// ─────────────────────────────────────────────────────────────────────────────

const QUICK_PROMPTS = [
  { icon: Bike,        text: "Is cycling safe today based on AQI?",     color: "text-blue-500" },
  { icon: TrendingDown,text: "Analyze my carbon footprint data",        color: "text-green-500" },
  { icon: Target,      text: "Am I within my weekly carbon budget?",    color: "text-purple-500" },
  { icon: Utensils,    text: "Can you give me a low-carbon food menu?", color: "text-orange-500" },
  { icon: Zap,         text: "How can I save energy at home?",          color: "text-yellow-500" },
  { icon: MapPin,      text: "How is the air quality outside right now?",color: "text-cyan-500" },
  { icon: Leaf,        text: "Suggest a low-carbon routine for me",     color: "text-emerald-500" },
  { icon: HelpCircle,  text: "What are all the things you can do?",     color: "text-pink-500" },
];

// ─────────────────────────────────────────────────────────────────────────────
// CONTEXT STATUS BADGE
// ─────────────────────────────────────────────────────────────────────────────

function ContextBadges({ ctx }: { ctx: AssistantContext }) {
  return (
    <div className="flex flex-wrap gap-2 mb-4">
      {ctx.aqi.aqi !== null ? (
        <Badge variant="outline" className="text-xs gap-1 border-blue-500/30 text-blue-600 dark:text-blue-400">
          <Wind className="h-3 w-3" />
          AQI {ctx.aqi.aqi} — {ctx.aqi.locationName ?? "your area"}
        </Badge>
      ) : (
        <Badge variant="outline" className="text-xs gap-1 text-muted-foreground delay-75 transition-all">
          <MapPin className="h-3 w-3" />
          <Link to="/monitor" className="hover:underline text-cyan-500">Visit Monitor to Load AQI →</Link>
        </Badge>
      )}

      {ctx.user.isLoggedIn ? (
        <Badge variant="outline" className="text-xs gap-1 border-green-500/30 text-green-600 dark:text-green-400">
          <Leaf className="h-3 w-3" />
          {ctx.user.activities.length} activities tracked
        </Badge>
      ) : (
        <Badge variant="outline" className="text-xs gap-1 text-muted-foreground">
          <User className="h-3 w-3" />
          <Link to="/auth" className="hover:underline">Sign in for personalised answers →</Link>
        </Badge>
      )}
      
      <Badge variant="outline" className="text-xs gap-1 border-purple-500/30 text-purple-600 dark:text-purple-400 font-semibold bg-purple-500/10">
        <Sparkles className="h-3 w-3" />
        Gemini AI Powered
      </Badge>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// MAIN PAGE
// ─────────────────────────────────────────────────────────────────────────────

export default function AIAssistant() {
  const { user } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [contextLoading, setContextLoading] = useState(true);
  const [activities, setActivities] = useState<StoredActivity[]>([]);
  const [username, setUsername] = useState<string | null>(null);
  const [weeklyBudget, setWeeklyBudget] = useState(20);

  // API Key handling (Check .env first, then localStorage)
  const envKey = import.meta.env.VITE_GEMINI_API_KEY;
  const [apiKey, setApiKey] = useState(envKey || localStorage.getItem("vayu_gemini_key") || "");
  const [isKeyDialogOpen, setIsKeyDialogOpen] = useState(!envKey && !localStorage.getItem("vayu_gemini_key"));

  const saveApiKey = (key: string) => {
    localStorage.setItem("vayu_gemini_key", key);
    setApiKey(key);
    setIsKeyDialogOpen(false);
    toast.success("Gemini API Key saved!");
  };

  const removeApiKey = () => {
    localStorage.removeItem("vayu_gemini_key");
    setApiKey("");
    setIsKeyDialogOpen(true);
  };

  // AQI from sessionStorage (set by RealtimeMonitor page)
  const [aqiCtx, setAqiCtx] = useState<AssistantContext["aqi"]>({
    aqi: null,
    locationName: null,
    pm25: null,
    pm10: null,
    no2: null,
    o3: null,
  });

  const scrollEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // ── Load user context ─────────────────────────────────────────────────────
  useEffect(() => {
    loadContext();
  }, [user]);

  const loadContext = useCallback(async () => {
    setContextLoading(true);
    try {
      // Load user data
      if (user) {
        const [acts, profile] = await Promise.all([
          getCarbonActivities(user.id),
          getProfileByUserId(user.id),
        ]);
        setActivities(acts);
        setUsername(profile?.username ?? null);
        setWeeklyBudget(profile?.weekly_budget ?? 20);
      }

      // Try to load AQI from localStorage (set when user visits RealtimeMonitor)
      const storedAQI = localStorage.getItem("vayu_aqi_context");
      if (storedAQI) {
        try {
          setAqiCtx(JSON.parse(storedAQI));
        } catch {
          // ignore corrupt storage
        }
      }
    } catch (err) {
      console.error("Failed to load AI context:", err);
    } finally {
      setContextLoading(false);
    }
  }, [user]);

  // ── Auto-scroll ───────────────────────────────────────────────────────────
  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  // ── Build assistant context object ───────────────────────────────────────
  const buildContext = (): AssistantContext => ({
    aqi: aqiCtx,
    user: {
      isLoggedIn: !!user,
      username,
      activities,
      weeklyBudget,
    },
  });

  // ── Send message ─────────────────────────────────────────────────────────
  const sendMessage = async (text?: string) => {
    const msg = (text ?? input).trim();
    if (!msg || loading) return;

    if (!apiKey) {
      toast.error("Please provide a Gemini API Key to use the Smart Assistant.");
      setIsKeyDialogOpen(true);
      return;
    }

    const userMsg: Message = {
      id: `u-${Date.now()}`,
      role: "user",
      content: msg,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const ctx = buildContext();
      
      const response = await getGeminiResponse(
        msg, 
        messages, 
        ctx,
        apiKey
      );

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: response,
          timestamp: new Date(),
        },
      ]);
    } catch (err: any) {
      console.error("AI error:", err);
      
      if (err.message === "INVALID_KEY") {
        toast.error("Your Gemini API Key is invalid or has expired.");
        removeApiKey();
      } else {
        toast.error("Vayu Assistant is having trouble connecting to Google.");
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            role: "assistant",
            content: "I'm sorry, I'm experiencing a connection issue with my brain (Gemini API). Please check your internet or API key and try again!",
            timestamp: new Date(),
          },
        ]);
      }
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const clearChat = () => setMessages([]);

  const ctx = buildContext();

  // ── RENDER ────────────────────────────────────────────────────────────────
  return (
    <MainLayout>
      <div className="h-[calc(100vh-8rem)] flex flex-col animate-fade-in relative">

        {/* API KEY OVERLAY (IF NOT SET) */}
        {isKeyDialogOpen && (
          <div className="absolute inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm">
            <Card className="p-6 max-w-md w-full shadow-2xl animate-scale-in border-primary/20">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                  <KeyRound className="h-5 w-5" />
                </div>
                <h3 className="font-display font-semibold text-xl">Gemini API Key Required</h3>
              </div>
              <p className="text-sm text-muted-foreground mb-4">
                Vayu's AI requires a Google Gemini API Key to function properly. It uses this to process your live AQI and carbon data intelligently.
              </p>
              <div className="space-y-4">
                <Input 
                  placeholder="AIzaSy..." 
                  type="password"
                  id="gemini-key-input"
                  onKeyDown={(e) => {
                    if (e.key === "Enter") saveApiKey((e.target as HTMLInputElement).value)
                  }}
                />
                <div className="flex gap-2">
                  <Button 
                    className="flex-1 bg-gradient-primary"
                    onClick={() => {
                      const el = document.getElementById("gemini-key-input") as HTMLInputElement;
                      if (el.value) saveApiKey(el.value);
                    }}
                  >
                    Save Key
                  </Button>
                  {apiKey && (
                    <Button variant="outline" onClick={() => setIsKeyDialogOpen(false)}>
                      Cancel
                    </Button>
                  )}
                </div>
                <p className="text-xs text-center text-muted-foreground">
                  Get a free key from <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noreferrer" className="text-primary hover:underline">Google AI Studio</a>.
                </p>
              </div>
            </Card>
          </div>
        )}

        {/* ── HEADER ──────────────────────────────────────────────────────── */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-gradient-primary flex items-center justify-center shadow-glow relative">
              <Bot className="h-6 w-6 text-white" />
              <span className="absolute -top-1 -right-1 w-3 h-3 bg-green-500 rounded-full border-2 border-background" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-bold">Vayu AI Assistant</h1>
              <p className="text-muted-foreground text-sm">
                Powered by Gemini — trained on your data
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!envKey && apiKey && (
              <Button variant="ghost" size="sm" onClick={removeApiKey} className="text-muted-foreground text-xs" title="Remove local API Key">
                <KeyRound className="h-4 w-4 mr-1 text-orange-400" />
                Key Set
              </Button>
            )}
            {messages.length > 0 && (
              <Button variant="ghost" size="sm" onClick={clearChat} className="text-muted-foreground">
                <RefreshCw className="h-4 w-4 mr-1" />
                Clear
              </Button>
            )}
          </div>
        </div>

        {/* ── CONTEXT BADGES ───────────────────────────────────────────────── */}
        <ContextBadges ctx={ctx} />

        {/* ── CHAT AREA ────────────────────────────────────────────────────── */}
        <Card className="flex-1 flex flex-col overflow-hidden">
          <ScrollArea className="flex-1 p-4">
            {/* Empty state */}
            {messages.length === 0 && (
              <div className="flex flex-col items-center justify-center min-h-[300px] text-center px-4 py-8">
                <div className="w-20 h-20 rounded-2xl bg-gradient-primary flex items-center justify-center mb-5 animate-float shadow-glow">
                  <Sparkles className="h-10 w-10 text-white" />
                </div>
                <h2 className="font-display text-xl font-bold mb-2">
                  Hi! I'm Vayu 🌿
                </h2>
                <p className="text-muted-foreground text-sm max-w-sm mb-6">
                  I'm your **Generative AI** Eco-Assistant! I have full access to your Carbon Tracker logs and local AQI. Ask me anything!
                </p>

                {/* Quick prompt grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 w-full max-w-3xl">
                  {QUICK_PROMPTS.map((prompt, i) => (
                    <button
                      key={i}
                      onClick={() => sendMessage(prompt.text)}
                      disabled={loading}
                      className="flex items-center gap-3 p-3 rounded-xl bg-muted/50 hover:bg-muted border border-transparent hover:border-primary/20 transition-all text-left text-sm group"
                    >
                      <prompt.icon className={cn("h-4 w-4 flex-shrink-0", prompt.color)} />
                      <span className="flex-1 font-medium">{prompt.text}</span>
                      <Send className="h-3 w-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Messages */}
            {messages.length > 0 && (
              <div className="space-y-4 pb-2">
                {messages.map((message) => (
                  <div
                    key={message.id}
                    className={cn(
                      "flex gap-3",
                      message.role === "user" && "flex-row-reverse"
                    )}
                  >
                    {/* Avatar */}
                    <div className={cn(
                      "w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 mt-1",
                      message.role === "user"
                        ? "bg-primary text-primary-foreground"
                        : "bg-gradient-primary text-white shadow-glow"
                    )}>
                      {message.role === "user"
                        ? <User className="h-4 w-4" />
                        : <Bot className="h-4 w-4" />}
                    </div>

                    {/* Bubble */}
                    <div className={cn(
                      "rounded-2xl px-5 py-4 max-w-[85%]",
                      message.role === "user"
                        ? "bg-primary text-primary-foreground rounded-tr-sm"
                        : "bg-muted rounded-tl-sm border shadow-sm"
                    )}>
                      {message.role === "assistant" ? (
                        <div className="prose prose-sm max-w-none dark:prose-invert prose-headings:font-display prose-headings:text-foreground prose-p:text-foreground/90 prose-li:text-foreground/90 prose-strong:text-foreground prose-table:text-foreground/90">
                          <ReactMarkdown>{message.content}</ReactMarkdown>
                        </div>
                      ) : (
                        <p className="text-sm">{message.content}</p>
                      )}

                      <p className={cn(
                        "text-[10px] mt-2 opacity-50",
                        message.role === "user" ? "text-right" : ""
                      )}>
                        {message.timestamp.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                      </p>
                    </div>
                  </div>
                ))}

                {/* Thinking indicator */}
                {loading && (
                  <div className="flex gap-3">
                    <div className="w-8 h-8 rounded-lg bg-gradient-primary flex items-center justify-center mt-1 shadow-glow text-white">
                      <Sparkles className="h-4 w-4 animate-pulse" />
                    </div>
                    <div className="rounded-2xl rounded-tl-sm bg-muted px-4 py-4 border shadow-sm">
                      <div className="flex gap-1 items-center">
                        <span className="w-2 h-2 bg-primary/60 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                        <span className="w-2 h-2 bg-primary/60 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                        <span className="w-2 h-2 bg-primary/60 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
                        <span className="text-xs font-medium text-muted-foreground ml-2">Gemini is analyzing...</span>
                      </div>
                    </div>
                  </div>
                )}

                <div ref={scrollEndRef} />
              </div>
            )}
          </ScrollArea>

          {/* ── INPUT BAR ─────────────────────────────────────────────────── */}
          <div className="p-4 border-t bg-card/50">
            {/* Suggested follow-ups after first message */}
            {messages.length > 0 && !loading && (
              <div className="flex flex-wrap gap-2 mb-3">
                {[
                  "Explain my carbon data deeply",
                  "What should I do today to help the planet?",
                  "Give me a detailed green action plan",
                ].map((s) => (
                  <button
                    key={s}
                    onClick={() => sendMessage(s)}
                    className="text-[11px] px-3 py-1.5 bg-muted hover:bg-primary/10 hover:text-primary rounded-full border border-border transition-colors font-medium"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}

            <div className="flex gap-3">
              <Input
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask Gemini anything..."
                disabled={loading || !apiKey}
                className="flex-1 bg-background"
              />
              <Button
                onClick={() => sendMessage()}
                disabled={!input.trim() || loading || !apiKey}
                className="bg-gradient-primary px-5 shadow-glow"
              >
                {loading
                  ? <Loader2 className="h-4 w-4 animate-spin" />
                  : <Send className="h-4 w-4" />}
              </Button>
            </div>
            <p className="text-[10px] text-muted-foreground text-center mt-3 font-medium uppercase tracking-wider">
              Powered by Google Gemini ✨
            </p>
          </div>
        </Card>
      </div>
    </MainLayout>
  );
}
