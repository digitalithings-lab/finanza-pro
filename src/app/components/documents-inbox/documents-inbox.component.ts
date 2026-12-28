import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  LucideAngularModule,
  Inbox,
  Search,
  Download,
  Pencil,
  Trash2,
  ExternalLink,
  RefreshCw,
  FileText,
  X,
  CheckCircle
} from 'lucide-angular';
import { DataService } from '../../services/data.service';
import { AuthService } from '../../services/auth.service';
import { ConfirmDialogService } from '../../services/confirm-dialog.service';

@Component({
  selector: 'app-documents-inbox',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, LucideAngularModule],
  template: `
    <div class="fade-in space-y-6">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 class="text-2xl sm:text-3xl font-bold text-navy-800 dark:text-slate-100">Bandeja de Documentos</h1>
          <p class="text-sm text-gray-500 dark:text-slate-400 mt-1">Todos los comprobantes y archivos recibidos de tus clientes en un solo lugar.</p>
        </div>
        <button type="button" (click)="cargar()" [disabled]="loading"
          class="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl text-xs font-bold text-navy-800 dark:text-slate-100 hover:bg-gray-50 dark:hover:bg-slate-800 transition-all">
          <lucide-icon [img]="RefreshCw" class="w-4 h-4" [class.animate-spin]="loading"></lucide-icon>
          Actualizar
        </button>
      </div>

      <!-- KPIs -->
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div class="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-gray-100 dark:border-slate-800 shadow-sm">
          <p class="text-[10px] font-bold uppercase text-gray-400">Total Recibidos</p>
          <p class="text-2xl font-black text-navy-800 dark:text-slate-100 mt-1">{{ docs.length }}</p>
        </div>
        <div class="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-amber-200/70 dark:border-amber-500/30 shadow-sm">
          <p class="text-[10px] font-bold uppercase text-amber-600 dark:text-amber-400">Pendientes</p>
          <p class="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1">{{ countByStatus(1) }}</p>
        </div>
        <div class="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-blue-200/70 dark:border-blue-500/30 shadow-sm">
          <p class="text-[10px] font-bold uppercase text-blue-600 dark:text-blue-400">En Revisión / Analizados</p>
          <p class="text-2xl font-black text-blue-600 dark:text-blue-400 mt-1">{{ countByStatus(2) }}</p>
        </div>
        <div class="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-emerald-200/70 dark:border-emerald-500/30 shadow-sm">
          <p class="text-[10px] font-bold uppercase text-emerald-600 dark:text-emerald-400">Procesados</p>
          <p class="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">{{ countByStatus(3) }}</p>
        </div>
      </div>

      <!-- Filtros y Tabla -->
      <div class="bg-white dark:bg-slate-900 rounded-2xl border border-gray-100 dark:border-slate-800 shadow-sm overflow-hidden">
        <div class="p-4 border-b border-gray-100 dark:border-slate-800 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div class="relative flex-1 sm:max-w-md">
            <lucide-icon [img]="Search" class="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2"></lucide-icon>
            <input type="text" [(ngModel)]="searchTerm" placeholder="Buscar archivo o cliente..."
              class="w-full pl-9 pr-3 py-2 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl text-xs text-navy-800 dark:text-slate-100" />
          </div>
          <div class="flex items-center gap-2">
            <select [(ngModel)]="statusFilter"
              class="px-3 py-2 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-navy-800 dark:text-slate-100">
              <option value="all">Todos los estados</option>
              <option value="1">Pendientes</option>
              <option value="2">En revisión / Analizados</option>
              <option value="3">Procesados</option>
            </select>
          </div>
        </div>

        <!-- Mobile Cards -->
        <div class="sm:hidden divide-y divide-gray-100 dark:divide-slate-800">
          <div *ngFor="let d of filteredDocs" class="p-4 space-y-2.5">
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                <p class="font-bold text-sm text-navy-800 dark:text-slate-100 truncate">{{ d.nombre }}</p>
                <a [routerLink]="['/dashboard/clients', d.idcliente]" class="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline">
                  {{ d.cliente_nombre }} {{ d.cliente_apellido }}
                </a>
                <p class="text-[11px] text-gray-400 mt-0.5">{{ d.fecha_creacion | date:'mediumDate' }}</p>
              </div>
              <span class="px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0" [ngClass]="statusClass(d.status)">
                {{ statusLabel(d.status) }}
              </span>
            </div>
            <div class="flex items-center justify-end gap-2 pt-1">
              <button (click)="descargar(d)" class="px-2.5 py-1.5 rounded-lg bg-gray-100 dark:bg-slate-800 text-xs font-bold text-navy-800 dark:text-slate-200">Descargar</button>
              <button (click)="openEdit(d)" class="px-2.5 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-500/15 text-xs font-bold text-indigo-600 dark:text-indigo-400">Editar</button>
              <button (click)="eliminar(d)" class="p-1.5 rounded-lg bg-red-50 dark:bg-red-500/15 text-red-600 dark:text-red-400">
                <lucide-icon [img]="Trash2" class="w-4 h-4"></lucide-icon>
              </button>
            </div>
          </div>
          <div *ngIf="!loading && filteredDocs.length === 0" class="px-6 py-12 text-center text-xs text-gray-400 italic">
            No hay documentos que coincidan con el filtro.
          </div>
        </div>

        <!-- Desktop Table -->
        <div class="hidden sm:block overflow-auto max-h-[60vh]">
          <table class="w-full text-left text-sm">
            <thead class="sticky top-0 z-10 bg-gray-50 dark:bg-slate-800 text-gray-400 dark:text-slate-400 text-[10px] uppercase font-bold border-b border-gray-100 dark:border-slate-800">
              <tr>
                <th class="px-5 py-3">Archivo</th>
                <th class="px-5 py-3">Cliente</th>
                <th class="px-5 py-3">Fecha</th>
                <th class="px-5 py-3">Estado</th>
                <th class="px-5 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-gray-50 dark:divide-slate-800">
              <tr *ngFor="let d of filteredDocs" class="hover:bg-gray-50/70 dark:hover:bg-slate-800/40 transition-colors">
                <td class="px-5 py-3.5 font-semibold text-navy-800 dark:text-slate-100">
                  <div class="flex items-center gap-2.5">
                    <lucide-icon [img]="FileText" class="w-4 h-4 text-gray-400 shrink-0"></lucide-icon>
                    <span class="truncate max-w-xs">{{ d.nombre }}</span>
                  </div>
                </td>
                <td class="px-5 py-3.5">
                  <a [routerLink]="['/dashboard/clients', d.idcliente]" class="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1">
                    {{ d.cliente_nombre }} {{ d.cliente_apellido }}
                    <lucide-icon [img]="ExternalLink" class="w-3 h-3"></lucide-icon>
                  </a>
                </td>
                <td class="px-5 py-3.5 text-xs text-gray-400">{{ d.fecha_creacion | date:'mediumDate' }}</td>
                <td class="px-5 py-3.5">
                  <span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold" [ngClass]="statusClass(d.status)">
                    {{ statusLabel(d.status) }}
                  </span>
                </td>
                <td class="px-5 py-3.5 text-right whitespace-nowrap">
                  <div class="inline-flex items-center gap-1">
                    <button (click)="descargar(d)" title="Descargar" class="p-1.5 text-gray-400 hover:text-navy-800 dark:hover:text-white rounded-lg hover:bg-gray-100 dark:hover:bg-slate-800">
                      <lucide-icon [img]="Download" class="w-4 h-4"></lucide-icon>
                    </button>
                    <button (click)="openEdit(d)" title="Editar" class="px-2.5 py-1 text-xs font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-500/15 rounded-lg hover:opacity-80">
                      Editar
                    </button>
                    <button (click)="eliminar(d)" title="Eliminar" class="p-1.5 text-gray-400 hover:text-red-500 rounded-lg hover:bg-red-50 dark:hover:bg-red-500/15">
                      <lucide-icon [img]="Trash2" class="w-4 h-4"></lucide-icon>
                    </button>
                  </div>
                </td>
              </tr>
              <tr *ngIf="!loading && filteredDocs.length === 0">
                <td colspan="5" class="px-6 py-12 text-center text-sm text-gray-400 italic">No hay documentos que coincidan con el filtro.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Modal Editar Documento -->
      <div *ngIf="showEditModal" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-800/50 dark:bg-black/70 backdrop-blur-sm" (click)="showEditModal = false">
        <div class="bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 w-full max-w-md rounded-2xl shadow-2xl overflow-hidden" (click)="$event.stopPropagation()">
          <div class="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-slate-800">
            <h3 class="text-base font-bold text-navy-800 dark:text-slate-100">Editar Documento</h3>
            <button (click)="showEditModal = false" class="p-1.5 text-gray-400 hover:text-navy-800"><lucide-icon [img]="X" class="w-4 h-4"></lucide-icon></button>
          </div>
          <div class="p-6 space-y-3">
            <div>
              <label class="text-[10px] font-bold uppercase text-gray-400 block mb-1">Nombre</label>
              <input type="text" [(ngModel)]="editForm.nombre" class="w-full px-3 py-2 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl text-xs text-navy-800 dark:text-slate-100" />
            </div>
            <div>
              <label class="text-[10px] font-bold uppercase text-gray-400 block mb-1">Estado</label>
              <select [(ngModel)]="editForm.status" class="w-full px-3 py-2 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl text-xs text-navy-800 dark:text-slate-100">
                <option [ngValue]="1">Pendiente</option>
                <option [ngValue]="2">En revisión / Analizado</option>
                <option [ngValue]="3">Procesado / Contabilizado</option>
              </select>
            </div>
          </div>
          <div class="flex justify-end gap-2 px-6 py-4 bg-gray-50/50 dark:bg-slate-800/40 border-t border-gray-100 dark:border-slate-800">
            <button (click)="showEditModal = false" class="px-4 py-2 text-xs font-bold text-gray-500">Cancelar</button>
            <button (click)="saveEdit()" [disabled]="saving" class="px-5 py-2 bg-navy-800 dark:bg-darkbtn text-white rounded-xl text-xs font-bold">{{ saving ? 'Guardando...' : 'Guardar Cambios' }}</button>
          </div>
        </div>
      </div>

      <!-- Toast -->
      <div *ngIf="toast" class="fixed bottom-20 md:bottom-8 right-4 md:right-8 z-50 px-4 py-3 rounded-2xl bg-navy-800 text-white text-xs font-bold shadow-xl flex items-center gap-2">
        <lucide-icon [img]="CheckCircle" class="w-4 h-4 text-emerald-400"></lucide-icon>
        {{ toast }}
      </div>
    </div>
  `
})
export class DocumentsInboxComponent implements OnInit {
  docs: any[] = [];
  loading = false;
  searchTerm = '';
  statusFilter = 'all';
  showEditModal = false;
  saving = false;
  editForm = { id: '', idcliente: '', nombre: '', status: 1 };
  toast: string | null = null;

