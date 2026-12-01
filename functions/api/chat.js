export async function onRequestPost(context) {
  try {
    const { messages } = await context.request.json();

    if (!Array.isArray(messages)) {
      return Response.json({ error: "Mensaje inválido" }, { status: 400 });
    }

    const history = messages.slice(-8)
      .filter(m => ["user", "assistant"].includes(m.role))
      .map(m => ({
        role: m.role,
        content: String(m.content).slice(0, 1500)
      }));

    const last = history.at(-1);
    const question = last?.role === "user" ? last.content.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[¡!¿?.]/g, "").trim() : "";
    const faq = [
      [/^(hola|buenas|buenos dias|buenas tardes|buenas noches)$/, "¡Hola! ¿En qué te puedo ayudar?"],
      [/^(publicar es gratis|es gratis publicar|cobran comision|cuanto cobran de comision)$/, "Publicar y vender en SADOCSTYLE es gratis, sin comisión por venta."],
      [/^(hay pago contraentrega|tienen pago contraentrega|aceptan pago contraentrega)$/, "El pago contraentrega todavía está pendiente de activación."]
    ];
    const match = faq.find(([pattern]) => pattern.test(question));
    if (match) return Response.json({ reply: match[1] });

    const ai = context.env.IA;
    if (!ai || typeof ai.run !== "function") {
      console.error("Workers AI binding IA missing");
      return Response.json({ error: "IA no configurada", code: "AI_BINDING_MISSING" }, { status: 503 });
    }
    const result = await ai.run(
      "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
      {
        messages: [
          {
            role: "system",
            content: "Eres el asistente oficial de SADOCSTYLE. Responde en español natural y amable, normalmente en 2 a 4 frases. Evita saludos repetidos y preguntas de cierre innecesarias. Comprende el contexto, errores de escritura y expresiones colombianas. Ayuda con compras, ventas, publicaciones y reportes. Evita repetir respuestas. No inventes precios, pedidos ni información. No confirmes acciones que no hayas realizado. Datos de SADOCSTYLE: publicar y vender es gratis, sin comisión; envío cotizado aparte; contraentrega pendiente de activación; regalo de caja de 10 velas en primera compra confirmada. Para registrarse, entrar en Cuenta de vendedor. Para reportes, usar Reportar publicación; para atención humana, Enviar a soporte. No tienes acceso a pedidos ni cuentas. No solicites contraseñas ni datos bancarios. Si desconoces un dato, dilo."
          },
          ...history
        ],
        max_tokens: 220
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
