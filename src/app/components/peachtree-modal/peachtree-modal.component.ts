import { Component, EventEmitter, Input, OnChanges, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  LucideAngularModule,
  X,
  Download,
  Upload,
  RefreshCw,
  CircleCheck,
  BookOpen,
  AlertTriangle,
} from 'lucide-angular';
import { Category, Employee, Transaction } from '../../services/data.service';
import {
  PeachtreeImportResult,
  PeachtreeParseResult,
  PeachtreeService,
} from '../../services/peachtree.service';

type PreviewTab = 'movements' | 'accounts' | 'invoices' | 'payables' | 'employees' | 'payroll' | 'assets' | 'taxes';

@Component({
  selector: 'app-peachtree-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, LucideAngularModule],
  template: `
    <div
      *ngIf="isOpen"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4"
      (click)="handleClose()"
    >
      <div
        class="w-full max-w-5xl max-h-[92vh] flex flex-col bg-white dark:bg-slate-900 rounded-2xl border border-gray-200 dark:border-slate-700 shadow-2xl overflow-hidden"
        (click)="$event.stopPropagation()"
      >
        <!-- Header -->
        <div class="flex items-center justify-between gap-3 px-6 py-4 border-b border-gray-100 dark:border-slate-800 bg-gray-50/70 dark:bg-slate-800/60">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-xl bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 flex items-center justify-center shrink-0">
              <lucide-icon [img]="BookOpen" class="w-5 h-5"></lucide-icon>
            </div>
            <div>
              <h2 class="text-base font-black text-navy-800 dark:text-slate-100">Integración Total Peachtree / Sage 50</h2>
              <p class="text-xs text-gray-500 dark:text-slate-400">
                Trae o exporta Catálogo, Diario, Ventas CxC, Cobros, Compras CxP, Pagos, Empleados, Planilla y Activos Fijos · {{ clientName }}
              </p>
            </div>
          </div>
          <button
            type="button"
            (click)="handleClose()"
            class="p-2 rounded-xl text-gray-400 hover:text-gray-700 dark:hover:text-slate-200 hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors"
            aria-label="Cerrar"
          >
            <lucide-icon [img]="X" class="w-5 h-5"></lucide-icon>
          </button>
        </div>

        <!-- Mode Tabs -->
        <div class="flex gap-2 px-6 pt-3 border-b border-gray-100 dark:border-slate-800">
          <button
            type="button"
            (click)="activeTab = 'import'"
            class="px-4 py-2.5 text-xs font-bold border-b-2 flex items-center gap-2 transition-all"
            [ngClass]="
              activeTab === 'import'
                ? 'border-indigo-600 text-indigo-700 dark:border-indigo-400 dark:text-indigo-300'
                : 'border-transparent text-gray-500 dark:text-slate-400 hover:text-navy-800 dark:hover:text-slate-200'
            "
          >
            <lucide-icon [img]="Upload" class="w-4 h-4"></lucide-icon>
            <span>Traer Datos desde Peachtree</span>
          </button>
          <button
            type="button"
            (click)="activeTab = 'export'"
            class="px-4 py-2.5 text-xs font-bold border-b-2 flex items-center gap-2 transition-all"
            [ngClass]="
              activeTab === 'export'
                ? 'border-indigo-600 text-indigo-700 dark:border-indigo-400 dark:text-indigo-300'
                : 'border-transparent text-gray-500 dark:text-slate-400 hover:text-navy-800 dark:hover:text-slate-200'
            "
          >
            <lucide-icon [img]="Download" class="w-4 h-4"></lucide-icon>
            <span>Exportar hacia Peachtree</span>
          </button>
        </div>

        <!-- Body -->
        <div class="p-6 overflow-y-auto space-y-5">
          <!-- TAB 1: IMPORTAR TODO DESDE PEACHTREE -->
          <ng-container *ngIf="activeTab === 'import'">
            <input
              #ptInput
              type="file"
              multiple
              accept=".csv,.xlsx,.xls,.txt"
              class="hidden"
              (change)="onFilesSelected($event)"
            />

            <ng-container *ngIf="!parseResult && !parsing">
              <div
                (dragover)="onDragOver($event)"
                (dragleave)="isDragging = false"
                (drop)="onDrop($event)"
                (click)="ptInput.click()"
                class="border-2 border-dashed rounded-2xl p-7 text-center cursor-pointer transition-all flex flex-col items-center gap-2.5"
                [ngClass]="
                  isDragging
                    ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-500/15'
                    : 'border-gray-300 dark:border-slate-700 bg-gray-50/60 dark:bg-slate-800/40 hover:border-indigo-400'
                "
              >
                <div class="w-12 h-12 rounded-2xl bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 flex items-center justify-center">
                  <lucide-icon [img]="Upload" class="w-6 h-6"></lucide-icon>
                </div>
                <h3 class="text-sm font-black text-navy-800 dark:text-slate-100">
                  Sube TODOS tus archivos exportados desde Peachtree / Sage 50 a la vez
                </h3>
                <p class="text-xs text-gray-500 dark:text-slate-400 max-w-2xl">
                  Puedes arrastrar 1 archivo o la carpeta completa de CSVs/Excels. NOX detecta cada módulo, cruza IDs de
                  Clientes, Proveedores, Cuentas y Empleados, marca facturas pagadas y deduplica contrapartidas de Caja/Bancos.
                </p>
                <button
                  type="button"
                  (click)="$event.stopPropagation(); ptInput.click()"
                  class="mt-1 px-4 py-2 rounded-xl bg-navy-800 dark:bg-indigo-600 text-white text-xs font-bold flex items-center gap-2"
                >
                  <lucide-icon [img]="Upload" class="w-4 h-4"></lucide-icon>
                  <span>Seleccionar archivos de Peachtree</span>
                </button>
              </div>

              <!-- Supported Peachtree modules grid -->
              <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
                <div class="p-3 rounded-xl border border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-800/40">
                  <div class="font-black text-navy-800 dark:text-slate-100">Estados Financieros Peachtree</div>
                  <div class="text-[11px] text-gray-500 dark:text-slate-400 mt-0.5"><code>Balance Sheet</code>, <code>Income Statement</code> (12 períodos) y <code>Trial Balance</code></div>
                </div>
                <div class="p-3 rounded-xl border border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-800/40">
                  <div class="font-black text-navy-800 dark:text-slate-100">General Ledger</div>
                  <div class="text-[11px] text-gray-500 dark:text-slate-400 mt-0.5"><code>CHART.CSV</code> (Catálogo) + <code>GENERAL.CSV</code> (Libro Diario)</div>
                </div>
                <div class="p-3 rounded-xl border border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-800/40">
                  <div class="font-black text-navy-800 dark:text-slate-100">Cuentas por Cobrar (A/R)</div>
                  <div class="text-[11px] text-gray-500 dark:text-slate-400 mt-0.5"><code>CUSTOMER.CSV</code> + <code>SALES.CSV</code> + <code>RECEIPTS.CSV</code></div>
                </div>
                <div class="p-3 rounded-xl border border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-800/40">
                  <div class="font-black text-navy-800 dark:text-slate-100">Cuentas por Pagar (A/P)</div>
                  <div class="text-[11px] text-gray-500 dark:text-slate-400 mt-0.5"><code>VENDOR.CSV</code> + <code>PURCHASE.CSV</code> + <code>PAYMENTS.CSV</code></div>
                </div>
                <div class="p-3 rounded-xl border border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-800/40">
                  <div class="font-black text-navy-800 dark:text-slate-100">Planilla y Activos</div>
                  <div class="text-[11px] text-gray-500 dark:text-slate-400 mt-0.5"><code>EMPLOYEE.CSV</code> + <code>PRJ.CSV</code> + <code>ITEM.CSV</code></div>
                </div>
                <div class="p-3 rounded-xl border border-dashed border-indigo-300 dark:border-indigo-500/40 bg-indigo-50/40 dark:bg-indigo-500/10 flex items-center justify-between gap-2">
                  <div>
                    <div class="font-black text-indigo-700 dark:text-indigo-300">Año fiscal</div>
                    <div class="text-[11px] text-gray-600 dark:text-slate-300">Para Period 1–12 y Balance</div>
                  </div>
                  <input
                    type="number"
                    [(ngModel)]="fiscalYear"
                    min="2000"
                    max="2099"
                    class="w-20 px-2.5 py-1.5 rounded-lg border border-indigo-300 dark:border-indigo-500/40 bg-white dark:bg-slate-900 text-navy-800 dark:text-slate-100 text-xs font-black text-center"
                  />
                </div>
              </div>
            </ng-container>

            <div *ngIf="parsing" class="py-12 text-center space-y-2">
              <div class="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
              <p class="text-xs font-semibold text-gray-500 dark:text-slate-400">Analizando y cruzando todos los archivos de Peachtree / Sage 50...</p>
            </div>

            <div *ngIf="parseResult && !parsing" class="space-y-4">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex flex-wrap gap-1.5">
                  <span
                    *ngFor="let f of parseResult.filesDetected"
                    class="text-xs px-2.5 py-1 rounded-full bg-gray-100 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 text-navy-800 dark:text-slate-200 font-semibold"
                  >
                    {{ f.fileName }}
                    <span class="text-gray-500 dark:text-slate-400 font-normal">({{ f.label }} · {{ f.rows }})</span>
                  </span>
                </div>
                <button
                  type="button"
                  (click)="parseResult = null"
                  class="px-3 py-1.5 rounded-xl border border-gray-200 dark:border-slate-700 text-xs font-bold text-gray-600 dark:text-slate-300 flex items-center gap-1.5 hover:bg-gray-50 dark:hover:bg-slate-800"
                >
                  <lucide-icon [img]="RefreshCw" class="w-3.5 h-3.5"></lucide-icon>
                  <span>Otros archivos</span>
                </button>
              </div>

              <div class="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                {{ parseResult.summary }}
              </div>

              <div
                *ngIf="parseResult.unbalancedRefs.length > 0"
                class="p-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 text-xs font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-2"
              >
                <lucide-icon [img]="AlertTriangle" class="w-4 h-4 shrink-0"></lucide-icon>
                <span>{{ parseResult.unbalancedRefs.length }} referencia(s) de GENERAL.CSV no suman 0.00 ({{ parseResult.unbalancedRefs.slice(0, 5).join(', ') }}).</span>
              </div>

              <!-- Module preview switcher pills -->
              <div class="flex flex-wrap gap-1.5">
                <button *ngIf="parseResult.movements.length > 0" type="button" (click)="previewPane = 'movements'"
                  class="px-3 py-1.5 rounded-lg text-xs font-bold"
                  [ngClass]="previewPane === 'movements' ? 'bg-indigo-600 text-white' : 'bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-slate-300'">
                  Diario / Cobros / Pagos ({{ countSelectedMovements }}/{{ parseResult.movements.length }})
                </button>
                <button *ngIf="parseResult.accounts.length > 0" type="button" (click)="previewPane = 'accounts'"
                  class="px-3 py-1.5 rounded-lg text-xs font-bold"
                  [ngClass]="previewPane === 'accounts' ? 'bg-indigo-600 text-white' : 'bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-slate-300'">
                  Cuentas ({{ countSelectedAccounts }}/{{ parseResult.accounts.length }})
                </button>
                <button *ngIf="parseResult.invoices.length > 0" type="button" (click)="previewPane = 'invoices'"
                  class="px-3 py-1.5 rounded-lg text-xs font-bold"
                  [ngClass]="previewPane === 'invoices' ? 'bg-indigo-600 text-white' : 'bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-slate-300'">
                  Ventas CxC ({{ countSelectedInvoices }}/{{ parseResult.invoices.length }})
                </button>
                <button *ngIf="parseResult.payables.length > 0" type="button" (click)="previewPane = 'payables'"
                  class="px-3 py-1.5 rounded-lg text-xs font-bold"
                  [ngClass]="previewPane === 'payables' ? 'bg-indigo-600 text-white' : 'bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-slate-300'">
                  Compras CxP ({{ countSelectedPayables }}/{{ parseResult.payables.length }})
                </button>
                <button *ngIf="parseResult.employees.length > 0" type="button" (click)="previewPane = 'employees'"
                  class="px-3 py-1.5 rounded-lg text-xs font-bold"
                  [ngClass]="previewPane === 'employees' ? 'bg-indigo-600 text-white' : 'bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-slate-300'">
                  Empleados ({{ countSelectedEmployees }}/{{ parseResult.employees.length }})
                </button>
                <button *ngIf="parseResult.payrollPayments.length > 0" type="button" (click)="previewPane = 'payroll'"
                  class="px-3 py-1.5 rounded-lg text-xs font-bold"
                  [ngClass]="previewPane === 'payroll' ? 'bg-indigo-600 text-white' : 'bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-slate-300'">
                  Planilla ({{ countSelectedPayroll }}/{{ parseResult.payrollPayments.length }})
                </button>
                <button *ngIf="parseResult.fixedAssets.length > 0" type="button" (click)="previewPane = 'assets'"
                  class="px-3 py-1.5 rounded-lg text-xs font-bold"
                  [ngClass]="previewPane === 'assets' ? 'bg-indigo-600 text-white' : 'bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-slate-300'">
                  Activos Fijos ({{ countSelectedAssets }}/{{ parseResult.fixedAssets.length }})
                </button>
                <button *ngIf="parseResult.taxes.length > 0" type="button" (click)="previewPane = 'taxes'"
                  class="px-3 py-1.5 rounded-lg text-xs font-bold"
                  [ngClass]="previewPane === 'taxes' ? 'bg-indigo-600 text-white' : 'bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-slate-300'">
                  Impuestos ({{ countSelectedTaxes }}/{{ parseResult.taxes.length }})
                </button>
              </div>

              <!-- 1. Movements Table -->
              <div *ngIf="previewPane === 'movements' && parseResult.movements.length > 0" class="max-h-72 overflow-auto rounded-xl border border-gray-200 dark:border-slate-700">
                <table class="w-full text-xs">
                  <thead class="sticky top-0 bg-gray-50 dark:bg-slate-800 text-gray-500 dark:text-slate-400 text-left">
                    <tr>
                      <th class="p-2.5 w-8"><input type="checkbox" [checked]="allMovementsSelected" (change)="toggleAllMovements($event)" /></th>
                      <th class="p-2.5">Fecha</th>
                      <th class="p-2.5">Origen</th>
                      <th class="p-2.5">Cuenta G/L</th>
                      <th class="p-2.5">Descripción</th>
                      <th class="p-2.5">Tipo</th>
                      <th class="p-2.5 text-right">Monto</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-gray-100 dark:divide-slate-800">
                    <tr *ngFor="let m of parseResult.movements.slice(0, 200)">
                      <td class="p-2.5"><input type="checkbox" [(ngModel)]="m.selected" /></td>
                      <td class="p-2.5 font-mono">{{ m.dateIso }}</td>
                      <td class="p-2.5"><span class="px-1.5 py-0.5 rounded bg-gray-100 dark:bg-slate-800 text-[10px] font-bold">{{ m.source }}</span></td>
                      <td class="p-2.5">
                        <div class="font-bold">{{ m.accountId }}</div>
                        <div class="text-[11px] text-gray-400">{{ m.accountName }}</div>
                      </td>
                      <td class="p-2.5">{{ m.description }}</td>
                      <td class="p-2.5">
                        <select [(ngModel)]="m.tipo" class="px-2 py-1 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs">
                          <option value="Ingreso">Ingreso</option>
                          <option value="Costo">Costo</option>
                          <option value="Gasto">Gasto</option>
                          <option value="Activo">Activo</option>
                          <option value="Pasivo">Pasivo</option>
                          <option value="Patrimonio">Patrimonio</option>
                        </select>
                      </td>
                      <td class="p-2.5 text-right font-mono font-bold">{{ formatCurrency(m.monto) }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <!-- 2. Accounts Table -->
              <div *ngIf="previewPane === 'accounts' && parseResult.accounts.length > 0" class="max-h-72 overflow-auto rounded-xl border border-gray-200 dark:border-slate-700">
                <table class="w-full text-xs">
                  <thead class="sticky top-0 bg-gray-50 dark:bg-slate-800 text-gray-500 dark:text-slate-400 text-left">
                    <tr>
                      <th class="p-2.5 w-8"></th>
                      <th class="p-2.5">Account ID</th>
                      <th class="p-2.5">Descripción</th>
                      <th class="p-2.5">Tipo Peachtree</th>
                      <th class="p-2.5">Tipo NOX</th>
                      <th class="p-2.5">Estado</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-gray-100 dark:divide-slate-800">
                    <tr *ngFor="let a of parseResult.accounts">
                      <td class="p-2.5"><input type="checkbox" [(ngModel)]="a.selected" [disabled]="a.alreadyExists" /></td>
                      <td class="p-2.5 font-mono font-bold">{{ a.accountId }}</td>
                      <td class="p-2.5">{{ a.description }}</td>
                      <td class="p-2.5"><code>{{ a.peachtreeTypeRaw }}</code></td>
                      <td class="p-2.5">
                        <select [(ngModel)]="a.noxTipo" [disabled]="a.alreadyExists" class="px-2 py-1 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs">
                          <option value="Activo">Activo</option>
                          <option value="Pasivo">Pasivo</option>
                          <option value="Patrimonio">Patrimonio</option>
                          <option value="Ingreso">Ingreso</option>
                          <option value="Costo">Costo</option>
                          <option value="Gasto">Gasto</option>
                        </select>
                      </td>
                      <td class="p-2.5">
                        <span class="px-2 py-0.5 rounded-full text-[10px] font-bold"
                          [ngClass]="a.alreadyExists ? 'bg-gray-100 dark:bg-slate-800 text-gray-500' : 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'">
                          {{ a.alreadyExists ? 'Ya existe' : (a.inactive ? 'Inactiva' : 'Nueva') }}
                        </span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <!-- 3. Invoices CxC Table -->
              <div *ngIf="previewPane === 'invoices' && parseResult.invoices.length > 0" class="max-h-72 overflow-auto rounded-xl border border-gray-200 dark:border-slate-700">
                <table class="w-full text-xs">
                  <thead class="sticky top-0 bg-gray-50 dark:bg-slate-800 text-gray-500 dark:text-slate-400 text-left">
                    <tr>
                      <th class="p-2.5 w-8"></th>
                      <th class="p-2.5">Factura</th>
                      <th class="p-2.5">Cliente</th>
                      <th class="p-2.5">Emisión / Vence</th>
                      <th class="p-2.5">Estado</th>
                      <th class="p-2.5 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-gray-100 dark:divide-slate-800">
                    <tr *ngFor="let inv of parseResult.invoices">
                      <td class="p-2.5"><input type="checkbox" [(ngModel)]="inv.selected" /></td>
                      <td class="p-2.5 font-mono font-bold">{{ inv.invoiceNumber }}</td>
                      <td class="p-2.5">
                        <div class="font-semibold">{{ inv.cliente_final }}</div>
                        <div class="text-[11px] text-gray-400">{{ inv.concepto }}</div>
                      </td>
                      <td class="p-2.5 font-mono">{{ inv.fecha_emision }} &rarr; {{ inv.fecha_vencimiento }}</td>
                      <td class="p-2.5">
                        <span class="px-2 py-0.5 rounded-full text-[10px] font-bold"
                          [ngClass]="inv.paidByReceipt ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'">
                          {{ inv.paidByReceipt ? 'Cobrada (RECEIPTS)' : 'Pendiente' }}
                        </span>
                      </td>
                      <td class="p-2.5 text-right font-mono font-bold">{{ formatCurrency(inv.total) }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <!-- 4. Payables CxP Table -->
              <div *ngIf="previewPane === 'payables' && parseResult.payables.length > 0" class="max-h-72 overflow-auto rounded-xl border border-gray-200 dark:border-slate-700">
                <table class="w-full text-xs">
                  <thead class="sticky top-0 bg-gray-50 dark:bg-slate-800 text-gray-500 dark:text-slate-400 text-left">
                    <tr>
                      <th class="p-2.5 w-8"></th>
                      <th class="p-2.5">Factura</th>
                      <th class="p-2.5">Proveedor</th>
                      <th class="p-2.5">Vencimiento</th>
                      <th class="p-2.5">Estado</th>
                      <th class="p-2.5 text-right">Monto</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-gray-100 dark:divide-slate-800">
                    <tr *ngFor="let p of parseResult.payables">
                      <td class="p-2.5"><input type="checkbox" [(ngModel)]="p.selected" /></td>
                      <td class="p-2.5 font-mono font-bold">{{ p.factura }}</td>
                      <td class="p-2.5">{{ p.proveedor }}</td>
                      <td class="p-2.5 font-mono">{{ p.fecha_vencimiento }}</td>
                      <td class="p-2.5">{{ p.estado }}</td>
                      <td class="p-2.5 text-right font-mono font-bold">{{ formatCurrency(p.monto) }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <!-- 5. Employees Table -->
              <div *ngIf="previewPane === 'employees' && parseResult.employees.length > 0" class="max-h-72 overflow-auto rounded-xl border border-gray-200 dark:border-slate-700">
                <table class="w-full text-xs">
                  <thead class="sticky top-0 bg-gray-50 dark:bg-slate-800 text-gray-500 dark:text-slate-400 text-left">
                    <tr>
                      <th class="p-2.5 w-8"></th>
                      <th class="p-2.5">ID</th>
                      <th class="p-2.5">Nombre</th>
                      <th class="p-2.5">Cargo</th>
                      <th class="p-2.5">Ingreso</th>
                      <th class="p-2.5 text-right">Salario Base</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-gray-100 dark:divide-slate-800">
                    <tr *ngFor="let e of parseResult.employees">
                      <td class="p-2.5"><input type="checkbox" [(ngModel)]="e.selected" [disabled]="e.alreadyExists" /></td>
                      <td class="p-2.5 font-mono">{{ e.employeeId }}</td>
                      <td class="p-2.5 font-semibold">{{ e.nombre }} {{ e.apellido }}</td>
                      <td class="p-2.5">{{ e.cargo }}</td>
                      <td class="p-2.5 font-mono">{{ e.fecha_ingreso }}</td>
                      <td class="p-2.5 text-right font-mono font-bold">{{ formatCurrency(e.salario_base) }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <!-- 6. Payroll Payments Table -->
              <div *ngIf="previewPane === 'payroll' && parseResult.payrollPayments.length > 0" class="max-h-72 overflow-auto rounded-xl border border-gray-200 dark:border-slate-700">
                <table class="w-full text-xs">
                  <thead class="sticky top-0 bg-gray-50 dark:bg-slate-800 text-gray-500 dark:text-slate-400 text-left">
                    <tr>
                      <th class="p-2.5 w-8"></th>
                      <th class="p-2.5">Empleado</th>
                      <th class="p-2.5">Fecha Pago</th>
                      <th class="p-2.5 text-right">Bruto</th>
                      <th class="p-2.5 text-right">Deducciones</th>
                      <th class="p-2.5 text-right">Neto</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-gray-100 dark:divide-slate-800">
                    <tr *ngFor="let pr of parseResult.payrollPayments">
                      <td class="p-2.5"><input type="checkbox" [(ngModel)]="pr.selected" /></td>
                      <td class="p-2.5 font-semibold">{{ pr.employeeName }}</td>
                      <td class="p-2.5 font-mono">{{ pr.fecha_pago }}</td>
                      <td class="p-2.5 text-right font-mono">{{ formatCurrency(pr.salario_bruto) }}</td>
                      <td class="p-2.5 text-right font-mono text-red-500">{{ formatCurrency(pr.deducciones) }}</td>
                      <td class="p-2.5 text-right font-mono font-bold text-emerald-600">{{ formatCurrency(pr.salario_neto) }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <!-- 7. Fixed Assets Table -->
              <div *ngIf="previewPane === 'assets' && parseResult.fixedAssets.length > 0" class="max-h-72 overflow-auto rounded-xl border border-gray-200 dark:border-slate-700">
                <table class="w-full text-xs">
                  <thead class="sticky top-0 bg-gray-50 dark:bg-slate-800 text-gray-500 dark:text-slate-400 text-left">
                    <tr>
                      <th class="p-2.5 w-8"></th>
                      <th class="p-2.5">Código</th>
                      <th class="p-2.5">Descripción</th>
                      <th class="p-2.5">Adquisición</th>
                      <th class="p-2.5 text-right">Costo</th>
                      <th class="p-2.5 text-right">Deprec. Acum.</th>
                      <th class="p-2.5 text-right">Valor Libros</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-gray-100 dark:divide-slate-800">
                    <tr *ngFor="let a of parseResult.fixedAssets">
                      <td class="p-2.5"><input type="checkbox" [(ngModel)]="a.selected" /></td>
                      <td class="p-2.5 font-mono font-bold">{{ a.codigo }}</td>
                      <td class="p-2.5">{{ a.descripcion }}</td>
                      <td class="p-2.5 font-mono">{{ a.fecha_adquisicion }}</td>
                      <td class="p-2.5 text-right font-mono font-bold">{{ formatCurrency(a.costo) }}</td>
                      <td class="p-2.5 text-right font-mono text-amber-600">{{ formatCurrency(a.depreciacion_acumulada) }}</td>
                      <td class="p-2.5 text-right font-mono font-bold text-emerald-600">{{ formatCurrency(a.costo - a.depreciacion_acumulada > 0 ? a.costo - a.depreciacion_acumulada : 0) }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <!-- 8. Taxes Table -->
              <div *ngIf="previewPane === 'taxes' && parseResult.taxes.length > 0" class="max-h-72 overflow-auto rounded-xl border border-gray-200 dark:border-slate-700">
                <table class="w-full text-xs">
                  <thead class="sticky top-0 bg-gray-50 dark:bg-slate-800 text-gray-500 dark:text-slate-400 text-left">
                    <tr>
                      <th class="p-2.5 w-8"></th>
                      <th class="p-2.5">Impuesto</th>
                      <th class="p-2.5">Período</th>
                      <th class="p-2.5">Estado</th>
                      <th class="p-2.5 text-right">Monto</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-gray-100 dark:divide-slate-800">
                    <tr *ngFor="let tx of parseResult.taxes">
                      <td class="p-2.5"><input type="checkbox" [(ngModel)]="tx.selected" /></td>
                      <td class="p-2.5 font-semibold">{{ tx.tipo_impuesto }}</td>
                      <td class="p-2.5 font-mono">{{ tx.periodo_declarado }}</td>
                      <td class="p-2.5">
                        <span class="px-2 py-0.5 rounded-full text-[10px] font-bold"
                          [ngClass]="tx.estado === 'Pagado' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'">
                          {{ tx.estado }}
                        </span>
                      </td>
                      <td class="p-2.5 text-right font-mono font-bold">{{ formatCurrency(tx.monto_declarado) }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div class="flex flex-wrap items-center justify-between gap-3 pt-2">
                <label class="inline-flex items-center gap-2 text-xs font-semibold text-gray-600 dark:text-slate-300 cursor-pointer select-none">
                  <input type="checkbox" [(ngModel)]="archiveToDocs" class="rounded border-gray-300" />
                  <span>Guardar también copia de los archivos en Documentos del cliente</span>
                </label>
                <div class="flex items-center gap-2">
                  <button type="button" (click)="handleClose()" class="px-4 py-2 rounded-xl text-xs font-bold text-gray-500 hover:bg-gray-100 dark:hover:bg-slate-800">
                    Cancelar
                  </button>
                  <button
                    type="button"
                    [disabled]="importing || (totalSelectedRecords === 0 && !archiveToDocs)"
                    (click)="confirmImport()"
                    class="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-2 disabled:opacity-40"
                  >
                    <lucide-icon [img]="CircleCheck" class="w-4 h-4"></lucide-icon>
                    <span>{{ importing ? 'Importando a NOX...' : 'Importar ' + totalSelectedRecords + ' registro(s) a NOX' }}</span>
                  </button>
                </div>
              </div>
            </div>
          </ng-container>

          <!-- TAB 2: EXPORTAR HACIA PEACHTREE -->
          <ng-container *ngIf="activeTab === 'export'">
            <div class="p-4 rounded-xl bg-indigo-50/70 dark:bg-indigo-500/10 border border-indigo-200/70 dark:border-indigo-500/20">
              <span class="inline-block text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-indigo-600 text-white mb-1.5">
                Exportación Completa Sage 50 / Peachtree
              </span>
              <p class="text-xs text-gray-700 dark:text-slate-300 leading-relaxed">
                Descarga todos los CSV oficiales de este cliente listos para cargar en <strong>Peachtree / Sage 50</strong>:
                Catálogo, Libro Diario en partida doble cuadrada a 0.00, Ventas CxC, Compras CxP y Lista de Empleados.
              </p>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label class="block text-[11px] font-bold text-gray-500 dark:text-slate-400 mb-1">Cuenta Banco / Caja (G/L)</label>
                <input type="text" [(ngModel)]="bankAccountId" maxlength="15" placeholder="10100"
                  class="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 text-navy-800 dark:text-slate-100 text-xs font-semibold" />
              </div>
              <div>
                <label class="block text-[11px] font-bold text-gray-500 dark:text-slate-400 mb-1">Nombre Cuenta Banco</label>
                <input type="text" [(ngModel)]="bankAccountName" maxlength="60" placeholder="Caja y Bancos"
                  class="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 text-navy-800 dark:text-slate-100 text-xs font-semibold" />
              </div>
              <div>
                <label class="block text-[11px] font-bold text-gray-500 dark:text-slate-400 mb-1">Desde (opcional)</label>
                <input type="date" [(ngModel)]="fechaInicio"
                  class="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 text-navy-800 dark:text-slate-100 text-xs" />
              </div>
              <div>
                <label class="block text-[11px] font-bold text-gray-500 dark:text-slate-400 mb-1">Hasta (opcional)</label>
                <input type="date" [(ngModel)]="fechaFin"
                  class="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 text-navy-800 dark:text-slate-100 text-xs" />
              </div>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              <div class="p-4 rounded-2xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800/50 flex flex-col justify-between gap-3">
                <div>
                  <span class="inline-block text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300">General Ledger</span>
                  <h3 class="text-sm font-black text-navy-800 dark:text-slate-100 mt-1.5">CHART.CSV</h3>
                  <p class="text-[11px] text-gray-500 dark:text-slate-400 mt-0.5">Catálogo de Cuentas con códigos oficiales 0–24.</p>
                </div>
                <button type="button" [disabled]="exportingKey === 'chart'" (click)="exportFile('chart')"
                  class="w-full py-2 px-3 rounded-xl bg-navy-800 dark:bg-indigo-600 text-white text-xs font-bold flex items-center justify-center gap-1.5">
                  <lucide-icon [img]="Download" class="w-3.5 h-3.5"></lucide-icon>
                  <span>{{ exportingKey === 'chart' ? 'Generando...' : 'Descargar CHART.CSV' }}</span>
                </button>
              </div>

              <div class="p-4 rounded-2xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800/50 flex flex-col justify-between gap-3">
                <div>
                  <span class="inline-block text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300">Partida Doble</span>
                  <h3 class="text-sm font-black text-navy-800 dark:text-slate-100 mt-1.5">GENERAL.CSV</h3>
                  <p class="text-[11px] text-gray-500 dark:text-slate-400 mt-0.5">Libro Diario balanceado a 0.00 en cada referencia.</p>
                </div>
                <button type="button" [disabled]="exportingKey === 'journal'" (click)="exportFile('journal')"
                  class="w-full py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5">
                  <lucide-icon [img]="Download" class="w-3.5 h-3.5"></lucide-icon>
                  <span>{{ exportingKey === 'journal' ? 'Generando...' : 'Descargar GENERAL.CSV' }}</span>
                </button>
              </div>

              <div class="p-4 rounded-2xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800/50 flex flex-col justify-between gap-3">
                <div>
                  <span class="inline-block text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-sky-100 dark:bg-sky-500/20 text-sky-700 dark:text-sky-300">Cuentas por Cobrar</span>
                  <h3 class="text-sm font-black text-navy-800 dark:text-slate-100 mt-1.5">SALES.CSV</h3>
                  <p class="text-[11px] text-gray-500 dark:text-slate-400 mt-0.5">Sales Journal con facturas CxC e ITBMS.</p>
                </div>
                <button type="button" [disabled]="exportingKey === 'sales'" (click)="exportFile('sales')"
                  class="w-full py-2 px-3 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold flex items-center justify-center gap-1.5">
                  <lucide-icon [img]="Download" class="w-3.5 h-3.5"></lucide-icon>
                  <span>{{ exportingKey === 'sales' ? 'Generando...' : 'Descargar SALES.CSV' }}</span>
                </button>
              </div>

              <div class="p-4 rounded-2xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800/50 flex flex-col justify-between gap-3">
                <div>
                  <span class="inline-block text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300">Cuentas por Pagar</span>
                  <h3 class="text-sm font-black text-navy-800 dark:text-slate-100 mt-1.5">PURCHASE.CSV</h3>
                  <p class="text-[11px] text-gray-500 dark:text-slate-400 mt-0.5">Purchases Journal con facturas de proveedores CxP.</p>
                </div>
                <button type="button" [disabled]="exportingKey === 'purchases'" (click)="exportFile('purchases')"
                  class="w-full py-2 px-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold flex items-center justify-center gap-1.5">
                  <lucide-icon [img]="Download" class="w-3.5 h-3.5"></lucide-icon>
                  <span>{{ exportingKey === 'purchases' ? 'Generando...' : 'Descargar PURCHASE.CSV' }}</span>
                </button>
              </div>

              <div class="p-4 rounded-2xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800/50 flex flex-col justify-between gap-3">
                <div>
                  <span class="inline-block text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-purple-100 dark:bg-purple-500/20 text-purple-700 dark:text-purple-300">Planilla</span>
                  <h3 class="text-sm font-black text-navy-800 dark:text-slate-100 mt-1.5">EMPLOYEE.CSV</h3>
                  <p class="text-[11px] text-gray-500 dark:text-slate-400 mt-0.5">Employee List con cargos, salarios y fechas de ingreso.</p>
                </div>
                <button type="button" [disabled]="exportingKey === 'employees'" (click)="exportFile('employees')"
                  class="w-full py-2 px-3 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold flex items-center justify-center gap-1.5">
                  <lucide-icon [img]="Download" class="w-3.5 h-3.5"></lucide-icon>
                  <span>{{ exportingKey === 'employees' ? 'Generando...' : 'Descargar EMPLOYEE.CSV' }}</span>
                </button>
              </div>
            </div>
          </ng-container>
        </div>
      </div>
    </div>
  `,
})
export class PeachtreeModalComponent implements OnChanges {
  @Input() isOpen = false;
  @Input() clientId = '';
  @Input() tenantId = '';
  @Input() clientName = '';
  @Input() categories: Category[] = [];
  @Input() transactions: Transaction[] = [];
  @Input() employees: Employee[] = [];
  @Input() initialTab: 'export' | 'import' = 'import';

