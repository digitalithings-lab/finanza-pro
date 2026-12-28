import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import * as XLSX from 'xlsx';
import { Category, DataService, Transaction } from './data.service';

export type NoxAccountTipo = 'Activo' | 'Pasivo' | 'Patrimonio' | 'Ingreso' | 'Costo' | 'Gasto';

export type PeachtreeFileKind =
  | 'chart'
  | 'journal'
  | 'customers'
  | 'sales'
  | 'receipts'
  | 'vendors'
  | 'purchases'
  | 'payments'
  | 'employees'
  | 'payroll'
  | 'assets'
  | 'balance_sheet'
  | 'income_statement'
  | 'trial_balance'
  | 'unknown';

export interface PeachtreeExportOptions {
  fecha_inicio?: string;
  fecha_fin?: string;
  bankAccountId?: string;
  bankAccountName?: string;
  fallbackCategories?: Category[];
  fallbackTransactions?: Transaction[];
}

export interface ParsedPeachtreeAccount {
  accountId: string;
  description: string;
  peachtreeTypeRaw: string;
  peachtreeTypeCode: number | null;
  noxTipo: NoxAccountTipo;
  isCashOrBank: boolean;
  inactive: boolean;
  alreadyExists: boolean;
  selected: boolean;
}

export interface ParsedPeachtreeMovement {
  dateIso: string;
  reference: string;
  accountId: string;
  accountName: string;
  description: string;
  tipo: NoxAccountTipo;
  monto: number;
  source: 'GENERAL' | 'RECEIPTS' | 'PAYMENTS' | 'BALANCE_SHEET' | 'INCOME_STMT' | 'TRIAL_BAL';
  selected: boolean;
}

export interface ParsedPeachtreeInvoice {
  invoiceNumber: string;
  customerId: string;
  cliente_final: string;
  concepto: string;
  fecha_emision: string;
  fecha_vencimiento: string;
  subtotal: number;
  iva_porcentaje: number;
  total: number;
  paidByReceipt: boolean;
  selected: boolean;
}

export interface ParsedPeachtreePayable {
  vendorId: string;
  proveedor: string;
  factura: string;
  fecha_emision: string;
  fecha_vencimiento: string;
  monto: number;
  pagado: number;
  saldo: number;
  estado: 'Pendiente' | 'Pagada' | 'Vencida';
  observacion: string;
  selected: boolean;
}

export interface ParsedPeachtreeEmployee {
  employeeId: string;
  nombre: string;
  apellido: string;
  cargo: string;
  salario_base: number;
  fecha_ingreso: string;
  inactive: boolean;
  alreadyExists: boolean;
  selected: boolean;
}

export interface ParsedPeachtreePayroll {
  employeeId: string;
  employeeName: string;
  checkNumber: string;
  periodo_inicio: string;
  periodo_fin: string;
  fecha_pago: string;
  salario_bruto: number;
  deducciones: number;
  salario_neto: number;
  reflejarEnContabilidad: boolean;
  selected: boolean;
}

export interface ParsedPeachtreeAsset {
  codigo: string;
  descripcion: string;
  fecha_adquisicion: string;
  costo: number;
  valor_residual: number;
  vida_util: number;
  depreciacion_acumulada: number;
  selected: boolean;
}

export interface ParsedPeachtreeTax {
  fecha: string;
  tipo_impuesto: string;
  periodo_declarado: string;
  monto_declarado: number;
  monto_pagado: number;
  estado: 'Pagado' | 'Pendiente';
  observacion: string;
  selected: boolean;
}

export interface PeachtreeParseResult {
  filesDetected: { fileName: string; kind: PeachtreeFileKind; label: string; rows: number }[];
  accounts: ParsedPeachtreeAccount[];
  movements: ParsedPeachtreeMovement[];
  invoices: ParsedPeachtreeInvoice[];
  payables: ParsedPeachtreePayable[];
  employees: ParsedPeachtreeEmployee[];
  payrollPayments: ParsedPeachtreePayroll[];
  fixedAssets: ParsedPeachtreeAsset[];
  taxes: ParsedPeachtreeTax[];
  customersResolved: number;
  vendorsResolved: number;
  skippedBankLines: number;
  unbalancedRefs: string[];
  summary: string;
}

export interface PeachtreeImportResult {
  categoriesCreated: number;
  movementsImported: number;
  invoicesImported: number;
  payablesImported: number;
  employeesCreated: number;
  payrollImported: number;
  assetsImported: number;
  taxesImported: number;
  documentsArchived: number;
}

const FILE_KIND_LABELS: Record<PeachtreeFileKind, string> = {
  chart: 'Catálogo de Cuentas (CHART)',
  journal: 'Libro Diario (GENERAL)',
  customers: 'Lista de Clientes (CUSTOMER)',
  sales: 'Ventas / CxC (SALES)',
  receipts: 'Cobros / Recibos (RECEIPTS)',
  vendors: 'Lista de Proveedores (VENDOR)',
  purchases: 'Compras / CxP (PURCHASE)',
  payments: 'Pagos / Cheques (PAYMENTS)',
  employees: 'Lista de Empleados (EMPLOYEE)',
  payroll: 'Planilla / Nómina (PRJ)',
  assets: 'Activos Fijos / Ítems',
  balance_sheet: 'Balance General Peachtree (Balance Sheet)',
  income_statement: 'Estado de Resultados Peachtree (Income Statement)',
  trial_balance: 'Balance de Comprobación Peachtree (Trial Balance)',
  unknown: 'No reconocido',
};

@Injectable({ providedIn: 'root' })
export class PeachtreeService {
  constructor(private dataService: DataService) {}

  // ==================== EXPORT TO PEACHTREE / SAGE 50 ====================

  async downloadChartCsv(idcliente: string, idcreador: string, options: PeachtreeExportOptions = {}): Promise<void> {
    const payload = {
      idcliente,
      idcreador,
      fecha_inicio: options.fecha_inicio || undefined,
      fecha_fin: options.fecha_fin || undefined,
      bankAccountId: options.bankAccountId || '10100',
      bankAccountName: options.bankAccountName || 'Caja y Bancos',
    };
    try {
      const blob = await firstValueFrom(this.dataService.exportPeachtreeChartCSV(payload));
      this.triggerDownload(blob, 'CHART.CSV');
    } catch {
      const csv = this.buildClientChartCsv(options);
      this.triggerDownload(new Blob([csv], { type: 'text/csv;charset=utf-8' }), 'CHART.CSV');
    }
  }

  async downloadJournalCsv(idcliente: string, idcreador: string, options: PeachtreeExportOptions = {}): Promise<void> {
    const payload = {
      idcliente,
      idcreador,
      fecha_inicio: options.fecha_inicio || undefined,
      fecha_fin: options.fecha_fin || undefined,
      bankAccountId: options.bankAccountId || '10100',
      bankAccountName: options.bankAccountName || 'Caja y Bancos',
    };
    try {
      const blob = await firstValueFrom(this.dataService.exportPeachtreeJournalCSV(payload));
      this.triggerDownload(blob, 'GENERAL.CSV');
    } catch {
      const csv = this.buildClientJournalCsv(options);
      this.triggerDownload(new Blob([csv], { type: 'text/csv;charset=utf-8' }), 'GENERAL.CSV');
    }
  }

  async downloadSalesCsv(idcliente: string, idcreador: string): Promise<void> {
    const blob = await firstValueFrom(this.dataService.exportPeachtreeSalesCSV({ idcliente, idcreador }));
    this.triggerDownload(blob, 'SALES.CSV');
  }

  async downloadPurchasesCsv(idcliente: string, idcreador: string): Promise<void> {
    const blob = await firstValueFrom(this.dataService.exportPeachtreePurchasesCSV({ idcliente, idcreador }));
    this.triggerDownload(blob, 'PURCHASE.CSV');
  }

  async downloadEmployeesCsv(idcliente: string, idcreador: string): Promise<void> {
    const blob = await firstValueFrom(this.dataService.exportPeachtreeEmployeesCSV({ idcliente, idcreador }));
    this.triggerDownload(blob, 'EMPLOYEE.CSV');
  }

  private triggerDownload(blob: Blob, fileName: string): void {
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
  }

