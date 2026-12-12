import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import * as XLSX from 'xlsx';
import { environment } from 'src/environments/environments';
import { AccountType, AiCategoryOption } from './ai-receipt.service';

export type ExcelProposedAction = 'register' | 'skip_duplicate' | 'review';

export interface ExcelProposedEntry {
  id: string;
  selected: boolean;
  description: string;
  amount: number;
  accountType: AccountType;
  matchedCategoryId: string | null;
  suggestedCategoryName: string;
  action: ExcelProposedAction;
  reason: string;
  sourceFile?: string;
}

export interface ExcelAnalysisResult {
  summary: string;
  source: 'ai-backend' | 'local-analyzer';
  entries: ExcelProposedEntry[];
}

export interface ParsedExcelWorkbook {
  fileName: string;
  sheets: { name: string; rows: Record<string, any>[] }[];
}

@Injectable({
  providedIn: 'root'
})
export class ExcelAiService {
  private readonly url = environment.url;

  constructor(private http: HttpClient) {}

  async parseWorkbook(file: File): Promise<ParsedExcelWorkbook> {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array', cellDates: true });
    const sheets = workbook.SheetNames.map((name) => {
      const sheet = workbook.Sheets[name];
      const rows = XLSX.utils.sheet_to_json<Record<string, any>>(sheet, { defval: '' });
      return { name, rows };
    }).filter((s) => s.rows.length > 0);

    return { fileName: file.name, sheets };
  }

  async analyzeSheet(
    rows: Record<string, any>[],
    sheetName: string,
    clientId: string,
    categories: AiCategoryOption[],
    existingMovements: any[],
    clientName?: string
  ): Promise<ExcelAnalysisResult> {
    const usableCategories = (categories || []).filter((c) => c && c.tipo !== 'Grupo');
    const limitedRows = rows.slice(0, 120);

    // 1. Try backend AI endpoint if available
    try {
      const resp = await firstValueFrom(
        this.http.post<any>(`${this.url}ai/analyze-excel`, {
          idcliente: clientId,
          clientName,
          sheetName,
          rows: limitedRows,
          categories: usableCategories,
          existingCount: existingMovements?.length ?? 0
        })
      );

      if (resp?.ok && Array.isArray(resp?.data?.entries)) {
        return {
          summary: resp.data.summary || `Análisis IA completado para la hoja "${sheetName}".`,
          source: 'ai-backend',
          entries: this.normalizeAiEntries(resp.data.entries, usableCategories, existingMovements)
        };
      }
    } catch {
      // Fallback to local accounting analyzer
    }

    // 2. Deterministic accounting analyzer using client's real categories & movements
    return this.analyzeLocally(limitedRows, sheetName, usableCategories, existingMovements);
  }

  private normalizeAiEntries(
    rawEntries: any[],
    categories: AiCategoryOption[],
    existingMovements: any[]
  ): ExcelProposedEntry[] {
    const validTypes: AccountType[] = ['Ingreso', 'Gasto', 'Costo', 'Activo', 'Pasivo', 'Patrimonio'];
    return rawEntries
      .map((item, idx) => {
        const description = String(item.description || item.title || item.descripcion || `Movimiento ${idx + 1}`).trim();
        const amount = Math.abs(this.parseAmount(item.amount ?? item.monto ?? 0));
        const accountType: AccountType = validTypes.includes(item.accountType)
          ? item.accountType
          : this.normalizeAccountType(item.tipo || item.type || '');
        const suggestedCategoryName = String(
          item.suggestedCategoryName || item.category || this.defaultCategoryName(accountType)
        ).trim();

        const matched = this.findMatchingCategory(
          item.matchedCategoryId ? String(item.matchedCategoryId) : null,
          suggestedCategoryName,
          accountType,
          categories
        );

        const isDuplicate = this.isDuplicate(description, amount, existingMovements);
        const action: ExcelProposedAction = isDuplicate
          ? 'skip_duplicate'
          : amount <= 0
            ? 'review'
            : 'register';

        return {
          id: `xl_${Date.now()}_${idx}`,
          selected: action === 'register',
          description,
          amount,
          accountType: matched ? (matched.tipo as AccountType) : accountType,
          matchedCategoryId: matched ? String(matched.id) : null,
          suggestedCategoryName: matched ? matched.nombre : suggestedCategoryName,
          action,
          reason: isDuplicate
            ? 'Posible duplicado detectado en los movimientos actuales'
            : item.reasoning || item.reason || 'Clasificado con base en el catálogo contable del cliente'
        };
      })
      .filter((e) => e.description.length > 0);
  }

