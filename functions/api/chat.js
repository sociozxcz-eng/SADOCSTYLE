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

    const result = await context.env.IA.run(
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

    return Response.json({
      reply: result.response
    });

  } catch {
    return Response.json({
      error: "El asistente no está disponible temporalmente."
    }, { status: 503 });
  }
}
