import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError, map, timeout } from 'rxjs/operators';
import * as XLSX from 'xlsx';
import { environment } from 'src/environments/environments';
import { AccountType, AiCategoryOption } from './ai-receipt.service';

export type ExcelModuleType =
  | 'movimientos'
  | 'categorias'
  | 'cxc'
  | 'cxp'
  | 'activos'
  | 'planilla'
  | 'impuestos'
  | 'resumen';

export interface ParsedExcelSheet {
  workbookName: string;
  sheetName: string;
  headerRowIndex: number;
  headers: string[];
  rows: Record<string, any>[];
  totalRawRows: number;
  rawMatrix?: string[][];
}

export interface ParsedExcelWorkbook {
  fileName: string;
  fileSize: number;
  sheets: ParsedExcelSheet[];
}

export interface SheetDetectionSummary {
  workbookName: string;
  sheetName: string;
  module: ExcelModuleType;
  rowCount: number;
  note: string;
}

export interface ExcelMovementProposal {
  id: string;
  selected: boolean;
  workbookName: string;
  sheetName: string;
  rowNumber: number;
  date: string;
  description: string;
  counterparty?: string;
  reference?: string;
  amount: number;
  tipo: AccountType;
  categoryId: number | string | null;
  suggestedCategoryName: string;
  confidence: number;
  reason: string;
  status: 'ready' | 'review' | 'excluded';
}

export interface ExcelCategoryProposal {
  id: string;
  selected: boolean;
  workbookName: string;
  sheetName: string;
  code?: string;
  name: string;
  tipo: AccountType;
  alreadyExists: boolean;
  reason: string;
}

export interface ExcelInvoiceProposal {
  id: string;
  selected: boolean;
  workbookName: string;
  sheetName: string;
  cliente_final: string;
  concepto: string;
  fecha_emision: string;
  fecha_vencimiento: string;
  subtotal: number;
  iva_porcentaje: number;
  estado: 'Pendiente' | 'Pagada' | 'Vencida';
  reason: string;
}

export interface ExcelEmployeeProposal {
  id: string;
  selected: boolean;
  workbookName: string;
  sheetName: string;
  codigo?: string;
  cedula?: string;
  estado?: string;
  periodo?: string;
  nombre: string;
  apellido: string;
  cargo: string;
  salario_base: number;
  salario_mensual?: number;
  horas_extras?: number;
  deducciones: number;
  salario_neto: number;
  costo_empleador?: number;
  servicios_profesionales?: number;
  referencia?: string;
  fecha_ingreso: string;
  periodo_inicio: string;
  periodo_fin: string;
  fecha_pago: string;
  registrarPago: boolean;
  reflejarEnContabilidad: boolean;
  isMasterOnly?: boolean;
  reason: string;
}

export interface PayrollMasterEmployee {
  id: string;
  selected: boolean;
  codigo: string;
  nombre: string;
  apellido: string;
  cedula: string;
  cargo: string;
  departamento: string;
  salario_mensual: number;
  tasa_hora: number;
  estado: 'Activo' | 'Inactivo' | 'Por confirmar';
  forma_pago: string;
  fecha_ingreso: string;
  observaciones: string;
}

export interface PayrollWorkbookKpis {
  activeEmployees: number;
  totalMasterEmployees: number;
  quincenaBruto: number;
  quincenaDeducciones: number;
  quincenaNeto: number;
  quincenaCssSipe: number;
  quincenaAportesPatronales: number;
  quincenaReservas: number;
  quincenaServiciosProf: number;
  quincenaCostoTotal: number;
  totalPlanillaBruto: number;
  totalPlanillaDeducciones: number;
  totalPlanillaNeto: number;
  totalPlanillaCostoEmpleador: number;
  annualCost: number;
}

export interface PayrollParseResult {
  isPayroll: boolean;
  fileName: string;
  activePeriod: string;
  activePeriodLabel: string;
  periods: string[];
  masterEmployees: PayrollMasterEmployee[];
  payments: ExcelEmployeeProposal[];
  kpis: PayrollWorkbookKpis;
  sheetsDetected: string[];
  recommendedAmount: number;
  aiSummaryText: string;
  aiShortDescription: string;
  warnings: string[];
}

export interface ExcelPayableProposal {
  id: string;
  selected: boolean;
  workbookName: string;
  sheetName: string;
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

export interface ExcelFixedAssetProposal {
  id: string;
  selected: boolean;
  workbookName: string;
  sheetName: string;
  codigo: string;
  descripcion: string;
  fecha_adquisicion: string;
  costo: number;
  valor_residual: number;
  vida_util: number;
  meses_transcurridos: number;
  depreciacion_acumulada: number;
  estado: string;
  reason: string;
}

export interface ExcelTaxProposal {
  id: string;
  selected: boolean;
  workbookName: string;
  sheetName: string;
  label: string;
  fecha: string;
  periodo_declarado: string;
  base_imponible: number;
  monto_declarado: number;
  monto_pagado: number;
  fecha_pago: string;
  referencia: string;
  banco: string;
  estado: string;
  observacion: string;
  iva_porcentaje: number;
  retencion_porcentaje: number;
  amount: number;
  reason: string;
}

export interface ExcelAnalysisResult {
  summary: string;
  source: 'ai-backend' | 'smart-local';
  warnings: string[];
  sheetDetections: SheetDetectionSummary[];
  movements: ExcelMovementProposal[];
  categories: ExcelCategoryProposal[];
  invoices: ExcelInvoiceProposal[];
  payables: ExcelPayableProposal[];
  fixedAssets: ExcelFixedAssetProposal[];
  employees: ExcelEmployeeProposal[];
  taxes: ExcelTaxProposal[];
}

const HEADER_KEYWORDS = [
  'fecha', 'date', 'mes', 'descripcion', 'description', 'concepto', 'detalle', 'glosa',
  'monto', 'amount', 'importe', 'total', 'valor', 'debito', 'debit', 'credito', 'credit', 'entrada', 'salida', 'neto',
  'categoria', 'cuenta', 'account', 'g/l account', 'gl account', 'account id', 'account type', 'distributions',
  'codigo', 'tipo', 'grupo', 'naturaleza', 'estado financiero',
  'tercero', 'contraparte', 'beneficiario', 'cliente', 'proveedor', 'referencia', 'reference', 'banco',
  'factura', 'vencimiento', 'saldo', 'empleado', 'colaborador', 'salario', 'cargo',
  'impuesto', 'itbms', 'iva', 'retencion', 'clasificacion'
];

@Injectable({
  providedIn: 'root'
})
export class ExcelAiService {
  private readonly url = environment.url;

  constructor(private http: HttpClient) {}

  async parseFiles(files: File[]): Promise<ParsedExcelWorkbook[]> {
    const workbooks: ParsedExcelWorkbook[] = [];

    for (const file of files) {
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, { type: 'array', cellDates: true });
      const sheets: ParsedExcelSheet[] = [];

      for (const sheetName of wb.SheetNames) {
        const sheet = wb.Sheets[sheetName];
        if (!sheet) continue;

        const matrix = XLSX.utils.sheet_to_json<any[]>(sheet, {
          header: 1,
          defval: '',
          blankrows: false
        });

        const cleanMatrix = this.trimTrailingEmptyRows(matrix);
        if (cleanMatrix.length < 2) continue;

        const strMatrix = cleanMatrix.map(r => (Array.isArray(r) ? r.map(c => this.cellToString(c)) : []));
        const headerIdx = this.detectHeaderRowIndex(cleanMatrix);

        // Allow Peachtree Financial Statements (Balance Sheet / 12-Period Income Statement) even without standard header row
        if (headerIdx === -1) {
          if (this.isPeachtreeFinancialStatementMatrix(strMatrix)) {
            sheets.push({
              workbookName: file.name,
              sheetName,
              headerRowIndex: 1,
              headers: ['Cuenta', 'Valor'],
              rows: [],
              totalRawRows: strMatrix.length,
              rawMatrix: strMatrix
            });
          }
          continue;
        }

        const rawHeaders = cleanMatrix[headerIdx] || [];
        const headers = rawHeaders.map((h, i) => {
          const text = this.cellToString(h);
          return text || `Columna_${i + 1}`;
        });

        const rows: Record<string, any>[] = [];
        for (let r = headerIdx + 1; r < cleanMatrix.length; r++) {
          const rowArr = cleanMatrix[r];
          if (!rowArr || this.isRowEmpty(rowArr)) continue;

          const obj: Record<string, any> = {};
          let hasData = false;
          for (let c = 0; c < headers.length; c++) {
            const val = this.normalizeCellValue(rowArr[c]);
            obj[headers[c]] = val;
            if (val !== '' && val !== null && val !== undefined) {
              hasData = true;
            }
          }
          if (hasData) {
            rows.push(obj);
          }
        }

        if (rows.length > 0 || this.isPeachtreeFinancialStatementMatrix(strMatrix)) {
          sheets.push({
            workbookName: file.name,
            sheetName,
            headerRowIndex: headerIdx + 1,
            headers,
            rows,
            totalRawRows: rows.length || strMatrix.length,
            rawMatrix: strMatrix
          });
        }
      }

      workbooks.push({
        fileName: file.name,
        fileSize: file.size,
        sheets
      });
    }

    return workbooks;
  }

  analyzeWorkbooks(
    workbooks: ParsedExcelWorkbook[],
    existingCategories: AiCategoryOption[],
    _clientContext: { idcliente: string; nombre: string }
  ): Observable<ExcelAnalysisResult> {
    const localResult = this.analyzeLocally(workbooks, existingCategories);
    return of(localResult);
  }

  // ==================== PARSING HELPERS ====================

  private trimTrailingEmptyRows(matrix: any[][]): any[][] {
    let lastNonEmpty = -1;
    const maxScan = Math.min(matrix.length, 25000);
    for (let i = 0; i < maxScan; i++) {
      if (!this.isRowEmpty(matrix[i])) {
        lastNonEmpty = i;
      }
    }
    if (lastNonEmpty === -1) return [];
    return matrix.slice(0, lastNonEmpty + 1);
  }

  private isRowEmpty(row: any[]): boolean {
    if (!row || row.length === 0) return true;
    return row.every(cell => cell === null || cell === undefined || String(cell).trim() === '');
  }