  readonly Inbox = Inbox;
  readonly Search = Search;
  readonly Download = Download;
  readonly Pencil = Pencil;
  readonly Trash2 = Trash2;
  readonly ExternalLink = ExternalLink;
  readonly RefreshCw = RefreshCw;
  readonly FileText = FileText;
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
    this.dataService.getDocumentosDespacho({
      idcreador: this.authService.getTenantId(),
      idpersonal: this.authService.getPersonalId()
    }).subscribe({
      next: (resp) => {
        this.loading = false;
        this.docs = resp?.ok ? (resp.data || []) : [];
      },
      error: () => {
        this.loading = false;
        this.docs = [];
      }
    });
  }

  get filteredDocs(): any[] {
    let list = this.docs;
    if (this.statusFilter !== 'all') {
      list = list.filter(d => String(d.status) === this.statusFilter);
    }
    if (this.searchTerm.trim()) {
      const q = this.searchTerm.trim().toLowerCase();
      list = list.filter(d =>
        String(d.nombre || '').toLowerCase().includes(q) ||
        `${d.cliente_nombre || ''} ${d.cliente_apellido || ''}`.toLowerCase().includes(q)
      );
    }
    return list;
  }

  countByStatus(st: number): number {
    return this.docs.filter(d => Number(d.status) === st).length;
  }

  statusLabel(st: any): string {
    const n = Number(st);
    if (n === 3) return 'Procesado';
    if (n === 2) return 'Analizado';
    return 'Pendiente';
  }

  statusClass(st: any): string {
    const n = Number(st);
    if (n === 3) return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300';
    if (n === 2) return 'bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300';
    return 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300';
  }

  descargar(doc: any) {
    this.dataService.descargararchivo({ ruta: doc.ruta }).subscribe({
      next: (blob: Blob) => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = doc.nombre || 'documento';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
      }
    });
  }

  openEdit(doc: any) {
    this.editForm = {
      id: String(doc.id),
      idcliente: String(doc.idcliente),
      nombre: doc.nombre || '',
      status: Number(doc.status) || 1
    };
    this.showEditModal = true;
  }

  saveEdit() {
    if (this.saving || !this.editForm.nombre.trim()) return;
    this.saving = true;
    this.dataService.actualizarDocumento(this.editForm).subscribe({
      next: (resp) => {
        this.saving = false;
        if (resp?.ok) {
          this.showEditModal = false;
          this.cargar();
          this.notify('Documento actualizado');
        }
      },
      error: () => { this.saving = false; }
    });
  }

  async eliminar(doc: any) {
    const confirmed = await this.confirmDialog.confirm({
      title: 'Eliminar documento',
      message: `¿Eliminar "${doc.nombre}"?`,
      detail: 'El documento se eliminará de forma permanente de la bandeja.',
      confirmText: 'Sí, eliminar',
      variant: 'danger'
    });
    if (!confirmed) return;
    this.dataService.eliminarDocumento({ id: doc.id, idcliente: doc.idcliente }).subscribe({
      next: (resp) => {
        if (resp?.ok) {
          this.docs = this.docs.filter(d => String(d.id) !== String(doc.id));
          this.notify('Documento eliminado');
        }
      }
    });
  }

  private notify(msg: string) {
    this.toast = msg;
    setTimeout(() => this.toast = null, 3000);
  }
}
