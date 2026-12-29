import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  LucideAngularModule,
  Search,
  RefreshCw,
  ExternalLink,
  X,
  CheckCircle
} from 'lucide-angular';
import { DataService } from '../../services/data.service';
import { AuthService } from '../../services/auth.service';
import { ConfirmDialogService } from '../../services/confirm-dialog.service';

@Component({
  selector: 'app-portfolio-ledger',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, LucideAngularModule],
  template: `
    <div class="fade-in space-y-6">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 class="text-2xl sm:text-3xl font-bold text-navy-800 dark:text-slate-100">Cartera Consolidada (CxC / CxP)</h1>
          <p class="text-sm text-gray-500 dark:text-slate-400 mt-1">Control centralizado de cuentas por cobrar y por pagar de todos tus clientes.</p>
        </div>
        <button type="button" (click)="cargar()" [disabled]="loading"
          class="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl text-xs font-bold text-navy-800 dark:text-slate-100 hover:bg-gray-50 dark:hover:bg-slate-800">
          <lucide-icon [img]="RefreshCw" class="w-4 h-4" [class.animate-spin]="loading"></lucide-icon>
          Actualizar
        </button>
      </div>

      <!-- KPIs -->
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div class="bg-navy-800 dark:bg-slate-800 text-white p-4 rounded-2xl shadow-md">
          <p class="text-[10px] font-bold uppercase text-gray-300">Por Cobrar (CxC)</p>
          <p class="text-xl sm:text-2xl font-black mt-1">\${{ totalCxcPendiente | number:'1.2-2' }}</p>
          <p class="text-[11px] text-amber-300 mt-0.5">Vencido: \${{ totalCxcVencido | number:'1.2-2' }}</p>
        </div>
        <div class="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-gray-100 dark:border-slate-800 shadow-sm">
          <p class="text-[10px] font-bold uppercase text-gray-400">Por Pagar (CxP)</p>
          <p class="text-xl sm:text-2xl font-black text-red-600 dark:text-red-400 mt-1">\${{ totalCxpPendiente | number:'1.2-2' }}</p>
          <p class="text-[11px] text-gray-400 mt-0.5">Vencido: \${{ totalCxpVencido | number:'1.2-2' }}</p>
        </div>
        <div class="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-gray-100 dark:border-slate-800 shadow-sm">
          <p class="text-[10px] font-bold uppercase text-gray-400">Posición Neta</p>
          <p class="text-xl sm:text-2xl font-black mt-1" [ngClass]="(totalCxcPendiente - totalCxpPendiente) >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'">
            \${{ (totalCxcPendiente - totalCxpPendiente) | number:'1.2-2' }}
          </p>
        </div>
        <div class="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-gray-100 dark:border-slate-800 shadow-sm">
          <p class="text-[10px] font-bold uppercase text-gray-400">Registros Activos</p>
          <p class="text-xl sm:text-2xl font-black text-navy-800 dark:text-slate-100 mt-1">{{ facturas.length + cxp.length }}</p>
          <p class="text-[11px] text-gray-400 mt-0.5">{{ facturas.length }} CxC · {{ cxp.length }} CxP</p>
        </div>
      </div>

      <!-- Sub-tabs -->
      <div class="flex gap-2">
        <button (click)="activeView = 'cxc'"
          [ngClass]="activeView === 'cxc' ? 'bg-navy-800 dark:bg-darkbtn text-white' : 'bg-white dark:bg-slate-900 text-gray-500 dark:text-slate-300 border border-gray-200 dark:border-slate-700'"
          class="px-4 py-2 rounded-xl text-xs font-bold transition-all">
          Cuentas por Cobrar ({{ facturas.length }})
        </button>
        <button (click)="activeView = 'cxp'"
          [ngClass]="activeView === 'cxp' ? 'bg-navy-800 dark:bg-darkbtn text-white' : 'bg-white dark:bg-slate-900 text-gray-500 dark:text-slate-300 border border-gray-200 dark:border-slate-700'"
          class="px-4 py-2 rounded-xl text-xs font-bold transition-all">
          Cuentas por Pagar ({{ cxp.length }})
        </button>
      </div>

      <!-- Panel CxC / CxP -->
      <div class="bg-white dark:bg-slate-900 rounded-2xl border border-gray-100 dark:border-slate-800 shadow-sm overflow-hidden">
        <div class="p-4 border-b border-gray-100 dark:border-slate-800 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div class="relative flex-1 sm:max-w-md">
            <lucide-icon [img]="Search" class="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2"></lucide-icon>
            <input type="text" [(ngModel)]="searchTerm" placeholder="Buscar cliente, proveedor o concepto..."
              class="w-full pl-9 pr-3 py-2 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl text-xs text-navy-800 dark:text-slate-100" />
          </div>
          <select [(ngModel)]="estadoFilter"
            class="px-3 py-2 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-navy-800 dark:text-slate-100">
            <option value="all">Todos los estados</option>
            <option value="Pendiente">Pendientes</option>
            <option value="Vencida">Vencidas</option>
            <option value="Pagada">Pagadas</option>
            <option *ngIf="activeView === 'cxc'" value="Anulada">Anuladas</option>
          </select>
        </div>

        <!-- TABLA CxC -->
        <div *ngIf="activeView === 'cxc'" class="overflow-auto max-h-[58vh]">
          <table class="w-full text-left text-sm">
            <thead class="sticky top-0 z-10 bg-gray-50 dark:bg-slate-800 text-gray-400 text-[10px] uppercase font-bold border-b border-gray-100 dark:border-slate-800">
              <tr>
                <th class="px-4 py-3">Empresa / Cliente</th>
                <th class="px-4 py-3">Facturado a</th>
                <th class="px-4 py-3">Concepto</th>
                <th class="px-4 py-3">Vencimiento</th>
                <th class="px-4 py-3 text-right">Total</th>
                <th class="px-4 py-3">Estado</th>
                <th class="px-4 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-gray-50 dark:divide-slate-800">
              <tr *ngFor="let f of filteredFacturas" class="hover:bg-gray-50/70 dark:hover:bg-slate-800/40">
                <td class="px-4 py-3">
                  <a [routerLink]="['/dashboard/clients', f.idcliente]" class="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1">
                    {{ f.cliente_nombre }} {{ f.cliente_apellido }}
                    <lucide-icon [img]="ExternalLink" class="w-3 h-3"></lucide-icon>
                  </a>
                </td>
                <td class="px-4 py-3 font-semibold text-navy-800 dark:text-slate-100 text-xs">{{ f.cliente_final }}</td>
                <td class="px-4 py-3 text-xs text-gray-500 dark:text-slate-300">{{ f.concepto }}</td>
                <td class="px-4 py-3 text-xs text-gray-400 whitespace-nowrap">{{ f.fecha_vencimiento | date }}</td>
                <td class="px-4 py-3 text-right font-bold text-navy-800 dark:text-slate-100 whitespace-nowrap">\${{ f.total | number:'1.2-2' }}</td>
                <td class="px-4 py-3">
                  <span class="px-2 py-0.5 rounded text-[10px] font-bold" [ngClass]="badgeClass(f.estado)">{{ f.estado }}</span>
                </td>
                <td class="px-4 py-3 text-right whitespace-nowrap">
                  <button (click)="openEditFactura(f)" class="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline mr-2.5">Editar</button>
                  <button *ngIf="f.estado === 'Pendiente' || f.estado === 'Vencida'" (click)="pagarFactura(f)" class="text-xs font-semibold text-emerald-600 mr-2.5">Pagar</button>
                  <button (click)="eliminarFactura(f)" class="text-xs font-semibold text-gray-400 hover:text-red-500">Eliminar</button>
                </td>
              </tr>
              <tr *ngIf="filteredFacturas.length === 0">
                <td colspan="7" class="px-6 py-12 text-center text-xs text-gray-400 italic">No hay facturas por cobrar registradas.</td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- TABLA CxP -->
        <div *ngIf="activeView === 'cxp'" class="overflow-auto max-h-[58vh]">
          <table class="w-full text-left text-sm">
            <thead class="sticky top-0 z-10 bg-gray-50 dark:bg-slate-800 text-gray-400 text-[10px] uppercase font-bold border-b border-gray-100 dark:border-slate-800">
              <tr>
                <th class="px-4 py-3">Empresa / Cliente</th>
                <th class="px-4 py-3">Proveedor</th>
                <th class="px-4 py-3">Factura</th>
                <th class="px-4 py-3">Vencimiento</th>
                <th class="px-4 py-3 text-right">Saldo</th>
                <th class="px-4 py-3">Estado</th>
                <th class="px-4 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-gray-50 dark:divide-slate-800">
              <tr *ngFor="let p of filteredCxp" class="hover:bg-gray-50/70 dark:hover:bg-slate-800/40">
                <td class="px-4 py-3">
                  <a [routerLink]="['/dashboard/clients', p.idcliente]" class="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1">
                    {{ p.cliente_nombre }} {{ p.cliente_apellido }}
                    <lucide-icon [img]="ExternalLink" class="w-3 h-3"></lucide-icon>
                  </a>
                </td>
                <td class="px-4 py-3 font-semibold text-navy-800 dark:text-slate-100 text-xs">{{ p.proveedor }}</td>
                <td class="px-4 py-3 text-xs text-gray-500">{{ p.factura }}</td>
                <td class="px-4 py-3 text-xs text-gray-400 whitespace-nowrap">{{ p.fecha_vencimiento | date }}</td>
                <td class="px-4 py-3 text-right font-bold text-navy-800 dark:text-slate-100 whitespace-nowrap">\${{ p.saldo | number:'1.2-2' }}</td>
                <td class="px-4 py-3">
                  <span class="px-2 py-0.5 rounded text-[10px] font-bold" [ngClass]="badgeClass(p.estado)">{{ p.estado }}</span>
                </td>
                <td class="px-4 py-3 text-right whitespace-nowrap">
                  <button (click)="openEditCxp(p)" class="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline mr-2.5">Editar</button>
                  <button *ngIf="p.estado !== 'Pagada'" (click)="pagarCxp(p)" class="text-xs font-semibold text-emerald-600 mr-2.5">Pagar</button>
                  <button (click)="eliminarCxp(p)" class="text-xs font-semibold text-gray-400 hover:text-red-500">Eliminar</button>
                </td>
              </tr>
              <tr *ngIf="filteredCxp.length === 0">
                <td colspan="7" class="px-6 py-12 text-center text-xs text-gray-400 italic">No hay cuentas por pagar registradas.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Modal Editar Factura -->
      <div *ngIf="showEditFactura" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-800/50 dark:bg-black/70 backdrop-blur-sm" (click)="showEditFactura = false">
        <div class="bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 w-full max-w-md rounded-2xl shadow-2xl overflow-hidden" (click)="$event.stopPropagation()">
          <div class="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-slate-800">
            <h3 class="text-base font-bold text-navy-800 dark:text-slate-100">Editar Factura (CxC)</h3>
            <button (click)="showEditFactura = false" class="p-1.5 text-gray-400"><lucide-icon [img]="X" class="w-4 h-4"></lucide-icon></button>
          </div>
          <div class="p-6 space-y-3">
            <div>
              <label class="text-[10px] font-bold uppercase text-gray-400 block mb-1">Cliente Final</label>
              <input type="text" [(ngModel)]="editFacturaForm.cliente_final" class="w-full px-3 py-2 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl text-xs" />
            </div>
            <div>
              <label class="text-[10px] font-bold uppercase text-gray-400 block mb-1">Concepto</label>
              <input type="text" [(ngModel)]="editFacturaForm.concepto" class="w-full px-3 py-2 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl text-xs" />
            </div>
            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="text-[10px] font-bold uppercase text-gray-400 block mb-1">Subtotal</label>
                <input type="number" step="0.01" [(ngModel)]="editFacturaForm.subtotal" class="w-full px-3 py-2 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl text-xs" />
              </div>
              <div>
                <label class="text-[10px] font-bold uppercase text-gray-400 block mb-1">% IVA</label>
                <input type="number" step="0.01" [(ngModel)]="editFacturaForm.iva_porcentaje" class="w-full px-3 py-2 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl text-xs" />
              </div>
            </div>
            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="text-[10px] font-bold uppercase text-gray-400 block mb-1">Vencimiento</label>
                <input type="date" [(ngModel)]="editFacturaForm.fecha_vencimiento" class="w-full px-3 py-2 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl text-xs" />
              </div>
              <div>
                <label class="text-[10px] font-bold uppercase text-gray-400 block mb-1">Estado</label>
                <select [(ngModel)]="editFacturaForm.estado" class="w-full px-3 py-2 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl text-xs">
                  <option value="Pendiente">Pendiente</option>
                  <option value="Pagada">Pagada</option>
                  <option value="Vencida">Vencida</option>
                  <option value="Anulada">Anulada</option>
                </select>
              </div>
            </div>
          </div>
          <div class="flex justify-end gap-2 px-6 py-4 bg-gray-50/50 dark:bg-slate-800/40 border-t border-gray-100 dark:border-slate-800">
            <button (click)="showEditFactura = false" class="px-4 py-2 text-xs font-bold text-gray-500">Cancelar</button>
            <button (click)="saveEditFactura()" [disabled]="saving" class="px-5 py-2 bg-navy-800 dark:bg-darkbtn text-white rounded-xl text-xs font-bold">{{ saving ? 'Guardando...' : 'Guardar Cambios' }}</button>
          </div>
        </div>
      </div>

      <!-- Modal Editar CxP -->
      <div *ngIf="showEditCxp" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-800/50 dark:bg-black/70 backdrop-blur-sm" (click)="showEditCxp = false">
        <div class="bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 w-full max-w-md rounded-2xl shadow-2xl overflow-hidden" (click)="$event.stopPropagation()">
          <div class="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-slate-800">
            <h3 class="text-base font-bold text-navy-800 dark:text-slate-100">Editar Cuenta por Pagar</h3>
            <button (click)="showEditCxp = false" class="p-1.5 text-gray-400"><lucide-icon [img]="X" class="w-4 h-4"></lucide-icon></button>
          </div>
          <div class="p-6 space-y-3">
            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="text-[10px] font-bold uppercase text-gray-400 block mb-1">Proveedor</label>
                <input type="text" [(ngModel)]="editCxpForm.proveedor" class="w-full px-3 py-2 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl text-xs" />
              </div>
              <div>
                <label class="text-[10px] font-bold uppercase text-gray-400 block mb-1">Factura</label>
                <input type="text" [(ngModel)]="editCxpForm.factura" class="w-full px-3 py-2 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl text-xs" />
              </div>
            </div>
            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="text-[10px] font-bold uppercase text-gray-400 block mb-1">Monto</label>
                <input type="number" step="0.01" [(ngModel)]="editCxpForm.monto" class="w-full px-3 py-2 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl text-xs" />
              </div>
              <div>
                <label class="text-[10px] font-bold uppercase text-gray-400 block mb-1">Pagado</label>
                <input type="number" step="0.01" [(ngModel)]="editCxpForm.pagado" class="w-full px-3 py-2 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl text-xs" />
              </div>
            </div>
            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="text-[10px] font-bold uppercase text-gray-400 block mb-1">Vencimiento</label>
                <input type="date" [(ngModel)]="editCxpForm.fecha_vencimiento" class="w-full px-3 py-2 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl text-xs" />
              </div>
              <div>
                <label class="text-[10px] font-bold uppercase text-gray-400 block mb-1">Estado</label>
                <select [(ngModel)]="editCxpForm.estado" class="w-full px-3 py-2 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl text-xs">
                  <option value="Pendiente">Pendiente</option>
                  <option value="Pagada">Pagada</option>
                  <option value="Vencida">Vencida</option>
                </select>
              </div>
            </div>
          </div>
          <div class="flex justify-end gap-2 px-6 py-4 bg-gray-50/50 dark:bg-slate-800/40 border-t border-gray-100 dark:border-slate-800">
            <button (click)="showEditCxp = false" class="px-4 py-2 text-xs font-bold text-gray-500">Cancelar</button>
            <button (click)="saveEditCxp()" [disabled]="saving" class="px-5 py-2 bg-navy-800 dark:bg-darkbtn text-white rounded-xl text-xs font-bold">{{ saving ? 'Guardando...' : 'Guardar Cambios' }}</button>
          </div>
        </div>
      </div>

      <div *ngIf="toast" class="fixed bottom-20 md:bottom-8 right-4 md:right-8 z-50 px-4 py-3 rounded-2xl bg-navy-800 text-white text-xs font-bold shadow-xl flex items-center gap-2">
        <lucide-icon [img]="CheckCircle" class="w-4 h-4 text-emerald-400"></lucide-icon>
        {{ toast }}
      </div>
    </div>
  `
})
export class PortfolioLedgerComponent implements OnInit {
  facturas: any[] = [];
  cxp: any[] = [];
  loading = false;
  activeView: 'cxc' | 'cxp' = 'cxc';
  searchTerm = '';
  estadoFilter = 'all';
  saving = false;
  toast: string | null = null;

