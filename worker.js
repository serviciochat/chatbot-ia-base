export default {
  async fetch(request, env) {
    const corsHeaders = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }

    try {
      const { message, history = [] } = await request.json();

      if (!message || typeof message !== "string" || !message.trim()) {
        return new Response(JSON.stringify({ reply: "Escribe un mensaje válido." }), {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      }

      if (!env.GEMINI_API_KEY) {
        return new Response(JSON.stringify({ reply: "Error: falta configurar GEMINI_API_KEY en Cloudflare." }), {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      }

      const systemText =
        (typeof env.NEGOCIO_INFO === "string" && env.NEGOCIO_INFO.trim()) ||
        "Eres un vendedor de tienda que responde en español de forma breve, directa y sin inventar productos ni precios.";

      const cleanHistory = Array.isArray(history)
        ? history
            .slice(-8)
            .filter(
              (item) =>
                item &&
                (item.role === "user" || item.role === "model") &&
                Array.isArray(item.parts) &&
                item.parts.some((p) => p && typeof p.text === "string" && p.text.trim())
            )
            .map((item) => ({
              role: item.role,
              parts: item.parts
                .filter((p) => p && typeof p.text === "string" && p.text.trim())
                .map((p) => ({ text: p.text.trim() }))
            }))
        : [];

      const contents = [
        ...cleanHistory,
        { role: "user", parts: [{ text: message.trim() }] }
      ];

      const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${env.GEMINI_API_KEY}`;

      const response = await fetch(geminiUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: systemText }]
          },
          contents,
          generationConfig: {
            temperature: 0.2,
            maxOutputTokens: 450
          }
        })
      });

      const data = await response.json();

      if (!response.ok || data.error) {
        const errMsg = data?.error?.message || `Error HTTP ${response.status}`;
        return new Response(JSON.stringify({ reply: `Error Gemini: ${errMsg}` }), {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      }

      const reply =
        data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "Sin respuesta de Gemini.";

      return new Response(JSON.stringify({ reply }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    } catch (err) {
      return new Response(JSON.stringify({ reply: `Error en el servidor: ${err.message}` }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }
  }
};
