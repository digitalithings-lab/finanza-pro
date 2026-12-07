import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, from, switchMap } from 'rxjs';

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

@Injectable({
  providedIn: 'root'
})
export class AiReceiptService {
  private readonly endpoint = '/api/ai/classify-receipt';

  constructor(private http: HttpClient) {}

  classifyReceiptImage(
    file: File,
    categories: AiCategoryOption[],
    clientName?: string
  ): Observable<ReceiptClassificationResponse> {
    return from(this.compressImageToDataUrl(file)).pipe(
      switchMap((imageBase64) =>
        this.http.post<ReceiptClassificationResponse>(this.endpoint, {
          imageBase64,
          categories,
          clientName
        })
      )
    );
  }

  private compressImageToDataUrl(file: File, maxDimension = 1600, quality = 0.85): Promise<string> {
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