  @Output() closed = new EventEmitter<void>();
  @Output() imported = new EventEmitter<PeachtreeImportResult>();
  @Output() notify = new EventEmitter<{ message: string; type: 'success' | 'error' }>();

  readonly X = X;
  readonly Download = Download;
  readonly Upload = Upload;
  readonly RefreshCw = RefreshCw;
  readonly CircleCheck = CircleCheck;
  readonly BookOpen = BookOpen;
  readonly AlertTriangle = AlertTriangle;

  activeTab: 'export' | 'import' = 'import';
  bankAccountId = '10100';
  bankAccountName = 'Caja y Bancos';
  fechaInicio = '';
  fechaFin = '';

  exportingKey: string | null = null;
  isDragging = false;
  parsing = false;
  importing = false;
  archiveToDocs = true;
  fiscalYear = new Date().getFullYear();
  lastSelectedFiles: File[] = [];
  parseResult: PeachtreeParseResult | null = null;
  previewPane: PreviewTab = 'movements';

  constructor(private peachtree: PeachtreeService) {}

  ngOnChanges(): void {
    if (this.isOpen) {
      this.activeTab = this.initialTab;
    }
  }

  handleClose(): void {
    this.closed.emit();
  }

  async exportFile(kind: 'chart' | 'journal' | 'sales' | 'purchases' | 'employees'): Promise<void> {
    if (!this.clientId || !this.tenantId || this.exportingKey) return;
    this.exportingKey = kind;
    try {
      const opts = {
        fecha_inicio: this.fechaInicio || undefined,
        fecha_fin: this.fechaFin || undefined,
        bankAccountId: this.bankAccountId || '10100',
        bankAccountName: this.bankAccountName || 'Caja y Bancos',
        fallbackCategories: this.categories,
        fallbackTransactions: this.transactions,
      };
      if (kind === 'chart') await this.peachtree.downloadChartCsv(this.clientId, this.tenantId, opts);
      else if (kind === 'journal') await this.peachtree.downloadJournalCsv(this.clientId, this.tenantId, opts);
      else if (kind === 'sales') await this.peachtree.downloadSalesCsv(this.clientId, this.tenantId);
      else if (kind === 'purchases') await this.peachtree.downloadPurchasesCsv(this.clientId, this.tenantId);
      else if (kind === 'employees') await this.peachtree.downloadEmployeesCsv(this.clientId, this.tenantId);
      this.notify.emit({ message: `Archivo Peachtree (${kind.toUpperCase()}) descargado correctamente.`, type: 'success' });
    } catch {
      this.notify.emit({ message: `Error generando archivo Peachtree (${kind.toUpperCase()}).`, type: 'error' });
    } finally {
      this.exportingKey = null;
    }
  }

