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

      if (!message || typeof message !== "string") {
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

      const systemText = env.NEGOCIO_INFO || "Eres un asistente virtual amable que responde en español.";

      const contents = [
        ...history.slice(-8),
        { role: "user", parts: [{ text: message }] }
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
            temperature: 0.4,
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

      const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text || "Sin respuesta de Gemini.";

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
