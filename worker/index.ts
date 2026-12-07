interface Env {
  ASSETS: {
    fetch(request: Request): Promise<Response>;
  };
  GROQ_API_KEY?: string;
}

interface CategoryInput {
  id: string | number;
  codigo?: string | null;
  nombre: string;
  tipo: string;
}

interface ClassifyReceiptRequest {
  imageBase64: string;
  categories: CategoryInput[];
  clientName?: string;
}

const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_VISION_MODEL = 'meta-llama/llama-4-scout-17b-16e-instruct';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store'
    }
  });
}

async function handleClassifyReceipt(request: Request, env: Env): Promise<Response> {
  if (!env.GROQ_API_KEY) {
    console.error(JSON.stringify({ event: 'missing_groq_api_key' }));
    return jsonResponse(
      { ok: false, error: 'GROQ_API_KEY no está configurada en el servidor.' },
      500
    );
  }

  let payload: ClassifyReceiptRequest;
  try {
    payload = (await request.json()) as ClassifyReceiptRequest;
  } catch {
    return jsonResponse({ ok: false, error: 'Cuerpo JSON inválido.' }, 400);
  }

  if (!payload.imageBase64 || typeof payload.imageBase64 !== 'string') {
    return jsonResponse({ ok: false, error: 'Se requiere imageBase64.' }, 400);
  }

  if (!payload.imageBase64.startsWith('data:image/')) {
    return jsonResponse(
      { ok: false, error: 'Formato de imagen inválido. Debe ser un Data URL de imagen.' },
      400
    );
  }

  const usableCategories = Array.isArray(payload.categories)
    ? payload.categories.filter((c) => c && c.tipo !== 'Grupo')
    : [];

  if (usableCategories.length === 0) {
    return jsonResponse(
      { ok: false, error: 'El cliente no tiene categorías contables disponibles.' },
      400
    );
  }

  const categoriesText = usableCategories
    .map(
      (c) =>
        `- id: "${String(c.id)}" | codigo: "${c.codigo ?? ''}" | nombre: "${c.nombre}" | tipo: "${c.tipo}"`
    )
    .join('\n');

  const systemPrompt = `Eres un agente contable experto en clasificación de facturas, recibos, tickets y comprobantes fiscales.
Analiza la imagen proporcionada y determina exactamente a qué categoría del catálogo del cliente corresponde el movimiento.

Reglas estrictas:
1. Debes elegir UNA categoría de la lista proporcionada usando exactamente su "id" como "categoryId". Si ninguna encaja razonablemente, devuelve categoryId: null.
2. Extrae el monto total pagado (número decimal sin símbolos de moneda, ej. 125.50). Si no es legible, devuelve 0.
3. Redacta una descripción contable breve y clara en español (ej. "Compra de insumos - Supermercado Rey" o "Pago servicio eléctrico - Naturgy").
4. Responde ÚNICAMENTE con un objeto JSON válido con esta estructura exacta:
{
  "categoryId": "string o null",
  "categoryName": "string o null",
  "categoryTipo": "string o null",
  "description": "string",
  "amount": number,
  "currency": "string",
  "date": "YYYY-MM-DD o null",
  "vendor": "string o null",
  "confidence": "alta" | "media" | "baja",
  "reasoning": "explicación breve en español de 1 oración"
}`;

  const userPrompt = `Cliente: ${payload.clientName || 'No especificado'}

Catálogo de categorías disponibles:
${categoriesText}

Analiza la imagen de la factura/comprobante y clasifícala en formato JSON.`;

  try {
    const groqRes = await fetch(GROQ_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.GROQ_API_KEY}`
      },
      body: JSON.stringify({
        model: GROQ_VISION_MODEL,
        temperature: 0.1,
        max_completion_tokens: 600,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          {
            role: 'user',
            content: [
              { type: 'text', text: userPrompt },
              {
                type: 'image_url',
                image_url: { url: payload.imageBase64 }
              }
            ]
          }
        ]
      })
    });

    if (!groqRes.ok) {
      const errorText = await groqRes.text();
      console.error(
        JSON.stringify({
          event: 'groq_api_error',
          status: groqRes.status,
          detail: errorText.slice(0, 500)
        })
      );
      return jsonResponse(
        { ok: false, error: `Error del servicio de IA (${groqRes.status}).` },
        502
      );
    }

    const groqData = (await groqRes.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const rawContent = groqData.choices?.[0]?.message?.content;

    if (!rawContent) {
      return jsonResponse(
        { ok: false, error: 'La IA no devolvió una respuesta válida.' },
        502
      );
    }

    const parsed = JSON.parse(rawContent);
    return jsonResponse({ ok: true, data: parsed });
  } catch (err) {
    console.error(
      JSON.stringify({
        event: 'classify_receipt_exception',
        message: err instanceof Error ? err.message : String(err)
      })
    );
    return jsonResponse(
      { ok: false, error: 'Error interno al procesar la imagen con IA.' },
      500
    );
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/api/ai/classify-receipt') {
      if (request.method === 'POST') {
        return handleClassifyReceipt(request, env);
      }
      return jsonResponse({ ok: false, error: 'Método no permitido' }, 405);
    }

    return env.ASSETS.fetch(request);
  }
};
