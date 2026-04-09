import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    const { message, conversationHistory } = await req.json();

    if (!message) {
      throw new Error("Message is required");
    }

    const systemPrompt = `You are Vayu Suraksha AI Assistant - an expert on air quality, carbon footprint, and environmental sustainability. You help users:

1. Understand air quality indices (AQI) and what they mean for health
2. Track and reduce their carbon footprint
3. Make eco-friendly lifestyle choices
4. Learn about pollution sources and solutions
5. Get personalized tips for their location

Be friendly, informative, and encouraging. Use simple language and provide actionable advice. When discussing AQI:
- 0-50: Good (Green) - Air quality is satisfactory
- 51-100: Moderate (Yellow) - Acceptable; sensitive groups may be affected
- 101-150: Unhealthy for Sensitive Groups (Orange)
- 151-200: Unhealthy (Red) - Everyone may experience health effects
- 201-300: Very Unhealthy (Purple) - Health warnings
- 300+: Hazardous (Maroon) - Emergency conditions

For carbon footprint, help users understand:
- Transportation: Cars emit ~120g CO2/km, flights ~255g CO2/passenger-km
- Food: Beef ~27kg CO2/kg, chicken ~6.9kg CO2/kg, vegetables ~2kg CO2/kg
- Energy: Coal power ~1kg CO2/kWh, solar ~40g CO2/kWh

Always encourage positive environmental actions!`;

    const messages = [
      { role: "system", content: systemPrompt },
      ...(conversationHistory || []),
      { role: "user", content: message },
    ];

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages,
        max_tokens: 1024,
        temperature: 0.7,
      }),
    });

    if (!response.ok) {
      const errorData = await response.text();
      throw new Error(`AI Gateway error [${response.status}]: ${errorData}`);
    }

    const data = await response.json();
    const aiResponse = data.choices[0]?.message?.content || "I'm sorry, I couldn't process that request.";

    return new Response(
      JSON.stringify({ response: aiResponse }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error: unknown) {
    console.error("Error in ai-chat function:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: errorMessage }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
