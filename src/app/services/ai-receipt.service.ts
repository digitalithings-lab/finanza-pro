import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, from, switchMap, map, catchError, of, firstValueFrom } from 'rxjs';
import { environment } from 'src/environments/environments';

export type AccountType = 'Ingreso' | 'Gasto' | 'Costo' | 'Activo' | 'Pasivo' | 'Patrimonio';

export interface AiCategoryOption {
  id: string | number;
  codigo?: string | null;
  nombre: string;
  tipo: string;
}

export interface ReceiptClassificationResult {
  categoryId: string | null;
  categoryName: string | null;
  categoryTipo: string | null;
  description: string;
  amount: number;
  currency: string;
  date: string | null;
  vendor: string | null;
  confidence: 'alta' | 'media' | 'baja';
  reasoning: string;
}

export interface ReceiptClassificationResponse {
  ok: boolean;
  data?: ReceiptClassificationResult;
  error?: string;
}

export interface DocumentAnalysisItem {
  doc: any;
  fileName: string;
  isImage: boolean;
  matchedCategoryId: string | null;
  suggestedCategoryName: string;
  accountType: AccountType;
  description: string;
  amount: number;
  vendor: string | null;
  confidence: 'alta' | 'media' | 'baja';
  reasoning: string;
  status: 'pending' | 'saving' | 'saved' | 'error';
  errorMessage?: string;
}

@Injectable({
  providedIn: 'root'
})
export class AiReceiptService {
  private readonly groqUrl = 'https://api.groq.com/openai/v1/chat/completions';
  private readonly groqVisionModel = 'meta-llama/llama-4-scout-17b-16e-instruct';
  private readonly storageKey = 'groq_api_key';

  constructor(private http: HttpClient) {}

  getApiKey(): string {
    return (environment.groqApiKey || localStorage.getItem(this.storageKey) || '').trim();
  }

  hasApiKey(): boolean {
    return this.getApiKey().length > 0;
  }

  setApiKey(key: string): void {
    const trimmed = (key || '').trim();
    if (trimmed) {
      localStorage.setItem(this.storageKey, trimmed);
    }
  }