  private csvEscape(val: unknown): string {
    const s = String(val == null ? '' : val).replace(/\r?\n/g, ' ').trim();
    return /[",]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }

  private getPeachtreeTypeCode(tipo: string, nombre = ''): number {
    const t = (tipo || '').trim().toLowerCase();
    const n = (nombre || '').toLowerCase();
    if (t === 'activo') {
      if (/(caja|banco|efectivo|cash|bank|corriente|ahorro)/.test(n)) return 0;
      if (/(por cobrar|clientes|receivable|cxc)/.test(n)) return 1;
      if (/(inventario|mercanc|inventory)/.test(n)) return 2;
      if (/(equipo|vehic|mobiliario|edificio|terreno|activo fijo|fixed)/.test(n)) return 5;
      return 4;
    }
    if (t === 'pasivo') {
      if (/(por pagar|proveedor|payable|cxp)/.test(n)) return 10;
      if (/(prestamo|préstamo|hipoteca|largo plazo|long term)/.test(n)) return 14;
      return 12;
    }
    if (t === 'patrimonio') {
      if (/(utilidad|retenid|retained)/.test(n)) return 18;
      return 16;
    }
    if (t === 'ingreso') return 21;
    if (t === 'costo') return 23;
    return 24;
  }

  private buildLocalCatalog(categories: Category[], transactions: Transaction[], bankAccountId = '10100', bankAccountName = 'Caja y Bancos') {
    const cleanBankId = (bankAccountId || '10100').replace(/[^A-Za-z0-9._-]/g, '').slice(0, 15) || '10100';
    const cleanBankName = (bankAccountName || 'Caja y Bancos').replace(/\r?\n/g, ' ').trim().slice(0, 60) || 'Caja y Bancos';

    const prefix: Record<string, number> = { Activo: 10000, Pasivo: 20000, Patrimonio: 30000, Ingreso: 40000, Costo: 50000, Gasto: 60000 };
    const seq: Record<string, number> = { Activo: 1, Pasivo: 1, Patrimonio: 1, Ingreso: 1, Costo: 1, Gasto: 1 };
    const usedIds = new Set<string>([cleanBankId]);
    const accounts: { accountId: string; description: string; accountType: number; tipo: string }[] = [
      { accountId: cleanBankId, description: cleanBankName, accountType: 0, tipo: 'Activo' },
    ];
    const byCatId = new Map<string, { accountId: string; tipo: string; description: string }>();

    const sortedCats = [...categories]
      .filter(c => (c.tipo || '').toLowerCase() !== 'grupo')
      .sort((a, b) => Number(a.id || 0) - Number(b.id || 0));

    for (const c of sortedCats) {
      const tipo = prefix[c.tipo] ? c.tipo : 'Gasto';
      let accId = String(c.codigo || '').replace(/[^A-Za-z0-9._-]/g, '').slice(0, 15);
      if (accId && accId === cleanBankId) {
        byCatId.set(String(c.id), { accountId: cleanBankId, tipo, description: c.nombre || cleanBankName });
        continue;
      }
      if (!accId || usedIds.has(accId)) {
        let candidate = '';
        do {
          candidate = String(prefix[tipo] + seq[tipo] * 100);
          seq[tipo] += 1;
        } while (usedIds.has(candidate));
        accId = candidate;
      }
      usedIds.add(accId);
      const description = (c.nombre || `Cuenta ${accId}`).replace(/\r?\n/g, ' ').trim().slice(0, 60);
      accounts.push({ accountId: accId, description, accountType: this.getPeachtreeTypeCode(tipo, description), tipo });
      byCatId.set(String(c.id), { accountId: accId, tipo, description });
    }

    const fallbackByTipo = new Map<string, { accountId: string; tipo: string; description: string }>();
    for (const tx of transactions) {
      if (tx.idcategoria && byCatId.has(String(tx.idcategoria))) continue;
      const tipo = prefix[tx.tipo || ''] ? tx.tipo : 'Gasto';
      if (!fallbackByTipo.has(tipo)) {
        let candidate = '';
        do {
          candidate = String(prefix[tipo] + 900 + seq[tipo]);
          seq[tipo] += 1;
        } while (usedIds.has(candidate));
        usedIds.add(candidate);
        const description = `${tipo} General (NOX)`;
        accounts.push({ accountId: candidate, description, accountType: this.getPeachtreeTypeCode(tipo, description), tipo });
        fallbackByTipo.set(tipo, { accountId: candidate, tipo, description });
      }
    }

    accounts.sort((a, b) => a.accountId.localeCompare(b.accountId, undefined, { numeric: true }));
    return { bankAccountId: cleanBankId, accounts, byCatId, fallbackByTipo };
  }

  private filterByDate(txs: Transaction[], options: PeachtreeExportOptions): Transaction[] {
    return txs.filter(t => {
      const iso = String(t.date || '').slice(0, 10);
      if (options.fecha_inicio && iso && iso < options.fecha_inicio) return false;
      if (options.fecha_fin && iso && iso > options.fecha_fin) return false;
      return true;
    });
  }

  private buildClientChartCsv(options: PeachtreeExportOptions): string {
    const catalog = this.buildLocalCatalog(options.fallbackCategories || [], this.filterByDate(options.fallbackTransactions || [], options), options.bankAccountId, options.bankAccountName);
    const lines = ['Account ID,Account Description,Account Type,Inactive'];
    for (const acc of catalog.accounts) {
      lines.push([this.csvEscape(acc.accountId), this.csvEscape(acc.description), String(acc.accountType), 'FALSE'].join(','));
    }
    return lines.join('\r\n') + '\r\n';
  }

  private buildClientJournalCsv(options: PeachtreeExportOptions): string {
    const txs = this.filterByDate(options.fallbackTransactions || [], options);
    const catalog = this.buildLocalCatalog(options.fallbackCategories || [], txs, options.bankAccountId, options.bankAccountName);
    const lines = ['Date,Reference,Date Clear in Bank Rec,Number of Distributions,G/L Account,Description,Amount,Job ID'];
    let seq = 1;
    for (const tx of txs) {
      const amount = Math.round(Number(tx.amount || 0) * 100) / 100;
      if (amount === 0) continue;
      const mapped =
        (tx.idcategoria ? catalog.byCatId.get(String(tx.idcategoria)) : undefined) ||
        catalog.fallbackByTipo.get(tx.tipo || 'Gasto') ||
        { accountId: catalog.bankAccountId, tipo: tx.tipo || 'Gasto', description: tx.category || 'Movimiento' };
      const iso = String(tx.date || new Date().toISOString().slice(0, 10)).slice(0, 10);
      const [y, m, d] = iso.split('-');
      const dateStr = y && m && d ? `${m}/${d}/${y}` : iso;
      const ref = `NOX-${tx.id || seq}`.slice(0, 20);
      const desc = (tx.description || mapped.description || 'Movimiento contable').replace(/\r?\n/g, ' ').trim().slice(0, 160);
      const tipo = tx.tipo || mapped.tipo || 'Gasto';
      const isCreditNormal = tipo === 'Ingreso' || tipo === 'Pasivo' || tipo === 'Patrimonio';
      const dists = isCreditNormal
        ? [{ gl: catalog.bankAccountId, amount }, { gl: mapped.accountId, amount: -amount }]
        : [{ gl: mapped.accountId, amount }, { gl: catalog.bankAccountId, amount: -amount }];
      for (const dl of dists) {
        const val = Object.is(dl.amount, -0) ? 0 : dl.amount;
        lines.push([this.csvEscape(dateStr), this.csvEscape(ref), '', '2', this.csvEscape(dl.gl), this.csvEscape(desc), val.toFixed(2), ''].join(','));
      }
      seq += 1;
    }
    return lines.join('\r\n') + '\r\n';
  }

  // ==================== UNIVERSAL PEACHTREE / SAGE 50 IMPORTER ====================

  async parsePeachtreeFiles(
    files: File[],
    existingCategories: { id: string | number; nombre: string; tipo: string; codigo?: string | null }[],
    existingEmployees: { id?: string | number; nombre: string; apellido: string }[] = [],
    fiscalYear: number = new Date().getFullYear()
  ): Promise<PeachtreeParseResult> {
    const filesDetected: { fileName: string; kind: PeachtreeFileKind; label: string; rows: number }[] = [];
    const parsedFiles: { fileName: string; kind: PeachtreeFileKind; headers: string[]; dataRows: string[][]; fullTable: string[][] }[] = [];

    for (const file of files) {
      const sheets = await this.readFileToSheets(file);
      if (sheets.length === 0) {
        filesDetected.push({ fileName: file.name, kind: 'unknown', label: FILE_KIND_LABELS.unknown, rows: 0 });
        continue;
      }
      for (const sh of sheets) {
        const displayName = sheets.length > 1 ? `${file.name} [${sh.name}]` : file.name;
        const blocks = this.splitCombinedFinancialReports(sh.rows);
        for (const blk of blocks) {
          if (blk.rows.length < 2) {
            filesDetected.push({ fileName: displayName, kind: 'unknown', label: FILE_KIND_LABELS.unknown, rows: 0 });
            continue;
          }
          const reportKind = this.detectFinancialReportKind(blk.rows);
          if (reportKind) {
            const labelName = blocks.length > 1 ? `${displayName} (${blk.tag})` : displayName;
            filesDetected.push({ fileName: labelName, kind: reportKind, label: FILE_KIND_LABELS[reportKind], rows: blk.rows.length });
            parsedFiles.push({ fileName: labelName, kind: reportKind, headers: [], dataRows: blk.rows, fullTable: blk.rows });
            continue;
          }
          const headerIdx = this.findHeaderRowIndex(blk.rows);
          const headers = blk.rows[headerIdx].map(h => this.normalizeHeader(h));
          const dataRows = blk.rows.slice(headerIdx + 1).filter(r => r.some(c => String(c || '').trim() !== ''));
          const kind = this.detectPeachtreeFileKind(headers, file.name);
          filesDetected.push({ fileName: displayName, kind, label: FILE_KIND_LABELS[kind], rows: dataRows.length });
          parsedFiles.push({ fileName: displayName, kind, headers, dataRows, fullTable: blk.rows });
        }
      }
    }

    const existingByCode = new Map<string, { id: string | number; nombre: string; tipo: string; codigo?: string | null }>();
    const existingByName = new Map<string, { id: string | number; nombre: string; tipo: string; codigo?: string | null }>();
    for (const c of existingCategories) {
      if (c.codigo) existingByCode.set(String(c.codigo).trim().toLowerCase(), c);
      if (c.nombre) existingByName.set(String(c.nombre).trim().toLowerCase(), c);
    }

    const existingEmpNames = new Set<string>(
      existingEmployees.map(e => `${e.nombre || ''} ${e.apellido || ''}`.trim().toLowerCase())
    );

    const accountMap = new Map<string, ParsedPeachtreeAccount>();
    const customerMap = new Map<string, string>(); // customerId -> customerName
    const vendorMap = new Map<string, string>(); // vendorId -> vendorName
    const employeeMap = new Map<string, ParsedPeachtreeEmployee>(); // employeeId -> emp

    // ===== PASS 1: Reference / Master Lists (CHART, CUSTOMER, VENDOR, EMPLOYEE) =====
    for (const pf of parsedFiles) {
      if (pf.kind === 'chart') {
        const idxId = this.findCol(pf.headers, ['account id', 'account number', 'gl account', 'g/l account', 'codigo', 'account']);
        const idxDesc = this.findCol(pf.headers, ['account description', 'description', 'account name', 'nombre']);
        const idxType = this.findCol(pf.headers, ['account type', 'type', 'tipo']);
        const idxInactive = this.findCol(pf.headers, ['inactive', 'inactivo', 'status']);

        for (const row of pf.dataRows) {
          const accountId = idxId >= 0 ? String(row[idxId] || '').trim() : '';
          const description = idxDesc >= 0 ? String(row[idxDesc] || '').trim() : '';
          if (!accountId && !description) continue;
          const rawType = idxType >= 0 ? String(row[idxType] || '').trim() : '';
          const inactiveRaw = idxInactive >= 0 ? String(row[idxInactive] || '').trim().toLowerCase() : 'false';
          const inactive = inactiveRaw === 'true' || inactiveRaw === 'yes' || inactiveRaw === '1';
          const mapped = this.mapPeachtreeTypeToNox(rawType, accountId, description);
          const alreadyExists = existingByCode.has(accountId.toLowerCase()) || existingByName.has(description.toLowerCase());
          accountMap.set((accountId || description).toLowerCase(), {
            accountId: accountId || description.slice(0, 15),
            description: description || `Cuenta ${accountId}`,
            peachtreeTypeRaw: rawType || String(mapped.code ?? ''),
            peachtreeTypeCode: mapped.code,
            noxTipo: mapped.tipo,
            isCashOrBank: mapped.isCashOrBank,
            inactive,
            alreadyExists,
            selected: !alreadyExists && !inactive,
          });
        }
      } else if (pf.kind === 'customers') {
        const idxId = this.findCol(pf.headers, ['customer id', 'id', 'codigo']);
        const idxName = this.findCol(pf.headers, ['customer name', 'name', 'nombre', 'company']);
        for (const row of pf.dataRows) {
          const cid = idxId >= 0 ? String(row[idxId] || '').trim() : '';
          const cname = idxName >= 0 ? String(row[idxName] || '').trim() : '';
          if (cid && cname) customerMap.set(cid.toLowerCase(), cname);
        }
      } else if (pf.kind === 'vendors') {
        const idxId = this.findCol(pf.headers, ['vendor id', 'id', 'codigo']);
        const idxName = this.findCol(pf.headers, ['vendor name', 'name', 'nombre', 'company']);
        for (const row of pf.dataRows) {
          const vid = idxId >= 0 ? String(row[idxId] || '').trim() : '';
          const vname = idxName >= 0 ? String(row[idxName] || '').trim() : '';
          if (vid && vname) vendorMap.set(vid.toLowerCase(), vname);
        }
      } else if (pf.kind === 'employees') {
        const idxId = this.findCol(pf.headers, ['employee id', 'emp id', 'id']);
        const idxFull = this.findCol(pf.headers, ['employee name', 'name', 'nombre completo']);
        const idxFirst = this.findCol(pf.headers, ['first name', 'nombre']);
        const idxLast = this.findCol(pf.headers, ['last name', 'apellido']);
        const idxTitle = this.findCol(pf.headers, ['title', 'employee type', 'position', 'cargo']);
        const idxHire = this.findCol(pf.headers, ['hire date', 'date hired', 'fecha ingreso', 'fecha_ingreso']);
        const idxSalary = this.findCol(pf.headers, ['salary', 'pay rate', 'hourly rate', 'rate 1', 'pay amount', 'salario', 'salario_base']);
        const idxInactive = this.findCol(pf.headers, ['inactive', 'inactivo']);

        for (const row of pf.dataRows) {
          const empId = idxId >= 0 ? String(row[idxId] || '').trim() : '';
          let first = idxFirst >= 0 ? String(row[idxFirst] || '').trim() : '';
          let last = idxLast >= 0 ? String(row[idxLast] || '').trim() : '';
          const full = idxFull >= 0 ? String(row[idxFull] || '').trim() : '';
          if ((!first || !last) && full) {
            const split = this.splitName(full);
            first = first || split.first;
            last = last || split.last;
          }
          if (!first && !full) continue;
          if (!last) last = '-';
          const cargo = idxTitle >= 0 ? String(row[idxTitle] || '').trim() : 'Colaborador';
          const hireIso = idxHire >= 0 && String(row[idxHire] || '').trim()
            ? this.parsePeachtreeDate(row[idxHire])
            : new Date().toISOString().slice(0, 10);
          const salario = Math.max(0, Math.round(this.parseAmount(idxSalary >= 0 ? row[idxSalary] : 0) * 100) / 100);
          const inactiveRaw = idxInactive >= 0 ? String(row[idxInactive] || '').trim().toLowerCase() : 'false';
          const inactive = inactiveRaw === 'true' || inactiveRaw === 'yes' || inactiveRaw === '1';
          const fullLower = `${first} ${last}`.trim().toLowerCase();
          const alreadyExists = existingEmpNames.has(fullLower);

          const key = (empId || fullLower).toLowerCase();
          employeeMap.set(key, {
            employeeId: empId || `EMP-${employeeMap.size + 1}`,
            nombre: first,
            apellido: last,
            cargo: cargo || 'Colaborador',
            salario_base: salario,
            fecha_ingreso: hireIso,
            inactive,
            alreadyExists,
            selected: !alreadyExists && !inactive,
          });
        }
      }
    }

    // ===== PASS 2: Transactional Journals (GENERAL, SALES, RECEIPTS, PURCHASE, PAYMENTS, PRJ, ASSETS) =====
    const movements: ParsedPeachtreeMovement[] = [];
    const invoices: ParsedPeachtreeInvoice[] = [];
    const payables: ParsedPeachtreePayable[] = [];
    const payrollPayments: ParsedPeachtreePayroll[] = [];
    const fixedAssets: ParsedPeachtreeAsset[] = [];
    const taxes: ParsedPeachtreeTax[] = [];
    const unbalancedRefs: string[] = [];
    let skippedBankLines = 0;

    const paidInvoiceNumbers = new Set<string>();
    const paidBillNumbers = new Set<string>();

    const resolveAccountInfo = (glAccount: string) => {
      const key = glAccount.toLowerCase();
      const fromChart = accountMap.get(key);
      if (fromChart) {
        return { accountId: fromChart.accountId, name: fromChart.description, tipo: fromChart.noxTipo, isCashOrBank: fromChart.isCashOrBank };
      }
      const fromExisting = existingByCode.get(key);
      if (fromExisting) {
        const tipo = (['Activo', 'Pasivo', 'Patrimonio', 'Ingreso', 'Costo', 'Gasto'].includes(fromExisting.tipo) ? fromExisting.tipo : 'Gasto') as NoxAccountTipo;
        const isCash = tipo === 'Activo' && /(caja|banco|efectivo|cash|bank)/i.test(fromExisting.nombre);
        return { accountId: String(fromExisting.codigo || glAccount), name: fromExisting.nombre, tipo, isCashOrBank: isCash };
      }
      const inferred = this.mapPeachtreeTypeToNox('', glAccount, '');
      return { accountId: glAccount, name: `Cuenta ${glAccount}`, tipo: inferred.tipo, isCashOrBank: inferred.isCashOrBank };
    };

    const ensureDiscoveredAccount = (info: { accountId: string; name: string; tipo: NoxAccountTipo; isCashOrBank: boolean }) => {
      const accKey = info.accountId.toLowerCase();
      if (!accountMap.has(accKey) && !existingByCode.has(accKey) && !existingByName.has(info.name.toLowerCase())) {
        accountMap.set(accKey, {
          accountId: info.accountId,
          description: info.name,
          peachtreeTypeRaw: 'Auto',
          peachtreeTypeCode: this.getPeachtreeTypeCode(info.tipo, info.name),
          noxTipo: info.tipo,
          isCashOrBank: info.isCashOrBank,
          inactive: false,
          alreadyExists: false,
          selected: true,
        });
      }
    };

    // First collect Receipts & Payments so we know which Sales/Purchase invoices were paid
    for (const pf of parsedFiles) {
      if (pf.kind === 'receipts') {
        const idxDate = this.findCol(pf.headers, ['date', 'receipt date', 'fecha']);
        const idxCustId = this.findCol(pf.headers, ['customer id']);
        const idxCustName = this.findCol(pf.headers, ['customer name', 'name']);
        const idxRef = this.findCol(pf.headers, ['reference', 'receipt number', 'deposit ticket id', 'ref']);
        const idxApply = this.findCol(pf.headers, ['apply to invoice', 'invoice paid', 'invoice/cm #', 'invoice']);
        const idxGl = this.findCol(pf.headers, ['g/l account', 'gl account', 'account id']);
        const idxDesc = this.findCol(pf.headers, ['description', 'memo']);
        const idxAmt = this.findCol(pf.headers, ['amount', 'receipt amount', 'monto']);

        for (const row of pf.dataRows) {
          const applyInv = idxApply >= 0 ? String(row[idxApply] || '').trim() : '';
          if (applyInv) paidInvoiceNumbers.add(applyInv.toLowerCase());

          const rawAmt = this.parseAmount(idxAmt >= 0 ? row[idxAmt] : 0);
          if (Math.abs(rawAmt) < 0.01) continue;
          const gl = idxGl >= 0 ? String(row[idxGl] || '').trim() : '40100';
          const info = resolveAccountInfo(gl || '40100');
          if (info.isCashOrBank) continue;

          const cid = idxCustId >= 0 ? String(row[idxCustId] || '').trim() : '';
          const cname = (idxCustName >= 0 ? String(row[idxCustName] || '').trim() : '') || customerMap.get(cid.toLowerCase()) || cid || 'Cliente';
          const ref = idxRef >= 0 ? String(row[idxRef] || '').trim() : '';
          const desc = (idxDesc >= 0 ? String(row[idxDesc] || '').trim() : '') || `Cobro ${cname}${applyInv ? ' (' + applyInv + ')' : ''}`;
          const amount = Math.round(Math.abs(rawAmt) * 100) / 100;

          const accInfo = info.tipo === 'Ingreso' ? info : { accountId: '40100', name: 'Ingresos por Cobros (Peachtree)', tipo: 'Ingreso' as NoxAccountTipo, isCashOrBank: false };
          ensureDiscoveredAccount(accInfo);

          movements.push({
            dateIso: this.parsePeachtreeDate(idxDate >= 0 ? row[idxDate] : ''),
            reference: ref || applyInv,
            accountId: accInfo.accountId,
            accountName: accInfo.name,
            description: desc,
            tipo: 'Ingreso',
            monto: amount,
            source: 'RECEIPTS',
            selected: true,
          });
        }
      } else if (pf.kind === 'payments') {
        const idxDate = this.findCol(pf.headers, ['date', 'check date', 'fecha']);
        const idxVendId = this.findCol(pf.headers, ['vendor id']);
        const idxVendName = this.findCol(pf.headers, ['vendor name', 'payee', 'name']);
        const idxRef = this.findCol(pf.headers, ['check/reference', 'check number', 'reference', 'ref']);
        const idxApply = this.findCol(pf.headers, ['apply to invoice', 'invoice paid', 'invoice/cm #', 'invoice']);
        const idxGl = this.findCol(pf.headers, ['g/l account', 'gl account', 'account id']);
        const idxDesc = this.findCol(pf.headers, ['description', 'memo']);
        const idxAmt = this.findCol(pf.headers, ['amount', 'payment amount', 'monto']);

        for (const row of pf.dataRows) {
          const applyBill = idxApply >= 0 ? String(row[idxApply] || '').trim() : '';
          if (applyBill) paidBillNumbers.add(applyBill.toLowerCase());

          const rawAmt = this.parseAmount(idxAmt >= 0 ? row[idxAmt] : 0);
          if (Math.abs(rawAmt) < 0.01) continue;
          const gl = idxGl >= 0 ? String(row[idxGl] || '').trim() : '60100';
          const info = resolveAccountInfo(gl || '60100');
          if (info.isCashOrBank) continue;

          const vid = idxVendId >= 0 ? String(row[idxVendId] || '').trim() : '';
          const vname = (idxVendName >= 0 ? String(row[idxVendName] || '').trim() : '') || vendorMap.get(vid.toLowerCase()) || vid || 'Proveedor';
          const ref = idxRef >= 0 ? String(row[idxRef] || '').trim() : '';
          const desc = (idxDesc >= 0 ? String(row[idxDesc] || '').trim() : '') || `Pago a ${vname}${applyBill ? ' (' + applyBill + ')' : ''}`;
          const amount = Math.round(Math.abs(rawAmt) * 100) / 100;
          const tipo: NoxAccountTipo = info.tipo === 'Costo' || info.tipo === 'Activo' || info.tipo === 'Pasivo' ? info.tipo : 'Gasto';
          const accInfo = { ...info, tipo };
          ensureDiscoveredAccount(accInfo);

          movements.push({
            dateIso: this.parsePeachtreeDate(idxDate >= 0 ? row[idxDate] : ''),
            reference: ref || applyBill,
            accountId: accInfo.accountId,
            accountName: accInfo.name,
            description: desc,
            tipo,
            monto: amount,
            source: 'PAYMENTS',
            selected: true,
          });
        }
      }
    }

    // Now parse GENERAL, SALES, PURCHASE, PRJ, ASSETS
    for (const pf of parsedFiles) {
      if (pf.kind === 'journal') {
        const idxDate = this.findCol(pf.headers, ['date', 'trx date', 'transaction date', 'fecha']);
        const idxRef = this.findCol(pf.headers, ['reference', 'ref', 'journal ref', 'referencia']);
        const idxGl = this.findCol(pf.headers, ['g/l account', 'gl account', 'account id', 'account number', 'cuenta']);
        const idxDesc = this.findCol(pf.headers, ['description', 'line description', 'memo', 'descripcion', 'descripción']);
        const idxAmt = this.findCol(pf.headers, ['amount', 'monto', 'valor']);
        const idxDebit = this.findCol(pf.headers, ['debit', 'debito', 'débito', 'debit amt']);
        const idxCredit = this.findCol(pf.headers, ['credit', 'credito', 'crédito', 'credit amt']);

        const groups: { key: string; ref: string; lines: { dateIso: string; ref: string; gl: string; desc: string; amount: number }[] }[] = [];
        const groupMap = new Map<string, { key: string; ref: string; lines: { dateIso: string; ref: string; gl: string; desc: string; amount: number }[] }>();

        pf.dataRows.forEach((row, idx) => {
          const gl = idxGl >= 0 ? String(row[idxGl] || '').trim() : '';
          if (!gl) return;
          let amount = 0;
          if (idxAmt >= 0 && String(row[idxAmt] || '').trim() !== '') {
            amount = this.parseAmount(row[idxAmt]);
          } else {
            amount = (idxDebit >= 0 ? this.parseAmount(row[idxDebit]) : 0) - (idxCredit >= 0 ? this.parseAmount(row[idxCredit]) : 0);
          }
          if (Math.abs(amount) < 0.001) return;
          const dateIso = this.parsePeachtreeDate(idxDate >= 0 ? row[idxDate] : '');
          const ref = idxRef >= 0 ? String(row[idxRef] || '').trim() : '';
          const desc = idxDesc >= 0 ? String(row[idxDesc] || '').trim() : '';
          const key = ref ? `${dateIso}__${ref}` : `${dateIso}__row_${idx}`;
          let g = groupMap.get(key);
          if (!g) {
            g = { key, ref: ref || `J-${idx + 1}`, lines: [] };
            groupMap.set(key, g);
            groups.push(g);
          }
          g.lines.push({ dateIso, ref, gl, desc, amount: Math.round(amount * 100) / 100 });
        });

        for (const g of groups) {
          if (g.lines.length >= 2) {
            const sum = Math.round(g.lines.reduce((s, l) => s + l.amount, 0) * 100) / 100;
            if (Math.abs(sum) > 0.01) unbalancedRefs.push(g.ref);
          }
          const enriched = g.lines.map(l => ({ line: l, info: resolveAccountInfo(l.gl) }));
          const hasBank = enriched.some(e => e.info.isCashOrBank);
          const hasNonBank = enriched.some(e => !e.info.isCashOrBank);

          for (const item of enriched) {
            if (g.lines.length >= 2 && hasBank && hasNonBank && item.info.isCashOrBank) {
              skippedBankLines += 1;
              continue;
            }
            const isCreditNormal = item.info.tipo === 'Ingreso' || item.info.tipo === 'Pasivo' || item.info.tipo === 'Patrimonio';
            const noxMonto = Math.round((isCreditNormal ? -item.line.amount : item.line.amount) * 100) / 100;
            ensureDiscoveredAccount(item.info);
            movements.push({
              dateIso: item.line.dateIso,
              reference: item.line.ref,
              accountId: item.info.accountId,
              accountName: item.info.name,
              description: item.line.desc || item.info.name,
              tipo: item.info.tipo,
              monto: noxMonto,
              source: 'GENERAL',
              selected: true,
            });
          }
        }
      } else if (pf.kind === 'sales') {
        const idxCustId = this.findCol(pf.headers, ['customer id']);
        const idxCustName = this.findCol(pf.headers, ['customer name', 'customer', 'cliente']);
        const idxInv = this.findCol(pf.headers, ['invoice/cm #', 'invoice #', 'invoice number', 'factura', 'reference']);
        const idxDate = this.findCol(pf.headers, ['date', 'invoice date', 'fecha']);
        const idxDue = this.findCol(pf.headers, ['due date', 'ship by', 'fecha vencimiento']);
        const idxDesc = this.findCol(pf.headers, ['description', 'item id', 'concepto']);
        const idxTax = this.findCol(pf.headers, ['tax type', 'sales tax']);
        const idxAmt = this.findCol(pf.headers, ['amount', 'line amount', 'subtotal', 'total']);
        const idxArAmt = this.findCol(pf.headers, ['a/r amount', 'ar amount']);

        const grouped = new Map<string, {
          invoiceNumber: string;
          customerId: string;
          customerName: string;
          dateIso: string;
          dueIso: string;
          descs: string[];
          subtotal: number;
          taxAmt: number;
          arTotal: number;
        }>();

        pf.dataRows.forEach((row, idx) => {
          const cid = idxCustId >= 0 ? String(row[idxCustId] || '').trim() : '';
          const cname = (idxCustName >= 0 ? String(row[idxCustName] || '').trim() : '') || customerMap.get(cid.toLowerCase()) || cid || 'Cliente';
          const invNum = (idxInv >= 0 ? String(row[idxInv] || '').trim() : '') || `SAL-${idx + 1}`;
          const dateIso = this.parsePeachtreeDate(idxDate >= 0 ? row[idxDate] : '');
          const dueIso = idxDue >= 0 && String(row[idxDue] || '').trim()
            ? this.parsePeachtreeDate(row[idxDue])
            : this.addDaysIso(dateIso, 30);
          const desc = idxDesc >= 0 ? String(row[idxDesc] || '').trim() : '';
          const rawAmt = this.parseAmount(idxAmt >= 0 ? row[idxAmt] : 0);
          const arAmt = idxArAmt >= 0 ? this.parseAmount(row[idxArAmt]) : 0;
          const taxFlag = idxTax >= 0 ? String(row[idxTax] || '').trim().toLowerCase() : '';
          const isTaxLine = /(tax|itbms|iva|impuesto)/i.test(desc) || taxFlag === '0' && /(tax|itbms|iva)/i.test(desc);

          const key = `${cid.toLowerCase()}__${invNum.toLowerCase()}`;
          let g = grouped.get(key);
          if (!g) {
            g = { invoiceNumber: invNum, customerId: cid, customerName: cname, dateIso, dueIso, descs: [], subtotal: 0, taxAmt: 0, arTotal: Math.abs(arAmt) };
            grouped.set(key, g);
          }
          if (arAmt && !g.arTotal) g.arTotal = Math.abs(arAmt);
          const absLine = Math.abs(rawAmt);
          if (isTaxLine) {
            g.taxAmt += absLine;
          } else {
            g.subtotal += absLine;
            if (desc && !g.descs.includes(desc)) g.descs.push(desc);
          }
        });

        for (const g of Array.from(grouped.values())) {
          const subtotal = Math.round((g.subtotal || g.arTotal) * 100) / 100;
          if (subtotal <= 0) continue;
          const taxAmt = Math.round(g.taxAmt * 100) / 100;
          const ivaPct = taxAmt > 0 && subtotal > 0 ? Math.round((taxAmt / subtotal) * 1000) / 10 : 0;
          const total = Math.round((subtotal + taxAmt) * 100) / 100;
          const concepto = `${g.invoiceNumber}${g.descs.length > 0 ? ' · ' + g.descs.slice(0, 2).join(', ') : ''}`.slice(0, 200);
          invoices.push({
            invoiceNumber: g.invoiceNumber,
            customerId: g.customerId,
            cliente_final: g.customerName,
            concepto,
            fecha_emision: g.dateIso,
            fecha_vencimiento: g.dueIso,
            subtotal,
            iva_porcentaje: ivaPct,
            total,
            paidByReceipt: paidInvoiceNumbers.has(g.invoiceNumber.toLowerCase()),
            selected: true,
          });
        }
      } else if (pf.kind === 'purchases') {
        const idxVendId = this.findCol(pf.headers, ['vendor id']);
        const idxVendName = this.findCol(pf.headers, ['vendor name', 'vendor', 'proveedor']);
        const idxInv = this.findCol(pf.headers, ['invoice/cm #', 'invoice #', 'invoice number', 'factura', 'reference']);
        const idxDate = this.findCol(pf.headers, ['date', 'invoice date', 'fecha']);
        const idxDue = this.findCol(pf.headers, ['due date', 'fecha vencimiento']);
        const idxDesc = this.findCol(pf.headers, ['description', 'item id', 'observacion']);
        const idxAmt = this.findCol(pf.headers, ['amount', 'line amount', 'monto', 'total']);

        const grouped = new Map<string, {
          vendorId: string;
          proveedor: string;
          factura: string;
          dateIso: string;
          dueIso: string;
          descs: string[];
          monto: number;
        }>();

        pf.dataRows.forEach((row, idx) => {
          const vid = idxVendId >= 0 ? String(row[idxVendId] || '').trim() : '';
          const vname = (idxVendName >= 0 ? String(row[idxVendName] || '').trim() : '') || vendorMap.get(vid.toLowerCase()) || vid || 'Proveedor';
          const invNum = (idxInv >= 0 ? String(row[idxInv] || '').trim() : '') || `PUR-${idx + 1}`;
          const dateIso = this.parsePeachtreeDate(idxDate >= 0 ? row[idxDate] : '');
          const dueIso = idxDue >= 0 && String(row[idxDue] || '').trim()
            ? this.parsePeachtreeDate(row[idxDue])
            : this.addDaysIso(dateIso, 30);
          const desc = idxDesc >= 0 ? String(row[idxDesc] || '').trim() : '';
          const amt = Math.abs(this.parseAmount(idxAmt >= 0 ? row[idxAmt] : 0));

          const key = `${vid.toLowerCase()}__${invNum.toLowerCase()}`;
          let g = grouped.get(key);
          if (!g) {
            g = { vendorId: vid, proveedor: vname, factura: invNum, dateIso, dueIso, descs: [], monto: 0 };
            grouped.set(key, g);
          }
          g.monto += amt;
          if (desc && !g.descs.includes(desc)) g.descs.push(desc);
        });

        const todayIso = new Date().toISOString().slice(0, 10);
        for (const g of Array.from(grouped.values())) {
          const monto = Math.round(g.monto * 100) / 100;
          if (monto <= 0) continue;
          const isPaid = paidBillNumbers.has(g.factura.toLowerCase());
          const pagado = isPaid ? monto : 0;
          const saldo = isPaid ? 0 : monto;
          const estado: 'Pendiente' | 'Pagada' | 'Vencida' = isPaid ? 'Pagada' : (g.dueIso < todayIso ? 'Vencida' : 'Pendiente');
          payables.push({
            vendorId: g.vendorId,
            proveedor: g.proveedor,
            factura: g.factura,
            fecha_emision: g.dateIso,
            fecha_vencimiento: g.dueIso,
            monto,
            pagado,
            saldo,
            estado,
            observacion: g.descs.slice(0, 2).join(', ') || `Importado de Peachtree PURCHASE.CSV`,
            selected: true,
          });
        }
      } else if (pf.kind === 'payroll') {
        const idxEmpId = this.findCol(pf.headers, ['employee id', 'emp id']);
        const idxEmpName = this.findCol(pf.headers, ['employee name', 'empleado', 'name']);
        const idxCheck = this.findCol(pf.headers, ['check number', 'reference', 'check/reference']);
        const idxDate = this.findCol(pf.headers, ['date', 'check date', 'pay date', 'fecha']);
        const idxStart = this.findCol(pf.headers, ['pay period start', 'period start', 'periodo inicio']);
        const idxEnd = this.findCol(pf.headers, ['pay period end', 'period end', 'periodo fin']);
        const idxField = this.findCol(pf.headers, ['payroll field', 'field name', 'description', 'line description']);
        const idxGross = this.findCol(pf.headers, ['gross', 'gross pay', 'salario bruto']);
        const idxDed = this.findCol(pf.headers, ['deductions', 'deducciones', 'taxes']);
        const idxNet = this.findCol(pf.headers, ['net', 'net pay', 'salario neto']);
        const idxAmt = this.findCol(pf.headers, ['amount', 'monto']);

        const grouped = new Map<string, {
          employeeId: string;
          employeeName: string;
          checkNumber: string;
          dateIso: string;
          startIso: string;
          endIso: string;
          gross: number;
          ded: number;
          net: number;
        }>();

        pf.dataRows.forEach((row, idx) => {
          const empId = idxEmpId >= 0 ? String(row[idxEmpId] || '').trim() : '';
          const empFromList = employeeMap.get(empId.toLowerCase());
          const empName = (idxEmpName >= 0 ? String(row[idxEmpName] || '').trim() : '') ||
            (empFromList ? `${empFromList.nombre} ${empFromList.apellido}`.trim() : empId || `Empleado ${idx + 1}`);
          const check = (idxCheck >= 0 ? String(row[idxCheck] || '').trim() : '') || `PRJ-${idx + 1}`;
          const dateIso = this.parsePeachtreeDate(idxDate >= 0 ? row[idxDate] : '');
          const startIso = idxStart >= 0 && String(row[idxStart] || '').trim() ? this.parsePeachtreeDate(row[idxStart]) : this.addDaysIso(dateIso, -14);
          const endIso = idxEnd >= 0 && String(row[idxEnd] || '').trim() ? this.parsePeachtreeDate(row[idxEnd]) : dateIso;

          const key = `${(empId || empName).toLowerCase()}__${check.toLowerCase()}__${dateIso}`;
          let g = grouped.get(key);
          if (!g) {
            g = { employeeId: empId, employeeName: empName, checkNumber: check, dateIso, startIso, endIso, gross: 0, ded: 0, net: 0 };
            grouped.set(key, g);
          }

          if (idxGross >= 0 || idxNet >= 0) {
            const gr = idxGross >= 0 ? Math.abs(this.parseAmount(row[idxGross])) : 0;
            const dd = idxDed >= 0 ? Math.abs(this.parseAmount(row[idxDed])) : 0;
            const nt = idxNet >= 0 ? Math.abs(this.parseAmount(row[idxNet])) : 0;
            g.gross += gr || (nt + dd);
            g.ded += dd || Math.max(0, gr - nt);
            g.net += nt || Math.max(0, gr - dd);
          } else if (idxAmt >= 0) {
            const amt = this.parseAmount(row[idxAmt]);
            const fld = idxField >= 0 ? String(row[idxField] || '').toLowerCase() : '';
            if (/(net|cash|bank|checking)/.test(fld)) {
              g.net += Math.abs(amt);
            } else if (/(tax|soc|seguro|edu|isr|deduc|withhold|ss|med|fed|state|retenc)/.test(fld) || amt < 0) {
              if (!/(cash|bank|checking)/.test(fld)) g.ded += Math.abs(amt);
            } else if (amt > 0) {
              g.gross += amt;
            }
          }
        });

        for (const g of Array.from(grouped.values())) {
          const bruto = Math.round((g.gross || (g.net + g.ded)) * 100) / 100;
          if (bruto <= 0) continue;
          const ded = Math.round((g.ded || Math.max(0, bruto - g.net)) * 100) / 100;
          const neto = Math.round((g.net || Math.max(0, bruto - ded)) * 100) / 100;

          // Ensure employee exists in employeeMap if not yet present
          const empKey = (g.employeeId || g.employeeName).toLowerCase();
          if (!employeeMap.has(empKey) && !existingEmpNames.has(g.employeeName.toLowerCase())) {
            const split = this.splitName(g.employeeName);
            employeeMap.set(empKey, {
              employeeId: g.employeeId || `EMP-${employeeMap.size + 1}`,
              nombre: split.first,
              apellido: split.last || '-',
              cargo: 'Colaborador (Peachtree)',
              salario_base: bruto,
              fecha_ingreso: g.startIso,
              inactive: false,
              alreadyExists: false,
              selected: true,
            });
          }

          payrollPayments.push({
            employeeId: g.employeeId,
            employeeName: g.employeeName,
            checkNumber: g.checkNumber,
            periodo_inicio: g.startIso,
            periodo_fin: g.endIso,
            fecha_pago: g.dateIso,
            salario_bruto: bruto,
            deducciones: ded,
            salario_neto: neto,
            reflejarEnContabilidad: false, // avoid double counting if GENERAL.CSV is also imported
            selected: true,
          });
        }
      } else if (pf.kind === 'assets') {
        const idxCode = this.findCol(pf.headers, ['asset id', 'item id', 'codigo', 'id']);
        const idxDesc = this.findCol(pf.headers, ['description', 'asset description', 'item description', 'descripcion', 'name']);
        const idxDate = this.findCol(pf.headers, ['purchase date', 'acquisition date', 'date', 'fecha']);
        const idxCost = this.findCol(pf.headers, ['cost', 'last unit cost', 'unit cost', 'purchase price', 'costo', 'price']);
        const idxSalvage = this.findCol(pf.headers, ['salvage', 'residual', 'valor residual']);
        const idxLife = this.findCol(pf.headers, ['useful life', 'life', 'vida util']);
        const idxDep = this.findCol(pf.headers, ['accumulated depreciation', 'depreciation', 'depreciacion acumulada']);

        pf.dataRows.forEach((row, idx) => {
          const desc = idxDesc >= 0 ? String(row[idxDesc] || '').trim() : '';
          const cost = Math.round(Math.abs(this.parseAmount(idxCost >= 0 ? row[idxCost] : 0)) * 100) / 100;
          if (!desc || cost <= 0) return;
          const code = (idxCode >= 0 ? String(row[idxCode] || '').trim() : '') || `AF-${idx + 1}`;
          fixedAssets.push({
            codigo: code,
            descripcion: desc,
            fecha_adquisicion: idxDate >= 0 && String(row[idxDate] || '').trim() ? this.parsePeachtreeDate(row[idxDate]) : new Date().toISOString().slice(0, 10),
            costo: cost,
            valor_residual: Math.max(0, Math.round(this.parseAmount(idxSalvage >= 0 ? row[idxSalvage] : 0) * 100) / 100),
            vida_util: Math.max(1, parseInt(String(idxLife >= 0 ? row[idxLife] : '5'), 10) || 5),
            depreciacion_acumulada: Math.max(0, Math.round(this.parseAmount(idxDep >= 0 ? row[idxDep] : 0) * 100) / 100),
            selected: true,
          });
        });
      } else if (pf.kind === 'balance_sheet') {
        const closingDate = `${fiscalYear}-12-31`;
        let section: 'none' | 'current_assets' | 'ppe' | 'other_assets' | 'current_liab' | 'lt_liab' | 'capital' = 'none';
        const seqBySection: Record<string, number> = {
          current_assets: 10100,
          ppe: 15100,
          other_assets: 18100,
          current_liab: 20100,
          lt_liab: 25100,
          capital: 30100,
        };
        const ppeGrossRows: { label: string; val: number; accId: string }[] = [];
        const ppeDepRows: { label: string; val: number }[] = [];
        let cxcSeq = 1;
        let cxpSeq = 1;

        for (const row of pf.fullTable) {
          const label = String(row[0] || '').trim();
          const norm = label.toLowerCase().replace(/\s+/g, ' ');
          if (!label) continue;

          // Detect Balance Sheet sections
          if (norm === 'assets' || norm === 'activos') { section = 'current_assets'; continue; }
          if (norm === 'current assets' || norm === 'activos corrientes') { section = 'current_assets'; continue; }
          if (norm === 'property and equipment' || norm === 'propiedad, planta y equipo' || norm === 'fixed assets' || norm === 'activos fijos') { section = 'ppe'; continue; }
          if (norm === 'other assets' || norm === 'otros activos') { section = 'other_assets'; continue; }
          if (norm === 'liabilities and capital' || norm === 'liabilities and equity' || norm === 'pasivos y patrimonio') { section = 'current_liab'; continue; }
          if (norm === 'current liabilities' || norm === 'pasivos corrientes') { section = 'current_liab'; continue; }
          if (norm === 'long-term liabilities' || norm === 'long term liabilities' || norm === 'pasivos a largo plazo') { section = 'lt_liab'; continue; }
          if (norm === 'capital' || norm === 'equity' || norm === 'patrimonio') { section = 'capital'; continue; }

          // Skip total/summary rows and Net Income (calculated dynamically from P&L)
          if (/^total\b/i.test(norm) || norm === 'net income' || norm === 'utilidad neta') continue;
          if (section === 'none') continue;

          // Find numeric balance in col 1 or col 2+
          let val: number | null = null;
          for (let c = 1; c < row.length; c++) {
            const cell = String(row[c] || '').trim();
            if (cell !== '' && /^-?[\d,.$()]+$/.test(cell)) {
              val = this.parseAmount(cell);
              break;
            }
          }
          if (val === null || Math.abs(val) < 0.005) continue;

          const tipo: NoxAccountTipo =
            section === 'current_assets' || section === 'ppe' || section === 'other_assets'
              ? 'Activo'
              : section === 'current_liab' || section === 'lt_liab'
                ? 'Pasivo'
                : 'Patrimonio';

          const existingByNm = existingByName.get(label.toLowerCase());
          let accId = existingByNm?.codigo ? String(existingByNm.codigo) : '';
          if (!accId) {
            const existingDisc = Array.from(accountMap.values()).find(a => a.description.toLowerCase() === label.toLowerCase());
            if (existingDisc) {
              accId = existingDisc.accountId;
            } else {
              accId = String(seqBySection[section]);
              seqBySection[section] += 10;
            }
          }

          const ptCode =
            section === 'ppe' ? 5
              : section === 'lt_liab' ? 14
                : this.getPeachtreeTypeCode(tipo, label);

          if (!accountMap.has(accId.toLowerCase())) {
            accountMap.set(accId.toLowerCase(), {
              accountId: accId,
              description: label,
              peachtreeTypeRaw: String(ptCode),
              peachtreeTypeCode: ptCode,
              noxTipo: tipo,
              isCashOrBank: ptCode === 0,
              inactive: false,
              alreadyExists: existingByCode.has(accId.toLowerCase()) || !!existingByNm,
              selected: !(existingByCode.has(accId.toLowerCase()) || !!existingByNm),
            });
          }

          const roundedVal = Math.round(val * 100) / 100;

          // Route 1: Property & Equipment -> Activos Fijos module (paired gross + accumulated depreciation)
          if (section === 'ppe') {
            const isDep = /(deprec|amortiz|acum)/i.test(norm) || roundedVal < 0;
            if (isDep) ppeDepRows.push({ label, val: roundedVal });
            else ppeGrossRows.push({ label, val: roundedVal, accId });
            continue;
          }

          // Route 2: Positive Cuentas por Cobrar -> Facturas / CxC module (no duplicate Activo movement)
          if (section === 'current_assets' && roundedVal > 0 && /(cuentas por cobrar|ctas.*cobrar|accounts receivable|cxc)/i.test(norm)) {
            invoices.push({
              invoiceNumber: `BS-CXC-${String(cxcSeq++).padStart(2, '0')}`,
              customerId: accId,
              cliente_final: label,
              concepto: `Saldo CxC Balance General Peachtree (${fiscalYear})`,
              fecha_emision: closingDate,
              fecha_vencimiento: this.addDaysIso(closingDate, 30),
              subtotal: roundedVal,
              iva_porcentaje: 0,
              total: roundedVal,
              paidByReceipt: false,
              selected: true,
            });
            continue;
          }

          // Route 3: Prepaid / Paid Tax Assets -> Impuestos (Pagado) + keep as Activo movement
          if ((section === 'current_assets' || section === 'other_assets') && roundedVal > 0 && /(isr|itbms|impuesto)/i.test(norm)) {
            taxes.push({
              fecha: closingDate,
              tipo_impuesto: label,
              periodo_declarado: String(fiscalYear),
              monto_declarado: roundedVal,
              monto_pagado: roundedVal,
              estado: 'Pagado',
              observacion: 'Importado desde Balance General Peachtree (activo/anticipo fiscal)',
              selected: true,
            });
          }

          // Route 4: Positive Current Liabilities Payables -> Cuentas por Pagar (CxP) module (no duplicate Pasivo movement)
          const isTaxLiab = /(isr|itbms|impuesto|tasa)/i.test(norm);
          const isPayrollLiab = /(salario|vacacion|decimo|prima|seguro social|css|descuento empleado|nomina|planilla)/i.test(norm);
          if (section === 'current_liab' && roundedVal > 0 && isTaxLiab) {
            taxes.push({
              fecha: closingDate,
              tipo_impuesto: label,
              periodo_declarado: String(fiscalYear),
              monto_declarado: roundedVal,
              monto_pagado: 0,
              estado: 'Pendiente',
              observacion: 'Saldo impuesto por pagar · Balance General Peachtree',
              selected: true,
            });
            continue;
          }
          if (section === 'current_liab' && roundedVal > 0 && !isPayrollLiab && /(por pagar|x pagar|proveedores|accounts payable|gasto acum|cxp)/i.test(norm)) {
            payables.push({
              vendorId: accId,
              proveedor: label,
              factura: `BS-CXP-${String(cxpSeq++).padStart(2, '0')}`,
              fecha_emision: closingDate,
              fecha_vencimiento: this.addDaysIso(closingDate, 30),
              monto: roundedVal,
              pagado: 0,
              saldo: roundedVal,
              estado: 'Pendiente',
              observacion: `Saldo CxP Balance General Peachtree (${fiscalYear})`,
              selected: true,
            });
            continue;
          }

          // Default: Balance Sheet movement in Libro Diario
          movements.push({
            dateIso: closingDate,
            reference: 'BS-PEACHTREE',
            accountId: accId,
            accountName: label,
            description: `Saldo Balance General Peachtree · ${label}`,
            tipo,
            monto: roundedVal,
            source: 'BALANCE_SHEET',
            selected: true,
          });
        }

        // Pair Property & Equipment gross assets with their accumulated depreciation rows into Activos Fijos
        if (ppeGrossRows.length > 0 || ppeDepRows.length > 0) {
          const usedDepIdx = new Set<number>();
          const tokenize = (s: string) =>
            s.toLowerCase()
              .normalize('NFD')
              .replace(/[\u0300-\u036f]/g, '')
              .replace(/\b(deprec|acum|amortizacion|amort|de|la|y|a|en|por|del|el|los|las)\b/g, ' ')
              .split(/[^a-z0-9]+/)
              .filter(t => t.length >= 2);

          let peachtreePpeNet = 0;
          ppeGrossRows.forEach(g => (peachtreePpeNet += g.val));
          ppeDepRows.forEach(d => (peachtreePpeNet += d.val));
          peachtreePpeNet = Math.round(peachtreePpeNet * 100) / 100;

          let noxPpeBooks = 0;
          ppeGrossRows.forEach((g, idx) => {
            const gTokens = tokenize(g.label);
            let bestIdx = -1;
            let bestScore = 0;
            ppeDepRows.forEach((d, dIdx) => {
              if (usedDepIdx.has(dIdx)) return;
              const dTokens = tokenize(d.label);
              let score = 0;
              for (const gt of gTokens) {
                const isGeneric = gt === 'equipo' || gt === 'equipos';
                for (const dt of dTokens) {
                  if (gt === dt) score += isGeneric ? 0.5 : 5;
                  else if (gt.length >= 3 && dt.length >= 3 && (gt.startsWith(dt) || dt.startsWith(gt))) score += isGeneric ? 0.25 : 4;
                }
              }
              if (score > bestScore) {
                bestScore = score;
                bestIdx = dIdx;
              }
            });

            let depAcum = 0;
            if (bestIdx >= 0 && bestScore > 0) {
              usedDepIdx.add(bestIdx);
              depAcum = Math.round(Math.abs(ppeDepRows[bestIdx].val) * 100) / 100;
            }
            const valorLibros = Math.max(0, Math.round((g.val - depAcum) * 100) / 100);
            noxPpeBooks = Math.round((noxPpeBooks + valorLibros) * 100) / 100;

            fixedAssets.push({
              codigo: g.accId || `AF-${idx + 1}`,
              descripcion: g.label,
              fecha_adquisicion: `${fiscalYear}-01-01`,
              costo: g.val,
              valor_residual: 0,
              vida_util: 5,
              depreciacion_acumulada: depAcum,
              selected: true,
            });
          });

          // Preserve exact Peachtree PPE Net Total in Balance General if any over-depreciation or unmatched contra-asset exists
          const ppeDiff = Math.round((peachtreePpeNet - noxPpeBooks) * 100) / 100;
          if (Math.abs(ppeDiff) >= 0.01) {
            const adjAccId = '15990';
            if (!accountMap.has(adjAccId)) {
              accountMap.set(adjAccId, {
                accountId: adjAccId,
                description: 'Ajuste Depreciación Acumulada PPE (Peachtree)',
                peachtreeTypeRaw: '6',
                peachtreeTypeCode: 6,
                noxTipo: 'Activo',
                isCashOrBank: false,
                inactive: false,
                alreadyExists: existingByCode.has(adjAccId),
                selected: !existingByCode.has(adjAccId),
              });
            }
            movements.push({
              dateIso: closingDate,
              reference: 'BS-PPE-ADJ',
              accountId: adjAccId,
              accountName: 'Ajuste Depreciación Acumulada PPE (Peachtree)',
              description: 'Ajuste depreciación acumulada excedente PPE (Peachtree)',
              tipo: 'Activo',
              monto: ppeDiff,
              source: 'BALANCE_SHEET',
              selected: true,
            });
          }
        }
      } else if (pf.kind === 'income_statement') {
        const periodCols = this.extractPeriodColumns(pf.fullTable, fiscalYear);
        let section: 'none' | 'revenues' | 'cogs' | 'expenses' = 'none';
        const seqByTipo: Record<string, number> = { Ingreso: 40100, Costo: 50100, Gasto: 60100 };
        const taxTotalsByName = new Map<string, number>();

        for (const row of pf.fullTable) {
          const label = String(row[0] || '').trim();
          const norm = label.toLowerCase().replace(/\s+/g, ' ');
          if (!label) continue;

          if (norm === 'revenues' || norm === 'income' || norm === 'ingresos') { section = 'revenues'; continue; }
          if (norm === 'cost of sales' || norm === 'cost of goods sold' || norm === 'costo de ventas' || norm === 'costos') { section = 'cogs'; continue; }
          if (norm === 'expenses' || norm === 'operating expenses' || norm === 'gastos' || norm === 'gastos operativos') { section = 'expenses'; continue; }

          if (
            /^total\b/i.test(norm) ||
            norm === 'gross profit' ||
            norm === 'utilidad bruta' ||
            norm === 'net income' ||
            norm === 'utilidad neta' ||
            norm === 'operating income' ||
            norm.startsWith('period ')
          ) {
            continue;
          }
          if (section === 'none') continue;

          const tipo: NoxAccountTipo = section === 'revenues' ? 'Ingreso' : section === 'cogs' ? 'Costo' : 'Gasto';

          // Check if row has any non-zero value across period columns
          const entries: { dateIso: string; label: string; amount: number }[] = [];
          for (const pc of periodCols) {
            const rawCell = row[pc.colIndex];
            if (rawCell === undefined || String(rawCell).trim() === '') continue;
            const num = Math.round(this.parseAmount(rawCell) * 100) / 100;
            if (Math.abs(num) >= 0.005) {
              entries.push({ dateIso: pc.dateIso, label: pc.label, amount: num });
            }
          }
          if (entries.length === 0) continue;

          if (tipo === 'Gasto' && /(impuesto|isr|itbms|tasa unica|licencia comercial)/i.test(norm)) {
            const rowSum = entries.reduce((s, e) => s + e.amount, 0);
            taxTotalsByName.set(label, Math.round(((taxTotalsByName.get(label) || 0) + rowSum) * 100) / 100);
          }

          const existingByNm = existingByName.get(label.toLowerCase());
          let accId = existingByNm?.codigo ? String(existingByNm.codigo) : '';
          if (!accId) {
            const existingDisc = Array.from(accountMap.values()).find(
              a => a.description.toLowerCase() === label.toLowerCase() && a.noxTipo === tipo
            );
            if (existingDisc) {
              accId = existingDisc.accountId;
            } else {
              accId = String(seqByTipo[tipo]);
              seqByTipo[tipo] += 10;
            }
          }

          const ptCode = this.getPeachtreeTypeCode(tipo, label);
          if (!accountMap.has(accId.toLowerCase())) {
            accountMap.set(accId.toLowerCase(), {
              accountId: accId,
              description: label,
              peachtreeTypeRaw: String(ptCode),
              peachtreeTypeCode: ptCode,
              noxTipo: tipo,
              isCashOrBank: false,
              inactive: false,
              alreadyExists: existingByCode.has(accId.toLowerCase()) || !!existingByNm,
              selected: !(existingByCode.has(accId.toLowerCase()) || !!existingByNm),
            });
          }

          for (const ent of entries) {
            movements.push({
              dateIso: ent.dateIso,
              reference: `PL-${ent.label.replace(/\s+/g, '')}`.slice(0, 20),
              accountId: accId,
              accountName: label,
              description: `${label} (${ent.label} · Peachtree)`,
              tipo,
              monto: ent.amount,
              source: 'INCOME_STMT',
              selected: true,
            });
          }
        }

        // Register paid tax expenses into Impuestos module (estado = Pagado so they don't add unpaid liability)
        for (const [taxName, totalAmt] of Array.from(taxTotalsByName.entries())) {
          if (totalAmt <= 0) continue;
          taxes.push({
            fecha: `${fiscalYear}-12-31`,
            tipo_impuesto: taxName,
            periodo_declarado: String(fiscalYear),
            monto_declarado: totalAmt,
            monto_pagado: totalAmt,
            estado: 'Pagado',
            observacion: `Gasto fiscal acumulado (${fiscalYear}) · Estado de Resultados Peachtree`,
            selected: true,
          });
        }
      } else if (pf.kind === 'trial_balance') {
        const closingDate = `${fiscalYear}-12-31`;
        const idxId = this.findCol(pf.headers, ['account id', 'account number', 'cuenta']);
        const idxDesc = this.findCol(pf.headers, ['account description', 'description', 'nombre']);
        const idxDeb = this.findCol(pf.headers, ['debit amt', 'debit', 'debito', 'débito']);
        const idxCred = this.findCol(pf.headers, ['credit amt', 'credit', 'credito', 'crédito']);

        for (const row of pf.dataRows) {
          const accId = idxId >= 0 ? String(row[idxId] || '').trim() : '';
          const desc = idxDesc >= 0 ? String(row[idxDesc] || '').trim() : '';
          if ((!accId && !desc) || /^total\b/i.test(accId) || /^total\b/i.test(desc)) continue;
          const deb = idxDeb >= 0 ? Math.abs(this.parseAmount(row[idxDeb])) : 0;
          const cred = idxCred >= 0 ? Math.abs(this.parseAmount(row[idxCred])) : 0;
          const net = Math.round((deb - cred) * 100) / 100;
          if (Math.abs(net) < 0.005) continue;

          const mapped = this.mapPeachtreeTypeToNox('', accId, desc);
          const isCreditNormal = mapped.tipo === 'Ingreso' || mapped.tipo === 'Pasivo' || mapped.tipo === 'Patrimonio';
          const noxMonto = Math.round((isCreditNormal ? -net : net) * 100) / 100;

          const info = { accountId: accId || desc.slice(0, 15), name: desc || `Cuenta ${accId}`, tipo: mapped.tipo, isCashOrBank: mapped.isCashOrBank };
          ensureDiscoveredAccount(info);

          movements.push({
            dateIso: closingDate,
            reference: 'TB-PEACHTREE',
            accountId: info.accountId,
            accountName: info.name,
            description: `Balance de Comprobación · ${info.name}`,
            tipo: info.tipo,
            monto: noxMonto,
            source: 'TRIAL_BAL',
            selected: true,
          });
        }
      }
    }

    const accounts = Array.from(accountMap.values()).sort((a, b) => a.accountId.localeCompare(b.accountId, undefined, { numeric: true }));
    const employees = Array.from(employeeMap.values()).sort((a, b) => a.nombre.localeCompare(b.nombre));

    const summaryParts: string[] = [];
    if (accounts.length > 0) summaryParts.push(`${accounts.length} cuentas (${accounts.filter(a => !a.alreadyExists && !a.inactive).length} nuevas)`);
    if (movements.length > 0) summaryParts.push(`${movements.length} asientos`);
    if (invoices.length > 0) summaryParts.push(`${invoices.length} facturas CxC`);
    if (payables.length > 0) summaryParts.push(`${payables.length} facturas CxP`);
    if (employees.length > 0) summaryParts.push(`${employees.length} empleados`);
    if (payrollPayments.length > 0) summaryParts.push(`${payrollPayments.length} pagos de planilla`);
    if (fixedAssets.length > 0) summaryParts.push(`${fixedAssets.length} activos fijos`);
    if (taxes.length > 0) summaryParts.push(`${taxes.length} registros fiscales`);
    if (customerMap.size > 0) summaryParts.push(`${customerMap.size} clientes cruzados`);
    if (vendorMap.size > 0) summaryParts.push(`${vendorMap.size} proveedores cruzados`);
    if (skippedBankLines > 0) summaryParts.push(`${skippedBankLines} contrapartidas de Caja/Banco deduplicadas`);

    return {
      filesDetected,
      accounts,
      movements,
      invoices,
      payables,
      employees,
      payrollPayments,
      fixedAssets,
      taxes,
      customersResolved: customerMap.size,
      vendorsResolved: vendorMap.size,
      skippedBankLines,
      unbalancedRefs,
      summary: summaryParts.length > 0 ? summaryParts.join(' · ') : 'No se reconocieron columnas de Peachtree / Sage 50.',
    };
  }

  async importAllToNox(
    idcliente: string,
    idcreador: string,
    parsed: PeachtreeParseResult,
    archiveFiles: File[] = []
  ): Promise<PeachtreeImportResult> {
    const result: PeachtreeImportResult = {
      categoriesCreated: 0,
      movementsImported: 0,
      invoicesImported: 0,
      payablesImported: 0,
      employeesCreated: 0,
      payrollImported: 0,
      assetsImported: 0,
      taxesImported: 0,
      documentsArchived: 0,
    };

    // 1. Categories
    const fetchCats = async () => {
      const resp = await firstValueFrom(this.dataService.gettype({ idcliente, idcreador }));
      const raw: any[] = resp?.ok && Array.isArray(resp.data) ? resp.data : [];
      return raw
        .filter(c => String(c.tipo || '') !== 'Grupo')
        .map(c => ({ id: String(c.id), nombre: String(c.nombre || ''), tipo: String(c.tipo || 'Gasto'), codigo: c.codigo ? String(c.codigo) : null }));
    };

    let existingCats = await fetchCats();
    const hasCat = (code: string, name: string) =>
      existingCats.find(
        c => (c.codigo && code && c.codigo.trim().toLowerCase() === code.trim().toLowerCase()) ||
          c.nombre.trim().toLowerCase() === name.trim().toLowerCase()
      );

    const toCreateCats = new Map<string, { codigo: string; nombre: string; tipo: NoxAccountTipo }>();
    for (const acc of parsed.accounts) {
      if (acc.selected && !hasCat(acc.accountId, acc.description)) {
        toCreateCats.set(acc.accountId.toLowerCase(), { codigo: acc.accountId, nombre: acc.description, tipo: acc.noxTipo });
      }
    }
    for (const mov of parsed.movements) {
      if (mov.selected && !hasCat(mov.accountId, mov.accountName) && !toCreateCats.has(mov.accountId.toLowerCase())) {
        toCreateCats.set(mov.accountId.toLowerCase(), { codigo: mov.accountId, nombre: mov.accountName, tipo: mov.tipo });
      }
    }

    for (const item of Array.from(toCreateCats.values())) {
      try {
        await firstValueFrom(this.dataService.insertarcategoria({ idcliente, idcreador, nombre: item.nombre, tipo: item.tipo, codigo: item.codigo }));
        result.categoriesCreated += 1;
      } catch {
        // continue
      }
    }
    if (result.categoriesCreated > 0) existingCats = await fetchCats();

    // 2. Movements (bulk)
    const selectedMovs = parsed.movements.filter(m => m.selected);
    const payloadMovs: { idcategoria: string; descripcion: string; monto: number; tipo: string; fecha: string }[] = [];
    for (const mov of selectedMovs) {
      const cat =
        existingCats.find(c => c.codigo && c.codigo.trim().toLowerCase() === mov.accountId.trim().toLowerCase()) ||
        existingCats.find(c => c.nombre.trim().toLowerCase() === mov.accountName.trim().toLowerCase()) ||
        existingCats.find(c => c.tipo === mov.tipo) ||
        existingCats[0];
      if (!cat) continue;
      const descWithRef = mov.reference && !mov.description.includes(mov.reference)
        ? `${mov.description} [${mov.reference}]`
        : mov.description;
      payloadMovs.push({
        idcategoria: cat.id,
        descripcion: descWithRef.slice(0, 240),
        monto: mov.monto,
        tipo: mov.tipo,
        fecha: mov.dateIso,
      });
    }
    for (let i = 0; i < payloadMovs.length; i += 150) {
      const chunk = payloadMovs.slice(i, i + 150);
      const resp = await firstValueFrom(this.dataService.insertarmovimientosbulk({ idcliente, idcreador, movimientos: chunk }));
      if (resp?.ok) result.movementsImported += chunk.length;
    }

    // 3. Invoices (CxC)
    for (const inv of parsed.invoices.filter(i => i.selected)) {
      try {
        const resp = await firstValueFrom(this.dataService.crearFactura({
          idcliente,
          idcreador,
          cliente_final: inv.cliente_final,
          concepto: inv.concepto,
          fecha_emision: inv.fecha_emision,
          fecha_vencimiento: inv.fecha_vencimiento,
          subtotal: inv.subtotal,
          iva_porcentaje: inv.iva_porcentaje,
        }));
        if (resp?.ok) {
          result.invoicesImported += 1;
          if (inv.paidByReceipt && resp.id) {
            try {
              await firstValueFrom(this.dataService.marcarFacturaPagada({ id: resp.id, fecha_pago: inv.fecha_emision }));
            } catch {
              // ignore
            }
          }
        }
      } catch {
        // continue
      }
    }

    // 4. Payables (CxP)
    for (const cxp of parsed.payables.filter(p => p.selected)) {
      try {
        const resp = await firstValueFrom(this.dataService.crearCxp({
          idcliente,
          idcreador,
          proveedor: cxp.proveedor,
          factura: cxp.factura,
          fecha_emision: cxp.fecha_emision,
          fecha_vencimiento: cxp.fecha_vencimiento,
          monto: cxp.monto,
          pagado: cxp.pagado,
          saldo: cxp.saldo,
          estado: cxp.estado,
          observacion: cxp.observacion,
        }));
        if (resp?.ok) result.payablesImported += 1;
      } catch {
        // continue
      }
    }

    // 5. Employees + 6. Payroll Payments
    const selectedEmps = parsed.employees.filter(e => e.selected && !e.alreadyExists);
    const selectedPayrolls = parsed.payrollPayments.filter(p => p.selected);
    if (selectedEmps.length > 0 || selectedPayrolls.length > 0) {
      for (const emp of selectedEmps) {
        try {
          const resp = await firstValueFrom(this.dataService.crearEmpleado({
            idcliente,
            idcreador,
            nombre: emp.nombre,
            apellido: emp.apellido || '-',
            cargo: emp.cargo,
            salario_base: emp.salario_base,
            fecha_ingreso: emp.fecha_ingreso,
          }));
          if (resp?.ok) result.employeesCreated += 1;
        } catch {
          // continue
        }
      }

      if (selectedPayrolls.length > 0) {
        const empResp = await firstValueFrom(this.dataService.getEmpleados({ idcliente, idcreador }));
        const dbEmps: any[] = empResp?.ok && Array.isArray(empResp.data) ? empResp.data : [];

        for (const pr of selectedPayrolls) {
          const targetLower = pr.employeeName.trim().toLowerCase();
          const match = dbEmps.find(e => `${e.nombre || ''} ${e.apellido || ''}`.trim().toLowerCase() === targetLower) ||
            dbEmps.find(e => targetLower.includes(String(e.nombre || '').toLowerCase())) ||
            dbEmps[0];
          if (!match?.id) continue;
          try {
            const resp = await firstValueFrom(this.dataService.registrarPagoNomina({
              idempleado: match.id,
              idcliente,
              idcreador,
              periodo_inicio: pr.periodo_inicio,
              periodo_fin: pr.periodo_fin,
              salario_bruto: pr.salario_bruto,
              deducciones: pr.deducciones,
              fecha_pago: pr.fecha_pago,
              reflejarEnContabilidad: pr.reflejarEnContabilidad,
            }));
            if (resp?.ok) result.payrollImported += 1;
          } catch {
            // continue
          }
        }
      }
    }

    // 7. Fixed Assets
    for (const af of parsed.fixedAssets.filter(a => a.selected)) {
      try {
        const resp = await firstValueFrom(this.dataService.crearActivoFijo({
          idcliente,
          idcreador,
          codigo: af.codigo,
          descripcion: af.descripcion,
          fecha_adquisicion: af.fecha_adquisicion,
          costo: af.costo,
          valor_residual: af.valor_residual,
          vida_util: af.vida_util,
          depreciacion_acumulada: af.depreciacion_acumulada,
          estado: 'En uso',
        }));
        if (resp?.ok) result.assetsImported += 1;
      } catch {
        // continue
      }
    }

    // 8. Taxes (Declaraciones / Registros Fiscales)
    for (const tx of (parsed.taxes || []).filter(t => t.selected)) {
      try {
        const resp = await firstValueFrom(this.dataService.crearDeclaracionImpuesto({
          idcliente,
          idcreador,
          fecha: tx.fecha,
          tipo_impuesto: tx.tipo_impuesto,
          periodo_declarado: tx.periodo_declarado,
          base_imponible: 0,
          monto_declarado: tx.monto_declarado,
          monto_pagado: tx.monto_pagado,
          fecha_pago: tx.estado === 'Pagado' ? tx.fecha : null,
          estado: tx.estado,
          observacion: tx.observacion,
        }));
        if (resp?.ok) result.taxesImported += 1;
      } catch {
        // continue
      }
    }

    // 9. Optionally archive original Peachtree files into client Documentos (marked status=3 Procesado)
    for (const file of archiveFiles) {
      try {
        const fd = new FormData();
        fd.append('archivo', file);
        fd.append('idcliente', idcliente);
        fd.append('idencargado', idcreador);
        fd.append('status', '3');
        const resp = await firstValueFrom(this.dataService.subirarchivo(fd));
        if (resp?.ok !== false) result.documentsArchived += 1;
      } catch {
        // continue
      }
    }

    return result;
  }

  // ==================== PARSING & DETECTION HELPERS ====================

  private async readFileToSheets(file: File): Promise<{ name: string; rows: string[][] }[]> {
    const ext = file.name.toLowerCase();
    if (ext.endsWith('.csv') || ext.endsWith('.txt')) {
      const rows = this.parseCsvText(await file.text());
      return rows.length > 0 ? [{ name: 'CSV', rows }] : [];
    }
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: 'array', raw: false });
    const out: { name: string; rows: string[][] }[] = [];
    for (const sheetName of wb.SheetNames) {
      const rows = XLSX.utils.sheet_to_json<any[]>(wb.Sheets[sheetName], { header: 1, defval: '', raw: false });
      const clean = rows
        .map(r => (Array.isArray(r) ? r.map(c => String(c == null ? '' : c)) : []))
        .filter(r => r.some(c => c.trim() !== ''));
      if (clean.length > 0) out.push({ name: sheetName, rows: clean });
    }
    return out;
  }