  showEditFactura = false;
  editFacturaForm: any = {};
  showEditCxp = false;
  editCxpForm: any = {};

  readonly Search = Search;
  readonly RefreshCw = RefreshCw;
  readonly ExternalLink = ExternalLink;
  readonly X = X;
  readonly CheckCircle = CheckCircle;

  constructor(
    private dataService: DataService,
    private authService: AuthService,
    private confirmDialog: ConfirmDialogService
  ) {}

  ngOnInit() {
    this.cargar();
  }

  cargar() {
    this.loading = true;
    this.dataService.getCarteraDespacho({
      idcreador: this.authService.getTenantId(),
      idpersonal: this.authService.getPersonalId()
    }).subscribe({
      next: (resp) => {
        this.loading = false;
        if (resp?.ok && resp.data) {
          this.facturas = resp.data.facturas || [];
          this.cxp = resp.data.cxp || [];
        }
      },
      error: () => { this.loading = false; }
    });
  }

  get totalCxcPendiente(): number {
    return this.facturas.filter(f => f.estado === 'Pendiente' || f.estado === 'Vencida').reduce((s, f) => s + Number(f.total || 0), 0);
  }
  get totalCxcVencido(): number {
    return this.facturas.filter(f => f.estado === 'Vencida').reduce((s, f) => s + Number(f.total || 0), 0);
  }
  get totalCxpPendiente(): number {
    return this.cxp.filter(p => p.estado !== 'Pagada').reduce((s, p) => s + Number(p.saldo || 0), 0);
  }
  get totalCxpVencido(): number {
    return this.cxp.filter(p => p.estado === 'Vencida').reduce((s, p) => s + Number(p.saldo || 0), 0);
  }

