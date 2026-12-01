export async function onRequestPost(context) {
  try {
    const { messages } = await context.request.json();

    if (!Array.isArray(messages)) {
      return Response.json({ error: "Mensaje inválido" }, { status: 400 });
    }

    const history = messages.slice(-12)
      .filter(m => ["user", "assistant"].includes(m.role))
      .map(m => ({
        role: m.role,
        content: String(m.content).slice(0, 2000)
      }));

    const ai = context.env.IA;
    if (!ai || typeof ai.run !== "function") {
      console.error("Workers AI binding IA missing");
      return Response.json({ error: "IA no configurada", code: "AI_BINDING_MISSING" }, { status: 503 });
    }
    const result = await ai.run(
      "@cf/meta/llama-3.1-8b-instruct",
      {
        messages: [
          {
            role: "system",
            content: "Eres el asistente oficial de SADOCSTYLE. Responde en español de forma natural, inteligente y amable. Comprende el contexto, errores de escritura y expresiones colombianas. Ayuda con compras, ventas, publicaciones y reportes. Evita repetir respuestas. No inventes precios, pedidos ni información. No confirmes acciones que no hayas realizado."
          },
          ...history
        ],
        max_tokens: 350
      }
    );

    if (typeof result?.response !== "string" || !result.response.trim()) {
      console.error("Workers AI returned no text");
      return Response.json({ error: "Respuesta vacía", code: "AI_EMPTY_RESPONSE" }, { status: 502 });
    }
    return Response.json({ reply: result.response });

  } catch (error) {
    console.error("Workers AI chat failed:", error?.message || String(error));
    return Response.json({
      error: "El asistente no está disponible temporalmente.", code: "AI_REQUEST_FAILED"
    }, { status: 503 });
  }
}