  onDragOver(ev: DragEvent): void {
    ev.preventDefault();
    this.isDragging = true;
  }

  onDrop(ev: DragEvent): void {
    ev.preventDefault();
    this.isDragging = false;
    const files = ev.dataTransfer?.files ? Array.from(ev.dataTransfer.files) : [];
    if (files.length > 0) this.processFiles(files);
  }

  onFilesSelected(ev: Event): void {
    const input = ev.target as HTMLInputElement;
    const files = input.files ? Array.from(input.files) : [];
    input.value = '';
    if (files.length > 0) this.processFiles(files);
  }

  async processFiles(files: File[]): Promise<void> {
    this.parsing = true;
    this.parseResult = null;
    this.lastSelectedFiles = files;
    try {
      const res = await this.peachtree.parsePeachtreeFiles(files, this.categories, this.employees, this.fiscalYear);
      this.parseResult = res;
      if (res.movements.length > 0) this.previewPane = 'movements';
      else if (res.invoices.length > 0) this.previewPane = 'invoices';
      else if (res.payables.length > 0) this.previewPane = 'payables';
      else if (res.employees.length > 0) this.previewPane = 'employees';
      else if (res.payrollPayments.length > 0) this.previewPane = 'payroll';
      else if (res.fixedAssets.length > 0) this.previewPane = 'assets';
      else this.previewPane = 'accounts';
    } catch {
      this.notify.emit({ message: 'No se pudo leer el archivo de Peachtree.', type: 'error' });
    } finally {
      this.parsing = false;
    }
  }

