import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  LucideAngularModule,
  BookOpen,
  Upload,
  Download,
  ArrowRight,
  CircleCheck,
  X,
} from 'lucide-angular';
import { Category, DataService, Employee, Transaction } from '../../services/data.service';
import { AuthService } from '../../services/auth.service';
import { PeachtreeModalComponent } from '../peachtree-modal/peachtree-modal.component';
import { PeachtreeImportResult } from '../../services/peachtree.service';

@Component({
  selector: 'app-peachtree-hub',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, LucideAngularModule, PeachtreeModalComponent],
  template: `
    <div class="fade-in space-y-6 pb-12">
      <!-- Header -->
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div class="flex items-center gap-3">
          <div class="w-11 h-11 rounded-2xl bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 flex items-center justify-center shrink-0">
            <lucide-icon [img]="BookOpen" class="w-5 h-5"></lucide-icon>
          </div>
          <div>
            <h1 class="text-xl sm:text-2xl font-black text-navy-800 dark:text-slate-100">Peachtree / Sage 50</h1>
            <p class="text-xs sm:text-sm text-gray-500 dark:text-slate-400">
              Trae todos los archivos, asientos y documentos desde Peachtree o exporta en formato oficial Sage 50
            </p>
          </div>
        </div>
        <a
          *ngIf="selectedClientId"
          [routerLink]="['/dashboard/clients', selectedClientId]"
          class="px-4 py-2.5 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-navy-800 dark:text-slate-100 text-xs font-bold flex items-center gap-2 hover:bg-gray-50 dark:hover:bg-slate-800 transition-all"
        >
          <span>Abrir expediente del cliente</span>
          <lucide-icon [img]="ArrowRight" class="w-4 h-4"></lucide-icon>
        </a>
      </div>

      <!-- Client Picker Card -->
      <div class="bg-white dark:bg-slate-900 rounded-2xl border border-gray-100 dark:border-slate-800 shadow-sm p-5 space-y-4">
        <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div class="flex-1 max-w-md">
            <label class="block text-xs font-black uppercase tracking-wider text-gray-500 dark:text-slate-400 mb-1.5">
              Cliente destino / origen
            </label>
            <select
              [(ngModel)]="selectedClientId"
              (ngModelChange)="onClientChange()"
              class="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 text-navy-800 dark:text-slate-100 text-sm font-bold"
            >
              <option *ngFor="let c of clients" [value]="c.id">
                {{ c.nombre }} {{ c.apellido || '' }} {{ c.correo ? '· ' + c.correo : '' }}
              </option>
            </select>
          </div>

          <div class="flex flex-wrap gap-2.5">
            <button
              type="button"
              [disabled]="!selectedClientId"
              (click)="openModal('import')"
              class="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-2 shadow-sm transition-all disabled:opacity-40"
            >
              <lucide-icon [img]="Upload" class="w-4 h-4"></lucide-icon>
              <span>Traer Datos y Documentos desde Peachtree</span>
            </button>
            <button
              type="button"
              [disabled]="!selectedClientId"
              (click)="openModal('export')"
              class="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-2 shadow-sm transition-all disabled:opacity-40"
            >
              <lucide-icon [img]="Download" class="w-4 h-4"></lucide-icon>
              <span>Exportar CSVs hacia Peachtree</span>
            </button>
          </div>
        </div>

        <div *ngIf="selectedClient" class="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-gray-100 dark:border-slate-800">
          <div class="p-3 rounded-xl bg-gray-50 dark:bg-slate-800/50">
            <div class="text-[10px] font-bold uppercase text-gray-400">Cliente activo</div>
            <div class="text-sm font-black text-navy-800 dark:text-slate-100 truncate">{{ selectedClientName }}</div>
          </div>
          <div class="p-3 rounded-xl bg-gray-50 dark:bg-slate-800/50">
            <div class="text-[10px] font-bold uppercase text-gray-400">Cuentas en NOX</div>
            <div class="text-sm font-black text-navy-800 dark:text-slate-100">{{ categories.length }}</div>
          </div>
          <div class="p-3 rounded-xl bg-gray-50 dark:bg-slate-800/50">
            <div class="text-[10px] font-bold uppercase text-gray-400">Asientos en NOX</div>
            <div class="text-sm font-black text-navy-800 dark:text-slate-100">{{ transactions.length }}</div>
          </div>
          <div class="p-3 rounded-xl bg-gray-50 dark:bg-slate-800/50">
            <div class="text-[10px] font-bold uppercase text-gray-400">Empleados en Planilla</div>
            <div class="text-sm font-black text-navy-800 dark:text-slate-100">{{ employees.length }}</div>
          </div>
        </div>
      </div>

      <!-- Visual Capabilities Matrix -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div class="bg-white dark:bg-slate-900 rounded-2xl border border-gray-100 dark:border-slate-800 shadow-sm p-5 space-y-3">
          <span class="inline-block text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300">
            Importación Completa (Peachtree &rarr; NOX)
          </span>
          <h2 class="text-base font-black text-navy-800 dark:text-slate-100">Todo lo que puedes traer en una sola carga</h2>
          <ul class="text-xs text-gray-600 dark:text-slate-300 space-y-2 leading-relaxed">
            <li><strong>General Ledger:</strong> <code>CHART.CSV</code> (Catálogo de Cuentas 0–24) y <code>GENERAL.CSV</code> (Libro Diario con deduplicación automática de Caja/Banco).</li>
            <li><strong>Cuentas por Cobrar:</strong> <code>CUSTOMER.CSV</code>, <code>SALES.CSV</code> (Facturas + ITBMS) y <code>RECEIPTS.CSV</code> (Cobros que marcan facturas como pagadas).</li>
            <li><strong>Cuentas por Pagar:</strong> <code>VENDOR.CSV</code>, <code>PURCHASE.CSV</code> (Facturas de proveedores) y <code>PAYMENTS.CSV</code> (Pagos y cheques).</li>
            <li><strong>Planilla y Activos:</strong> <code>EMPLOYEE.CSV</code> (Empleados), <code>PRJ.CSV</code> (Pagos de nómina) y <code>ITEM.CSV</code> / Activos Fijos.</li>
            <li><strong>Archivo automático en Documentos:</strong> guarda copia de cada archivo Peachtree subido dentro de <em>Documentos</em> del cliente.</li>
          </ul>
          <button
            type="button"
            [disabled]="!selectedClientId"
            (click)="openModal('import')"
            class="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-2 transition-all disabled:opacity-40"
          >
            <lucide-icon [img]="Upload" class="w-4 h-4"></lucide-icon>
            <span>Subir archivos de Peachtree ahora</span>
          </button>
        </div>

        <div class="bg-white dark:bg-slate-900 rounded-2xl border border-gray-100 dark:border-slate-800 shadow-sm p-5 space-y-3">
          <span class="inline-block text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300">
            Exportación Oficial (NOX &rarr; Peachtree)
          </span>
          <h2 class="text-base font-black text-navy-800 dark:text-slate-100">5 CSVs oficiales listos para Sage 50</h2>
          <ul class="text-xs text-gray-600 dark:text-slate-300 space-y-2 leading-relaxed">
            <li><code>CHART.CSV</code> — Catálogo de cuentas con códigos oficiales de tipo Peachtree.</li>
            <li><code>GENERAL.CSV</code> — Asientos en partida doble cuadrada (<code>0.00</code> por referencia) con cuenta de banco configurable.</li>
            <li><code>SALES.CSV</code> — Facturas de clientes (CxC) con desglose de ITBMS.</li>
            <li><code>PURCHASE.CSV</code> — Facturas de proveedores (CxP) con vencimientos.</li>
            <li><code>EMPLOYEE.CSV</code> — Lista de empleados de planilla.</li>
          </ul>
          <button
            type="button"
            [disabled]="!selectedClientId"
            (click)="openModal('export')"
            class="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center justify-center gap-2 transition-all disabled:opacity-40"
          >
            <lucide-icon [img]="Download" class="w-4 h-4"></lucide-icon>
            <span>Descargar CSVs para Peachtree</span>
          </button>
        </div>
      </div>

      <!-- Modal -->
      <app-peachtree-modal
        [isOpen]="modalOpen"
        [clientId]="selectedClientId || ''"
        [tenantId]="tenantId || ''"
        [clientName]="selectedClientName"
        [categories]="categories"
        [transactions]="transactions"
        [employees]="employees"
        [initialTab]="modalTab"
        (closed)="modalOpen = false"
        (imported)="onImported($event)"
        (notify)="showToast($event.message, $event.type)"
      ></app-peachtree-modal>

      <!-- Toast -->
      <div
        *ngIf="toastMessage"
        class="fixed bottom-20 md:bottom-8 right-4 md:right-8 z-[100] px-5 py-4 rounded-2xl shadow-2xl flex items-center gap-3 text-white"
        [ngClass]="toastType === 'success' ? 'bg-navy-800 dark:bg-slate-800' : 'bg-red-600'"
      >
        <lucide-icon [img]="toastType === 'success' ? CircleCheck : X" class="w-4 h-4"></lucide-icon>
        <span class="text-xs font-bold">{{ toastMessage }}</span>
      </div>
    </div>
  `,
})
export class PeachtreeHubComponent implements OnInit {
  clients: any[] = [];
  selectedClientId = '';
  categories: Category[] = [];
  transactions: Transaction[] = [];
  employees: Employee[] = [];

