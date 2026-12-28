import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, from, switchMap, map, catchError, of, firstValueFrom } from 'rxjs';
import { environment } from 'src/environments/environments';
import { ExcelAiService, PayrollParseResult } from './excel-ai.service';
import { PeachtreeService } from './peachtree.service';

export type AccountType = 'Ingreso' | 'Gasto' | 'Costo' | 'Activo' | 'Pasivo' | 'Patrimonio';
export type SmartSectionKey = 'movimientos' | 'cxc' | 'cxp' | 'nomina' | 'activos' | 'impuestos' | 'categorias' | 'ninguna';

export interface SmartCategoryItem {
  selected: boolean;
  codigo: string | null;
  nombre: string;
  tipo: AccountType;
  alreadyExists?: boolean;
  reason: string;
}

export interface SmartMovementItem {
  selected: boolean;
  date: string;
  description: string;
  amount: number;
  tipo: AccountType;
  matchedCategoryId: string | null;
  suggestedCategoryName: string;
  reason: string;
}

export interface SmartInvoiceItem {
  selected: boolean;
  cliente_final: string;
  concepto: string;
  fecha_emision: string;
  fecha_vencimiento: string;
  subtotal: number;
  iva_porcentaje: number;
  estado: 'Pendiente' | 'Pagada' | 'Vencida';
  reason: string;
}

export interface SmartPayableItem {
  selected: boolean;
  proveedor: string;
  factura: string;
  fecha_emision: string;
  fecha_vencimiento: string;
  monto: number;
  pagado: number;
  saldo: number;
  estado: 'Pendiente' | 'Pagada' | 'Vencida';
  observacion: string;
  reason: string;
}

export interface SmartEmployeeItem {
  selected: boolean;
  codigo?: string;
  cedula?: string;
  estado?: string;
  periodo?: string;
  nombre: string;
  apellido: string;
  cargo: string;
  salario_mensual: number;
  salario_bruto: number;
  deducciones: number;
  salario_neto: number;
  costo_empleador?: number;
  servicios_profesionales?: number;
  periodo_inicio: string;
  periodo_fin: string;
  fecha_pago: string;
  fecha_ingreso?: string;
  registrarPago: boolean;
  reason: string;
}

export interface SmartFixedAssetItem {
  selected: boolean;
  codigo: string;
  descripcion: string;
  fecha_adquisicion: string;
  costo: number;
  valor_residual: number;
  vida_util: number;
  depreciacion_acumulada: number;
  estado: string;
  reason: string;
}

export interface SmartTaxItem {
  selected: boolean;
  tipo_impuesto: string;
  periodo: string;
  base_imponible: number;
  monto_declarado: number;
  monto_pagado: number;
  fecha_pago: string;
  referencia: string;
  estado: string;
  reason: string;
}

export interface SmartDiscardedItem {
  label: string;
  reason: string;
}