  private splitCombinedFinancialReports(rows: string[][]): { tag: string; rows: string[][] }[] {
    let bsIdx = -1;
    let isIdx = -1;
    for (let i = 0; i < rows.length; i++) {
      const c0 = String(rows[i][0] || '').trim().toLowerCase();
      const joined = rows[i].map(c => String(c || '').trim().toLowerCase()).join('|');
      if (bsIdx === -1 && (c0 === 'assets' || c0 === 'current assets')) bsIdx = i;
      if (isIdx === -1 && (joined.includes('period 1') || (bsIdx >= 0 && i > bsIdx + 5 && (c0 === 'revenues' || c0 === 'income')))) {
        isIdx = i;
      }
    }
    if (bsIdx >= 0 && isIdx > bsIdx + 5) {
      return [
        { tag: 'Balance Sheet', rows: rows.slice(0, isIdx) },
        { tag: 'Income Statement', rows: rows.slice(isIdx) },
      ];
    }
    return [{ tag: 'Sheet', rows }];
  }

  private detectFinancialReportKind(rows: string[][]): PeachtreeFileKind | null {
    const firstCols = rows.map(r => String(r[0] || '').trim().toLowerCase().replace(/\s+/g, ' '));
    const hasRow = (txt: string) => firstCols.some(c => c === txt);
    const hasRowStart = (prefix: string) => firstCols.some(c => c.startsWith(prefix));
    const hasPeriodHeader = rows.slice(0, 12).some(r =>
      r.some(c => /^period\s+\d+$/i.test(String(c || '').trim()))
    );

    const isBalanceSheet =
      (hasRow('assets') || hasRow('current assets') || hasRow('property and equipment')) &&
      (hasRow('liabilities and capital') || hasRow('current liabilities') || hasRowStart('total assets'));
    if (isBalanceSheet) return 'balance_sheet';

    const isIncomeStmt =
      (hasRow('revenues') || hasRow('income') || hasRow('ingresos')) &&
      (hasRow('expenses') || hasRow('cost of sales') || hasRow('gastos') || hasRow('net income') || hasPeriodHeader);
    if (isIncomeStmt) return 'income_statement';

    // Trial Balance: has Account ID + Debit + Credit without Date
    for (let i = 0; i < Math.min(8, rows.length); i++) {
      const hdrs = rows[i].map(c => this.normalizeHeader(c));
      const hasAcc = hdrs.some(h => h.includes('account id') || h.includes('account number'));
      const hasDeb = hdrs.some(h => h === 'debit' || h === 'debit amt' || h === 'debito');
      const hasCred = hdrs.some(h => h === 'credit' || h === 'credit amt' || h === 'credito');
      const hasDate = hdrs.some(h => h === 'date' || h === 'fecha');
      if (hasAcc && hasDeb && hasCred && !hasDate) return 'trial_balance';
    }

    return null;
  }

