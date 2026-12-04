export default {
  async fetch(request, env) {
    const corsHeaders = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    };

    const baseReply =
      "Comuníquese al WhatsApp para más información con respecto de tu consulta.";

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

      if (!env.GEMINI_API_KEY || !String(env.GEMINI_API_KEY).trim()) {
        return new Response(JSON.stringify({ reply: `${baseReply} [M1]` }), {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      }

      const systemText =
        (typeof env.NEGOCIO_INFO === "string" && env.NEGOCIO_INFO.trim()) ||
        "Eres el vendedor de Catashop, una tienda online sin tienda física. Responde en español, breve, directo y sin inventar productos ni precios.";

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

      const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${String(env.GEMINI_API_KEY).trim()}`;

      const payload = JSON.stringify({
        systemInstruction: {
          parts: [{ text: systemText }]
        },
        contents,
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: 450
        }
      });

      let reply = "";

      for (let attempt = 0; attempt < 2; attempt++) {
        const response = await fetch(geminiUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: payload
        });

        const data = await response.json();

        if (response.ok && !data.error) {
          const text = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
          if (text) {
            reply = text;
            break;
          }
        }

        if (attempt === 0) {
          await new Promise((resolve) => setTimeout(resolve, 400));
        }
      }

      return new Response(
        JSON.stringify({ reply: reply || `${baseReply} [M2]` }),
        {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        }
      );
    } catch (err) {
      return new Response(JSON.stringify({ reply: `${baseReply} [M3]` }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }
  }
};