  private detectHeaderRowIndex(matrix: any[][]): number {
    const limit = Math.min(matrix.length - 1, 30);
    let bestIdx = -1;
    let bestScore = -1;

    for (let i = 0; i < limit; i++) {
      const row = matrix[i] || [];
      const nonEmpty = row.map(c => this.cellToString(c)).filter(Boolean);
      if (nonEmpty.length < 2) continue;

      let score = 0;
      let keywordHits = 0;

      for (const cell of nonEmpty) {
        const norm = this.normalizeText(cell);
        if (cell.length > 75) {
          score -= 3; // Likely a note/instruction paragraph
          continue;
        }
        if (norm.includes('ejemplo')) {
          score -= 5;
        }
        if (HEADER_KEYWORDS.some(k => norm.includes(k))) {
          keywordHits++;
          score += 4;
        } else if (isNaN(Number(cell.replace(/[,$.\-\s]/g, '')))) {
          score += 1;
        }
      }

      // Must look like a header (at least 1 keyword hit or >= 3 text columns)
      if (keywordHits === 0 && nonEmpty.length < 3) continue;

      // Prefer rows that have a non-empty data row right below
      const nextRow = matrix[i + 1];
      if (nextRow && !this.isRowEmpty(nextRow)) {
        score += 2;
      }

      if (score > bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }

    return bestScore > 2 ? bestIdx : -1;
  }

  private cellToString(val: any): string {
    if (val === null || val === undefined) return '';
    if (val instanceof Date && !isNaN(val.getTime())) {
      return val.toISOString().split('T')[0];
    }
    return String(val).trim();
  }

  private normalizeCellValue(val: any): any {
    if (val instanceof Date && !isNaN(val.getTime())) {
      return val.toISOString().split('T')[0];
    }
    if (typeof val === 'string') {
      return val.trim();
    }
    return val;
  }

  // ==================== MULTI-MODULE ANALYZER ====================

  private analyzeLocally(
    workbooks: ParsedExcelWorkbook[],
    existingCategories: AiCategoryOption[]
  ): ExcelAnalysisResult {
    const warnings: string[] = [];
    const sheetDetections: SheetDetectionSummary[] = [];
    const categories: ExcelCategoryProposal[] = [];
    const movements: ExcelMovementProposal[] = [];
    const invoices: ExcelInvoiceProposal[] = [];
    const payables: ExcelPayableProposal[] = [];
    const fixedAssets: ExcelFixedAssetProposal[] = [];
    const employees: ExcelEmployeeProposal[] = [];
    const taxes: ExcelTaxProposal[] = [];

    const existingCatByNorm = new Map<string, AiCategoryOption>();
    existingCategories.forEach(c => {
      existingCatByNorm.set(this.normalizeText(c.nombre), c);
    });

    const proposedCatSet = new Set<string>();

    for (const wb of workbooks) {
      if (wb.sheets.length === 0) {
        warnings.push(`"${wb.fileName}" no tiene tablas detectables.`);
        continue;
      }

      const hasMonthlyBankSheet = wb.sheets.some(s => {
        const sn = this.normalizeText(s.sheetName);
        return sn.includes('banca') || sn.includes('movimientos bancarios') || sn === 'mov. 2026';
      });

      // Pass 1: Extract categories first so movements can match against them
      for (const sheet of wb.sheets) {
        if (sheet.rawMatrix && this.isPeachtreeFinancialStatementMatrix(sheet.rawMatrix)) {
          const { cats, movs, label } = this.extractPeachtreeFinancialStatement(sheet, existingCategories, existingCatByNorm, proposedCatSet);
          categories.push(...cats);
          movements.push(...movs);
          sheetDetections.push({
            workbookName: wb.fileName,
            sheetName: sheet.sheetName,
            module: 'movimientos',
            rowCount: movs.length,
            note: `${label}: ${cats.length} cuentas y ${movs.length} movimientos detectados`
          });
          continue;
        }
        if (this.isPeachtreeChartSheet(sheet)) {
          const extracted = this.extractPeachtreeCategories(sheet, existingCatByNorm, proposedCatSet);
          categories.push(...extracted);
          sheetDetections.push({
            workbookName: wb.fileName,
            sheetName: sheet.sheetName,
            module: 'categorias',
            rowCount: extracted.length,
            note: `Peachtree / Sage 50 CHART: ${extracted.length} cuentas detectadas (${extracted.filter(c => !c.alreadyExists).length} nuevas)`
          });
          continue;
        }
        const module = this.detectSheetModule(sheet);
        if (module === 'categorias') {
          const extracted = this.extractCategories(sheet, existingCatByNorm, proposedCatSet);
          categories.push(...extracted);
          sheetDetections.push({
            workbookName: wb.fileName,
            sheetName: sheet.sheetName,
            module: 'categorias',
            rowCount: extracted.length,
            note: `${extracted.length} categorías detectadas (${extracted.filter(c => !c.alreadyExists).length} nuevas)`
          });
        }
      }

      // Pass 2: Extract other modules
      for (const sheet of wb.sheets) {
        if (sheet.rawMatrix && this.isPeachtreeFinancialStatementMatrix(sheet.rawMatrix)) continue;
        if (this.isPeachtreeChartSheet(sheet)) continue;
        if (this.isPeachtreeJournalSheet(sheet)) {
          const extracted = this.extractPeachtreeJournalMovements(sheet, existingCategories, categories);
          movements.push(...extracted);
          sheetDetections.push({
            workbookName: wb.fileName,
            sheetName: sheet.sheetName,
            module: 'movimientos',
            rowCount: extracted.length,
            note: `Peachtree / Sage 50 GENERAL: ${extracted.length} asientos (contrapartida de caja deduplicada)`
          });
          continue;
        }
        const module = this.detectSheetModule(sheet);
        if (module === 'categorias') continue;

        if (module === 'movimientos') {
          const isDerivedJournal =
            hasMonthlyBankSheet &&
            this.normalizeText(sheet.sheetName).includes('movimientos_contables');
          const extracted = this.extractMovements(
            sheet,
            existingCategories,
            categories,
            isDerivedJournal
          );
          movements.push(...extracted);
          sheetDetections.push({
            workbookName: wb.fileName,
            sheetName: sheet.sheetName,
            module: 'movimientos',
            rowCount: extracted.length,
            note: isDerivedJournal
              ? `${extracted.length} asientos contables derivados (desmarcados para no duplicar banca mensual)`
              : `${extracted.length} movimientos detectados`
          });
        } else if (module === 'cxc') {
          const extracted = this.extractInvoices(sheet);
          invoices.push(...extracted);
          sheetDetections.push({
            workbookName: wb.fileName,
            sheetName: sheet.sheetName,
            module: 'cxc',
            rowCount: extracted.length,
            note: extracted.length > 0
              ? `${extracted.length} facturas / cuentas por cobrar`
              : 'Sin registros reales (solo filas de ejemplo o vacías)'
          });
        } else if (module === 'cxp') {
          const extracted = this.extractPayables(sheet);
          payables.push(...extracted);
          sheetDetections.push({
            workbookName: wb.fileName,
            sheetName: sheet.sheetName,
            module: 'cxp',
            rowCount: extracted.length,
            note: extracted.length > 0
              ? `${extracted.length} cuentas por pagar`
              : 'Sin registros reales (solo filas de ejemplo o vacías)'
          });
        } else if (module === 'activos') {
          const extracted = this.extractFixedAssets(sheet);
          fixedAssets.push(...extracted);
          sheetDetections.push({
            workbookName: wb.fileName,
            sheetName: sheet.sheetName,
            module: 'activos',
            rowCount: extracted.length,
            note: extracted.length > 0
              ? `${extracted.length} activos fijos`
              : 'Sin registros reales (solo filas de ejemplo o vacías)'
          });
        } else if (module === 'planilla') {
          const extracted = this.extractEmployees(sheet);
          employees.push(...extracted);
          sheetDetections.push({
            workbookName: wb.fileName,
            sheetName: sheet.sheetName,
            module: 'planilla',
            rowCount: extracted.length,
            note: extracted.length > 0
              ? `${extracted.length} registros de planilla / nómina`
              : 'Sin registros reales (solo filas de ejemplo o vacías)'
          });
        } else if (module === 'impuestos') {
          const extracted = this.extractTaxes(sheet);
          taxes.push(...extracted);
          sheetDetections.push({
            workbookName: wb.fileName,
            sheetName: sheet.sheetName,
            module: 'impuestos',
            rowCount: extracted.length,
            note: extracted.length > 0
              ? `${extracted.length} parámetros o registros fiscales`
              : 'Hoja informativa / sin tasas editables'
          });
        } else {
          sheetDetections.push({
            workbookName: wb.fileName,
            sheetName: sheet.sheetName,
            module: 'resumen',
            rowCount: sheet.totalRawRows,
            note: 'Hoja de resumen, reporte o control (se calcula automáticamente en NOX)'
          });
        }
      }
    }

    const activeMovs = movements.filter(m => m.selected).length;
    const newCats = categories.filter(c => !c.alreadyExists && c.selected).length;
    const parts: string[] = [];
    if (newCats > 0 || categories.length > 0) parts.push(`${categories.length} categorías (${newCats} nuevas)`);
    if (movements.length > 0) parts.push(`${movements.length} movimientos (${activeMovs} listos)`);
    if (invoices.length > 0) parts.push(`${invoices.length} CxC`);
    if (payables.length > 0) parts.push(`${payables.length} CxP`);
    if (fixedAssets.length > 0) parts.push(`${fixedAssets.length} activos fijos`);
    if (employees.length > 0) parts.push(`${employees.length} nómina`);
    if (taxes.length > 0) parts.push(`${taxes.length} impuestos`);

    const summary = parts.length > 0
      ? `IA detectó ${workbooks.length} archivo(s): ${parts.join(' · ')}.`
      : `Se leyeron ${workbooks.length} archivo(s), pero no se encontraron registros importables nuevos.`;

    return {
      summary,
      source: 'smart-local',
      warnings,
      sheetDetections,
      movements,
      categories,
      invoices,
      payables,
      fixedAssets,
      employees,
      taxes
    };
  }

  private detectSheetModule(sheet: ParsedExcelSheet): ExcelModuleType {
    const name = this.normalizeText(sheet.sheetName);
    const hdrs = sheet.headers.map(h => this.normalizeText(h));
    const hasHdr = (kw: string) => hdrs.some(h => h.includes(kw));

    // Explicit summary / report / control sheets
    if (
      name.includes('control') ||
      name.includes('regla') ||
      name.includes('estado_resultados') ||
      name.includes('estado de resultados') ||
      name.includes('balance_general') ||
      name.includes('balance general') ||
      name.includes('flujo_caja') ||
      name.includes('conciliacion') ||
      name.includes('detalle_pendientes') ||
      name.includes('dashboard') ||
      name.includes('junta_directiva') ||
      name.includes('junta directiva') ||
      name === 'panel' ||
      name.includes('horas_extras') ||
      name.includes('horas extras') ||
      name.includes('comprobante') ||
      name.includes('decimo_tercer') ||
      name.includes('decimo tercer') ||
      name.includes('vacacion') ||
      name.includes('deducciones_aportes') ||
      name.includes('deducciones y aportes') ||
      name.includes('he_resumen') ||
      name.includes('historico') ||
      name.includes('informe') ||
      name.includes('alerta') ||
      name.includes('configuracion') ||
      name.includes('bitacora') ||
      name.includes('datos grafico') ||
      name.includes('nota') ||
      name.includes('resumen') ||
      name.includes('guia') ||
      name.includes('instruccion')
    ) {
      return 'resumen';
    }

    // Catalog / Categories
    if (
      name.includes('catalogo') ||
      name.includes('categoria') ||
      (hasHdr('codigo') && hasHdr('cuenta') && (hasHdr('naturaleza') || hasHdr('estado financiero'))) ||
      (hasHdr('categoria') && hasHdr('grupo') && hasHdr('signo') && !hasHdr('fecha'))
    ) {
      return 'categorias';
    }

    // CxC / Invoices
    if (
      name.includes('cxc') ||
      name.includes('cobrar') ||
      name.includes('factur') ||
      (hasHdr('cliente') && (hasHdr('factura') || hasHdr('vencimiento')))
    ) {
      return 'cxc';
    }

    // CxP / Payables
    if (
      name.includes('cxp') ||
      name.includes('pagar') ||
      (hasHdr('proveedor') && (hasHdr('factura') || hasHdr('vencimiento') || hasHdr('saldo')))
    ) {
      return 'cxp';
    }

    // Activos Fijos
    if (
      name.includes('activos_fijos') ||
      name.includes('activos fijos') ||
      name.includes('depreciacion') ||
      (hasHdr('vida util') && hasHdr('costo'))
    ) {
      return 'activos';
    }

    // Payroll
    if (
      name.includes('planilla') ||
      name.includes('nomina') ||
      name.includes('colaborador') ||
      name.includes('empleado') ||
      ((hasHdr('empleado') || hasHdr('colaborador') || hasHdr('nombre completo')) &&
        (hasHdr('salario') || hasHdr('sueldo') || hasHdr('tasa por hora')))
    ) {
      return 'planilla';
    }

    // Taxes
    if (
      name.includes('impuesto') ||
      name.includes('itbms') ||
      name.includes('fiscal')
    ) {
      return 'impuestos';
    }

    // Bank / Accounting Movements
    if (
      name.includes('banca') ||
      name.includes('movimiento') ||
      name.includes('mov.') ||
      name.includes('diario') ||
      ((hasHdr('fecha') || hasHdr('mes')) &&
        (hasHdr('debito') || hasHdr('credito') || hasHdr('entrada') || hasHdr('salida') || hasHdr('monto') || hasHdr('neto')))
    ) {
      return 'movimientos';
    }

    return 'resumen';
  }

  // ==================== MODULE EXTRACTORS ====================

  private extractCategories(
    sheet: ParsedExcelSheet,
    existingByNorm: Map<string, AiCategoryOption>,
    proposedSet: Set<string>
  ): ExcelCategoryProposal[] {
    const out: ExcelCategoryProposal[] = [];

    sheet.rows.forEach((row, idx) => {
      if (this.isExampleOrTotalRow(row)) return;

      const code = this.pickField(row, ['codigo', 'cod', 'code']);
      const name = this.pickField(row, ['cuenta', 'categoria', 'nombre', 'rubro']);
      if (!this.isValidCategoryName(name)) return;

      const levelType = this.normalizeText(this.pickField(row, ['tipo']));
      if (levelType && !['detalle', ''].includes(levelType)) {
        // Skip TITULO / GRUPO / SUBGRUPO summary accounts
        return;
      }

      if (code === '9999') {
        return;
      }

      const normName = this.normalizeText(name);
      if (proposedSet.has(normName)) return;
      proposedSet.add(normName);

      const groupHint = [
        this.pickField(row, ['grupo']),
        this.pickField(row, ['estado financiero']),
        this.pickField(row, ['naturaleza']),
        this.pickField(row, ['signo'])
      ]
        .filter(Boolean)
        .join(' ');

      const tipo = this.mapGroupToAccountType(groupHint, name);
      const exists = existingByNorm.has(normName);

      out.push({
        id: `cat-${sheet.workbookName}-${sheet.sheetName}-${idx}`,
        selected: !exists,
        workbookName: sheet.workbookName,
        sheetName: sheet.sheetName,
        code: code || undefined,
        name,
        tipo,
        alreadyExists: exists,
        reason: exists
          ? 'Ya existe en el catálogo del cliente'
          : `Detectada en ${sheet.sheetName} (${groupHint || tipo})`
      });
    });

    return out;
  }

  private extractMovements(
    sheet: ParsedExcelSheet,
    existingCategories: AiCategoryOption[],
    proposedCategories: ExcelCategoryProposal[],
    isDerivedJournal: boolean
  ): ExcelMovementProposal[] {
    const out: ExcelMovementProposal[] = [];

    sheet.rows.forEach((row, idx) => {
      if (this.isExampleOrTotalRow(row)) return;

      const dateRaw = this.pickField(row, ['fecha', 'date']);
      const date = this.formatDate(dateRaw);

      const descMain = this.pickField(row, [
        'descripcion bancaria original',
        'descripcion bancaria',
        'descripcion',
        'concepto',
        'detalle',
        'glosa'
      ]);
      const rawCounterparty = this.pickField(row, ['contraparte', 'beneficiario', 'tercero', 'proveedor', 'cliente']);
      const counterparty = rawCounterparty && !/^\d+(\.\d+)?$/.test(rawCounterparty.trim()) && rawCounterparty.trim().length >= 2
        ? rawCounterparty.trim()
        : '';
      const reference = this.pickField(row, ['referencia', 'ref']);

      const entrada = this.parseAmount(this.pickField(row, ['entrada', 'credito', 'abono', 'ingreso']));
      const salida = this.parseAmount(this.pickField(row, ['salida', 'debito', 'cargo', 'egreso']));
      const neto = this.parseAmount(this.pickField(row, ['monto neto', 'neto', 'monto', 'importe', 'valor']));

      let amount = 0;
      let direction: 'in' | 'out' = 'out';
      if (entrada > 0 && salida === 0) {
        amount = entrada;
        direction = 'in';
      } else if (salida > 0 && entrada === 0) {
        amount = salida;
        direction = 'out';
      } else if (neto !== 0) {
        amount = Math.abs(neto);
        direction = neto >= 0 ? 'in' : 'out';
      }

      if (!amount || amount <= 0) return;

      const rawCatFromSheet = this.pickField(row, ['categoria', 'nombre de la cuenta', 'cuenta contable']);
      const catFromSheet = this.isValidCategoryName(rawCatFromSheet) ? rawCatFromSheet : '';
      const groupFromSheet = this.pickField(row, ['grupo', 'clasificacion flujo', 'ingreso/egreso', 'tipo']);
      const codeFromSheet = this.pickField(row, ['cuenta contable', 'codigo']);
      const statusFromSheet = this.normalizeText(this.pickField(row, ['estado clasificacion', 'base de la clasificacion']));

      const normGroup = this.normalizeText(groupFromSheet);
      const normCat = this.normalizeText(catFromSheet);
      const isExcluded =
        normGroup.includes('excluido') ||
        normCat.includes('transferencia entre cuentas propias') ||
        normCat.includes('reversion') ||
        normGroup.includes('transferencia');

      const needsReview =
        codeFromSheet === '9999' ||
        statusFromSheet.includes('pendiente') ||
        normCat.includes('por clasificar') ||
        normCat.includes('por identificar') ||
        !catFromSheet;

      const descAlreadyHasCounterparty =
        counterparty && this.normalizeText(descMain).includes(this.normalizeText(counterparty));
      const fullDesc = [descMain, counterparty && !descAlreadyHasCounterparty ? `(${counterparty})` : '']
        .filter(Boolean)
        .join(' ') || counterparty || catFromSheet || `Movimiento ${idx + 1}`;

      const tipo = this.resolveMovementType(groupFromSheet, catFromSheet, fullDesc, direction);
      const isContraExpense = direction === 'in' && (tipo === 'Gasto' || tipo === 'Costo');
      const isContraIncome = direction === 'out' && tipo === 'Ingreso';
      const roundedAmount = Math.round(amount * 100) / 100;
      const signedAmount = (isContraExpense || isContraIncome) ? -roundedAmount : roundedAmount;

      const matchedExisting = this.findMatchingCategory(
        catFromSheet || fullDesc,
        tipo,
        existingCategories
      );

      let suggestedCatName = matchedExisting?.nombre || catFromSheet || '';
      if (!this.isValidCategoryName(suggestedCatName)) {
        suggestedCatName = this.inferFallbackCategoryName(fullDesc, tipo, existingCategories, proposedCategories);
      }

      const status: 'ready' | 'review' | 'excluded' = isExcluded
        ? 'excluded'
        : needsReview
          ? 'review'
          : 'ready';

      const reasonParts: string[] = [];
      if (isExcluded) reasonParts.push('Movimiento excluido / transferencia interna');
      else if (needsReview) reasonParts.push('Pendiente de clasificación en Excel; IA sugiere categoría');
      else reasonParts.push(`Clasificado desde ${sheet.sheetName}`);
      if (isContraExpense) reasonParts.push('Reembolso / devolución (descuenta del gasto neto)');
      else if (isContraIncome) reasonParts.push('Devolución / nota de crédito (descuenta del ingreso neto)');
      if (isDerivedJournal) reasonParts.push('Asiento derivado');

      out.push({
        id: `mov-${sheet.workbookName}-${sheet.sheetName}-${idx}`,
        selected: !isExcluded && !isDerivedJournal,
        workbookName: sheet.workbookName,
        sheetName: sheet.sheetName,
        rowNumber: idx + sheet.headerRowIndex + 1,
        date,
        description: fullDesc.slice(0, 180),
        counterparty: counterparty || undefined,
        reference: reference || undefined,
        amount: signedAmount,
        tipo,
        categoryId: matchedExisting ? matchedExisting.id : null,
        suggestedCategoryName: suggestedCatName,
        confidence: isExcluded ? 0.95 : needsReview ? 0.62 : 0.92,
        reason: reasonParts.join(' · '),
        status
      });
    });

    return out;
  }

  private extractInvoices(sheet: ParsedExcelSheet): ExcelInvoiceProposal[] {
    const out: ExcelInvoiceProposal[] = [];

    sheet.rows.forEach((row, idx) => {
      if (this.isExampleOrTotalRow(row)) return;

      const cliente = this.pickField(row, ['cliente', 'razon social', 'deudor', 'nombre']);
      const monto = this.parseAmount(this.pickField(row, ['saldo', 'total', 'monto', 'subtotal', 'importe']));
      if (!cliente || monto <= 0) return;

      const facturaNum = this.pickField(row, ['factura', 'numero']);
      const obs = this.pickField(row, ['observacion', 'concepto', 'descripcion', 'detalle']);
      const concepto = [facturaNum, obs].filter(Boolean).join(' - ') || `Factura ${cliente}`;
      const emision = this.formatDate(this.pickField(row, ['fecha emision', 'fecha', 'emision']));
      const vencimiento = this.formatDate(this.pickField(row, ['fecha vencimiento', 'vencimiento'])) || emision;
      const iva = this.parseAmount(this.pickField(row, ['iva', 'itbms', 'impuesto %'])) || 0;
      const estadoRaw = this.normalizeText(this.pickField(row, ['estado']));
      const estado: 'Pendiente' | 'Pagada' | 'Vencida' = estadoRaw.includes('pagad') || estadoRaw.includes('cobrad')
        ? 'Pagada'
        : estadoRaw.includes('vencid')
          ? 'Vencida'
          : 'Pendiente';

      out.push({
        id: `cxc-${sheet.workbookName}-${sheet.sheetName}-${idx}`,
        selected: true,
        workbookName: sheet.workbookName,
        sheetName: sheet.sheetName,
        cliente_final: cliente,
        concepto,
        fecha_emision: emision,
        fecha_vencimiento: vencimiento,
        subtotal: Math.round(monto * 100) / 100,
        iva_porcentaje: iva > 0 && iva <= 30 ? iva : 0,
        estado,
        reason: `Cuenta por cobrar detectada en ${sheet.sheetName}`
      });
    });

    return out;
  }

  private extractEmployees(sheet: ParsedExcelSheet): ExcelEmployeeProposal[] {
    const out: ExcelEmployeeProposal[] = [];
    const normSheet = this.normalizeText(sheet.sheetName);
    const isMasterSheet =
      (normSheet.includes('colaborador') || normSheet.includes('empleado')) &&
      !normSheet.includes('planilla') &&
      !normSheet.includes('nomina');

    sheet.rows.forEach((row, idx) => {
      if (this.isExampleOrTotalRow(row)) return;

      const fullName = this.pickField(row, ['nombre completo', 'colaborador', 'empleado', 'nombre']);
      if (!fullName || fullName.startsWith('(') || fullName.startsWith('—') || fullName.startsWith('-')) return;
      const normName = this.normalizeText(fullName);
      if (normName.includes('seleccione') || normName.includes('sin colaborador') || normName === 'total') return;

      const apellido = this.pickField(row, ['apellido', 'apellidos']);
      const codigo = this.pickField(row, ['codigo', 'cod']);
      const cedula = this.pickField(row, ['cedula', 'identificacion', 'id']);
      const estadoRaw = this.pickField(row, ['estado', 'estado del colaborador']);
      const estadoNorm = this.normalizeText(estadoRaw);

      const salarioMensual = this.parseAmount(this.pickField(row, ['salario mensual', 'sueldo mensual']));
      const salarioBrutoCol = this.parseAmount(this.pickField(row, ['salario bruto', 'bruto computable', 'bruto']));
      const salarioPeriodoCol = this.parseAmount(
        this.pickField(row, ['salario del periodo', 'salario base del periodo', 'salario base', 'salario', 'sueldo'])
      );
      const extras = this.parseAmount(this.pickField(row, ['horas extras y recargos', 'horas extras', 'sobretiempo']));
      const bonos = this.parseAmount(this.pickField(row, ['bonificaciones salariales', 'bonificaciones', 'bono']));
      const otrosIng = this.parseAmount(this.pickField(row, ['otros ingresos']));

      let salarioBruto = 0;
      if (salarioBrutoCol > 0) {
        // SALARIO BRUTO already includes base + extras + bonos
        salarioBruto = salarioBrutoCol;
      } else if (salarioPeriodoCol > 0) {
        salarioBruto = salarioPeriodoCol + extras + bonos + otrosIng;
      } else if (salarioMensual > 0) {
        salarioBruto = salarioMensual;
      }

      if (salarioBruto <= 0) return;

      let nombre = fullName;
      let last = apellido;
      if (!last && fullName.includes(' ')) {
        const parts = fullName.trim().split(/\s+/);
        nombre = parts[0];
        last = parts.slice(1).join(' ');
      }

      const totalDedCol = this.parseAmount(this.pickField(row, ['total deducciones', 'total trabajador']));
      let totalDeducciones = 0;
      if (totalDedCol > 0) {
        totalDeducciones = totalDedCol;
      } else {
        const dedCss = this.parseAmount(this.pickField(row, ['seguro social (9.75%)', 'css obrero', 'css trabajador', 'seguro social']));
        const dedSe = this.parseAmount(this.pickField(row, ['seguro educativo (1.25%)', 'seguro educativo obrero', 'se trabajador', 'seguro educativo']));
        const dedIsr = this.parseAmount(this.pickField(row, ['impuesto sobre la renta', 'isr']));
        const dedOtros = this.parseAmount(this.pickField(row, ['otras deducciones autorizadas', 'otras deducciones', 'otros descuentos']));
        totalDeducciones = dedCss + dedSe + dedIsr + dedOtros;
      }
      totalDeducciones = Math.round(totalDeducciones * 100) / 100;

      const netoExcel = this.parseAmount(this.pickField(row, ['salario neto a pagar', 'salario neto', 'neto pagado', 'neto a pagar', 'neto']));
      const salarioNeto = netoExcel > 0 ? netoExcel : Math.max(0, Math.round((salarioBruto - totalDeducciones) * 100) / 100);
      const costoEmpleador = this.parseAmount(this.pickField(row, ['costo total empleador', 'costo para la empresa', 'costo empleador']));

      const periodoRaw = this.pickField(row, ['periodo']);
      const quincenaRaw = this.normalizeText(this.pickField(row, ['quincena']));
      const desdeRaw = this.pickField(row, ['desde', 'periodo inicio', 'fecha inicio']);
      const hastaRaw = this.pickField(row, ['hasta', 'periodo fin', 'fecha fin']);
      const fallbackPeriod = this.resolvePayrollPeriod(periodoRaw, quincenaRaw);
      const inicio = desdeRaw ? this.formatDate(desdeRaw) : fallbackPeriod.inicio;
      const fin = hastaRaw ? this.formatDate(hastaRaw) : fallbackPeriod.fin;

      const cargo =
        this.pickField(row, ['cargo', 'puesto', 'posicion', 'departamento']) ||
        (cedula ? `Céd. ${cedula}` : 'Colaborador');
      const ingresoRaw = this.pickField(row, ['fecha de ingreso', 'fecha ingreso', 'ingreso']);
      const ingreso = ingresoRaw ? this.formatDate(ingresoRaw) : new Date().toISOString().split('T')[0];
      const fechaPagoRaw = this.pickField(row, ['fecha de pago', 'fecha pago']);
      const fechaPago = fechaPagoRaw ? this.formatDate(fechaPagoRaw) : fin;
      const referencia = this.pickField(row, ['referencia de pago', 'referencia']);

      const isConfirmed = !estadoNorm || estadoNorm === 'activo' || estadoNorm === 'borrador' || estadoNorm === 'pagada' || estadoNorm === 'cerrada';
      const hasPaymentData = !isMasterSheet && Boolean(periodoRaw || desdeRaw || totalDeducciones > 0 || netoExcel > 0);

      out.push({
        id: `emp-${sheet.workbookName}-${sheet.sheetName}-${idx}`,
        selected: isConfirmed,
        workbookName: sheet.workbookName,
        sheetName: sheet.sheetName,
        codigo: codigo || undefined,
        cedula: cedula || undefined,
        estado: estadoRaw || 'Activo',
        periodo: periodoRaw || undefined,
        nombre,
        apellido: last || '-',
        cargo,
        salario_base: Math.round(salarioBruto * 100) / 100,
        salario_mensual: salarioMensual > 0 ? Math.round(salarioMensual * 100) / 100 : undefined,
        horas_extras: extras > 0 ? Math.round(extras * 100) / 100 : 0,
        deducciones: totalDeducciones,
        salario_neto: Math.round(salarioNeto * 100) / 100,
        costo_empleador: costoEmpleador > 0 ? Math.round(costoEmpleador * 100) / 100 : undefined,
        referencia: referencia || undefined,
        fecha_ingreso: ingreso,
        periodo_inicio: inicio,
        periodo_fin: fin,
        fecha_pago: fechaPago,
        registrarPago: hasPaymentData,
        reflejarEnContabilidad: false,
        isMasterOnly: isMasterSheet,
        reason: isMasterSheet
          ? `Base maestra (${sheet.sheetName})${codigo ? ' · ' + codigo : ''}`
          : `Planilla ${periodoRaw || `${inicio} a ${fin}`} (${sheet.sheetName})`
      });
    });

    return out;
  }

  private extractPayables(sheet: ParsedExcelSheet): ExcelPayableProposal[] {
    const out: ExcelPayableProposal[] = [];

    sheet.rows.forEach((row, idx) => {
      if (this.isExampleOrTotalRow(row)) return;

      const proveedor = this.pickField(row, ['proveedor', 'acreedor', 'razon social', 'nombre']);
      const monto = this.parseAmount(this.pickField(row, ['monto', 'total', 'saldo', 'importe']));
      if (!proveedor || monto <= 0) return;

      const pagado = this.parseAmount(this.pickField(row, ['pagado', 'abonado']));
      const saldoRaw = this.parseAmount(this.pickField(row, ['saldo', 'pendiente']));
      const saldo = saldoRaw > 0 ? saldoRaw : Math.max(0, Math.round((monto - pagado) * 100) / 100);
      const factura = this.pickField(row, ['factura', 'numero', 'referencia']) || `CXP-${idx + 1}`;
      const emision = this.formatDate(this.pickField(row, ['fecha emision', 'fecha', 'emision']));
      const vencimiento = this.formatDate(this.pickField(row, ['fecha vencimiento', 'vencimiento'])) || emision;
      const obs = this.pickField(row, ['observacion', 'concepto', 'detalle']);
      const estadoRaw = this.normalizeText(this.pickField(row, ['estado']));
      const estado: 'Pendiente' | 'Pagada' | 'Vencida' =
        estadoRaw.includes('pagad') || saldo <= 0
          ? 'Pagada'
          : estadoRaw.includes('vencid')
            ? 'Vencida'
            : 'Pendiente';

      out.push({
        id: `cxp-${sheet.workbookName}-${sheet.sheetName}-${idx}`,
        selected: true,
        workbookName: sheet.workbookName,
        sheetName: sheet.sheetName,
        proveedor,
        factura,
        fecha_emision: emision,
        fecha_vencimiento: vencimiento,
        monto: Math.round(monto * 100) / 100,
        pagado: Math.round(pagado * 100) / 100,
        saldo: Math.round(saldo * 100) / 100,
        estado,
        observacion: obs,
        reason: `Cuenta por pagar detectada en ${sheet.sheetName}`
      });
    });

    return out;
  }

  private extractFixedAssets(sheet: ParsedExcelSheet): ExcelFixedAssetProposal[] {
    const out: ExcelFixedAssetProposal[] = [];

    sheet.rows.forEach((row, idx) => {
      if (this.isExampleOrTotalRow(row)) return;

      const descripcion = this.pickField(row, ['descripcion', 'activo', 'nombre', 'equipo']);
      const costo = this.parseAmount(this.pickField(row, ['costo', 'valor adquisicion', 'monto']));
      if (!descripcion || costo <= 0) return;

      const codigo = this.pickField(row, ['codigo', 'cod']) || `AF-${idx + 1}`;
      const fecha = this.formatDate(this.pickField(row, ['fecha adquisicion', 'fecha', 'adquisicion']));
      const residual = this.parseAmount(this.pickField(row, ['valor residual', 'residual']));
      const vida = this.parseAmount(this.pickField(row, ['vida util', 'vida'])) || 5;
      const meses = this.parseAmount(this.pickField(row, ['meses transcurridos', 'meses'])) || 0;
      const depAcum = this.parseAmount(this.pickField(row, ['depreciacion acumulada', 'acumulada'])) || 0;
      const estado = this.pickField(row, ['estado']) || 'En uso';

      out.push({
        id: `af-${sheet.workbookName}-${sheet.sheetName}-${idx}`,
        selected: true,
        workbookName: sheet.workbookName,
        sheetName: sheet.sheetName,
        codigo,
        descripcion,
        fecha_adquisicion: fecha,
        costo: Math.round(costo * 100) / 100,
        valor_residual: Math.round(residual * 100) / 100,
        vida_util: vida,
        meses_transcurridos: Math.round(meses),
        depreciacion_acumulada: Math.round(depAcum * 100) / 100,
        estado,
        reason: `Activo fijo detectado en ${sheet.sheetName}`
      });
    });

    return out;
  }

  private extractTaxes(sheet: ParsedExcelSheet): ExcelTaxProposal[] {
    const out: ExcelTaxProposal[] = [];

    sheet.rows.forEach((row, idx) => {
      if (this.isExampleOrTotalRow(row)) return;

      const label = this.pickField(row, ['tipo de impuesto', 'impuesto', 'tipo', 'concepto', 'descripcion', 'nombre']);
      const base = this.parseAmount(this.pickField(row, ['base imponible', 'base']));
      const declared = this.parseAmount(this.pickField(row, ['monto declarado', 'monto', 'saldo', 'total', 'valor']));
      const paid = this.parseAmount(this.pickField(row, ['monto pagado', 'pagado']));
      const amount = declared > 0 ? declared : paid;
      let rate = this.parseAmount(this.pickField(row, ['tasa', 'porcentaje', 'iva', 'itbms', 'retencion']));

      if (!label || (amount <= 0 && rate <= 0)) return;
      if (rate <= 0 && base > 0 && amount > 0) {
        const computed = Math.round((amount / base) * 10000) / 100;
        if (computed > 0 && computed <= 30) rate = computed;
      }

      const norm = this.normalizeText(label);
      const isRet = norm.includes('retencion') || norm.includes('isr');
      const fecha = this.formatDate(this.pickField(row, ['fecha']));
      const periodo = this.pickField(row, ['periodo declarado', 'periodo']);
      const fechaPago = this.formatDate(this.pickField(row, ['fecha de pago', 'fecha pago']));
      const referencia = this.pickField(row, ['referencia', 'ref']);
      const banco = this.pickField(row, ['banco']);
      const estado = this.pickField(row, ['estado']) || (paid >= amount && amount > 0 ? 'Pagado' : 'Pendiente');
      const observacion = this.pickField(row, ['observacion', 'nota']);

      out.push({
        id: `tax-${sheet.workbookName}-${sheet.sheetName}-${idx}`,
        selected: true,
        workbookName: sheet.workbookName,
        sheetName: sheet.sheetName,
        label,
        fecha,
        periodo_declarado: periodo,
        base_imponible: Math.round(base * 100) / 100,
        monto_declarado: Math.round(declared * 100) / 100,
        monto_pagado: Math.round(paid * 100) / 100,
        fecha_pago: fechaPago,
        referencia,
        banco,
        estado,
        observacion,
        iva_porcentaje: !isRet && rate > 0 && rate <= 30 ? rate : 7,
        retencion_porcentaje: isRet && rate > 0 && rate <= 30 ? rate : 0,
        amount: Math.round(amount * 100) / 100,
        reason: `Declaración / registro fiscal en ${sheet.sheetName}`
      });
    });

    return out;
  }

  private isValidCategoryName(name: string): boolean {
    const cleaned = (name || '').trim();
    if (!cleaned) return false;
    if (/^\d+(\.\d+)?$/.test(cleaned)) return false; // Reject "0" or pure numbers
    const norm = this.normalizeText(cleaned);
    if (['-', 'na', 'n/a', 'null', 'undefined', 'ninguna', 'ninguno'].includes(norm)) return false;
    if (norm.includes('por clasificar')) return false;
    return true;
  }

  private resolvePayrollPeriod(periodoRaw: string, quincenaRaw: string): { inicio: string; fin: string } {
    const today = new Date().toISOString().split('T')[0];
    const qMatch = (periodoRaw || '').match(/(\d{4})[-/](\d{1,2})[-/\s]?q([12])/i);
    if (qMatch) {
      const year = Number(qMatch[1]);
      const month = Number(qMatch[2]);
      const padM = String(month).padStart(2, '0');
      const lastDay = new Date(year, month, 0).getDate();
      if (qMatch[3] === '1') {
        return { inicio: `${year}-${padM}-01`, fin: `${year}-${padM}-15` };
      }
      return { inicio: `${year}-${padM}-16`, fin: `${year}-${padM}-${String(lastDay).padStart(2, '0')}` };
    }
    const match = (periodoRaw || '').match(/(\d{4})[-/](\d{1,2})/);
    if (!match) return { inicio: today, fin: today };
    const year = Number(match[1]);
    const month = Number(match[2]);
    const padM = String(month).padStart(2, '0');
    const lastDay = new Date(year, month, 0).getDate();

    if (quincenaRaw === 'i' || quincenaRaw === '1' || quincenaRaw.includes('1ra') || quincenaRaw.includes('primera')) {
      return { inicio: `${year}-${padM}-01`, fin: `${year}-${padM}-15` };
    }
    if (quincenaRaw === 'ii' || quincenaRaw === '2' || quincenaRaw.includes('2da') || quincenaRaw.includes('segunda')) {
      return { inicio: `${year}-${padM}-16`, fin: `${year}-${padM}-${String(lastDay).padStart(2, '0')}` };
    }
    return { inicio: `${year}-${padM}-01`, fin: `${year}-${padM}-${String(lastDay).padStart(2, '0')}` };
  }

  // ==================== CLASSIFICATION & UTILS ====================

  private isExampleOrTotalRow(row: Record<string, any>): boolean {
    const values = Object.values(row).map(v => this.normalizeText(String(v ?? '')));
    const firstNonEmpty = values.find(Boolean) || '';
    if (!firstNonEmpty) return true;
    if (
      firstNonEmpty.startsWith('ejemplo') ||
      firstNonEmpty === 'total' ||
      firstNonEmpty.startsWith('totales') ||
      firstNonEmpty.startsWith('subtotal') ||
      firstNonEmpty.startsWith('nota:')
    ) {
      return true;
    }
    return values.some(v => v === 'ejemplo' || v.startsWith('ejemplo -') || v.startsWith('ejemplo:'));
  }

  private mapGroupToAccountType(groupHint: string, nameHint: string): AccountType {
    const text = this.normalizeText(`${groupHint} ${nameHint}`);
    if (text.includes('costo')) return 'Costo';
    if (text.includes('ingreso') || text.includes('venta') || text.includes('entrada')) return 'Ingreso';
    if (text.includes('activo') || text.includes('caja') || text.includes('banco') || text.includes('cxc')) return 'Activo';
    if (text.includes('pasivo') || text.includes('prestamo') || text.includes('por pagar') || text.includes('cxp')) return 'Pasivo';
    if (text.includes('patrimonio') || text.includes('capital') || text.includes('utilidad')) return 'Patrimonio';
    if (text.includes('gasto') || text.includes('egreso') || text.includes('salida')) return 'Gasto';
    return 'Gasto';
  }

  private resolveMovementType(
    groupHint: string,
    catHint: string,
    desc: string,
    direction: 'in' | 'out'
  ): AccountType {
    const g = this.normalizeText(`${groupHint} ${catHint}`);
    if (g.includes('costo')) return 'Costo';
    if (g.includes('prestamo') || g.includes('pasivo') || g.includes('financiamiento')) return 'Pasivo';
    if (g.includes('patrimonio') || g.includes('capital') || g.includes('aporte')) return 'Patrimonio';
    if (g.includes('activo') && !g.includes('venta de activos')) return 'Activo';
    if (g.includes('ingreso operativo') || g.includes('venta') || g.includes('cobro')) return 'Ingreso';
    if (g.includes('gasto operativo') || g.includes('gasto')) return 'Gasto';

    if (direction === 'in') {
      const d = this.normalizeText(desc);
      if (d.includes('prestamo')) return 'Pasivo';
      return 'Ingreso';
    }
    return 'Gasto';
  }

  private findMatchingCategory(
    text: string,
    tipo: AccountType,
    categories: AiCategoryOption[]
  ): AiCategoryOption | null {
    const norm = this.normalizeText(text);
    if (!norm) return null;

    const exact = categories.find(c => this.normalizeText(c.nombre) === norm);
    if (exact) return exact;

    const sameType = categories.filter(c => c.tipo === tipo);
    const partial = sameType.find(c => {
      const cn = this.normalizeText(c.nombre);
      return cn.length >= 4 && (norm.includes(cn) || cn.includes(norm));
    });
    if (partial) return partial;

    return null;
  }

  private inferFallbackCategoryName(
    desc: string,
    tipo: AccountType,
    existing: AiCategoryOption[],
    proposed: ExcelCategoryProposal[]
  ): string {
    const d = this.normalizeText(desc);
    const sameTypeExisting = existing.filter(c => c.tipo === tipo);
    const sameTypeProposed = proposed.filter(c => c.tipo === tipo);

    const keywordMap: { keys: string[]; target: string }[] = [
      { keys: ['nomina', 'planilla', 'salario', 'sueldo', 'quincena'], target: 'Planilla' },
      { keys: ['alquiler', 'arrendamiento', 'renta'], target: 'Alquiler' },
      { keys: ['luz', 'agua', 'internet', 'telefon', 'naturgy', 'ensa', 'idaan', 'cwp'], target: 'Servicios Básicos' },
      { keys: ['combustible', 'gasolina', 'diesel', 'peaje', 'uber', 'transporte'], target: 'Transporte y Combustible' },
      { keys: ['comision', 'itbms', 'banco', 'ach', 'cheque', 'mantenimiento'], target: 'Comisiones Bancarias' },
      { keys: ['impuesto', 'dgi', 'css', 'tributo'], target: 'Impuestos y Tasas' },
      { keys: ['prestamo', 'cuota'], target: 'Préstamos por Pagar' },
      { keys: ['venta', 'factura', 'cobro', 'deposito', 'honorario', 'servicio'], target: 'Ingresos Operativos' }
    ];

    for (const rule of keywordMap) {
      if (rule.keys.some(k => d.includes(k))) {
        const matchEx = sameTypeExisting.find(c => this.normalizeText(c.nombre).includes(this.normalizeText(rule.target)));
        if (matchEx) return matchEx.nombre;
        const matchProp = sameTypeProposed.find(c => this.normalizeText(c.name).includes(this.normalizeText(rule.target)));
        if (matchProp) return matchProp.name;
        return rule.target;
      }
    }

    if (sameTypeExisting.length > 0) return sameTypeExisting[0].nombre;
    return tipo === 'Ingreso' ? 'Ingresos Generales' : tipo === 'Costo' ? 'Costos Operativos' : 'Gastos Generales';
  }

  private pickField(row: Record<string, any>, candidates: string[]): string {
    const keys = Object.keys(row);
    for (const cand of candidates) {
      const exactKey = keys.find(k => this.normalizeText(k) === cand);
      if (exactKey && this.cellToString(row[exactKey]) !== '') {
        return this.cellToString(row[exactKey]);
      }
    }
    for (const cand of candidates) {
      const partialKey = keys.find(k => this.normalizeText(k).includes(cand));
      if (partialKey && this.cellToString(row[partialKey]) !== '') {
        return this.cellToString(row[partialKey]);
      }
    }
    return '';
  }

  private parseAmount(val: any): number {
    if (typeof val === 'number') return isNaN(val) ? 0 : val;
    if (!val) return 0;
    const raw = String(val).trim();
    if (!raw || raw === '-' || raw === 'N/A') return 0;
    const isNegativeParen = raw.startsWith('(') && raw.endsWith(')');
    let cleaned = raw.replace(/[^0-9.,\-]/g, '');
    if (cleaned.includes(',') && cleaned.includes('.')) {
      if (cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.')) {
        cleaned = cleaned.replace(/\./g, '').replace(',', '.');
      } else {
        cleaned = cleaned.replace(/,/g, '');
      }
    } else if (cleaned.includes(',') && !cleaned.includes('.')) {
      const parts = cleaned.split(',');
      cleaned = parts[parts.length - 1].length === 2 ? cleaned.replace(',', '.') : cleaned.replace(/,/g, '');
    }
    const parsed = parseFloat(cleaned);
    if (isNaN(parsed)) return 0;
    return isNegativeParen ? -Math.abs(parsed) : parsed;
  }

  private formatDate(val: any): string {
    if (!val) return new Date().toISOString().split('T')[0];
    if (val instanceof Date && !isNaN(val.getTime())) {
      return val.toISOString().split('T')[0];
    }
    if (typeof val === 'number' && val > 25000 && val < 70000) {
      const utc = new Date(Math.round((val - 25569) * 86400 * 1000));
      if (!isNaN(utc.getTime())) return utc.toISOString().split('T')[0];
    }
    const str = String(val).trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(str)) return str.slice(0, 10);
    const dmy = str.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
    if (dmy) {
      const day = dmy[1].padStart(2, '0');
      const month = dmy[2].padStart(2, '0');
      const year = dmy[3].length === 2 ? `20${dmy[3]}` : dmy[3];
      return `${year}-${month}-${day}`;
    }
    const parsed = new Date(str);
    if (!isNaN(parsed.getTime())) return parsed.toISOString().split('T')[0];
    return new Date().toISOString().split('T')[0];
  }