  private extractPeriodColumns(
    rows: string[][],
    fiscalYear: number
  ): { colIndex: number; label: string; dateIso: string }[] {
    const monthNames: Record<string, number> = {
      jan: 1, january: 1, ene: 1, enero: 1,
      feb: 2, february: 2, febrero: 2,
      mar: 3, march: 3, marzo: 3,
      apr: 4, april: 4, abr: 4, abril: 4,
      may: 5, mayo: 5,
      jun: 6, june: 6, junio: 6,
      jul: 7, july: 7, julio: 7,
      aug: 8, august: 8, ago: 8, agosto: 8,
      sep: 9, sept: 9, september: 9, septiembre: 9,
      oct: 10, october: 10, octubre: 10,
      nov: 11, november: 11, noviembre: 11,
      dec: 12, december: 12, dic: 12, diciembre: 12,
    };

    for (let r = 0; r < Math.min(10, rows.length); r++) {
      const row = rows[r];
      const found: { colIndex: number; label: string; dateIso: string }[] = [];
      for (let c = 1; c < row.length; c++) {
        const cell = String(row[c] || '').trim();
        if (!cell) continue;
        const mPer = /^period\s+(\d{1,2})$/i.exec(cell);
        if (mPer) {
          const p = Math.max(1, Math.min(12, parseInt(mPer[1], 10)));
          found.push({
            colIndex: c,
            label: `Period ${p}`,
            dateIso: `${fiscalYear}-${String(p).padStart(2, '0')}-28`,
          });
          continue;
        }
        const lower = cell.toLowerCase().replace(/[^a-z]/g, '');
        if (monthNames[lower]) {
          const m = monthNames[lower];
          found.push({
            colIndex: c,
            label: cell,
            dateIso: `${fiscalYear}-${String(m).padStart(2, '0')}-28`,
          });
        }
      }
      if (found.length > 0) return found;
    }

    // Fallback for single-column or Current Month / Year to Date Income Statement:
    // Prefer Year to Date column if present, otherwise first numeric column
    for (let r = 0; r < Math.min(10, rows.length); r++) {
      const row = rows[r];
      const ytdIdx = row.findIndex(c => /year to date|ytd|acumulado/i.test(String(c || '')));
      if (ytdIdx > 0) {
        return [{ colIndex: ytdIdx, label: 'YTD', dateIso: `${fiscalYear}-12-28` }];
      }
      const currIdx = row.findIndex(c => /current month|mes actual|amount|monto/i.test(String(c || '')));
      if (currIdx > 0) {
        return [{ colIndex: currIdx, label: 'Actual', dateIso: `${fiscalYear}-12-28` }];
      }
    }

    return [{ colIndex: 1, label: 'Total', dateIso: `${fiscalYear}-12-28` }];
  }