  classifyReceiptImage(
    file: File,
    categories: AiCategoryOption[],
    clientName?: string
  ): Observable<ReceiptClassificationResponse> {
    const apiKey = this.getApiKey();
    if (!apiKey) {
      return of({ ok: false, error: 'Configura tu Groq API Key para usar el agente de IA.' });
    }

    const usableCategories = (categories || []).filter((c) => c && c.tipo !== 'Grupo');
    if (usableCategories.length === 0) {
      return of({ ok: false, error: 'El cliente no tiene categorías contables disponibles.' });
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

    const userPrompt = `Cliente: ${clientName || 'No especificado'}

Catálogo de categorías disponibles:
${categoriesText}

Analiza la imagen de la factura/comprobante y clasifícala en formato JSON.`;

    return from(this.compressImageToDataUrl(file)).pipe(
      switchMap((imageBase64) => {
        const headers = new HttpHeaders({
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`
        });

        const body = {
          model: this.groqVisionModel,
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
                  image_url: { url: imageBase64 }
                }
              ]
            }
          ]
        };

        return this.http.post<any>(this.groqUrl, body, { headers }).pipe(
          map((resp) => {
            const rawContent = resp?.choices?.[0]?.message?.content;
            if (!rawContent) {
              return { ok: false, error: 'La IA no devolvió una respuesta válida.' };
            }
            const parsed = JSON.parse(rawContent) as ReceiptClassificationResult;
            return { ok: true, data: parsed };
          }),
          catchError((err) => {
            const detail =
              err?.error?.error?.message ||
              err?.message ||
              'Error al conectar con la API de Groq.';
            return of({ ok: false, error: detail });
          })
        );
      })
    );
  }

  async analyzeDocumentForAccount(
    blob: Blob,
    doc: any,
    existingCategories: AiCategoryOption[],
    clientName?: string
  ): Promise<DocumentAnalysisItem> {
    const fileName = String(doc?.nombre || 'Documento');
    const apiKey = this.getApiKey();
    if (!apiKey) {
      throw new Error('Configura tu Groq API Key para usar el agente de IA.');
    }

    const isImage = this.isImageFile(blob, fileName);
    const usableCategories = (existingCategories || []).filter((c) => c && c.tipo !== 'Grupo');

    const categoriesText =
      usableCategories.length > 0
        ? usableCategories
            .map(
              (c) =>
                `- id: "${String(c.id)}" | nombre: "${c.nombre}" | tipo: "${c.tipo}"`
            )
            .join('\n')
        : '(El cliente aún no tiene categorías creadas)';

    const systemPrompt = `Eres un contador experto. Analiza el documento del cliente y determina:
1. Qué tipo de cuenta contable es: exactamente uno de "Ingreso", "Gasto", "Costo", "Activo", "Pasivo", "Patrimonio".
2. Si existe una categoría adecuada en el catálogo del cliente, indica su "matchedCategoryId" y su nombre. Si no existe o el catálogo está vacío, propón un nombre de categoría claro y corto en "suggestedCategoryName" (ej. "Servicios Básicos", "Suministros de Oficina", "Ventas", "Equipos de Computación", "Arriendo", "Honorarios Profesionales").
3. Redacta una descripción breve del movimiento y extrae el monto total (0 si no se distingue).
4. Responde ÚNICAMENTE con JSON válido:
{
  "matchedCategoryId": "string o null",
  "suggestedCategoryName": "string",
  "accountType": "Ingreso" | "Gasto" | "Costo" | "Activo" | "Pasivo" | "Patrimonio",
  "description": "string",
  "amount": number,
  "vendor": "string o null",
  "confidence": "alta" | "media" | "baja",
  "reasoning": "explicación breve en español de 1 oración"
}`;

    const userText = `Cliente: ${clientName || 'No especificado'}
Nombre del archivo: ${fileName}
Categorías actuales del cliente:
${categoriesText}

${isImage ? 'Analiza la imagen del documento y determina el tipo de cuenta y categoría.' : 'El archivo no es una imagen (por ejemplo PDF); infiere el tipo de cuenta y categoría más probable a partir del nombre del archivo.'}`;

    const userContent: any = isImage
      ? [
          { type: 'text', text: userText },
          {
            type: 'image_url',
            image_url: { url: await this.compressImageToDataUrl(blob) }
          }
        ]
      : userText;

    const headers = new HttpHeaders({
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`
    });

    const body = {
      model: this.groqVisionModel,
      temperature: 0.1,
      max_completion_tokens: 600,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userContent }
      ]
    };

    const resp = await firstValueFrom(this.http.post<any>(this.groqUrl, body, { headers }));
    const rawContent = resp?.choices?.[0]?.message?.content;
    if (!rawContent) {
      throw new Error('La IA no devolvió respuesta.');
    }

    const parsed = JSON.parse(rawContent);
    const validTypes: AccountType[] = ['Ingreso', 'Gasto', 'Costo', 'Activo', 'Pasivo', 'Patrimonio'];
    const accountType: AccountType = validTypes.includes(parsed.accountType)
      ? parsed.accountType
      : 'Gasto';

    return {
      doc,
      fileName,
      isImage,
      matchedCategoryId: parsed.matchedCategoryId ? String(parsed.matchedCategoryId) : null,
      suggestedCategoryName: String(parsed.suggestedCategoryName || 'Gastos Generales').trim(),
      accountType,
      description: String(parsed.description || fileName).trim(),
      amount: Number(parsed.amount) || 0,
      vendor: parsed.vendor ? String(parsed.vendor) : null,
      confidence: parsed.confidence === 'alta' || parsed.confidence === 'media' ? parsed.confidence : 'baja',
      reasoning: String(parsed.reasoning || ''),
      status: 'pending'
    };
  }

  private isImageFile(blob: Blob, fileName: string): boolean {
    if (blob?.type && blob.type.startsWith('image/')) {
      return true;
    }
    return /\.(png|jpe?g|webp|gif|bmp)$/i.test(fileName);
  }

  private compressImageToDataUrl(file: Blob, maxDimension = 1600, quality = 0.85): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('No se pudo leer el archivo de imagen.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('El archivo seleccionado no es una imagen válida.'));
        img.onload = () => {
          let { width, height } = img;
          if (width > maxDimension || height > maxDimension) {
            const ratio = Math.min(maxDimension / width, maxDimension / height);
            width = Math.round(width * ratio);
            height = Math.round(height * ratio);
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(String(reader.result));
            return;
          }

          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.src = String(reader.result);
      };
      reader.readAsDataURL(file);
    });
  }
}