  get countSelectedAccounts(): number { return (this.parseResult?.accounts || []).filter(a => a.selected && !a.alreadyExists).length; }
  get countSelectedMovements(): number { return (this.parseResult?.movements || []).filter(m => m.selected).length; }
  get countSelectedInvoices(): number { return (this.parseResult?.invoices || []).filter(i => i.selected).length; }
  get countSelectedPayables(): number { return (this.parseResult?.payables || []).filter(p => p.selected).length; }
  get countSelectedEmployees(): number { return (this.parseResult?.employees || []).filter(e => e.selected && !e.alreadyExists).length; }
  get countSelectedPayroll(): number { return (this.parseResult?.payrollPayments || []).filter(p => p.selected).length; }
  get countSelectedAssets(): number { return (this.parseResult?.fixedAssets || []).filter(a => a.selected).length; }
  get countSelectedTaxes(): number { return (this.parseResult?.taxes || []).filter(t => t.selected).length; }

  get totalSelectedRecords(): number {
    return (
      this.countSelectedAccounts +
      this.countSelectedMovements +
      this.countSelectedInvoices +
      this.countSelectedPayables +
      this.countSelectedEmployees +
      this.countSelectedPayroll +
      this.countSelectedAssets +
      this.countSelectedTaxes
    );
  }

  get allMovementsSelected(): boolean {
    const movs = this.parseResult?.movements || [];
    return movs.length > 0 && movs.every(m => m.selected);
  }

  toggleAllMovements(ev: Event): void {
    const checked = (ev.target as HTMLInputElement).checked;
    (this.parseResult?.movements || []).forEach(m => (m.selected = checked));
  }

  async confirmImport(): Promise<void> {
    if (!this.parseResult || !this.clientId || !this.tenantId || this.importing) return;
    this.importing = true;
    try {
      const res = await this.peachtree.importAllToNox(
        this.clientId,
        this.tenantId,
        this.parseResult,
        this.archiveToDocs ? this.lastSelectedFiles : []
      );
      this.parseResult = null;
      this.lastSelectedFiles = [];
      this.imported.emit(res);
      this.closed.emit();
    } catch {
      this.notify.emit({ message: 'Error importando datos de Peachtree a NOX.', type: 'error' });
    } finally {
      this.importing = false;
    }
  }

  formatCurrency(val: number): string {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(val || 0);
  }
}