  private analyzeLocally(
    rows: Record<string, any>[],
    sheetName: string,
    categories: AiCategoryOption[],
    existingMovements: any[]
  ): ExcelAnalysisResult {
    const entries: ExcelProposedEntry[] = [];

    rows.forEach((row, idx) => {
      const normalized: Record<string, any> = {};
      for (const [k, v] of Object.entries(row)) {
        normalized[k.trim().toLowerCase()] = v;
      }

      const rawDesc = String(
        this.pickFirst(normalized, [
          'descripcion', 'descripción', 'concepto', 'detalle', 'cuenta', 'nombre', 'titulo', 'título', 'movimiento', 'referencia'
        ]) || ''
      ).trim();

      const rawDebe = this.parseAmount(this.pickFirst(normalized, ['debe', 'cargo', 'egreso', 'gasto', 'salida']));
      const rawHaber = this.parseAmount(this.pickFirst(normalized, ['haber', 'abono', 'ingreso', 'entrada']));
      const rawMonto = this.parseAmount(
        this.pickFirst(normalized, ['monto', 'importe', 'total', 'valor', 'cantidad', 'saldo', 'precio'])
      );

      let amount = Math.abs(rawMonto);
      let inferredType: AccountType | null = null;

      if (amount === 0 && (rawDebe !== 0 || rawHaber !== 0)) {
        if (rawHaber > 0) {
          amount = Math.abs(rawHaber);
          inferredType = 'Ingreso';
        } else {
          amount = Math.abs(rawDebe);
          inferredType = 'Gasto';
        }
      } else if (rawMonto < 0) {
        inferredType = 'Gasto';
      }

      const rawType = String(this.pickFirst(normalized, ['tipo', 'naturaleza', 'clase']) || '');
      const rawCat = String(this.pickFirst(normalized, ['categoria', 'categoría', 'rubro', 'grupo', 'cuenta_contable']) || '').trim();

      if (!rawDesc && amount === 0) return;

      const description = rawDesc || `Asiento fila ${idx + 2}`;
      const accountType: AccountType = rawType
        ? this.normalizeAccountType(rawType)
        : inferredType ?? this.inferTypeFromText(`${description} ${rawCat}`);

      const matched = this.findMatchingCategory(null, rawCat || description, accountType, categories);
      const finalType = matched ? (matched.tipo as AccountType) : accountType;
      const suggestedCategoryName = matched ? matched.nombre : rawCat || this.defaultCategoryName(finalType);

      const duplicate = this.isDuplicate(description, amount, existingMovements);
      const action: ExcelProposedAction = duplicate
        ? 'skip_duplicate'
        : amount <= 0
          ? 'review'
          : 'register';

      entries.push({
        id: `xl_${Date.now()}_${idx}`,
        selected: action === 'register',
        description,
        amount,
        accountType: finalType,
        matchedCategoryId: matched ? String(matched.id) : null,
        suggestedCategoryName,
        action,
        reason: duplicate
          ? 'Ya existe un movimiento similar en contabilidad'
          : amount <= 0
            ? 'Monto en 0: revisar antes de registrar'
            : matched
              ? `Coincide con categoría "${matched.nombre}" (${matched.tipo})`
              : `Sugerencia: crear "${suggestedCategoryName}" (${finalType})`
      });
    });

    const toRegister = entries.filter((e) => e.action === 'register').length;
    const duplicates = entries.filter((e) => e.action === 'skip_duplicate').length;

    return {
      summary:
        `Se analizaron ${rows.length} filas de "${sheetName}". ` +
        `Se proponen ${toRegister} asiento(s) para registrar` +
        (duplicates > 0 ? ` y se detectaron ${duplicates} posible(s) duplicado(s).` : '.'),
      source: 'local-analyzer',
      entries
    };
  }

