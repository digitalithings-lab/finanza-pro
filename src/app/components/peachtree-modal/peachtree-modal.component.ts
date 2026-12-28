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
import { Category, Transaction } from '../../services/data.service';
import {
  PeachtreeParseResult,
  PeachtreeService,
} from '../../services/peachtree.service';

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
        class="w-full max-w-4xl max-h-[90vh] flex flex-col bg-white dark:bg-slate-900 rounded-2xl border border-gray-200 dark:border-slate-700 shadow-2xl overflow-hidden"
        (click)="$event.stopPropagation()"
      >
        <!-- Header -->
        <div class="flex items-center justify-between gap-3 px-6 py-4 border-b border-gray-100 dark:border-slate-800 bg-gray-50/70 dark:bg-slate-800/60">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-xl bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 flex items-center justify-center shrink-0">
              <lucide-icon [img]="BookOpen" class="w-5 h-5"></lucide-icon>
            </div>
            <div>
              <h2 class="text-base font-black text-navy-800 dark:text-slate-100">Integración Peachtree / Sage 50</h2>
              <p class="text-xs text-gray-500 dark:text-slate-400">
                Transferencia bidireccional oficial (<code>CHART.CSV</code> y <code>GENERAL.CSV</code>) · {{ clientName }}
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

        <!-- Tabs -->
        <div class="flex gap-2 px-6 pt-4 border-b border-gray-100 dark:border-slate-800">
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
            <span>Exportar a Peachtree</span>
          </button>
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
            <span>Importar desde Peachtree</span>
          </button>
        </div>

        <!-- Body -->
        <div class="p-6 overflow-y-auto space-y-5">
          <!-- TAB 1: EXPORT -->
          <ng-container *ngIf="activeTab === 'export'">
            <div class="p-4 rounded-xl bg-indigo-50/70 dark:bg-indigo-500/10 border border-indigo-200/70 dark:border-indigo-500/20">
              <span class="inline-block text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-indigo-600 text-white mb-1.5">
                Formato Oficial Sage 50 / Peachtree
              </span>
              <p class="text-xs text-gray-700 dark:text-slate-300 leading-relaxed">
                Genera <code>CHART.CSV</code> (Catálogo de Cuentas con códigos oficiales 0–24) y <code>GENERAL.CSV</code>
                (Libro Diario en partida doble con débitos y créditos cuadrados a <strong>0.00</strong> en cada referencia).
              </p>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label class="block text-[11px] font-bold text-gray-500 dark:text-slate-400 mb-1">Cuenta Banco / Caja (G/L)</label>
                <input
                  type="text"
                  [(ngModel)]="bankAccountId"
                  maxlength="15"
                  placeholder="10100"
                  class="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 text-navy-800 dark:text-slate-100 text-xs font-semibold"
                />
              </div>
              <div>
                <label class="block text-[11px] font-bold text-gray-500 dark:text-slate-400 mb-1">Nombre Cuenta Banco</label>
                <input
                  type="text"
                  [(ngModel)]="bankAccountName"
                  maxlength="60"
                  placeholder="Caja y Bancos"
                  class="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 text-navy-800 dark:text-slate-100 text-xs font-semibold"
                />
              </div>
              <div>
                <label class="block text-[11px] font-bold text-gray-500 dark:text-slate-400 mb-1">Desde (opcional)</label>
                <input
                  type="date"
                  [(ngModel)]="fechaInicio"
                  class="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 text-navy-800 dark:text-slate-100 text-xs"
                />
              </div>
              <div>
                <label class="block text-[11px] font-bold text-gray-500 dark:text-slate-400 mb-1">Hasta (opcional)</label>
                <input
                  type="date"
                  [(ngModel)]="fechaFin"
                  class="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 text-navy-800 dark:text-slate-100 text-xs"
                />
              </div>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div class="p-4 rounded-2xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800/50 flex flex-col justify-between gap-3">
                <div>
                  <span class="inline-block text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300">
                    Paso 1
                  </span>
                  <h3 class="text-sm font-black text-navy-800 dark:text-slate-100 mt-1.5">Catálogo de Cuentas (CHART.CSV)</h3>
                  <p class="text-xs text-gray-500 dark:text-slate-400 mt-1 leading-relaxed">
                    Columnas: <code>Account ID, Account Description, Account Type, Inactive</code>. Incluye automáticamente
                    la cuenta contrapartida <code>{{ bankAccountId || '10100' }}</code>.
                  </p>
                </div>
                <button
                  type="button"
                  [disabled]="exportingChart"
                  (click)="exportChart()"
                  class="w-full py-2.5 px-4 rounded-xl bg-navy-800 dark:bg-indigo-600 hover:bg-navy-900 dark:hover:bg-indigo-500 text-white text-xs font-bold flex items-center justify-center gap-2 transition-all disabled:opacity-50"
                >
                  <lucide-icon [img]="Download" class="w-4 h-4"></lucide-icon>
                  <span>{{ exportingChart ? 'Generando CHART.CSV...' : 'Descargar CHART.CSV' }}</span>
                </button>
              </div>

              <div class="p-4 rounded-2xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800/50 flex flex-col justify-between gap-3">
                <div>
                  <span class="inline-block text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300">
                    Paso 2
                  </span>
                  <h3 class="text-sm font-black text-navy-800 dark:text-slate-100 mt-1.5">Libro Diario (GENERAL.CSV)</h3>
                  <p class="text-xs text-gray-500 dark:text-slate-400 mt-1 leading-relaxed">
                    Asientos en partida doble (<code>Number of Distributions = 2</code>), fechas <code>MM/DD/YYYY</code>,
                    y referencias únicas <code>NOX-ID</code> compatibles con Sage 50.
                  </p>
                </div>
                <button
                  type="button"
                  [disabled]="exportingJournal"
                  (click)="exportJournal()"
                  class="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-2 transition-all disabled:opacity-50"
                >
                  <lucide-icon [img]="Download" class="w-4 h-4"></lucide-icon>
                  <span>{{ exportingJournal ? 'Generando GENERAL.CSV...' : 'Descargar GENERAL.CSV' }}</span>
                </button>
              </div>
            </div>

            <div class="p-4 rounded-xl border border-dashed border-gray-300 dark:border-slate-700 bg-gray-50/70 dark:bg-slate-800/40 text-xs text-gray-600 dark:text-slate-300 space-y-1.5">
              <p class="font-bold text-navy-800 dark:text-slate-100">Instrucciones rápidas en Sage 50 / Peachtree:</p>
              <ol class="list-decimal pl-5 space-y-1">
                <li>Abre tu compañía en Peachtree y ve a <strong>File &rarr; Select Import/Export &rarr; General Ledger</strong>.</li>
                <li>Selecciona <strong>Chart of Accounts List &rarr; Import</strong>, elige <code>CHART.CSV</code> y marca <em>First Row Contains Headings</em>.</li>
                <li>Luego selecciona <strong>General Journal &rarr; Import</strong>, elige <code>GENERAL.CSV</code> y marca <em>First Row Contains Headings</em>.</li>
              </ol>
            </div>
          </ng-container>

          <!-- TAB 2: IMPORT -->
          <ng-container *ngIf="activeTab === 'import'">
            <input
              #ptInput
              type="file"
              multiple
              accept=".csv,.xlsx,.xls,.txt"
              class="hidden"
              (change)="onFilesSelected($event)"
            />

            <div
              *ngIf="!parseResult && !parsing"
              (dragover)="onDragOver($event)"
              (dragleave)="isDragging = false"
              (drop)="onDrop($event)"
              (click)="ptInput.click()"
              class="border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all flex flex-col items-center gap-2.5"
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
                Arrastra aquí tus archivos exportados desde Peachtree / Sage 50
              </h3>
              <p class="text-xs text-gray-500 dark:text-slate-400 max-w-lg">
                Puedes seleccionar <code>CHART.CSV</code>, <code>GENERAL.CSV</code> o <strong>ambos a la vez</strong>
                (CSV o Excel). NOX clasifica las cuentas (0–24) y deduplica la contrapartida de Caja/Bancos automáticamente.
              </p>
              <button
                type="button"
                (click)="$event.stopPropagation(); ptInput.click()"
                class="mt-1 px-4 py-2 rounded-xl bg-navy-800 dark:bg-indigo-600 text-white text-xs font-bold flex items-center gap-2"
              >
                <lucide-icon [img]="Upload" class="w-4 h-4"></lucide-icon>
                <span>Seleccionar archivos</span>
              </button>
            </div>

            <div *ngIf="parsing" class="py-12 text-center space-y-2">
              <div class="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
              <p class="text-xs font-semibold text-gray-500 dark:text-slate-400">Analizando archivos de Peachtree / Sage 50...</p>
            </div>

            <div *ngIf="parseResult && !parsing" class="space-y-4">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex flex-wrap gap-1.5">
                  <span
                    *ngFor="let f of parseResult.filesDetected"
                    class="text-xs px-2.5 py-1 rounded-full bg-gray-100 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 text-navy-800 dark:text-slate-200 font-semibold"
                  >
                    {{ f.fileName }}
                    <span class="text-gray-500 dark:text-slate-400 font-normal">
                      ({{ f.kind === 'chart' ? 'Catálogo' : f.kind === 'journal' ? 'Diario' : 'No reconocido' }} · {{ f.rows }})
                    </span>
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
                <span>
                  {{ parseResult.unbalancedRefs.length }} referencia(s) del archivo origen no suman 0.00
                  ({{ parseResult.unbalancedRefs.slice(0, 5).join(', ') }}).
                </span>
              </div>

              <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div class="p-3 rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50/50 dark:bg-slate-800/40">
                  <div class="text-[10px] font-bold uppercase text-gray-400">Cuentas nuevas</div>
                  <div class="text-base font-black text-navy-800 dark:text-slate-100">{{ selectedNewAccountsCount }}</div>
                </div>
                <div class="p-3 rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50/50 dark:bg-slate-800/40">
                  <div class="text-[10px] font-bold uppercase text-gray-400">Asientos</div>
                  <div class="text-base font-black text-navy-800 dark:text-slate-100">{{ selectedMovementsCount }} / {{ parseResult.movements.length }}</div>
                </div>
                <div class="p-3 rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50/50 dark:bg-slate-800/40">
                  <div class="text-[10px] font-bold uppercase text-gray-400">Ingresos</div>
                  <div class="text-base font-black text-emerald-600 dark:text-emerald-400">{{ formatCurrency(selectedIncomeTotal) }}</div>
                </div>
                <div class="p-3 rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50/50 dark:bg-slate-800/40">
                  <div class="text-[10px] font-bold uppercase text-gray-400">Costos y Gastos</div>
                  <div class="text-base font-black text-red-600 dark:text-red-400">{{ formatCurrency(selectedOutflowTotal) }}</div>
                </div>
              </div>

              <div class="flex gap-2" *ngIf="parseResult.accounts.length > 0 && parseResult.movements.length > 0">
                <button
                  type="button"
                  (click)="previewPane = 'movements'"
                  class="px-3 py-1.5 rounded-lg text-xs font-bold"
                  [ngClass]="previewPane === 'movements' ? 'bg-indigo-600 text-white' : 'bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-slate-300'"
                >
                  Asientos ({{ parseResult.movements.length }})
                </button>
                <button
                  type="button"
                  (click)="previewPane = 'accounts'"
                  class="px-3 py-1.5 rounded-lg text-xs font-bold"
                  [ngClass]="previewPane === 'accounts' ? 'bg-indigo-600 text-white' : 'bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-slate-300'"
                >
                  Catálogo de Cuentas ({{ parseResult.accounts.length }})
                </button>
              </div>

              <!-- Movements Table -->
              <div
                *ngIf="parseResult.movements.length > 0 && (previewPane === 'movements' || parseResult.accounts.length === 0)"
                class="max-h-72 overflow-auto rounded-xl border border-gray-200 dark:border-slate-700"
              >
                <table class="w-full text-xs">
                  <thead class="sticky top-0 bg-gray-50 dark:bg-slate-800 text-gray-500 dark:text-slate-400 text-left">
                    <tr>
                      <th class="p-2.5 w-8">
                        <input type="checkbox" [checked]="allMovementsSelected" (change)="toggleAllMovements($event)" />
                      </th>
                      <th class="p-2.5">Fecha</th>
                      <th class="p-2.5">Cuenta G/L</th>
                      <th class="p-2.5">Descripción</th>
                      <th class="p-2.5">Tipo NOX</th>
                      <th class="p-2.5 text-right">Monto</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-gray-100 dark:divide-slate-800">
                    <tr *ngFor="let m of parseResult.movements.slice(0, 200)" class="hover:bg-gray-50/70 dark:hover:bg-slate-800/40">
                      <td class="p-2.5"><input type="checkbox" [(ngModel)]="m.selected" /></td>
                      <td class="p-2.5 font-mono text-navy-800 dark:text-slate-200">{{ m.dateIso }}</td>
                      <td class="p-2.5">
                        <div class="font-bold text-navy-800 dark:text-slate-100">{{ m.accountId }}</div>
                        <div class="text-[11px] text-gray-400">{{ m.accountName }}</div>
                      </td>
                      <td class="p-2.5 text-navy-800 dark:text-slate-200">
                        <div>{{ m.description }}</div>
                        <div *ngIf="m.reference" class="text-[11px] text-gray-400">Ref: {{ m.reference }}</div>
                      </td>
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
                      <td class="p-2.5 text-right font-mono font-bold" [ngClass]="m.tipo === 'Ingreso' ? 'text-emerald-600 dark:text-emerald-400' : 'text-navy-800 dark:text-slate-100'">
                        {{ formatCurrency(m.monto) }}
                      </td>
                    </tr>
                  </tbody>
                </table>
                <p *ngIf="parseResult.movements.length > 200" class="px-3 py-2 text-[11px] text-gray-400">
                  Mostrando primeros 200 de {{ parseResult.movements.length }} asientos (se importarán todos los seleccionados).
                </p>
              </div>

              <!-- Accounts Table -->
              <div
                *ngIf="parseResult.accounts.length > 0 && (previewPane === 'accounts' || parseResult.movements.length === 0)"
                class="max-h-72 overflow-auto rounded-xl border border-gray-200 dark:border-slate-700"
              >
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
                      <td class="p-2.5 font-mono font-bold text-navy-800 dark:text-slate-100">{{ a.accountId }}</td>
                      <td class="p-2.5 text-navy-800 dark:text-slate-200">{{ a.description }}</td>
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
                        <span
                          class="px-2 py-0.5 rounded-full text-[10px] font-bold"
                          [ngClass]="a.alreadyExists ? 'bg-gray-100 dark:bg-slate-800 text-gray-500' : 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'"
                        >
                          {{ a.alreadyExists ? 'Ya existe' : (a.inactive ? 'Inactiva' : 'Nueva') }}
                        </span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div class="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  (click)="handleClose()"
                  class="px-4 py-2 rounded-xl text-xs font-bold text-gray-500 hover:bg-gray-100 dark:hover:bg-slate-800"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  [disabled]="importing || (selectedNewAccountsCount === 0 && selectedMovementsCount === 0)"
                  (click)="confirmImport()"
                  class="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-2 disabled:opacity-40"
                >
                  <lucide-icon [img]="CircleCheck" class="w-4 h-4"></lucide-icon>
                  <span>
                    {{
                      importing
                        ? 'Importando a NOX...'
                        : 'Importar ' + selectedNewAccountsCount + ' cuentas y ' + selectedMovementsCount + ' asientos'
                    }}
                  </span>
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
  @Input() initialTab: 'export' | 'import' = 'export';

  @Output() closed = new EventEmitter<void>();
  @Output() imported = new EventEmitter<{ categoriesCreated: number; movementsImported: number }>();
  @Output() notify = new EventEmitter<{ message: string; type: 'success' | 'error' }>();

  readonly X = X;
  readonly Download = Download;
  readonly Upload = Upload;
  readonly RefreshCw = RefreshCw;
  readonly CircleCheck = CircleCheck;
  readonly BookOpen = BookOpen;
  readonly AlertTriangle = AlertTriangle;

  activeTab: 'export' | 'import' = 'export';
  bankAccountId = '10100';
  bankAccountName = 'Caja y Bancos';
  fechaInicio = '';
  fechaFin = '';

  exportingChart = false;
  exportingJournal = false;
  isDragging = false;
  parsing = false;
  importing = false;
  parseResult: PeachtreeParseResult | null = null;
  previewPane: 'movements' | 'accounts' = 'movements';

  constructor(private peachtree: PeachtreeService) {}

  ngOnChanges(): void {
    if (this.isOpen) {
      this.activeTab = this.initialTab;
    }
  }

  handleClose(): void {
    this.closed.emit();
  }

  async exportChart(): Promise<void> {
    if (!this.clientId || !this.tenantId || this.exportingChart) return;
    this.exportingChart = true;
    try {
      await this.peachtree.downloadChartCsv(this.clientId, this.tenantId, {
        fecha_inicio: this.fechaInicio || undefined,
        fecha_fin: this.fechaFin || undefined,
        bankAccountId: this.bankAccountId || '10100',
        bankAccountName: this.bankAccountName || 'Caja y Bancos',
        fallbackCategories: this.categories,
        fallbackTransactions: this.transactions,
      });
      this.notify.emit({ message: 'CHART.CSV descargado en formato Peachtree / Sage 50.', type: 'success' });
    } catch {
      this.notify.emit({ message: 'Error generando CHART.CSV.', type: 'error' });
    } finally {
      this.exportingChart = false;
    }
  }

  async exportJournal(): Promise<void> {
    if (!this.clientId || !this.tenantId || this.exportingJournal) return;
    this.exportingJournal = true;
    try {
      await this.peachtree.downloadJournalCsv(this.clientId, this.tenantId, {
        fecha_inicio: this.fechaInicio || undefined,
        fecha_fin: this.fechaFin || undefined,
        bankAccountId: this.bankAccountId || '10100',
        bankAccountName: this.bankAccountName || 'Caja y Bancos',
        fallbackCategories: this.categories,
        fallbackTransactions: this.transactions,
      });
      this.notify.emit({ message: 'GENERAL.CSV (Partida Doble) descargado para Peachtree / Sage 50.', type: 'success' });
    } catch {
      this.notify.emit({ message: 'Error generando GENERAL.CSV.', type: 'error' });
    } finally {
      this.exportingJournal = false;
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
    try {
      const res = await this.peachtree.parsePeachtreeFiles(files, this.categories);
      this.parseResult = res;
      this.previewPane = res.movements.length > 0 ? 'movements' : 'accounts';
    } catch {
      this.notify.emit({ message: 'No se pudo leer el archivo de Peachtree.', type: 'error' });
    } finally {
      this.parsing = false;
    }
  }

  get selectedNewAccountsCount(): number {
    return (this.parseResult?.accounts || []).filter(a => a.selected && !a.alreadyExists).length;
  }

  get selectedMovementsCount(): number {
    return (this.parseResult?.movements || []).filter(m => m.selected).length;
  }

  get selectedIncomeTotal(): number {
    return (this.parseResult?.movements || [])
      .filter(m => m.selected && m.tipo === 'Ingreso')
      .reduce((s, m) => s + m.monto, 0);
  }

  get selectedOutflowTotal(): number {
    return (this.parseResult?.movements || [])
      .filter(m => m.selected && (m.tipo === 'Gasto' || m.tipo === 'Costo'))
      .reduce((s, m) => s + m.monto, 0);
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
      const res = await this.peachtree.importToNox(
        this.clientId,
        this.tenantId,
        this.parseResult.accounts,
        this.parseResult.movements
      );
      this.parseResult = null;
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
