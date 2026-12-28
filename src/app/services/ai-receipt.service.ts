import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, from, switchMap, map, catchError, of, firstValueFrom } from 'rxjs';
import { environment } from 'src/environments/environments';
import { ExcelAiService, PayrollParseResult } from './excel-ai.service';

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
  isSpreadsheet?: boolean;
  isPayrollWorkbook?: boolean;
  payrollData?: PayrollParseResult;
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
  private readonly endpoint = `${environment.url}ai/classify`;
  private readonly processEndpoint = `${environment.url}ai/evaluate-process`;

  constructor(private http: HttpClient, private excelAiService: ExcelAiService) {}

  evaluateProcess(idcliente: string | number, idcreador?: string | null): Observable<any> {
    return this.http.post<any>(this.processEndpoint, {
      idcliente,
      idcreador: idcreador || null
    });
  }

  classifyReceiptImage(
    file: File,
    categories: AiCategoryOption[],
    clientName?: string
  ): Observable<ReceiptClassificationResponse> {
    const usableCategories = (categories || []).filter((c) => c && c.tipo !== 'Grupo');
    if (usableCategories.length === 0) {
      return of({ ok: false, error: 'El cliente no tiene categorías contables disponibles.' });
    }

    return from(this.compressImageToDataUrl(file)).pipe(
      switchMap((imageBase64) =>
        this.http
          .post<ReceiptClassificationResponse>(this.endpoint, {
            mode: 'receipt',
            imageBase64,
            categories: usableCategories,
            clientName
          })
          .pipe(
            catchError((err) => {
              const detail =
                err?.error?.error ||
                err?.error?.message ||
                'No se pudo conectar con el servicio de IA en el backend.';
              return of({ ok: false, error: detail });
            })
          )
      )
    );
  }

  async analyzeDocumentForAccount(
    blob: Blob,
    doc: any,
    existingCategories: AiCategoryOption[],
    clientName?: string
  ): Promise<DocumentAnalysisItem> {
    const fileName = String(doc?.nombre || 'Documento');
    const isImage = this.isImageFile(blob, fileName);
    const isSpreadsheet = this.isSpreadsheetFile(blob, fileName);
    const usableCategories = (existingCategories || []).filter((c) => c && c.tipo !== 'Grupo');
    const imageBase64 = isImage ? await this.compressImageToDataUrl(blob) : null;

    let extractedText = '';
    let detectedAmount = 0;
    let detectedSummary = '';
    let documentKind = '';
    let payrollData: PayrollParseResult | undefined;

    if (isSpreadsheet) {
      try {
        const sheetInfo = await this.excelAiService.extractSpreadsheetTextForAi(blob, fileName);
        extractedText = sheetInfo.extractedText;
        detectedAmount = sheetInfo.detectedAmount;
        detectedSummary = sheetInfo.detectedSummary;
        documentKind = sheetInfo.documentKind;
        payrollData = sheetInfo.payrollData;
      } catch (e) {
        console.warn('No se pudo extraer texto del Excel:', e);
      }
    }

    const resp = await firstValueFrom(
      this.http
        .post<{ ok: boolean; data?: any; error?: string; message?: string }>(this.endpoint, {
          mode: 'document',
          fileName,
          isImage,
          imageBase64,
          extractedText,
          detectedAmount,
          detectedSummary,
          documentKind,
          categories: usableCategories,
          clientName
        })
        .pipe(
          map((res) => res),
          catchError((err) => {
            throw new Error(
              err?.error?.error ||
                err?.error?.message ||
                'No se pudo analizar el documento en el backend.'
            );
          })
        )
    );

    if (!resp?.ok || !resp?.data) {
      throw new Error(resp?.error || resp?.message || 'La IA no devolvió una clasificación válida.');
    }

    const parsed = resp.data;
    const validTypes: AccountType[] = ['Ingreso', 'Gasto', 'Costo', 'Activo', 'Pasivo', 'Patrimonio'];
    const accountType: AccountType = validTypes.includes(parsed.accountType)
      ? parsed.accountType
      : 'Gasto';
    const finalAmount = Number(parsed.amount) > 0 ? Number(parsed.amount) : detectedAmount;

    return {
      doc,
      fileName,
      isImage,
      isSpreadsheet,
      isPayrollWorkbook: Boolean(payrollData?.isPayroll),
      payrollData,
      matchedCategoryId: parsed.matchedCategoryId ? String(parsed.matchedCategoryId) : null,
      suggestedCategoryName: String(
        parsed.suggestedCategoryName || (payrollData?.isPayroll ? 'Salarios y Planilla' : 'Gastos Generales')
      ).trim(),
      accountType,
      description: String(parsed.description || detectedSummary || fileName).trim(),
      amount: Math.round((finalAmount || 0) * 100) / 100,
      vendor: parsed.vendor ? String(parsed.vendor) : null,
      confidence:
        parsed.confidence === 'alta' || parsed.confidence === 'media'
          ? parsed.confidence
          : finalAmount > 0
          ? 'alta'
          : 'baja',
      reasoning: String(parsed.reasoning || detectedSummary || ''),
      status: 'pending'
    };
  }

  private isImageFile(blob: Blob, fileName: string): boolean {
    if (blob?.type && blob.type.startsWith('image/')) {
      return true;
    }
    return /\.(png|jpe?g|webp|gif|bmp)$/i.test(fileName);
  }

  private isSpreadsheetFile(blob: Blob, fileName: string): boolean {
    if (/\.(xlsx|xls|csv)$/i.test(fileName)) return true;
    const t = String(blob?.type || '').toLowerCase();
    return t.includes('spreadsheet') || t.includes('excel') || t === 'text/csv';
  }

  private compressImageToDataUrl(file: Blob, maxDimension = 1024, quality = 0.72): Promise<string> {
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
          let dataUrl = canvas.toDataURL('image/jpeg', quality);
          if (dataUrl.length > 1_200_000) {
            dataUrl = canvas.toDataURL('image/jpeg', 0.5);
          }
          resolve(dataUrl);
        };
        img.src = String(reader.result);
      };
      reader.readAsDataURL(file);
    });
  }
}