  private findMatchingCategory(
    matchedId: string | null,
    hint: string,
    accountType: AccountType,
    categories: AiCategoryOption[]
  ): AiCategoryOption | undefined {
    if (matchedId) {
      const byId = categories.find((c) => String(c.id) === matchedId);
      if (byId) return byId;
    }

    const cleanHint = hint.trim().toLowerCase();
    if (!cleanHint) return undefined;

    const exact = categories.find(
      (c) => String(c.nombre || '').trim().toLowerCase() === cleanHint
    );
    if (exact) return exact;

    return categories.find((c) => {
      const catName = String(c.nombre || '').trim().toLowerCase();
      return (
        catName.length > 2 &&
        (cleanHint.includes(catName) || catName.includes(cleanHint)) &&
        (!accountType || c.tipo === accountType)
      );
    });
  }

  private pickFirst(obj: Record<string, any>, keys: string[]): any {
    for (const k of keys) {
      if (obj[k] !== undefined && obj[k] !== null && obj[k] !== '') {
        return obj[k];
      }
    }
    return undefined;
  }

  private parseAmount(val: any): number {
    if (typeof val === 'number') return isNaN(val) ? 0 : val;
    if (typeof val === 'string') {
      const cleaned = val.replace(/[$,\sMXNUSD]/gi, '');
      const n = parseFloat(cleaned);
      return isNaN(n) ? 0 : n;
    }
    return 0;
  }

  private normalizeAccountType(raw: string): AccountType {
    const v = String(raw || '').toLowerCase().trim();
    if (v.includes('ingres') || v === 'income' || v.includes('venta') || v.includes('cobro')) return 'Ingreso';
    if (v.includes('cost')) return 'Costo';
    if (v.includes('gast') || v.includes('egres') || v === 'expense' || v.includes('compra') || v.includes('pago')) return 'Gasto';
    if (v.includes('activ') || v === 'asset' || v.includes('banco') || v.includes('caja')) return 'Activo';
    if (v.includes('pasiv') || v === 'liability' || v.includes('deuda') || v.includes('prestamo')) return 'Pasivo';
    if (v.includes('capit') || v.includes('patrim') || v === 'equity') return 'Patrimonio';
    return 'Gasto';
  }

  private inferTypeFromText(text: string): AccountType {
    const t = text.toLowerCase();
    if (/venta|ingreso|factura emitida|cobro|honorario|servicio prestado|alquiler cobrado/.test(t)) return 'Ingreso';
    if (/costo de venta|materia prima|mercancia|mercancía/.test(t)) return 'Costo';
    if (/banco|caja|efectivo|inventario|equipo|mobiliario|activo|cuenta por cobrar/.test(t)) return 'Activo';
    if (/préstamo|prestamo|crédito|credito|proveedor|impuesto por pagar|pasivo|deuda/.test(t)) return 'Pasivo';
    if (/capital|patrimonio|aportación|aportacion|utilidad retenida/.test(t)) return 'Patrimonio';
    return 'Gasto';
  }

  private defaultCategoryName(type: AccountType): string {
    switch (type) {
      case 'Ingreso': return 'Ingresos Operativos';
      case 'Costo': return 'Costos Operativos';
      case 'Gasto': return 'Gastos Generales';
      case 'Activo': return 'Activo Corriente';
      case 'Pasivo': return 'Pasivo Corriente';
      case 'Patrimonio': return 'Patrimonio';
    }
  }

  private isDuplicate(description: string, amount: number, existingMovements: any[]): boolean {
    const norm = description.toLowerCase().trim();
    return (existingMovements || []).some((m) => {
      const desc = String(m.descripcion || m.description || '').toLowerCase().trim();
      const monto = Number(m.monto ?? m.amount ?? 0);
      return desc === norm && Math.abs(monto - amount) < 0.01;
    });
  }
}