export interface SmartDocumentPlan {
  doc: any;
  fileName: string;
  fileKind: 'pdf' | 'excel' | 'image' | 'other';
  sourceEngine: 'peachtree' | 'payroll-excel' | 'excel-ai' | 'ai-backend';
  documentType: string;
  isUsefulForAccounting: boolean;
  summary: string;
  primarySection: SmartSectionKey;
  totalDetectedAmount: number;
  confidence: 'alta' | 'media' | 'baja';
  pageOrSheetInfo: string;
  payrollData?: PayrollParseResult;
  reflectPayrollInAccounting: boolean;
  includeServProfInPayroll?: boolean;
  activePreviewSection: SmartSectionKey;
  showDiscarded: boolean;
  usefulItems: {
    categories: SmartCategoryItem[];
    movements: SmartMovementItem[];
    invoices: SmartInvoiceItem[];
    payables: SmartPayableItem[];
    employees: SmartEmployeeItem[];
    fixedAssets: SmartFixedAssetItem[];
    taxes: SmartTaxItem[];
  };
  discardedItems: SmartDiscardedItem[];
  status: 'pending' | 'saving' | 'saved' | 'error';
  savedSummary?: string;
  errorMessage?: string;
}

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
  private readonly analyzeDocEndpoint = `${environment.url}ai/analyze-document`;
  private readonly processEndpoint = `${environment.url}ai/evaluate-process`;

  constructor(
    private http: HttpClient,
    private excelAiService: ExcelAiService,
    private peachtreeService: PeachtreeService
  ) {}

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

  // ==================== UNIFIED SMART DOCUMENT & MULTI-SECTION ROUTER ====================

  async analyzeDocumentSmart(
    blob: Blob | null,
    doc: any,
    existingCategories: AiCategoryOption[],
    clientName?: string
  ): Promise<SmartDocumentPlan> {
    const fileName = String(doc?.nombre || 'Documento');
    const usableCategories = (existingCategories || []).filter((c) => c && c.tipo !== 'Grupo');
    const isPdf = /\.pdf$/i.test(fileName) || String(blob?.type || '').toLowerCase().includes('pdf');
    const isImage = blob ? this.isImageFile(blob, fileName) : /\.(png|jpe?g|webp|gif|bmp)$/i.test(fileName);
    const isSpreadsheet = blob
      ? this.isSpreadsheetFile(blob, fileName)
      : /\.(xlsx|xls|csv)$/i.test(fileName);

    // 1. EXCEL / CSV: deterministic full-workbook inspection across Peachtree, Payroll, and Multi-Module Excel
    if (isSpreadsheet && blob) {
      const file = blob instanceof File ? blob : new File([blob], fileName, { type: blob.type || 'application/octet-stream' });

      // 1A. Peachtree / Sage 50 (raw CSVs & Financial Statements)
      try {
        const pt = await this.peachtreeService.parsePeachtreeFiles([file], usableCategories);
        const recognizedFiles = pt.filesDetected.filter((f) => f.kind !== 'unknown');
        const ptTotalRecords =
          pt.accounts.length +
          pt.movements.length +
          pt.invoices.length +
          pt.payables.length +
          pt.employees.length +
          pt.payrollPayments.length +
          pt.fixedAssets.length +
          pt.taxes.length;

        if (recognizedFiles.length > 0 && ptTotalRecords > 0) {
          const usefulItems: SmartDocumentPlan['usefulItems'] = {
            categories: pt.accounts.map((a) => ({
              selected: a.selected && !a.alreadyExists,
              codigo: a.accountId || null,
              nombre: a.description,
              tipo: a.noxTipo,
              alreadyExists: a.alreadyExists,
              reason: a.alreadyExists ? 'Ya existe en el catálogo' : `Peachtree ${a.peachtreeTypeRaw || a.noxTipo}`
            })),
            movements: pt.movements.map((m) => ({
              selected: m.selected,
              date: m.dateIso,
              description: m.description || m.accountName,
              amount: Math.round(m.monto * 100) / 100,
              tipo: m.tipo,
              matchedCategoryId: null,
              suggestedCategoryName: m.accountName,
              reason: `Peachtree (${m.source})`
            })),
            invoices: pt.invoices.map((inv) => ({
              selected: inv.selected,
              cliente_final: inv.cliente_final,
              concepto: inv.concepto,
              fecha_emision: inv.fecha_emision,
              fecha_vencimiento: inv.fecha_vencimiento,
              subtotal: inv.subtotal,
              iva_porcentaje: inv.iva_porcentaje,
              estado: inv.paidByReceipt ? 'Pagada' : 'Pendiente',
              reason: 'Cuenta por cobrar Peachtree'
            })),
            payables: pt.payables.map((p) => ({
              selected: p.selected,
              proveedor: p.proveedor,
              factura: p.factura,
              fecha_emision: p.fecha_emision,
              fecha_vencimiento: p.fecha_vencimiento,
              monto: p.monto,
              pagado: p.pagado,
              saldo: p.saldo,
              estado: p.estado,
              observacion: p.observacion,
              reason: 'Cuenta por pagar Peachtree'
            })),
            employees: [
              ...pt.payrollPayments.map((pp) => {
                const parts = String(pp.employeeName || '').trim().split(/\s+/);
                const empMaster = pt.employees.find((e) => e.employeeId === pp.employeeId);
                return {
                  selected: pp.selected,
                  codigo: pp.employeeId,
                  nombre: empMaster?.nombre || parts[0] || pp.employeeName,
                  apellido: empMaster?.apellido || parts.slice(1).join(' ') || '-',
                  cargo: empMaster?.cargo || 'Colaborador',
                  salario_mensual: empMaster?.salario_base || pp.salario_bruto,
                  salario_bruto: pp.salario_bruto,
                  deducciones: pp.deducciones,
                  salario_neto: pp.salario_neto,
                  periodo_inicio: pp.periodo_inicio,
                  periodo_fin: pp.periodo_fin,
                  fecha_pago: pp.fecha_pago,
                  fecha_ingreso: empMaster?.fecha_ingreso,
                  registrarPago: true,
                  reason: `Planilla Peachtree (${pp.checkNumber || pp.fecha_pago})`
                };
              }),
              ...pt.employees
                .filter((e) => !pt.payrollPayments.some((pp) => pp.employeeId === e.employeeId))
                .map((e) => ({
                  selected: e.selected && !e.alreadyExists,
                  codigo: e.employeeId,
                  nombre: e.nombre,
                  apellido: e.apellido,
                  cargo: e.cargo,
                  salario_mensual: e.salario_base,
                  salario_bruto: e.salario_base,
                  deducciones: 0,
                  salario_neto: e.salario_base,
                  periodo_inicio: new Date().toISOString().slice(0, 10),
                  periodo_fin: new Date().toISOString().slice(0, 10),
                  fecha_pago: new Date().toISOString().slice(0, 10),
                  fecha_ingreso: e.fecha_ingreso,
                  registrarPago: false,
                  reason: 'Colaborador Peachtree'
                }))
            ],
            fixedAssets: pt.fixedAssets.map((a) => ({
              selected: a.selected,
              codigo: a.codigo,
              descripcion: a.descripcion,
              fecha_adquisicion: a.fecha_adquisicion,
              costo: a.costo,
              valor_residual: a.valor_residual,
              vida_util: a.vida_util,
              depreciacion_acumulada: a.depreciacion_acumulada,
              estado: 'En uso',
              reason: 'Activo fijo Peachtree (con depreciación acumulada pareada)'
            })),
            taxes: pt.taxes.map((t) => ({
              selected: t.selected,
              tipo_impuesto: t.tipo_impuesto,
              periodo: t.periodo_declarado,
              base_imponible: 0,
              monto_declarado: t.monto_declarado,
              monto_pagado: t.monto_pagado,
              fecha_pago: t.fecha,
              referencia: fileName,
              estado: t.estado,
              reason: t.observacion || 'Impuesto detectado en Peachtree'
            }))
          };

          const discardedItems: SmartDiscardedItem[] = [];
          if (pt.skippedBankLines > 0) {
            discardedItems.push({
              label: `${pt.skippedBankLines} contrapartida(s) de Caja/Banco`,
              reason: 'Deduplicadas automáticamente para no duplicar movimientos de efectivo en el Libro Diario.'
            });
          }
          const unknownSheets = pt.filesDetected.filter((f) => f.kind === 'unknown');
          for (const u of unknownSheets) {
            discardedItems.push({
              label: `Hoja "${u.fileName}"`,
              reason: 'No contiene estructura contable Peachtree importable.'
            });
          }
          const existingAccounts = pt.accounts.filter((a) => a.alreadyExists).length;
          if (existingAccounts > 0) {
            discardedItems.push({
              label: `${existingAccounts} cuenta(s) ya existentes en Catálogo`,
              reason: 'Ya están registradas en el catálogo del cliente; se reutilizan sin duplicar.'
            });
          }
          const hasSubmodules =
            usefulItems.invoices.length + usefulItems.payables.length + usefulItems.fixedAssets.length + usefulItems.taxes.length > 0;
          if (hasSubmodules && recognizedFiles.some((f) => f.kind === 'balance_sheet')) {
            discardedItems.push({
              label: 'Subtotales y líneas de CxC / CxP / Activos / Impuestos del Balance',
              reason: 'Ubicadas directamente en sus módulos propios (sin duplicarlas en el Libro Diario).'
            });
          }

          const totalDetectedAmount =
            Math.round(
              (usefulItems.movements.reduce((s, m) => s + Math.abs(m.amount), 0) +
                usefulItems.invoices.reduce((s, i) => s + i.subtotal, 0) +
                usefulItems.payables.reduce((s, p) => s + p.monto, 0) +
                usefulItems.fixedAssets.reduce((s, a) => s + a.costo, 0) +
                usefulItems.taxes.reduce((s, t) => s + t.monto_declarado, 0)) *
                100
            ) / 100;

          const primarySection = this.pickFirstActiveSection(usefulItems);
          return {
            doc,
            fileName,
            fileKind: 'excel',
            sourceEngine: 'peachtree',
            documentType: recognizedFiles.map((f) => f.label).join(' · '),
            isUsefulForAccounting: true,
            summary: pt.summary || `Documento Peachtree / Sage 50 listo para ubicar en sus módulos de NOX.`,
            primarySection,
            totalDetectedAmount,
            confidence: 'alta',
            pageOrSheetInfo: `${pt.filesDetected.length} bloque(s) analizados`,
            reflectPayrollInAccounting: false,
            activePreviewSection: primarySection,
            showDiscarded: discardedItems.length > 0,
            usefulItems,
            discardedItems,
            status: 'pending'
          };
        }
      } catch {
        // Continue to Payroll / General Excel parsers
      }

      // 1B. Payroll Workbook (Libro Maestro de Planilla / Nómina)
      try {
        const payroll = await this.excelAiService.parsePayrollFile(blob, fileName);
        if (payroll.isPayroll && (payroll.payments.length > 0 || payroll.masterEmployees.length > 0)) {
          const employees: SmartEmployeeItem[] = [];
          const includedNames = new Set<string>();

          for (const p of payroll.payments) {
            includedNames.add(`${p.nombre} ${p.apellido}`.trim().toLowerCase());
            employees.push({
              selected: p.selected,
              codigo: p.codigo,
              cedula: p.cedula,
              estado: p.estado || 'Activo',
              periodo: p.periodo,
              nombre: p.nombre,
              apellido: p.apellido,
              cargo: p.cargo,
              salario_mensual: p.salario_mensual || p.salario_base,
              salario_bruto: p.salario_base,
              deducciones: p.deducciones,
              salario_neto: p.salario_neto,
              costo_empleador: p.costo_empleador,
              servicios_profesionales: p.servicios_profesionales,
              periodo_inicio: p.periodo_inicio,
              periodo_fin: p.periodo_fin,
              fecha_pago: p.fecha_pago,
              fecha_ingreso: p.fecha_ingreso,
              registrarPago: true,
              reason: p.reason
            });
          }

          const unconfirmedCount = payroll.masterEmployees.filter((e) => e.estado === 'Por confirmar').length;
          for (const m of payroll.masterEmployees) {
            const key = `${m.nombre} ${m.apellido}`.trim().toLowerCase();
            if (!includedNames.has(key) && m.estado === 'Activo' && m.salario_mensual > 0) {
              employees.push({
                selected: true,
                codigo: m.codigo,
                cedula: m.cedula,
                estado: m.estado,
                nombre: m.nombre,
                apellido: m.apellido,
                cargo: m.cargo,
                salario_mensual: m.salario_mensual,
                salario_bruto: m.salario_mensual,
                deducciones: 0,
                salario_neto: m.salario_mensual,
                periodo_inicio: new Date().toISOString().slice(0, 10),
                periodo_fin: new Date().toISOString().slice(0, 10),
                fecha_pago: new Date().toISOString().slice(0, 10),
                fecha_ingreso: m.fecha_ingreso,
                registrarPago: false,
                reason: `Colaborador activo en base maestra (${m.codigo})`
              });
            }
          }

          const discardedItems: SmartDiscardedItem[] = [];
          const sheetReasons: { test: RegExp; reason: string }[] = [
            { test: /dashboard|junta|panel/i, reason: 'Hoja de resumen ejecutivo; NOX calcula estos totales automáticamente.' },
            { test: /horas_extras|he_resumen/i, reason: 'Detalle auxiliar de horas/servicios ya consolidado en la hoja PLANILLA.' },
            { test: /comprobante/i, reason: 'Plantilla imprimible de comprobantes individuales (evita duplicación).' },
            { test: /decimo|vacacion/i, reason: 'Cálculo de provisiones laborales de referencia (no son pagos ejecutados aún).' },
            { test: /deducciones_aportes|resumen_contable/i, reason: 'Resumen acumulado mensual/anual; NOX lo deriva de los pagos registrados.' },
            { test: /historico/i, reason: 'Histórico estimado de meses anteriores omitido para no solapar con la planilla oficial.' },
            { test: /configuracion|control|guia/i, reason: 'Hoja de parámetros, auditoría interna o guía de uso (no contiene registros contables).' }
          ];
          for (const sn of payroll.sheetsDetected) {
            if (/^(planilla|nomina|colaboradores|empleados)$/i.test(sn.trim())) continue;
            const match = sheetReasons.find((r) => r.test.test(sn));
            if (match) {
              discardedItems.push({ label: `Hoja "${sn}"`, reason: match.reason });
            }
          }
          if (unconfirmedCount > 0) {
            discardedItems.push({
              label: `${unconfirmedCount} colaborador(es) en estado "Por confirmar"`,
              reason: 'No tienen salario mensual definido ni pagos en el período actual.'
            });
          }

          const usefulItems: SmartDocumentPlan['usefulItems'] = {
            categories: [],
            movements: [],
            invoices: [],
            payables: [],
            employees,
            fixedAssets: [],
            taxes: []
          };

          return {
            doc,
            fileName,
            fileKind: 'excel',
            sourceEngine: 'payroll-excel',
            documentType: 'Libro de Planilla / Nómina',
            isUsefulForAccounting: employees.length > 0,
            summary: `${payroll.aiShortDescription}. Se ubicarán ${payroll.kpis.activeEmployees} colaboradores activos y ${payroll.payments.length} pagos quincenales en Nómina; ${discardedItems.length} hoja(s)/elementos auxiliares fueron descartados para no duplicar datos.`,
            primarySection: 'nomina',
            totalDetectedAmount: payroll.recommendedAmount,
            confidence: 'alta',
            pageOrSheetInfo: `${payroll.sheetsDetected.length} hojas (${payroll.periods.join(', ') || 'Planilla'})`,
            payrollData: payroll,
            reflectPayrollInAccounting: false,
            includeServProfInPayroll: true,
            activePreviewSection: 'nomina',
            showDiscarded: discardedItems.length > 0,
            usefulItems,
            discardedItems,
            status: 'pending'
          };
        }
      } catch {
        // Continue to General Excel parser
      }

      // 1C. General Multi-Module Excel Workbook
      try {
        const parsedWbs = await this.excelAiService.parseFiles([file]);
        const analysis = await firstValueFrom(
          this.excelAiService.analyzeWorkbooks(parsedWbs, usableCategories, { idcliente: '', nombre: clientName || '' })
        );

        const activeMovs = analysis.movements.filter((m) => m.status !== 'excluded');
        const excludedMovs = analysis.movements.filter((m) => m.status === 'excluded');

        const usefulItems: SmartDocumentPlan['usefulItems'] = {
          categories: analysis.categories
            .filter((c) => !c.alreadyExists)
            .map((c) => ({
              selected: c.selected,
              codigo: c.code || null,
              nombre: c.name,
              tipo: c.tipo,
              alreadyExists: c.alreadyExists,
              reason: c.reason
            })),
          movements: activeMovs.map((m) => ({
            selected: m.selected,
            date: m.date,
            description: m.description,
            amount: m.amount,
            tipo: m.tipo,
            matchedCategoryId: m.categoryId ? String(m.categoryId) : null,
            suggestedCategoryName: m.suggestedCategoryName,
            reason: m.reason
          })),
          invoices: analysis.invoices.map((inv) => ({
            selected: inv.selected,
            cliente_final: inv.cliente_final,
            concepto: inv.concepto,
            fecha_emision: inv.fecha_emision,
            fecha_vencimiento: inv.fecha_vencimiento,
            subtotal: inv.subtotal,
            iva_porcentaje: inv.iva_porcentaje,
            estado: inv.estado,
            reason: inv.reason
          })),
          payables: analysis.payables.map((p) => ({
            selected: p.selected,
            proveedor: p.proveedor,
            factura: p.factura,
            fecha_emision: p.fecha_emision,
            fecha_vencimiento: p.fecha_vencimiento,
            monto: p.monto,
            pagado: p.pagado,
            saldo: p.saldo,
            estado: p.estado,
            observacion: p.observacion,
            reason: p.reason
          })),
          employees: analysis.employees.map((e) => ({
            selected: e.selected,
            codigo: e.codigo,
            cedula: e.cedula,
            estado: e.estado,
            periodo: e.periodo,
            nombre: e.nombre,
            apellido: e.apellido,
            cargo: e.cargo,
            salario_mensual: e.salario_mensual || e.salario_base,
            salario_bruto: e.salario_base,
            deducciones: e.deducciones,
            salario_neto: e.salario_neto,
            costo_empleador: e.costo_empleador,
            periodo_inicio: e.periodo_inicio,
            periodo_fin: e.periodo_fin,
            fecha_pago: e.fecha_pago,
            fecha_ingreso: e.fecha_ingreso,
            registrarPago: e.registrarPago,
            reason: e.reason
          })),
          fixedAssets: analysis.fixedAssets.map((a) => ({
            selected: a.selected,
            codigo: a.codigo,
            descripcion: a.descripcion,
            fecha_adquisicion: a.fecha_adquisicion,
            costo: a.costo,
            valor_residual: a.valor_residual,
            vida_util: a.vida_util,
            depreciacion_acumulada: a.depreciacion_acumulada,
            estado: a.estado,
            reason: a.reason
          })),
          taxes: analysis.taxes.map((t) => ({
            selected: t.selected,
            tipo_impuesto: t.label,
            periodo: t.periodo_declarado,
            base_imponible: t.base_imponible,
            monto_declarado: t.monto_declarado || t.amount,
            monto_pagado: t.monto_pagado,
            fecha_pago: t.fecha_pago || t.fecha,
            referencia: t.referencia,
            estado: t.estado,
            reason: t.reason
          }))
        };

        const totalUseful =
          usefulItems.categories.length +
          usefulItems.movements.length +
          usefulItems.invoices.length +
          usefulItems.payables.length +
          usefulItems.employees.length +
          usefulItems.fixedAssets.length +
          usefulItems.taxes.length;

        if (totalUseful > 0) {
          const discardedItems: SmartDiscardedItem[] = [];
          for (const sd of analysis.sheetDetections) {
            if (sd.module === 'resumen' || sd.rowCount === 0) {
              discardedItems.push({
                label: `Hoja "${sd.sheetName}"`,
                reason: sd.note
              });
            }
          }
          if (excludedMovs.length > 0) {
            discardedItems.push({
              label: `${excludedMovs.length} movimiento(s) excluidos / transferencias internas`,
              reason: 'Marcados como transferencias entre cuentas propias o reversiones para evitar inflar ingresos/gastos.'
            });
          }

          const totalDetectedAmount =
            Math.round(
              (usefulItems.movements.filter((m) => m.selected).reduce((s, m) => s + Math.abs(m.amount), 0) +
                usefulItems.invoices.reduce((s, i) => s + i.subtotal, 0) +
                usefulItems.payables.reduce((s, p) => s + p.monto, 0) +
                usefulItems.employees.reduce((s, e) => s + e.salario_bruto, 0) +
                usefulItems.fixedAssets.reduce((s, a) => s + a.costo, 0) +
                usefulItems.taxes.reduce((s, t) => s + t.monto_declarado, 0)) *
                100
            ) / 100;

          const primarySection = this.pickFirstActiveSection(usefulItems);
          return {
            doc,
            fileName,
            fileKind: 'excel',
            sourceEngine: 'excel-ai',
            documentType: 'Libro Contable Excel Multi-Módulo',
            isUsefulForAccounting: true,
            summary: analysis.summary,
            primarySection,
            totalDetectedAmount,
            confidence: 'alta',
            pageOrSheetInfo: `${analysis.sheetDetections.length} hoja(s) analizadas`,
            reflectPayrollInAccounting: false,
            activePreviewSection: primarySection,
            showDiscarded: discardedItems.length > 0,
            usefulItems,
            discardedItems,
            status: 'pending'
          };
        }
      } catch {
        // Fall through to AI backend
      }
    }

    // 2. PDF / IMAGE / CUSTOM EXCEL -> Backend Multi-Section AI Router (/ai/analyze-document)
    let imageBase64: string | null = null;
    let extractedText = '';

    if (isImage && blob) {
      imageBase64 = await this.compressImageToDataUrl(blob);
    } else if (isSpreadsheet && blob) {
      const sheetInfo = await this.excelAiService.extractSpreadsheetTextForAi(blob, fileName);
      extractedText = sheetInfo.extractedText;
    }

    const resp = await firstValueFrom(
      this.http
        .post<{ ok: boolean; data?: any; error?: string; message?: string }>(this.analyzeDocEndpoint, {
          ruta: doc?.ruta || '',
          fileName,
          isImage,
          imageBase64,
          extractedText,
          categories: usableCategories,
          clientName
        })
        .pipe(
          catchError((err) => {
            throw new Error(
              err?.error?.error || err?.error?.message || 'No se pudo analizar el documento en el servidor.'
            );
          })
        )
    );

    if (!resp?.ok || !resp?.data) {
      throw new Error(resp?.error || resp?.message || 'La IA no devolvió un análisis válido.');
    }

    const d = resp.data;
    const rawUseful = d.usefulItems || {};
    const usefulItems: SmartDocumentPlan['usefulItems'] = {
      categories: (rawUseful.categories || []).map((c: any) => ({ ...c, selected: true })),
      movements: (rawUseful.movements || []).map((m: any) => ({ ...m, selected: true })),
      invoices: (rawUseful.invoices || []).map((i: any) => ({ ...i, selected: true })),
      payables: (rawUseful.payables || []).map((p: any) => ({ ...p, selected: true })),
      employees: (rawUseful.employees || []).map((e: any) => ({ ...e, selected: true })),
      fixedAssets: (rawUseful.fixedAssets || []).map((a: any) => ({ ...a, selected: true })),
      taxes: (rawUseful.taxes || []).map((t: any) => ({ ...t, selected: true }))
    };

    const primarySection = this.pickFirstActiveSection(usefulItems, d.primarySection);
    const pageCount = Number(d.pageCount) || 0;

    return {
      doc,
      fileName,
      fileKind: isPdf ? 'pdf' : isSpreadsheet ? 'excel' : isImage ? 'image' : 'other',
      sourceEngine: 'ai-backend',
      documentType: String(d.documentType || 'Documento analizado'),
      isUsefulForAccounting: Boolean(d.isUsefulForAccounting) && primarySection !== 'ninguna',
      summary: String(d.summary || ''),
      primarySection,
      totalDetectedAmount: Number(d.totalDetectedAmount) || 0,
      confidence: d.confidence === 'alta' || d.confidence === 'media' ? d.confidence : 'baja',
      pageOrSheetInfo: isPdf && pageCount > 0 ? `${pageCount} página(s) PDF` : isImage ? 'Imagen analizada con visión IA' : 'Documento completo',
      reflectPayrollInAccounting: false,
      activePreviewSection: primarySection,
      showDiscarded: Array.isArray(d.discardedItems) && d.discardedItems.length > 0,
      usefulItems,
      discardedItems: Array.isArray(d.discardedItems) ? d.discardedItems : [],
      status: 'pending'
    };
  }

  private pickFirstActiveSection(
    useful: SmartDocumentPlan['usefulItems'],
    preferred?: string
  ): SmartSectionKey {
    const order: { key: SmartSectionKey; count: number }[] = [
      { key: 'nomina', count: useful.employees.length },
      { key: 'movimientos', count: useful.movements.length },
      { key: 'cxc', count: useful.invoices.length },
      { key: 'cxp', count: useful.payables.length },
      { key: 'activos', count: useful.fixedAssets.length },
      { key: 'impuestos', count: useful.taxes.length },
      { key: 'categorias', count: useful.categories.length }
    ];
    if (preferred && order.some((o) => o.key === preferred && o.count > 0)) {
      return preferred as SmartSectionKey;
    }
    const first = order.find((o) => o.count > 0);
    return first ? first.key : 'ninguna';
  }
}