  get filteredFacturas(): any[] {
    let list = this.facturas;
    if (this.estadoFilter !== 'all') list = list.filter(f => f.estado === this.estadoFilter);
    if (this.searchTerm.trim()) {
      const q = this.searchTerm.trim().toLowerCase();
      list = list.filter(f =>
        `${f.cliente_nombre || ''} ${f.cliente_apellido || ''}`.toLowerCase().includes(q) ||
        String(f.cliente_final || '').toLowerCase().includes(q) ||
        String(f.concepto || '').toLowerCase().includes(q)
      );
    }
    return list;
  }

  get filteredCxp(): any[] {
    let list = this.cxp;
    if (this.estadoFilter !== 'all') list = list.filter(p => p.estado === this.estadoFilter);
    if (this.searchTerm.trim()) {
      const q = this.searchTerm.trim().toLowerCase();
      list = list.filter(p =>
        `${p.cliente_nombre || ''} ${p.cliente_apellido || ''}`.toLowerCase().includes(q) ||
        String(p.proveedor || '').toLowerCase().includes(q) ||
        String(p.factura || '').toLowerCase().includes(q)
      );
    }
    return list;
  }

  badgeClass(est: string): string {
    if (est === 'Pagada') return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300';
    if (est === 'Vencida') return 'bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-300';
    if (est === 'Anulada') return 'bg-gray-100 text-gray-500 dark:bg-slate-800 dark:text-slate-400';
    return 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300';
  }