  private normalizeText(text: string): string {
    return (text || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();
  }

  // ==================== PEACHTREE / SAGE 50 AUTO-DETECTION ====================

  private isPeachtreeFinancialStatementMatrix(matrix: string[][]): boolean {
    const firstCols = matrix.map(r => this.normalizeText(r[0] || ''));
    const has = (t: string) => firstCols.some(c => c === t);
    const hasPeriod = matrix.slice(0, 12).some(r => r.some(c => /^period\s+\d+$/i.test(String(c || '').trim())));
    const isBs = (has('assets') || has('current assets') || has('property and equipment')) &&
      (has('liabilities and capital') || has('current liabilities') || firstCols.some(c => c.startsWith('total assets')));
    const isPl = (has('revenues') || has('income') || has('ingresos')) &&
      (has('expenses') || has('cost of sales') || has('gastos') || has('net income') || hasPeriod);
    return isBs || isPl;
  }

  private extractPeachtreeFinancialStatement(
    sheet: ParsedExcelSheet,
    existingCategories: AiCategoryOption[],
    existingCatByNorm: Map<string, AiCategoryOption>,
    proposedCatSet: Set<string>
  ): { cats: ExcelCategoryProposal[]; movs: ExcelMovementProposal[]; label: string } {
    const matrix = sheet.rawMatrix || [];
    const year = new Date().getFullYear();
    const cats: ExcelCategoryProposal[] = [];
    const movs: ExcelMovementProposal[] = [];

    const firstCols = matrix.map(r => this.normalizeText(r[0] || ''));
    const has = (t: string) => firstCols.some(c => c === t);
    const isBs = (has('assets') || has('current assets')) && (has('liabilities and capital') || has('current liabilities') || firstCols.some(c => c.startsWith('total assets')));

    const ensureCat = (name: string, tipo: AccountType, idx: number) => {
      const norm = this.normalizeText(name);
      const existing = existingCatByNorm.get(norm);
      if (!proposedCatSet.has(norm)) {
        proposedCatSet.add(norm);
        cats.push({
          id: `pt-fs-cat-${sheet.workbookName}-${idx}`,
          selected: !existing,
          workbookName: sheet.workbookName,
          sheetName: sheet.sheetName,
          name,
          tipo,
          alreadyExists: !!existing,
          reason: `Peachtree ${isBs ? 'Balance Sheet' : 'Income Statement'} (${tipo})`
        });
      }
      return existing ? existing.id : null;
    };

    if (isBs) {
      let section: 'none' | 'asset' | 'liab' | 'eq' = 'none';
      matrix.forEach((row, idx) => {
        const label = String(row[0] || '').trim();
        const norm = this.normalizeText(label);
        if (!label) return;
        if (['assets', 'current assets', 'property and equipment', 'other assets', 'activos'].includes(norm)) { section = 'asset'; return; }
        if (['liabilities and capital', 'current liabilities', 'long-term liabilities', 'long term liabilities', 'pasivos'].includes(norm)) { section = 'liab'; return; }
        if (['capital', 'equity', 'patrimonio'].includes(norm)) { section = 'eq'; return; }
        if (/^total\b/.test(norm) || norm === 'net income' || norm === 'utilidad neta' || section === 'none') return;

        let val: number | null = null;
        for (let c = 1; c < row.length; c++) {
          const cell = String(row[c] || '').trim();
          if (cell !== '' && /^-?[\d,.$()]+$/.test(cell)) { val = this.parseAmount(cell); break; }
        }
        if (val === null || Math.abs(val) < 0.005) return;

        const tipo: AccountType = section === 'asset' ? 'Activo' : section === 'liab' ? 'Pasivo' : 'Patrimonio';
        const catId = ensureCat(label, tipo, idx);
        movs.push({
          id: `pt-bs-mov-${sheet.workbookName}-${idx}`,
          selected: true,
          workbookName: sheet.workbookName,
          sheetName: sheet.sheetName,
          rowNumber: idx + 1,
          date: `${year}-12-31`,
          description: `Saldo Balance Peachtree · ${label}`,
          reference: 'BS-PEACHTREE',
          amount: Math.round(val * 100) / 100,
          tipo,
          categoryId: catId,
          suggestedCategoryName: label,
          confidence: 0.96,
          reason: `Peachtree Balance Sheet (${tipo})`,
          status: 'ready'
        });
      });
      return { cats, movs, label: 'Peachtree Balance Sheet' };
    }

    // Income Statement (Period 1..12 or single column)
    const periodCols: { col: number; label: string; date: string }[] = [];
    for (let r = 0; r < Math.min(10, matrix.length); r++) {
      for (let c = 1; c < matrix[r].length; c++) {
        const mPer = /^period\s+(\d{1,2})$/i.exec(String(matrix[r][c] || '').trim());
        if (mPer) {
          const p = Math.max(1, Math.min(12, parseInt(mPer[1], 10)));
          periodCols.push({ col: c, label: `Period ${p}`, date: `${year}-${String(p).padStart(2, '0')}-28` });
        }
      }
      if (periodCols.length > 0) break;
    }
    if (periodCols.length === 0) periodCols.push({ col: 1, label: 'Total', date: `${year}-12-28` });

    let sec: 'none' | 'Ingreso' | 'Costo' | 'Gasto' = 'none';
    matrix.forEach((row, idx) => {
      const label = String(row[0] || '').trim();
      const norm = this.normalizeText(label);
      if (!label) return;
      if (['revenues', 'income', 'ingresos'].includes(norm)) { sec = 'Ingreso'; return; }
      if (['cost of sales', 'cost of goods sold', 'costo de ventas'].includes(norm)) { sec = 'Costo'; return; }
      if (['expenses', 'operating expenses', 'gastos'].includes(norm)) { sec = 'Gasto'; return; }
      if (/^total\b/.test(norm) || ['gross profit', 'net income', 'utilidad bruta', 'utilidad neta'].includes(norm) || sec === 'none') return;

      const catId = ensureCat(label, sec, idx);
      for (const pc of periodCols) {
        const raw = row[pc.col];
        if (!raw || String(raw).trim() === '') continue;
        const val = Math.round(this.parseAmount(raw) * 100) / 100;
        if (Math.abs(val) < 0.005) continue;
        movs.push({
          id: `pt-pl-mov-${sheet.workbookName}-${idx}-${pc.col}`,
          selected: true,
          workbookName: sheet.workbookName,
          sheetName: sheet.sheetName,
          rowNumber: idx + 1,
          date: pc.date,
          description: `${label} (${pc.label} · Peachtree)`,
          reference: `PL-${pc.label.replace(/\s+/g, '')}`,
          amount: val,
          tipo: sec,
          categoryId: catId,
          suggestedCategoryName: label,
          confidence: 0.96,
          reason: `Peachtree Income Statement (${sec})`,
          status: 'ready'
        });
      }
    });

    return { cats, movs, label: 'Peachtree Income Statement' };
  }

  private isPeachtreeChartSheet(sheet: ParsedExcelSheet): boolean {
    const hdrs = sheet.headers.map(h => this.normalizeText(h));
    const hasAccountId = hdrs.some(h => h === 'account id' || h === 'account number');
    const hasAccountDescOrType = hdrs.some(h => h === 'account description' || h === 'account type');
    const hasGlJournal = hdrs.some(h => h.includes('g/l account') || h.includes('gl account') || h.includes('distributions'));
    return hasAccountId && hasAccountDescOrType && !hasGlJournal;
  }

  private isPeachtreeJournalSheet(sheet: ParsedExcelSheet): boolean {
    const hdrs = sheet.headers.map(h => this.normalizeText(h));
    const hasGl = hdrs.some(h => h.includes('g/l account') || h.includes('gl account'));
    const hasAmt = hdrs.some(h => h === 'amount' || h === 'debit' || h === 'credit');
    return hasGl && hasAmt;
  }

  private mapPeachtreeType(rawType: string, accountId: string, desc: string): { tipo: AccountType; isCash: boolean } {
    const t = this.normalizeText(rawType);
    const num = /^\d+$/.test(t) ? parseInt(t, 10) : NaN;
    if (!isNaN(num)) {
      if (num === 0) return { tipo: 'Activo', isCash: true };
      if (num >= 1 && num <= 9) return { tipo: 'Activo', isCash: false };
      if (num >= 10 && num <= 15) return { tipo: 'Pasivo', isCash: false };
      if (num >= 16 && num <= 20) return { tipo: 'Patrimonio', isCash: false };
      if (num === 21 || num === 22) return { tipo: 'Ingreso', isCash: false };
      if (num === 23) return { tipo: 'Costo', isCash: false };
      return { tipo: 'Gasto', isCash: false };
    }
    if (/(cash|efectivo|banco|caja)/.test(t)) return { tipo: 'Activo', isCash: true };
    if (/(asset|receivable|inventory|activo)/.test(t)) return { tipo: 'Activo', isCash: false };
    if (/(liabilit|payable|pasivo)/.test(t)) return { tipo: 'Pasivo', isCash: false };
    if (/(equity|capital|retained|patrimonio)/.test(t)) return { tipo: 'Patrimonio', isCash: false };
    if (/(income|revenue|sales|ingreso|venta)/.test(t)) return { tipo: 'Ingreso', isCash: false };
    if (/(cost of sales|cogs|costo)/.test(t)) return { tipo: 'Costo', isCash: false };
    if (/(expense|gasto)/.test(t)) return { tipo: 'Gasto', isCash: false };

    const code = (accountId || '').replace(/[^0-9]/g, '');
    const first = code.charAt(0);
    if (first === '1') {
      const isCash = /^10[012]/.test(code) || /^110[12]/.test(code) || /(caja|banco|cash|bank)/.test(this.normalizeText(desc));
      return { tipo: 'Activo', isCash };
    }
    if (first === '2') return { tipo: 'Pasivo', isCash: false };
    if (first === '3') return { tipo: 'Patrimonio', isCash: false };
    if (first === '4') return { tipo: 'Ingreso', isCash: false };
    if (first === '5') return { tipo: 'Costo', isCash: false };
    return { tipo: 'Gasto', isCash: false };
  }

  private formatPeachtreeDate(val: any): string {
    if (!val) return new Date().toISOString().split('T')[0];
    if (val instanceof Date && !isNaN(val.getTime())) return val.toISOString().split('T')[0];
    const str = String(val).trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(str)) return str.slice(0, 10);
    const mdy = str.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
    if (mdy) {
      let m = parseInt(mdy[1], 10);
      let d = parseInt(mdy[2], 10);
      let y = parseInt(mdy[3], 10);
      if (y < 100) y += y >= 70 ? 1900 : 2000;
      if (m > 12 && d <= 12) {
        const tmp = m;
        m = d;
        d = tmp;
      }
      return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
    return this.formatDate(val);
  }

  private extractPeachtreeCategories(
    sheet: ParsedExcelSheet,
    existingCatByNorm: Map<string, AiCategoryOption>,
    proposedCatSet: Set<string>
  ): ExcelCategoryProposal[] {
    const colId = sheet.headers.find(h => ['account id', 'account number'].includes(this.normalizeText(h))) || '';
    const colDesc = sheet.headers.find(h => ['account description', 'description', 'account name'].includes(this.normalizeText(h))) || '';
    const colType = sheet.headers.find(h => ['account type', 'type'].includes(this.normalizeText(h))) || '';
    const colInactive = sheet.headers.find(h => this.normalizeText(h) === 'inactive') || '';

    const out: ExcelCategoryProposal[] = [];
    sheet.rows.forEach((row, idx) => {
      const code = String(row[colId] ?? '').trim();
      const name = String(row[colDesc] ?? '').trim() || (code ? `Cuenta ${code}` : '');
      if (!name) return;
      const rawType = colType ? String(row[colType] ?? '').trim() : '';
      const inactive = colInactive ? String(row[colInactive] ?? '').trim().toLowerCase() === 'true' : false;
      const mapped = this.mapPeachtreeType(rawType, code, name);
      const normName = this.normalizeText(name);
      if (proposedCatSet.has(normName)) return;
      proposedCatSet.add(normName);

      const alreadyExists = existingCatByNorm.has(normName);
      out.push({
        id: `pt-cat-${sheet.workbookName}-${idx}`,
        selected: !alreadyExists && !inactive,
        workbookName: sheet.workbookName,
        sheetName: sheet.sheetName,
        code: code || undefined,
        name,
        tipo: mapped.tipo,
        alreadyExists,
        reason: `Peachtree Account Type ${rawType || 'auto'} (${mapped.tipo})`
      });
    });
    return out;
  }

  private extractPeachtreeJournalMovements(
    sheet: ParsedExcelSheet,
    existingCategories: AiCategoryOption[],
    proposedCategories: ExcelCategoryProposal[]
  ): ExcelMovementProposal[] {
    const findHdr = (preds: string[]) =>
      sheet.headers.find(h => preds.some(p => this.normalizeText(h) === p || this.normalizeText(h).includes(p))) || '';

    const colDate = findHdr(['date', 'fecha']);
    const colRef = findHdr(['reference', 'ref']);
    const colGl = findHdr(['g/l account', 'gl account', 'account id']);
    const colDesc = findHdr(['description', 'memo', 'descripcion']);
    const colAmt = findHdr(['amount', 'monto']);

    const catByCode = new Map<string, { id: number | string | null; name: string; tipo: AccountType; isCash: boolean }>();
    proposedCategories.forEach(c => {
      if (c.code) {
        const isCash = c.tipo === 'Activo' && /(caja|banco|cash|bank|efectivo)/.test(this.normalizeText(c.name));
        catByCode.set(c.code.trim().toLowerCase(), { id: null, name: c.name, tipo: c.tipo, isCash });
      }
    });
    existingCategories.forEach((c: any) => {
      const code = c.codigo ? String(c.codigo).trim().toLowerCase() : '';
      if (code) {
        const isCash = c.tipo === 'Activo' && /(caja|banco|cash|bank|efectivo)/.test(this.normalizeText(c.nombre));
        catByCode.set(code, { id: c.id, name: c.nombre, tipo: c.tipo as AccountType, isCash });
      }
    });

    type RawLine = { rowNumber: number; date: string; ref: string; gl: string; desc: string; amount: number };
    const groups: RawLine[][] = [];
    const groupMap = new Map<string, RawLine[]>();

    sheet.rows.forEach((row, idx) => {
      const gl = String(row[colGl] ?? '').trim();
      const amount = this.parseAmount(row[colAmt]);
      if (!gl || Math.abs(amount) < 0.001) return;
      const date = this.formatPeachtreeDate(row[colDate]);
      const ref = colRef ? String(row[colRef] ?? '').trim() : '';
      const desc = colDesc ? String(row[colDesc] ?? '').trim() : '';
      const key = ref ? `${date}__${ref}` : `${date}__row_${idx}`;
      let list = groupMap.get(key);
      if (!list) {
        list = [];
        groupMap.set(key, list);
        groups.push(list);
      }
      list.push({ rowNumber: sheet.headerRowIndex + idx + 2, date, ref, gl, desc, amount });
    });

    const out: ExcelMovementProposal[] = [];
    let seq = 0;

    for (const lines of groups) {
      const enriched = lines.map(l => {
        const known = catByCode.get(l.gl.toLowerCase());
        if (known) return { line: l, ...known };
        const inferred = this.mapPeachtreeType('', l.gl, l.desc);
        return { line: l, id: null as number | string | null, name: `Cuenta ${l.gl}`, tipo: inferred.tipo, isCash: inferred.isCash };
      });
      const hasBank = enriched.some(e => e.isCash);
      const hasNonBank = enriched.some(e => !e.isCash);

      for (const item of enriched) {
        if (lines.length >= 2 && hasBank && hasNonBank && item.isCash) continue;
        const isCreditNormal = item.tipo === 'Ingreso' || item.tipo === 'Pasivo' || item.tipo === 'Patrimonio';
        const noxAmount = Math.round((isCreditNormal ? -item.line.amount : item.line.amount) * 100) / 100;
        const matchedExisting = existingCategories.find(
          c => this.normalizeText(c.nombre) === this.normalizeText(item.name)
        );
        seq += 1;
          out.push({
          id: `pt-mov-${sheet.workbookName}-${seq}`,
          selected: true,
          workbookName: sheet.workbookName,
          sheetName: sheet.sheetName,
          rowNumber: item.line.rowNumber,
          date: item.line.date,
          description: item.line.desc || item.name,
          reference: item.line.ref || undefined,
          amount: noxAmount,
          tipo: item.tipo,
          categoryId: matchedExisting ? matchedExisting.id : item.id,
          suggestedCategoryName: item.name,
          confidence: 0.96,
          reason: `Peachtree G/L ${item.line.gl} (${item.tipo})`,
          status: 'ready'
        });
      }
    }

    return out;
  }

  // ==================== DEDICATED PAYROLL WORKBOOK & AI EXTRACTOR ====================

  async parsePayrollFile(fileOrBlob: File | Blob, explicitName?: string): Promise<PayrollParseResult> {
    const fileName = explicitName || (fileOrBlob instanceof File ? fileOrBlob.name : 'planilla.xlsx');
    const buffer = await fileOrBlob.arrayBuffer();
    const wb = XLSX.read(buffer, { type: 'array', cellDates: true });

    const sheetsDetected: string[] = [...wb.SheetNames];
    const warnings: string[] = [];
    const normNames = wb.SheetNames.map(n => ({ raw: n, norm: this.normalizeText(n) }));

    const readRawMatrix = (sheetName: string): any[][] => {
      const ws = wb.Sheets[sheetName];
      if (!ws) return [];
      const mat = XLSX.utils.sheet_to_json<any[]>(ws, { header: 1, defval: '', blankrows: false });
      return this.trimTrailingEmptyRows(mat);
    };

    const parseTableSheet = (sheetName: string): ParsedExcelSheet | null => {
      const mat = readRawMatrix(sheetName);
      if (mat.length < 2) return null;
      const headerIdx = this.detectHeaderRowIndex(mat);
      if (headerIdx === -1) return null;
      const rawHeaders = mat[headerIdx] || [];
      const headers = rawHeaders.map((h, i) => this.cellToString(h) || `Columna_${i + 1}`);
      const rows: Record<string, any>[] = [];
      for (let r = headerIdx + 1; r < mat.length; r++) {
        const rowArr = mat[r];
        if (!rowArr || this.isRowEmpty(rowArr)) continue;
        const obj: Record<string, any> = {};
        let hasData = false;
        for (let c = 0; c < headers.length; c++) {
          const val = this.normalizeCellValue(rowArr[c]);
          obj[headers[c]] = val;
          if (val !== '' && val !== null && val !== undefined) hasData = true;
        }
        if (hasData) rows.push(obj);
      }
      return {
        workbookName: fileName,
        sheetName,
        headerRowIndex: headerIdx + 1,
        headers,
        rows,
        totalRawRows: rows.length
      };
    };

    // 1. Extract executive KPIs from PANEL and DASHBOARD if present
    let activePeriod = '';
    let activePeriodLabel = '';
    const kpis: PayrollWorkbookKpis = {
      activeEmployees: 0,
      totalMasterEmployees: 0,
      quincenaBruto: 0,
      quincenaDeducciones: 0,
      quincenaNeto: 0,
      quincenaCssSipe: 0,
      quincenaAportesPatronales: 0,
      quincenaReservas: 0,
      quincenaServiciosProf: 0,
      quincenaCostoTotal: 0,
      totalPlanillaBruto: 0,
      totalPlanillaDeducciones: 0,
      totalPlanillaNeto: 0,
      totalPlanillaCostoEmpleador: 0,
      annualCost: 0
    };

    const panelEntry = normNames.find(s => s.norm === 'panel' || s.norm.includes('panel principal'));
    if (panelEntry) {
      const mat = readRawMatrix(panelEntry.raw);
      for (let r = 0; r < mat.length; r++) {
        const row = mat[r] || [];
        const strs = row.map(c => this.cellToString(c));
        for (let c = 0; c < strs.length; c++) {
          const n = this.normalizeText(strs[c]);
          if (n.includes('periodo seleccionado')) {
            const nextNonEmpty = strs.slice(c + 1).filter(Boolean);
            if (nextNonEmpty[0]) activePeriod = nextNonEmpty[0];
            if (nextNonEmpty[1]) activePeriodLabel = nextNonEmpty[1];
          }
          if (n === 'total salarios brutos' && !kpis.quincenaBruto) {
            const nums = row.slice(c + 1).map(v => this.parseAmount(v)).filter(v => v > 0);
            if (nums[0]) kpis.quincenaBruto = Math.round(nums[0] * 100) / 100;
          }
          if (n === 'total deducciones' && !kpis.quincenaDeducciones) {
            const nums = row.slice(c + 1).map(v => this.parseAmount(v)).filter(v => v > 0);
            if (nums[0]) kpis.quincenaDeducciones = Math.round(nums[0] * 100) / 100;
          }
          if (n === 'salarios netos por pagar' && !kpis.quincenaNeto) {
            const nums = row.slice(c + 1).map(v => this.parseAmount(v)).filter(v => v > 0);
            if (nums[0]) kpis.quincenaNeto = Math.round(nums[0] * 100) / 100;
          }
          if (n.startsWith('aportes patronales') && !kpis.quincenaAportesPatronales) {
            const nums = row.slice(c + 1).map(v => this.parseAmount(v)).filter(v => v > 0);
            if (nums[0]) kpis.quincenaAportesPatronales = Math.round(nums[0] * 100) / 100;
          }
          if (n.startsWith('provision decimo tercer') || n.startsWith('provision xiii')) {
            const nums = row.slice(c + 1).map(v => this.parseAmount(v)).filter(v => v > 0);
            if (nums[0]) kpis.quincenaReservas = Math.round((kpis.quincenaReservas + nums[0]) * 100) / 100;
          }
          if (n.startsWith('provision de vacaciones') || n === 'provision vacaciones') {
            const nums = row.slice(c + 1).map(v => this.parseAmount(v)).filter(v => v > 0);
            if (nums[0]) kpis.quincenaReservas = Math.round((kpis.quincenaReservas + nums[0]) * 100) / 100;
          }
          if (n.startsWith('servicios profesionales (sin deducciones)') && !kpis.quincenaServiciosProf) {
            const nums = row.slice(c + 1).map(v => this.parseAmount(v)).filter(v => v > 0);
            if (nums[0]) kpis.quincenaServiciosProf = Math.round(nums[0] * 100) / 100;
          }
          if (n === 'costo total de personal') {
            const nums = row.slice(c + 1).map(v => this.parseAmount(v)).filter(v => v > 0);
            if (nums[0] && !kpis.quincenaCostoTotal) kpis.quincenaCostoTotal = Math.round(nums[0] * 100) / 100;
            if (nums.length >= 3 && !kpis.annualCost) kpis.annualCost = Math.round(nums[2] * 100) / 100;
          }
        }
      }
    }

    const dashEntry = normNames.find(s => s.norm.includes('dashboard') || s.norm.includes('junta'));
    if (dashEntry) {
      const mat = readRawMatrix(dashEntry.raw);
      for (let r = 0; r < mat.length; r++) {
        const row = mat[r] || [];
        const strs = row.map(c => this.cellToString(c));
        for (let c = 0; c < strs.length; c++) {
          const n = this.normalizeText(strs[c]);
          if (n.startsWith('quincena:') && !activePeriodLabel) {
            activePeriodLabel = strs[c].replace(/^quincena:\s*/i, '').trim();
          }
          if (n.includes('pago a la caja de seguro social') || n.includes('caja de seguro social (sipe)')) {
            // Check right cells first, then next row same column
            const rightNums = row.slice(c + 1).map(v => this.parseAmount(v)).filter(v => v > 0);
            const belowVal = r + 1 < mat.length ? this.parseAmount(mat[r + 1]?.[c]) : 0;
            const picked = rightNums[0] || belowVal;
            if (picked > 0 && !kpis.quincenaCssSipe) kpis.quincenaCssSipe = Math.round(picked * 100) / 100;
          }
          if (n.includes('costo total de la quincena') && !kpis.quincenaCostoTotal) {
            const rightNums = row.slice(c + 1).map(v => this.parseAmount(v)).filter(v => v > 0);
            if (rightNums[0]) kpis.quincenaCostoTotal = Math.round(rightNums[0] * 100) / 100;
          }
          if (n.includes('reservas para xiii mes') && !kpis.quincenaReservas) {
            const rightNums = row.slice(c + 1).map(v => this.parseAmount(v)).filter(v => v > 0);
            if (rightNums[0]) kpis.quincenaReservas = Math.round(rightNums[0] * 100) / 100;
          }
        }
      }
    }

    // 2. Read HE_RESUMEN for professional services per (period|code)
    const servProfMap = new Map<string, number>();
    const heEntry = normNames.find(s => s.norm.includes('he_resumen'));
    if (heEntry) {
      const mat = readRawMatrix(heEntry.raw);
      for (const row of mat) {
        const periodo = this.cellToString(row[0]);
        const codigo = this.cellToString(row[1]);
        const sp = this.parseAmount(row[6]);
        if (/^\d{4}-\d{2}-Q[12]$/i.test(periodo) && codigo && sp > 0) {
          servProfMap.set(`${periodo.toUpperCase()}|${codigo.toUpperCase()}`, Math.round(sp * 100) / 100);
        }
      }
    }

    // 3. Extract COLABORADORES master roster
    const masterEmployees: PayrollMasterEmployee[] = [];
    const masterByKey = new Map<string, PayrollMasterEmployee>();
    const colabEntry = normNames.find(s => s.norm.includes('colaborador') || s.norm === 'empleados');
    if (colabEntry) {
      const sheet = parseTableSheet(colabEntry.raw);
      if (sheet) {
        sheet.rows.forEach((row, idx) => {
          if (this.isExampleOrTotalRow(row)) return;
          const fullName = this.pickField(row, ['nombre completo', 'colaborador', 'empleado', 'nombre']);
          if (!fullName || fullName.startsWith('(') || fullName.startsWith('—')) return;
          const apellidoCol = this.pickField(row, ['apellido', 'apellidos']);
          let nombre = fullName;
          let apellido = apellidoCol;
          if (!apellido && fullName.includes(' ')) {
            const parts = fullName.trim().split(/\s+/);
            nombre = parts[0];
            apellido = parts.slice(1).join(' ');
          }
          const codigo = this.pickField(row, ['codigo', 'cod']) || `EMP-${idx + 1}`;
          const cedula = this.pickField(row, ['cedula', 'identificacion']);
          const cargo = this.pickField(row, ['cargo', 'puesto', 'posicion']) || '';
          const departamento = this.pickField(row, ['departamento', 'area']) || '';
          const salarioMensual = Math.round(this.parseAmount(this.pickField(row, ['salario mensual', 'salario base', 'salario', 'sueldo'])) * 100) / 100;
          const tasaHora = Math.round(this.parseAmount(this.pickField(row, ['tasa por hora', 'tasa/hora', 'tasa'])) * 100) / 100;
          const estadoRaw = this.pickField(row, ['estado']) || 'Activo';
          const estadoNorm = this.normalizeText(estadoRaw);
          const estado: 'Activo' | 'Inactivo' | 'Por confirmar' = estadoNorm.includes('confirmar')
            ? 'Por confirmar'
            : estadoNorm.includes('inactiv')
            ? 'Inactivo'
            : 'Activo';
          const formaPago = this.pickField(row, ['forma de pago', 'pago']) || 'ACH';
          const ingresoRaw = this.pickField(row, ['fecha de ingreso', 'fecha ingreso', 'ingreso']);
          const fechaIngreso = ingresoRaw ? this.formatDate(ingresoRaw) : new Date().toISOString().split('T')[0];
          const observaciones = this.pickField(row, ['observaciones', 'notas']);

          const empObj: PayrollMasterEmployee = {
            id: `master-${codigo}-${idx}`,
            selected: estado === 'Activo' && salarioMensual > 0,
            codigo,
            nombre,
            apellido: apellido || '-',
            cedula,
            cargo: cargo || (departamento || (cedula ? `Céd. ${cedula}` : 'Colaborador')),
            departamento,
            salario_mensual: salarioMensual,
            tasa_hora: tasaHora,
            estado,
            forma_pago: formaPago,
            fecha_ingreso: fechaIngreso,
            observaciones
          };
          masterEmployees.push(empObj);
          masterByKey.set(codigo.toUpperCase(), empObj);
          masterByKey.set(this.normalizeText(`${nombre} ${apellido}`), empObj);
        });
      }
    }

    // 4. Extract PLANILLA / NOMINA payment rows
    const payments: ExcelEmployeeProposal[] = [];
    const planillaSheets = normNames.filter(
      s =>
        (s.norm.includes('planilla') || s.norm.includes('nomina')) &&
        !s.norm.includes('resumen') &&
        !s.norm.includes('control') &&
        !s.norm.includes('guia')
    );

    // Fallback: if no explicit PLANILLA sheet, check any sheet whose headers match payroll columns
    const candidateSheets =
      planillaSheets.length > 0
        ? planillaSheets
        : normNames.filter(s => {
            if (
              s.norm.includes('dashboard') ||
              s.norm === 'panel' ||
              s.norm.includes('control') ||
              s.norm.includes('guia') ||
              s.norm.includes('configuracion') ||
              s.norm.includes('comprobante') ||
              s.norm.includes('horas_extras') ||
              s.norm.includes('decimo') ||
              s.norm.includes('vacacion') ||
              s.norm.includes('historico') ||
              s.norm.includes('deducciones') ||
              s.norm.includes('resumen') ||
              s.norm.includes('colaborador')
            ) {
              return false;
            }
            const parsed = parseTableSheet(s.raw);
            if (!parsed) return false;
            const hdrs = parsed.headers.map(h => this.normalizeText(h));
            const hasEmp = hdrs.some(h => h.includes('empleado') || h.includes('colaborador') || h.includes('nombre'));
            const hasSal = hdrs.some(h => h.includes('salario') || h.includes('sueldo') || h.includes('bruto'));
            return hasEmp && hasSal;
          });

    for (const sEntry of candidateSheets) {
      const sheet = parseTableSheet(sEntry.raw);
      if (!sheet) continue;
      const extracted = this.extractEmployees(sheet);
      for (const row of extracted) {
        const master =
          (row.codigo ? masterByKey.get(row.codigo.toUpperCase()) : undefined) ||
          masterByKey.get(this.normalizeText(`${row.nombre} ${row.apellido}`));

        if (master) {
          if (!row.salario_mensual && master.salario_mensual > 0) row.salario_mensual = master.salario_mensual;
          if ((!row.cargo || row.cargo === 'Colaborador') && master.cargo) row.cargo = master.cargo;
          if (!row.cedula && master.cedula) row.cedula = master.cedula;
        } else {
          // Ensure every employee present in PLANILLA is also in masterEmployees
          const code = row.codigo || `EMP-${masterEmployees.length + 1}`;
          const newMaster: PayrollMasterEmployee = {
            id: `master-${code}-${masterEmployees.length}`,
            selected: true,
            codigo: code,
            nombre: row.nombre,
            apellido: row.apellido,
            cedula: row.cedula || '',
            cargo: row.cargo || 'Colaborador',
            departamento: '',
            salario_mensual: row.salario_mensual || row.salario_base,
            tasa_hora: 0,
            estado: 'Activo',
            forma_pago: 'ACH',
            fecha_ingreso: row.fecha_ingreso,
            observaciones: ''
          };
          masterEmployees.push(newMaster);
          masterByKey.set(code.toUpperCase(), newMaster);
          masterByKey.set(this.normalizeText(`${row.nombre} ${row.apellido}`), newMaster);
        }

        if (row.periodo && row.codigo) {
          const sp = servProfMap.get(`${row.periodo.toUpperCase()}|${row.codigo.toUpperCase()}`);
          if (sp) row.servicios_profesionales = sp;
        }

        row.registrarPago = true;
        payments.push(row);
      }
    }

    // 5. Reconcile KPIs from extracted rows if PANEL/DASHBOARD wasn't present
    const periods = Array.from(new Set(payments.map(p => p.periodo || `${p.periodo_inicio}..${p.periodo_fin}`).filter(Boolean)));
    if (!activePeriod && periods.length > 0) activePeriod = periods[0];

    kpis.totalMasterEmployees = masterEmployees.length;
    kpis.activeEmployees = masterEmployees.filter(e => e.estado === 'Activo').length || masterEmployees.length;

    kpis.totalPlanillaBruto = Math.round(payments.reduce((s, p) => s + p.salario_base, 0) * 100) / 100;
    kpis.totalPlanillaDeducciones = Math.round(payments.reduce((s, p) => s + p.deducciones, 0) * 100) / 100;
    kpis.totalPlanillaNeto = Math.round(payments.reduce((s, p) => s + p.salario_neto, 0) * 100) / 100;
    kpis.totalPlanillaCostoEmpleador =
      Math.round(payments.reduce((s, p) => s + (p.costo_empleador || p.salario_base), 0) * 100) / 100;

    const activePayments = activePeriod
      ? payments.filter(p => (p.periodo || `${p.periodo_inicio}..${p.periodo_fin}`) === activePeriod)
      : payments;

    if (!kpis.quincenaBruto) {
      kpis.quincenaBruto = Math.round(activePayments.reduce((s, p) => s + p.salario_base, 0) * 100) / 100 || kpis.totalPlanillaBruto;
    }
    if (!kpis.quincenaDeducciones) {
      kpis.quincenaDeducciones = Math.round(activePayments.reduce((s, p) => s + p.deducciones, 0) * 100) / 100 || kpis.totalPlanillaDeducciones;
    }
    if (!kpis.quincenaNeto) {
      kpis.quincenaNeto = Math.round(activePayments.reduce((s, p) => s + p.salario_neto, 0) * 100) / 100 || kpis.totalPlanillaNeto;
    }
    if (!kpis.quincenaServiciosProf) {
      kpis.quincenaServiciosProf = Math.round(activePayments.reduce((s, p) => s + (p.servicios_profesionales || 0), 0) * 100) / 100;
    }
    if (!kpis.quincenaCostoTotal) {
      const empCost = Math.round(activePayments.reduce((s, p) => s + (p.costo_empleador || p.salario_base), 0) * 100) / 100;
      kpis.quincenaCostoTotal = Math.round((empCost + kpis.quincenaServiciosProf) * 100) / 100 || kpis.quincenaBruto;
    }

    const isPayroll =
      payments.length > 0 ||
      masterEmployees.length > 0 ||
      kpis.quincenaBruto > 0 ||
      normNames.some(s => s.norm.includes('planilla') || s.norm.includes('nomina'));

    const recommendedAmount =
      kpis.quincenaCostoTotal > 0
        ? kpis.quincenaCostoTotal
        : kpis.totalPlanillaCostoEmpleador > 0
        ? kpis.totalPlanillaCostoEmpleador
        : kpis.quincenaBruto > 0
        ? kpis.quincenaBruto
        : kpis.totalPlanillaBruto;

    const periodDesc = activePeriodLabel || activePeriod || 'Período detectado';
    const aiShortDescription = `Planilla ${periodDesc} (${kpis.activeEmployees} colaboradores · Bruto $${kpis.quincenaBruto.toFixed(2)} · Neto $${kpis.quincenaNeto.toFixed(2)} · Costo total $${recommendedAmount.toFixed(2)})`;

    const empLines = activePayments
      .slice(0, 15)
      .map(
        p =>
          `- ${p.nombre} ${p.apellido} (${p.periodo || `${p.periodo_inicio} a ${p.periodo_fin}`}): Bruto $${p.salario_base.toFixed(2)}, Deducciones $${p.deducciones.toFixed(2)}, Neto $${p.salario_neto.toFixed(2)}${p.servicios_profesionales ? `, Serv. Prof. $${p.servicios_profesionales.toFixed(2)}` : ''}${p.costo_empleador ? `, Costo empleador $${p.costo_empleador.toFixed(2)}` : ''}`
      )
      .join('\n');

    const aiSummaryText = [
      `TIPO DE DOCUMENTO: LIBRO DE PLANILLA / NÓMINA`,
      `ARCHIVO: ${fileName}`,
      `HOJAS: ${sheetsDetected.join(', ')}`,
      `PERÍODO ACTIVO: ${periodDesc}${periods.length > 1 ? ` (Total períodos en PLANILLA: ${periods.join(', ')})` : ''}`,
      `COLABORADORES ACTIVOS: ${kpis.activeEmployees} (Total en base maestra: ${kpis.totalMasterEmployees})`,
      `RESUMEN QUINCENA ACTIVA:`,
      `- Salario Bruto Total: $${kpis.quincenaBruto.toFixed(2)}`,
      `- Deducciones del Colaborador (CSS/SE/ISR/Otros): $${kpis.quincenaDeducciones.toFixed(2)}`,
      `- Salario Neto a Pagar: $${kpis.quincenaNeto.toFixed(2)}`,
      kpis.quincenaCssSipe > 0 ? `- Pago CSS / SIPE: $${kpis.quincenaCssSipe.toFixed(2)}` : '',
      kpis.quincenaAportesPatronales > 0 ? `- Aportes Patronales: $${kpis.quincenaAportesPatronales.toFixed(2)}` : '',
      kpis.quincenaReservas > 0 ? `- Reservas (XIII Mes y Vacaciones): $${kpis.quincenaReservas.toFixed(2)}` : '',
      kpis.quincenaServiciosProf > 0 ? `- Servicios Profesionales: $${kpis.quincenaServiciosProf.toFixed(2)}` : '',
      `- COSTO TOTAL DE LA QUINCENA PARA LA EMPRESA: $${kpis.quincenaCostoTotal.toFixed(2)}`,
      payments.length > activePayments.length
        ? `TOTAL TODAS LAS QUINCENAS EN HOJA PLANILLA (${payments.length} registros): Bruto $${kpis.totalPlanillaBruto.toFixed(2)}, Deducciones $${kpis.totalPlanillaDeducciones.toFixed(2)}, Neto $${kpis.totalPlanillaNeto.toFixed(2)}, Costo Empleador $${kpis.totalPlanillaCostoEmpleador.toFixed(2)}`
        : '',
      kpis.annualCost > 0 ? `COSTO ACUMULADO DEL AÑO: $${kpis.annualCost.toFixed(2)}` : '',
      empLines ? `DETALLE COLABORADORES:\n${empLines}` : ''
    ]
      .filter(Boolean)
      .join('\n');

    if (masterEmployees.some(e => e.estado === 'Por confirmar')) {
      warnings.push(
        `Hay ${masterEmployees.filter(e => e.estado === 'Por confirmar').length} colaborador(es) en estado "Por confirmar" (desmarcados por defecto; puedes marcarlos si deseas importarlos).`
      );
    }

    return {
      isPayroll,
      fileName,
      activePeriod,
      activePeriodLabel,
      periods,
      masterEmployees,
      payments,
      kpis,
      sheetsDetected,
      recommendedAmount: Math.round(recommendedAmount * 100) / 100,
      aiSummaryText,
      aiShortDescription,
      warnings
    };
  }

  async extractSpreadsheetTextForAi(
    blob: Blob,
    fileName: string
  ): Promise<{
    documentKind: 'payroll' | 'spreadsheet';
    extractedText: string;
    detectedAmount: number;
    detectedSummary: string;
    payrollData?: PayrollParseResult;
  }> {
    try {
      const payroll = await this.parsePayrollFile(blob, fileName);
      if (payroll.isPayroll && (payroll.payments.length > 0 || payroll.masterEmployees.length > 0 || payroll.recommendedAmount > 0)) {
        return {
          documentKind: 'payroll',
          extractedText: payroll.aiSummaryText,
          detectedAmount: payroll.recommendedAmount,
          detectedSummary: payroll.aiShortDescription,
          payrollData: payroll
        };
      }
    } catch {
      // Fall through to generic spreadsheet extraction
    }

    const buffer = await blob.arrayBuffer();
    const wb = XLSX.read(buffer, { type: 'array', cellDates: true });
    const lines: string[] = [`Archivo Excel/CSV: ${fileName}`, `Hojas: ${wb.SheetNames.join(', ')}`];
    let bestAmount = 0;

    for (const sheetName of wb.SheetNames.slice(0, 6)) {
      const ws = wb.Sheets[sheetName];
      if (!ws) continue;
      const mat = XLSX.utils.sheet_to_json<any[]>(ws, { header: 1, defval: '', blankrows: false });
      lines.push(`\n--- Hoja: ${sheetName} (${mat.length} filas) ---`);
      const pickedRows: any[][] = [];
      for (let i = 0; i < mat.length; i++) {
        const row = mat[i] || [];
        const nonEmpty = row.map(c => this.cellToString(c)).filter(Boolean);
        if (nonEmpty.length === 0) continue;
        const rowText = nonEmpty.join(' | ');
        const isTotal = /\b(total|net income|utilidad|ganancia|subtotal|saldo|gran total)\b/i.test(rowText);
        if (i < 12 || isTotal) {
          pickedRows.push(nonEmpty.slice(0, 10));
          if (isTotal) {
            const nums = row.map(c => Math.abs(this.parseAmount(c))).filter(v => v > 0);
            if (nums.length > 0) {
              const candidate = nums[nums.length - 1];
              if (candidate > bestAmount) bestAmount = Math.round(candidate * 100) / 100;
            }
          }
        }
        if (pickedRows.length >= 28) break;
      }
      for (const r of pickedRows) {
        lines.push(r.join(' | '));
      }
    }

    return {
      documentKind: 'spreadsheet',
      extractedText: lines.join('\n').slice(0, 9000),
      detectedAmount: bestAmount,
      detectedSummary: `Análisis de hoja de cálculo (${fileName})`
    };
  }
}