  private parseCsvText(rawText: string): string[][] {
    const text = rawText.replace(/^\uFEFF/, '');
    const rows: string[][] = [];
    let row: string[] = [];
    let field = '';
    let inQuotes = false;

    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (inQuotes) {
        if (ch === '"') {
          if (text[i + 1] === '"') {
            field += '"';
            i += 1;
          } else {
            inQuotes = false;
          }
        } else {
          field += ch;
        }
      } else {
        if (ch === '"') inQuotes = true;
        else if (ch === ',') { row.push(field); field = ''; }
        else if (ch === '\r' || ch === '\n') {
          if (ch === '\r' && text[i + 1] === '\n') i += 1;
          row.push(field);
          if (row.some(c => c.trim() !== '')) rows.push(row);
          row = [];
          field = '';
        } else field += ch;
      }
    }
    if (field.length > 0 || row.length > 0) {
      row.push(field);
      if (row.some(c => c.trim() !== '')) rows.push(row);
    }
    return rows;
  }

  private findHeaderRowIndex(table: string[][]): number {
    for (let i = 0; i < Math.min(8, table.length); i++) {
      const norm = table[i].map(c => this.normalizeHeader(c));
      if (norm.some(h =>
        h.includes('account id') || h.includes('g/l account') || h.includes('gl account') ||
        h.includes('customer id') || h.includes('vendor id') || h.includes('employee id') ||
        h.includes('item id') || h.includes('asset id') || h === 'date'
      )) {
        return i;
      }
    }
    return 0;
  }

  private normalizeHeader(s: string): string {
    return String(s || '').replace(/^\uFEFF/, '').trim().toLowerCase().replace(/\s+/g, ' ');
  }

  private detectPeachtreeFileKind(headers: string[], fileName: string): PeachtreeFileKind {
    const fn = (fileName || '').toLowerCase();
    const has = (kw: string) => headers.some(h => h === kw || h.includes(kw));

    const hasCustId = has('customer id');
    const hasVendId = has('vendor id');
    const hasEmpId = has('employee id') || has('emp id');
    const hasInv = has('invoice/cm') || has('invoice #') || has('invoice number');
    const hasAmount = has('amount') || has('debit') || has('credit') || has('monto');
    const hasGl = has('g/l account') || has('gl account');
    const hasDate = has('date') || has('fecha');

    // Payroll Journal vs Employee List
    if (hasEmpId || fn.includes('prj') || fn.includes('payroll') || fn.includes('employ')) {
      if (has('payroll field') || has('check number') || has('pay period') || (hasDate && hasAmount && (has('gross') || has('net') || hasGl))) {
        return 'payroll';
      }
      if (hasEmpId || has('employee name') || has('hire date')) {
        return 'employees';
      }
    }

    // Sales Journal vs Cash Receipts vs Customer List
    if (hasCustId || fn.includes('sales') || fn.includes('receipt') || fn.includes('customer')) {
      if (has('deposit ticket') || has('receipt number') || has('payment method') || fn.includes('receipt')) {
        return 'receipts';
      }
      if (hasInv || has('a/r account') || (hasDate && hasAmount)) {
        return 'sales';
      }
      if (hasCustId || has('customer name')) {
        return 'customers';
      }
    }

    // Purchases Journal vs Payments Journal vs Vendor List
    if (hasVendId || fn.includes('purchas') || fn.includes('payment') || fn.includes('vendor')) {
      if (has('check/reference') || has('check number') || has('cash account') || fn.includes('payment')) {
        return 'payments';
      }
      if (hasInv || has('a/p account') || (hasDate && hasAmount)) {
        return 'purchases';
      }
      if (hasVendId || has('vendor name')) {
        return 'vendors';
      }
    }

    // Fixed Assets / Items
    if (has('asset id') || has('useful life') || has('accumulated depreciation') || (has('item id') && has('cost')) || fn.includes('asset') || fn.includes('item')) {
      return 'assets';
    }

    // General Journal
    if ((hasGl && (hasAmount || has('distribution'))) || (hasDate && hasAmount && (hasGl || has('account')))) {
      return 'journal';
    }

    // Chart of Accounts
    if ((has('account id') || has('account number') || has('codigo')) && (has('account type') || has('account description') || has('type') || has('tipo'))) {
      return 'chart';
    }

    return 'unknown';
  }

  private findCol(headers: string[], candidates: string[]): number {
    for (const cand of candidates) {
      const exact = headers.indexOf(cand);
      if (exact >= 0) return exact;
    }
    for (const cand of candidates) {
      const partial = headers.findIndex(h => h.includes(cand));
      if (partial >= 0) return partial;
    }
    return -1;
  }

  private mapPeachtreeTypeToNox(rawType: string, accountId: string, description: string): { tipo: NoxAccountTipo; code: number | null; isCashOrBank: boolean } {
    const t = rawType.trim().toLowerCase();
    const num = /^\d+$/.test(t) ? parseInt(t, 10) : NaN;
    const descLower = description.toLowerCase();

    if (!isNaN(num)) {
      if (num === 0) return { tipo: 'Activo', code: 0, isCashOrBank: true };
      if (num >= 1 && num <= 9) return { tipo: 'Activo', code: num, isCashOrBank: false };
      if (num >= 10 && num <= 15) return { tipo: 'Pasivo', code: num, isCashOrBank: false };
      if (num >= 16 && num <= 20) return { tipo: 'Patrimonio', code: num, isCashOrBank: false };
      if (num === 21 || num === 22) return { tipo: 'Ingreso', code: num, isCashOrBank: false };
      if (num === 23) return { tipo: 'Costo', code: 23, isCashOrBank: false };
      if (num >= 24) return { tipo: 'Gasto', code: num, isCashOrBank: false };
    }

    if (t) {
      if (/(cash|efectivo|banco|caja)/.test(t)) return { tipo: 'Activo', code: 0, isCashOrBank: true };
      if (/(asset|receivable|inventory|activo)/.test(t)) return { tipo: 'Activo', code: 4, isCashOrBank: false };
      if (/(liabilit|payable|pasivo)/.test(t)) return { tipo: 'Pasivo', code: 12, isCashOrBank: false };
      if (/(equity|capital|retained|patrimonio)/.test(t)) return { tipo: 'Patrimonio', code: 16, isCashOrBank: false };
      if (/(income|revenue|sales|ingreso|venta)/.test(t)) return { tipo: 'Ingreso', code: 21, isCashOrBank: false };
      if (/(cost of sales|cogs|costo)/.test(t)) return { tipo: 'Costo', code: 23, isCashOrBank: false };
      if (/(expense|gasto)/.test(t)) return { tipo: 'Gasto', code: 24, isCashOrBank: false };
    }

    const cleanCode = accountId.replace(/[^0-9]/g, '');
    const first = cleanCode.charAt(0);
    if (first === '1') {
      const isCash = /^10[012]/.test(cleanCode) || /^110[12]/.test(cleanCode) || /(caja|banco|efectivo|cash|bank)/.test(descLower);
      return { tipo: 'Activo', code: isCash ? 0 : 4, isCashOrBank: isCash };
    }
    if (first === '2') return { tipo: 'Pasivo', code: 12, isCashOrBank: false };
    if (first === '3') return { tipo: 'Patrimonio', code: 16, isCashOrBank: false };
    if (first === '4') return { tipo: 'Ingreso', code: 21, isCashOrBank: false };
    if (first === '5') return { tipo: 'Costo', code: 23, isCashOrBank: false };
    return { tipo: 'Gasto', code: 24, isCashOrBank: false };
  }

  private splitName(full: string): { first: string; last: string } {
    const clean = full.trim();
    if (clean.includes(',')) {
      const [last, first] = clean.split(',').map(s => s.trim());
      return { first: first || last, last: first ? last : '-' };
    }
    const parts = clean.split(/\s+/);
    if (parts.length === 1) return { first: parts[0], last: '-' };
    return { first: parts[0], last: parts.slice(1).join(' ') };
  }

  private addDaysIso(iso: string, days: number): string {
    const [y, m, d] = iso.split('-').map(Number);
    if (!y || !m || !d) return iso;
    const dt = new Date(y, m - 1, d + days);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  }

  private parseAmount(val: unknown): number {
    if (typeof val === 'number') return isFinite(val) ? val : 0;
    let s = String(val == null ? '' : val).trim();
    if (!s) return 0;
    let neg = false;
    if (s.startsWith('(') && s.endsWith(')')) { neg = true; s = s.slice(1, -1); }
    s = s.replace(/[$\s]/g, '').replace(/,/g, '');
    const n = parseFloat(s);
    if (isNaN(n)) return 0;
    return neg ? -Math.abs(n) : n;
  }

  private parsePeachtreeDate(raw: unknown): string {
    const s = String(raw == null ? '' : raw).trim();
    if (!s) return new Date().toISOString().slice(0, 10);
    const mIso = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
    if (mIso) return `${mIso[1]}-${mIso[2].padStart(2, '0')}-${mIso[3].padStart(2, '0')}`;
    const mSlash = /^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/.exec(s);
    if (mSlash) {
      const p1 = parseInt(mSlash[1], 10);
      const p2 = parseInt(mSlash[2], 10);
      let y = parseInt(mSlash[3], 10);
      if (y < 100) y += y >= 70 ? 1900 : 2000;
      let month = p1;
      let day = p2;
      if (p1 > 12 && p2 <= 12) { day = p1; month = p2; }
      return `${y}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
    const d = new Date(s);
    if (!isNaN(d.getTime())) {
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }
    return new Date().toISOString().slice(0, 10);
  }
}