  pagarFactura(f: any) {
    this.dataService.marcarFacturaPagada({ id: f.id }).subscribe({
      next: () => { this.cargar(); this.notify('Factura marcada como pagada'); },
      error: () => this.notify('Error al actualizar la factura')
    });
  }
  async eliminarFactura(f: any) {
    const confirmed = await this.confirmDialog.confirm({
      title: 'Eliminar factura (CxC)',
      message: `¿Eliminar la factura de ${f.cliente_final}?`,
      detail: 'Esta acción eliminará el registro de cartera de forma permanente.',
      confirmText: 'Sí, eliminar',
      variant: 'danger'
    });
    if (!confirmed) return;
    this.dataService.eliminarFactura({ id: f.id }).subscribe({
      next: () => { this.cargar(); this.notify('Factura eliminada'); },
      error: () => this.notify('Error al eliminar la factura')
    });
  }
  openEditFactura(f: any) {
    this.editFacturaForm = {
      id: f.id,
      cliente_final: f.cliente_final,
      concepto: f.concepto,
      fecha_emision: (f.fecha_emision || '').slice(0, 10),
      fecha_vencimiento: (f.fecha_vencimiento || '').slice(0, 10),
      subtotal: Number(f.subtotal) || 0,
      iva_porcentaje: Number(f.iva_porcentaje) || 0,
      estado: f.estado,
      fecha_pago: (f.fecha_pago || '').slice(0, 10)
    };
    this.showEditFactura = true;
  }
  saveEditFactura() {
    this.saving = true;
    this.dataService.actualizarFactura(this.editFacturaForm).subscribe({
      next: () => { this.saving = false; this.showEditFactura = false; this.cargar(); this.notify('Factura actualizada'); },
      error: () => { this.saving = false; }
    });
  }

