/**
 * Vayu Suraksha — Eco AI Brain (Powered by Google Gemini)
 *
 * This connects to the Gemini API to provide intelligent, infinite-knowledge
 * answers about sustainability, using the user's REAL activity data and AQI.
 */

import { GoogleGenerativeAI } from "@google/generative-ai";
import type { StoredActivity } from "@/integrations/firebase/firestore";
import {
  computeCarbonSummary,
  computeBudgetStatus,
} from "@/lib/carbonEngine";

// ─────────────────────────────────────────────────────────────────────────────
// CONTEXT TYPES
// ─────────────────────────────────────────────────────────────────────────────

export interface AQIContext {
  aqi: number | null;
  locationName: string | null;
  pm25: number | null;
  pm10: number | null;
  no2: number | null;
  o3: number | null;
}

export interface UserContext {
  isLoggedIn: boolean;
  username: string | null;
  activities: StoredActivity[];
  weeklyBudget: number;
}

export interface AssistantContext {
  aqi: AQIContext;
  user: UserContext;
}

// ─────────────────────────────────────────────────────────────────────────────
// PROJECT KNOWLEDGE BASE (Training Data)
// ─────────────────────────────────────────────────────────────────────────────

const PROJECT_KNOWLEDGE = `
VAYU SURAKSHA APP FEATURES:
1. Dashboard: Real-time carbon summary, weekly budget progress, and smart insights.
2. Carbon Tracker: Log Transport, Energy, Food, Shopping, and Travel. Users can log "Green Swaps" to save carbon.
3. Realtime Monitor: Live AQI and pollutant data powered by Open-Meteo.
4. Leaderboard: Ranks users by "Eco Score" (based on carbon saved + streaks).
5. AI Assistant: Context-aware eco-intelligence (Powered by Gemini).
6. Profile: Badges (Public Transport Champion, Carbon Saver, etc.) and personal settings.

EMISSION FACTORS:
- Grid Electricity: 0.82 kg CO2 per kWh.
- Transport (kg/km): Car: 0.192, Auto: 0.131, Bike: 0.103, Bus: 0.089, Metro: 0.041, Flight: 0.255.
- Food: Vegan (0.7), Vegetarian (1.1), Chicken (2.5), Beef (5.0).
`;

// ─────────────────────────────────────────────────────────────────────────────
// GEMINI INTEGRATION
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Builds a dynamic training prompt based on the user's real data.
 */
function buildTrainingInstruction(ctx: AssistantContext): string {
  let prompt = `You are "Vayu", the official AI Eco-Intelligence Assistant for the Vayu Suraksha platform.
Help users understand Air Quality (AQI), reduce carbon footprint, and live sustainably.

PROJECT KNOWLEDGE:
${PROJECT_KNOWLEDGE}

### USER CONTEXT:
`;

  if (ctx.user.isLoggedIn) {
    prompt += `- User: ${ctx.user.username || "Sustainability Warrior"}\n`;
    const summary = computeCarbonSummary(ctx.user.activities);
    const budget = computeBudgetStatus(ctx.user.activities, ctx.user.weeklyBudget);
    
    prompt += `- Carbon: Total Logged ${summary.totalEmissions}kg, Saved ${summary.totalSaved}kg. Top: ${summary.biggestEmissionCategory || "None"}\n`;
    prompt += `- Budget: ${budget.used}/${budget.weeklyBudget}kg (${budget.status})\n`;
  }

  if (ctx.aqi.aqi !== null) {
    prompt += `- Live AQI in ${ctx.aqi.locationName || "Area"}: ${ctx.aqi.aqi}. Guidance: ${
      ctx.aqi.aqi <= 50 ? "Excellent" : ctx.aqi.aqi <= 100 ? "Good" : ctx.aqi.aqi <= 150 ? "Caution" : "Unhealthy"
    }\n`;
  }

  prompt += `\nRULES: Answer in Markdown. Be warm and encouraging. Use emojis. If the user asks general questions about the project or how to log data, use the Project Knowledge.`;

  return prompt;
}

/**
 * Gets a response from the Gemini API.
 */
export async function getGeminiResponse(
  message: string,
  history: { role: "user" | "assistant"; content: string }[],
  ctx: AssistantContext,
  apiKey: string
): Promise<string> {
  try {
    const genAI = new GoogleGenerativeAI(apiKey);

    // Try a list of candidate models — some API keys / versions expose different model names.
    const candidateModels = [
      "google/gemini-3-flash-preview",
      "gemini-pro",
      "chat-bison",
    ];

    const trainingData = buildTrainingInstruction(ctx);

    // Build history: We inject the training data into the FIRST message to "prime" the model.
    const geminiHistory = [
      {
        role: "user",
        parts: [{ text: `INSTRUCTIONS: ${trainingData}\n\nUnderstood. Please wait for my first query.` }],
      },
      {
        role: "model",
        parts: [{ text: "I am Vayu, your Vayu Suraksha assistant. I have processed your app data and sustainability goals. How can I help you today? 🌿" }],
      },
      ...history.map((msg) => ({
        role: msg.role === "assistant" ? "model" : "user",
        parts: [{ text: msg.content }],
      })),
    ];

    // Attempt each candidate model until one succeeds.
    let lastError: any = null;
    for (const candidate of candidateModels) {
      try {
        const model = genAI.getGenerativeModel({ model: candidate });
        const chat = model.startChat({ history: geminiHistory });
        const result = await chat.sendMessage(message);
        return result.response.text();
      } catch (err: any) {
        lastError = err;
        // If the error indicates the model isn't available for the current API/version,
        // try the next candidate. Otherwise rethrow.
        const msg = String(err?.message || err);
        if (msg.includes("not found for API version") || msg.includes("is not found") || msg.includes("unsupported")) {
          // try next candidate
          console.warn(`Model \"${candidate}\" not available, trying next candidate.`);
          continue;
        }
        // Non-retryable error — rethrow
        throw err;
      }
    }

    // If we exhausted candidates, throw the last error (or generic)
    throw lastError || new Error("No compatible Gemini model available for this API key/version.");
  } catch (error: any) {
    console.error("Gemini API Error:", error);
    if (error.message?.includes("API_KEY_INVALID")) throw new Error("INVALID_KEY");
    throw new Error("Failed to get response from Gemini.");
  }
}
