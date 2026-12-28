import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import * as XLSX from 'xlsx';
import { Category, DataService, Transaction } from './data.service';

export type NoxAccountTipo = 'Activo' | 'Pasivo' | 'Patrimonio' | 'Ingreso' | 'Costo' | 'Gasto';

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
  selected: boolean;
}

export interface PeachtreeParseResult {
  filesDetected: { fileName: string; kind: 'chart' | 'journal' | 'unknown'; rows: number }[];
  accounts: ParsedPeachtreeAccount[];
  movements: ParsedPeachtreeMovement[];
  skippedBankLines: number;
  unbalancedRefs: string[];
  summary: string;
}

export interface PeachtreeImportResult {
  categoriesCreated: number;
  movementsImported: number;
}

@Injectable({ providedIn: 'root' })
export class PeachtreeService {
  constructor(private dataService: DataService) {}

  // ==================== EXPORT TO PEACHTREE / SAGE 50 ====================

  async downloadChartCsv(
    idcliente: string,
    idcreador: string,
    options: PeachtreeExportOptions = {}
  ): Promise<void> {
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

  async downloadJournalCsv(
    idcliente: string,
    idcreador: string,
    options: PeachtreeExportOptions = {}
  ): Promise<void> {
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

  private buildLocalCatalog(
    categories: Category[],
    transactions: Transaction[],
    bankAccountId = '10100',
    bankAccountName = 'Caja y Bancos'
  ) {
    const cleanBankId = (bankAccountId || '10100').replace(/[^A-Za-z0-9._-]/g, '').slice(0, 15) || '10100';
    const cleanBankName = (bankAccountName || 'Caja y Bancos').replace(/\r?\n/g, ' ').trim().slice(0, 60) || 'Caja y Bancos';

    const prefix: Record<string, number> = {
      Activo: 10000,
      Pasivo: 20000,
      Patrimonio: 30000,
      Ingreso: 40000,
      Costo: 50000,
      Gasto: 60000,
    };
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
    const cats = options.fallbackCategories || [];
    const txs = this.filterByDate(options.fallbackTransactions || [], options);
    const catalog = this.buildLocalCatalog(cats, txs, options.bankAccountId, options.bankAccountName);
    const lines = ['Account ID,Account Description,Account Type,Inactive'];
    for (const acc of catalog.accounts) {
      lines.push([this.csvEscape(acc.accountId), this.csvEscape(acc.description), String(acc.accountType), 'FALSE'].join(','));
    }
    return lines.join('\r\n') + '\r\n';
  }

  private buildClientJournalCsv(options: PeachtreeExportOptions): string {
    const cats = options.fallbackCategories || [];
    const txs = this.filterByDate(options.fallbackTransactions || [], options);
    const catalog = this.buildLocalCatalog(cats, txs, options.bankAccountId, options.bankAccountName);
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
        ? [
            { gl: catalog.bankAccountId, amount },
            { gl: mapped.accountId, amount: -amount },
          ]
        : [
            { gl: mapped.accountId, amount },
            { gl: catalog.bankAccountId, amount: -amount },
          ];

      for (const dl of dists) {
        const val = Object.is(dl.amount, -0) ? 0 : dl.amount;
        lines.push([this.csvEscape(dateStr), this.csvEscape(ref), '', '2', this.csvEscape(dl.gl), this.csvEscape(desc), val.toFixed(2), ''].join(','));
      }
      seq += 1;
    }
    return lines.join('\r\n') + '\r\n';
  }

  // ==================== IMPORT FROM PEACHTREE / SAGE 50 ====================

  async parsePeachtreeFiles(
    files: File[],
    existingCategories: { id: string | number; nombre: string; tipo: string; codigo?: string | null }[]
  ): Promise<PeachtreeParseResult> {
    const filesDetected: { fileName: string; kind: 'chart' | 'journal' | 'unknown'; rows: number }[] = [];
    const accountMap = new Map<string, ParsedPeachtreeAccount>();
    const journalRawRows: {
      dateIso: string;
      reference: string;
      numDist: number;
      glAccount: string;
      description: string;
      amount: number;
    }[] = [];

    const existingByCode = new Map<string, { id: string | number; nombre: string; tipo: string; codigo?: string | null }>();
    const existingByName = new Map<string, { id: string | number; nombre: string; tipo: string; codigo?: string | null }>();
    for (const c of existingCategories) {
      if (c.codigo) existingByCode.set(String(c.codigo).trim().toLowerCase(), c);
      if (c.nombre) existingByName.set(String(c.nombre).trim().toLowerCase(), c);
    }

    for (const file of files) {
      const table = await this.readFileToRows(file);
      if (table.length < 2) {
        filesDetected.push({ fileName: file.name, kind: 'unknown', rows: 0 });
        continue;
      }

      const headerIdx = this.findHeaderRowIndex(table);
      const headers = table[headerIdx].map(h => this.normalizeHeader(h));
      const dataRows = table.slice(headerIdx + 1).filter(r => r.some(c => String(c || '').trim() !== ''));

      const kind = this.detectPeachtreeFileKind(headers);
      filesDetected.push({ fileName: file.name, kind, rows: dataRows.length });

      if (kind === 'chart') {
        const idxId = this.findCol(headers, ['account id', 'account number', 'gl account', 'g/l account', 'codigo', 'account']);
        const idxDesc = this.findCol(headers, ['account description', 'description', 'account name', 'nombre']);
        const idxType = this.findCol(headers, ['account type', 'type', 'tipo']);
        const idxInactive = this.findCol(headers, ['inactive', 'inactivo', 'status']);

        for (const row of dataRows) {
          const accountId = String(row[idxId] || '').trim();
          const description = String(idxDesc >= 0 ? row[idxDesc] || '' : '').trim();
          if (!accountId && !description) continue;
          const rawType = idxType >= 0 ? String(row[idxType] || '').trim() : '';
          const inactiveRaw = idxInactive >= 0 ? String(row[idxInactive] || '').trim().toLowerCase() : 'false';
          const inactive = inactiveRaw === 'true' || inactiveRaw === 'yes' || inactiveRaw === '1';

          const mapped = this.mapPeachtreeTypeToNox(rawType, accountId, description);
          const alreadyExists =
            existingByCode.has(accountId.toLowerCase()) ||
            existingByName.has(description.toLowerCase());

          accountMap.set(accountId.toLowerCase(), {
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
      } else if (kind === 'journal') {
        const idxDate = this.findCol(headers, ['date', 'trx date', 'transaction date', 'fecha']);
        const idxRef = this.findCol(headers, ['reference', 'ref', 'journal ref', 'referencia']);
        const idxDist = this.findCol(headers, ['number of distributions', 'distributions', 'dist']);
        const idxGl = this.findCol(headers, ['g/l account', 'gl account', 'account id', 'account number', 'cuenta']);
        const idxDesc = this.findCol(headers, ['description', 'line description', 'memo', 'descripcion', 'descripción']);
        const idxAmt = this.findCol(headers, ['amount', 'monto', 'valor']);
        const idxDebit = this.findCol(headers, ['debit', 'debito', 'débito', 'debit amt']);
        const idxCredit = this.findCol(headers, ['credit', 'credito', 'crédito', 'credit amt']);

        for (const row of dataRows) {
          const glAccount = idxGl >= 0 ? String(row[idxGl] || '').trim() : '';
          if (!glAccount) continue;

          let amount = 0;
          if (idxAmt >= 0 && String(row[idxAmt] || '').trim() !== '') {
            amount = this.parseAmount(row[idxAmt]);
          } else {
            const deb = idxDebit >= 0 ? this.parseAmount(row[idxDebit]) : 0;
            const cred = idxCredit >= 0 ? this.parseAmount(row[idxCredit]) : 0;
            amount = deb - cred;
          }
          if (!amount || Math.abs(amount) < 0.001) continue;

          const dateIso = this.parsePeachtreeDate(idxDate >= 0 ? row[idxDate] : '');
          const reference = idxRef >= 0 ? String(row[idxRef] || '').trim() : '';
          const numDist = idxDist >= 0 ? parseInt(String(row[idxDist] || '0'), 10) || 0 : 0;
          const description = idxDesc >= 0 ? String(row[idxDesc] || '').trim() : '';

          journalRawRows.push({
            dateIso,
            reference,
            numDist,
            glAccount,
            description,
            amount: Math.round(amount * 100) / 100,
          });
        }
      }
    }

    const groups: { key: string; ref: string; lines: typeof journalRawRows }[] = [];
    const groupByKey = new Map<string, { key: string; ref: string; lines: typeof journalRawRows }>();

    journalRawRows.forEach((line, idx) => {
      const key = line.reference ? `${line.dateIso}__${line.reference}` : `${line.dateIso}__row_${idx}`;
      let g = groupByKey.get(key);
      if (!g) {
        g = { key, ref: line.reference || `J-${idx + 1}`, lines: [] };
        groupByKey.set(key, g);
        groups.push(g);
      }
      g.lines.push(line);
    });

    const movements: ParsedPeachtreeMovement[] = [];
    const unbalancedRefs: string[] = [];
    let skippedBankLines = 0;

    const resolveAccountInfo = (glAccount: string) => {
      const key = glAccount.toLowerCase();
      const fromChart = accountMap.get(key);
      if (fromChart) {
        return {
          accountId: fromChart.accountId,
          name: fromChart.description,
          tipo: fromChart.noxTipo,
          isCashOrBank: fromChart.isCashOrBank,
        };
      }
      const fromExisting = existingByCode.get(key);
      if (fromExisting) {
        const tipo = (['Activo', 'Pasivo', 'Patrimonio', 'Ingreso', 'Costo', 'Gasto'].includes(fromExisting.tipo)
          ? fromExisting.tipo
          : 'Gasto') as NoxAccountTipo;
        const isCash = tipo === 'Activo' && /(caja|banco|efectivo|cash|bank)/i.test(fromExisting.nombre);
        return {
          accountId: String(fromExisting.codigo || glAccount),
          name: fromExisting.nombre,
          tipo,
          isCashOrBank: isCash,
        };
      }
      const inferred = this.mapPeachtreeTypeToNox('', glAccount, '');
      return {
        accountId: glAccount,
        name: `Cuenta ${glAccount}`,
        tipo: inferred.tipo,
        isCashOrBank: inferred.isCashOrBank,
      };
    };

    for (const g of groups) {
      if (g.lines.length >= 2) {
        const sum = Math.round(g.lines.reduce((s, l) => s + l.amount, 0) * 100) / 100;
        if (Math.abs(sum) > 0.01) unbalancedRefs.push(g.ref);
      }

      const enriched = g.lines.map(l => ({ line: l, info: resolveAccountInfo(l.glAccount) }));
      const hasNonBank = enriched.some(e => !e.info.isCashOrBank);
      const hasBank = enriched.some(e => e.info.isCashOrBank);

      for (const item of enriched) {
        if (g.lines.length >= 2 && hasBank && hasNonBank && item.info.isCashOrBank) {
          skippedBankLines += 1;
          continue;
        }

        const isCreditNormal =
          item.info.tipo === 'Ingreso' || item.info.tipo === 'Pasivo' || item.info.tipo === 'Patrimonio';
        const noxMonto = Math.round((isCreditNormal ? -item.line.amount : item.line.amount) * 100) / 100;

        const accKey = item.info.accountId.toLowerCase();
        if (!accountMap.has(accKey) && !existingByCode.has(accKey) && !existingByName.has(item.info.name.toLowerCase())) {
          accountMap.set(accKey, {
            accountId: item.info.accountId,
            description: item.info.name,
            peachtreeTypeRaw: 'Auto',
            peachtreeTypeCode: this.getPeachtreeTypeCode(item.info.tipo, item.info.name),
            noxTipo: item.info.tipo,
            isCashOrBank: item.info.isCashOrBank,
            inactive: false,
            alreadyExists: false,
            selected: true,
          });
        }

        movements.push({
          dateIso: item.line.dateIso,
          reference: item.line.reference,
          accountId: item.info.accountId,
          accountName: item.info.name,
          description: item.line.description || item.info.name,
          tipo: item.info.tipo,
          monto: noxMonto,
          selected: true,
        });
      }
    }

    const accounts = Array.from(accountMap.values()).sort((a, b) =>
      a.accountId.localeCompare(b.accountId, undefined, { numeric: true })
    );

    const newAccCount = accounts.filter(a => !a.alreadyExists && !a.inactive).length;
    const summaryParts: string[] = [];
    if (accounts.length > 0) summaryParts.push(`${accounts.length} cuentas detectadas (${newAccCount} nuevas)`);
    if (movements.length > 0) summaryParts.push(`${movements.length} asientos listos para importar`);
    if (skippedBankLines > 0) summaryParts.push(`${skippedBankLines} contrapartidas de Caja/Banco deduplicadas automáticamente`);
    if (unbalancedRefs.length > 0) summaryParts.push(`${unbalancedRefs.length} referencia(s) descuadradas en el archivo origen`);

    return {
      filesDetected,
      accounts,
      movements,
      skippedBankLines,
      unbalancedRefs,
      summary: summaryParts.length > 0 ? summaryParts.join(' · ') : 'No se reconocieron columnas de Peachtree / Sage 50.',
    };
  }

  async importToNox(
    idcliente: string,
    idcreador: string,
    accounts: ParsedPeachtreeAccount[],
    movements: ParsedPeachtreeMovement[]
  ): Promise<PeachtreeImportResult> {
    const fetchCats = async () => {
      const resp = await firstValueFrom(this.dataService.gettype({ idcliente, idcreador }));
      const raw: any[] = resp?.ok && Array.isArray(resp.data) ? resp.data : [];
      return raw
        .filter(c => String(c.tipo || '') !== 'Grupo')
        .map(c => ({
          id: String(c.id),
          nombre: String(c.nombre || ''),
          tipo: String(c.tipo || 'Gasto'),
          codigo: c.codigo ? String(c.codigo) : null,
        }));
    };

    let existingCats = await fetchCats();
    const hasCat = (code: string, name: string) =>
      existingCats.find(
        c =>
          (c.codigo && code && c.codigo.trim().toLowerCase() === code.trim().toLowerCase()) ||
          c.nombre.trim().toLowerCase() === name.trim().toLowerCase()
      );

    const toCreateMap = new Map<string, { codigo: string; nombre: string; tipo: NoxAccountTipo }>();
    for (const acc of accounts) {
      if (acc.selected && !hasCat(acc.accountId, acc.description)) {
        toCreateMap.set(acc.accountId.toLowerCase(), {
          codigo: acc.accountId,
          nombre: acc.description,
          tipo: acc.noxTipo,
        });
      }
    }
    for (const mov of movements) {
      if (!mov.selected) continue;
      if (!hasCat(mov.accountId, mov.accountName) && !toCreateMap.has(mov.accountId.toLowerCase())) {
        toCreateMap.set(mov.accountId.toLowerCase(), {
          codigo: mov.accountId,
          nombre: mov.accountName,
          tipo: mov.tipo,
        });
      }
    }

    let categoriesCreated = 0;
    for (const item of Array.from(toCreateMap.values())) {
      try {
        await firstValueFrom(
          this.dataService.insertarcategoria({
            idcliente,
            idcreador,
            nombre: item.nombre,
            tipo: item.tipo,
            codigo: item.codigo,
          })
        );
        categoriesCreated += 1;
      } catch {
        // continue
      }
    }

    if (categoriesCreated > 0) {
      existingCats = await fetchCats();
    }

    const selectedMovs = movements.filter(m => m.selected);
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

    let movementsImported = 0;
    const chunkSize = 150;
    for (let i = 0; i < payloadMovs.length; i += chunkSize) {
      const chunk = payloadMovs.slice(i, i + chunkSize);
      const resp = await firstValueFrom(
        this.dataService.insertarmovimientosbulk({
          idcliente,
          idcreador,
          movimientos: chunk,
        })
      );
      if (resp?.ok) movementsImported += chunk.length;
    }

    return { categoriesCreated, movementsImported };
  }

  // ==================== PARSING HELPERS ====================

  private async readFileToRows(file: File): Promise<string[][]> {
    const ext = file.name.toLowerCase();
    if (ext.endsWith('.csv') || ext.endsWith('.txt')) {
      return this.parseCsvText(await file.text());
    }
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: 'array', raw: false });
    const firstSheet = wb.SheetNames[0];
    if (!firstSheet) return [];
    const rows = XLSX.utils.sheet_to_json<any[]>(wb.Sheets[firstSheet], { header: 1, defval: '', raw: false });
    return rows.map(r => (Array.isArray(r) ? r.map(c => String(c == null ? '' : c)) : []));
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
        if (ch === '"') {
          inQuotes = true;
        } else if (ch === ',') {
          row.push(field);
          field = '';
        } else if (ch === '\r' || ch === '\n') {
          if (ch === '\r' && text[i + 1] === '\n') i += 1;
          row.push(field);
          if (row.some(c => c.trim() !== '')) rows.push(row);
          row = [];
          field = '';
        } else {
          field += ch;
        }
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
      if (norm.some(h => h.includes('account id') || h.includes('g/l account') || h.includes('gl account') || h === 'date')) {
        return i;
      }
    }
    return 0;
  }

  private normalizeHeader(s: string): string {
    return String(s || '').replace(/^\uFEFF/, '').trim().toLowerCase().replace(/\s+/g, ' ');
  }

  private detectPeachtreeFileKind(headers: string[]): 'chart' | 'journal' | 'unknown' {
    const hasGl = headers.some(h => h.includes('g/l account') || h.includes('gl account'));
    const hasAmount = headers.some(h => h === 'amount' || h === 'debit' || h === 'credit' || h === 'monto');
    const hasDist = headers.some(h => h.includes('distribution'));
    const hasDate = headers.some(h => h === 'date' || h === 'fecha' || h.includes('trx date'));

    if ((hasGl && (hasAmount || hasDist)) || (hasDate && hasAmount && (hasGl || headers.some(h => h.includes('account'))))) {
      return 'journal';
    }
    const hasAccountId = headers.some(h => h.includes('account id') || h === 'account number' || h === 'codigo');
    const hasAccountType = headers.some(h => h.includes('account type') || h === 'type' || h === 'tipo');
    const hasAccountDesc = headers.some(h => h.includes('account description') || h === 'description' || h === 'nombre');
    if (hasAccountId && (hasAccountType || hasAccountDesc)) {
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

  private mapPeachtreeTypeToNox(
    rawType: string,
    accountId: string,
    description: string
  ): { tipo: NoxAccountTipo; code: number | null; isCashOrBank: boolean } {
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
      const isCash =
        /^10[012]/.test(cleanCode) ||
        /^110[12]/.test(cleanCode) ||
        /(caja|banco|efectivo|cash|bank)/.test(descLower);
      return { tipo: 'Activo', code: isCash ? 0 : 4, isCashOrBank: isCash };
    }
    if (first === '2') return { tipo: 'Pasivo', code: 12, isCashOrBank: false };
    if (first === '3') return { tipo: 'Patrimonio', code: 16, isCashOrBank: false };
    if (first === '4') return { tipo: 'Ingreso', code: 21, isCashOrBank: false };
    if (first === '5') return { tipo: 'Costo', code: 23, isCashOrBank: false };
    return { tipo: 'Gasto', code: 24, isCashOrBank: false };
  }

  private parseAmount(val: unknown): number {
    if (typeof val === 'number') return isFinite(val) ? val : 0;
    let s = String(val == null ? '' : val).trim();
    if (!s) return 0;
    let neg = false;
    if (s.startsWith('(') && s.endsWith(')')) {
      neg = true;
      s = s.slice(1, -1);
    }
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
      if (p1 > 12 && p2 <= 12) {
        day = p1;
        month = p2;
      }
      return `${y}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }

    const d = new Date(s);
    if (!isNaN(d.getTime())) {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    }
    return new Date().toISOString().slice(0, 10);
  }
}