  pagarCxp(p: any) {
    this.dataService.pagarCxp({ id: p.id }).subscribe({
      next: () => { this.cargar(); this.notify('Cuenta por pagar marcada como pagada'); },
      error: () => this.notify('Error al actualizar cuenta por pagar')
    });
  }
  async eliminarCxp(p: any) {
    const confirmed = await this.confirmDialog.confirm({
      title: 'Eliminar cuenta por pagar (CxP)',
      message: `¿Eliminar la cuenta por pagar de ${p.proveedor}?`,
      detail: 'Esta acción eliminará el registro de forma permanente.',
      confirmText: 'Sí, eliminar',
      variant: 'danger'
    });
    if (!confirmed) return;
    this.dataService.eliminarCxp({ id: p.id }).subscribe({
      next: () => { this.cargar(); this.notify('Cuenta por pagar eliminada'); },
      error: () => this.notify('Error al eliminar cuenta por pagar')
    });
  }
  openEditCxp(p: any) {
    this.editCxpForm = {
      id: p.id,
      proveedor: p.proveedor,
      factura: p.factura,
      fecha_emision: (p.fecha_emision || '').slice(0, 10),
      fecha_vencimiento: (p.fecha_vencimiento || '').slice(0, 10),
      monto: Number(p.monto) || 0,
      pagado: Number(p.pagado) || 0,
      estado: p.estado,
      observacion: p.observacion || ''
    };
    this.showEditCxp = true;
  }
  saveEditCxp() {
    this.saving = true;
    this.dataService.actualizarCxp(this.editCxpForm).subscribe({
      next: () => { this.saving = false; this.showEditCxp = false; this.cargar(); this.notify('Cuenta por pagar actualizada'); },
      error: () => { this.saving = false; }
    });
  }

  private notify(msg: string) {
    this.toast = msg;
    setTimeout(() => this.toast = null, 3000);
  }
}