  modalOpen = false;
  modalTab: 'import' | 'export' = 'import';
  toastMessage: string | null = null;
  toastType: 'success' | 'error' = 'success';

  readonly BookOpen = BookOpen;
  readonly Upload = Upload;
  readonly Download = Download;
  readonly ArrowRight = ArrowRight;
  readonly CircleCheck = CircleCheck;
  readonly X = X;

  constructor(private dataService: DataService, private authService: AuthService) {}

  get tenantId(): string | null {
    return this.authService.getTenantId();
  }

  get selectedClient(): any {
    return this.clients.find(c => String(c.id) === String(this.selectedClientId)) || null;
  }

  get selectedClientName(): string {
    const c = this.selectedClient;
    return c ? `${c.nombre || ''} ${c.apellido || ''}`.trim() : '';
  }

  ngOnInit(): void {
    const idcreador = this.tenantId;
    const idpersonal = this.authService.getPersonalId();
    this.dataService.getResumenDespacho({ idcreador, idpersonal }).subscribe({
      next: resp => {
        if (resp?.ok && Array.isArray(resp.data?.clientes)) {
          this.clients = resp.data.clientes;
          if (this.clients.length > 0) {
            this.selectedClientId = String(this.clients[0].id);
            this.onClientChange();
          }
        } else {
          this.fallbackClients();
        }
      },
      error: () => this.fallbackClients(),
    });
  }

  private fallbackClients(): void {
    this.dataService.getclients({ id: this.tenantId, idpersonal: this.authService.getPersonalId() }).subscribe({
      next: resp => {
        this.clients = Array.isArray(resp?.data) ? resp.data : [];
        if (this.clients.length > 0) {
          this.selectedClientId = String(this.clients[0].id);
          this.onClientChange();
        }
      },
      error: () => (this.clients = []),
    });
  }

  onClientChange(): void {
    if (!this.selectedClientId || !this.tenantId) return;
    const payload = { idcliente: this.selectedClientId, idcreador: this.tenantId };
    this.dataService.gettype(payload).subscribe(resp => {
      const raw: any[] = resp?.ok && Array.isArray(resp.data) ? resp.data : [];
      this.categories = raw.map(c => ({
        id: String(c.id),
        clientId: this.selectedClientId,
        nombre: c.nombre,
        codigo: c.codigo,
        tipo: c.tipo,
      }));
    });
    this.dataService.getmovimientos(payload).subscribe(resp => {
      const raw: any[] = resp?.ok && Array.isArray(resp.data) ? resp.data : [];
      this.transactions = raw.map(m => ({
        id: String(m.id),
        clientId: this.selectedClientId,
        idcategoria: m.idcategoria ? String(m.idcategoria) : undefined,
        date: String(m.fecha || '').slice(0, 10),
        description: m.descripcion || '',
        category: m.nombre_categoria || '',
        tipo: m.tipo,
        amount: Number(m.monto || 0),
      }));
    });
    this.dataService.getEmpleados(payload).subscribe(resp => {
      this.employees = resp?.ok && Array.isArray(resp.data) ? resp.data : [];
    });
  }

  openModal(tab: 'import' | 'export'): void {
    this.modalTab = tab;
    this.modalOpen = true;
  }

  onImported(res: PeachtreeImportResult): void {
    const parts: string[] = [];
    if (res.categoriesCreated) parts.push(`${res.categoriesCreated} cuentas`);
    if (res.movementsImported) parts.push(`${res.movementsImported} asientos`);
    if (res.invoicesImported) parts.push(`${res.invoicesImported} CxC`);
    if (res.payablesImported) parts.push(`${res.payablesImported} CxP`);
    if (res.employeesCreated) parts.push(`${res.employeesCreated} empleados`);
    if (res.payrollImported) parts.push(`${res.payrollImported} pagos nómina`);
    if (res.assetsImported) parts.push(`${res.assetsImported} activos`);
    if (res.taxesImported) parts.push(`${res.taxesImported} impuestos`);
    if (res.documentsArchived) parts.push(`${res.documentsArchived} archivo(s) en Documentos`);
    this.showToast(
      parts.length > 0 ? `Peachtree importado: ${parts.join(', ')}.` : 'Importación Peachtree completada.',
      'success'
    );
    this.onClientChange();
  }

  showToast(message: string, type: 'success' | 'error' = 'success'): void {
    this.toastMessage = message;
    this.toastType = type;
    setTimeout(() => (this.toastMessage = null), 4500);
  }
}
