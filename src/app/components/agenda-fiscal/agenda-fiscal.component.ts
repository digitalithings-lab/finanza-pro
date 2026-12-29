import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  LucideAngularModule,
  CalendarClock,
  Plus,
  Search,
  CheckCircle,
  ExternalLink,
  X,
  Trash2,
  Pencil
} from 'lucide-angular';
import { DataService } from '../../services/data.service';
import { AuthService } from '../../services/auth.service';
import { ConfirmDialogService } from '../../services/confirm-dialog.service';

@Component({
  selector: 'app-agenda-fiscal',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, LucideAngularModule],
  template: `
    <div class="fade-in space-y-6">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 class="text-2xl sm:text-3xl font-bold text-navy-800 dark:text-slate-100">Agenda Fiscal y Vencimientos</h1>
          <p class="text-sm text-gray-500 dark:text-slate-400 mt-1">Vencimientos automáticos de impuestos, cobros y pagos junto con las tareas del despacho.</p>
        </div>
        <button type="button" (click)="openNewTask()"
          class="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-navy-800 dark:bg-darkbtn text-white rounded-xl text-xs font-bold hover:bg-navy-900 shadow-md">
          <lucide-icon [img]="Plus" class="w-4 h-4"></lucide-icon>
          Nueva Tarea / Recordatorio
        </button>
      </div>

      <!-- KPIs -->
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div class="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-red-200/70 dark:border-red-500/30 shadow-sm">
          <p class="text-[10px] font-bold uppercase text-red-600 dark:text-red-400">Vencimientos Pendientes</p>
          <p class="text-2xl font-black text-red-600 dark:text-red-400 mt-1">{{ vencimientos.length }}</p>
        </div>
        <div class="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-amber-200/70 dark:border-amber-500/30 shadow-sm">
          <p class="text-[10px] font-bold uppercase text-amber-600 dark:text-amber-400">Tareas Pendientes</p>
          <p class="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1">{{ tareasPendientes }}</p>
        </div>
        <div class="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-emerald-200/70 dark:border-emerald-500/30 shadow-sm">
          <p class="text-[10px] font-bold uppercase text-emerald-600 dark:text-emerald-400">Tareas Completadas</p>
          <p class="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">{{ tareasCompletadas }}</p>
        </div>
        <div class="bg-navy-800 dark:bg-slate-800 text-white p-4 rounded-2xl shadow-md">
          <p class="text-[10px] font-bold uppercase text-gray-300">Monto en Vencimientos</p>
          <p class="text-2xl font-black mt-1">\${{ totalMontoVencimientos | number:'1.2-2' }}</p>
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <!-- Columna 1: Tareas del Despacho (Editables) -->
        <div class="bg-white dark:bg-slate-900 rounded-2xl border border-gray-100 dark:border-slate-800 shadow-sm overflow-hidden flex flex-col">
          <div class="px-5 py-4 border-b border-gray-100 dark:border-slate-800 flex items-center justify-between gap-2">
            <div>
              <h2 class="font-bold text-navy-800 dark:text-slate-100 text-sm">Tareas y Recordatorios</h2>
              <p class="text-[11px] text-gray-400">Cierres mensuales, declaraciones, seguimiento de clientes</p>
            </div>
            <div class="relative w-44">
              <lucide-icon [img]="Search" class="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2"></lucide-icon>
              <input type="text" [(ngModel)]="taskSearch" placeholder="Buscar..."
                class="w-full pl-8 pr-2 py-1.5 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg text-xs" />
            </div>
          </div>

          <div class="divide-y divide-gray-100 dark:divide-slate-800 overflow-auto max-h-[58vh]">
            <div *ngFor="let t of filteredTareas" class="p-4 flex items-start justify-between gap-3 hover:bg-gray-50/60 dark:hover:bg-slate-800/40 transition-colors">
              <div class="flex items-start gap-3 min-w-0">
                <button type="button" (click)="toggleTarea(t)"
                  [ngClass]="t.estado === 'Completada' ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-gray-300 dark:border-slate-600 text-transparent'"
                  class="mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors">
                  <lucide-icon [img]="CheckCircle" class="w-3.5 h-3.5"></lucide-icon>
                </button>
                <div class="min-w-0">
                  <p class="font-bold text-sm text-navy-800 dark:text-slate-100" [class.line-through]="t.estado === 'Completada'" [class.opacity-50]="t.estado === 'Completada'">
                    {{ t.titulo }}
                  </p>
                  <p *ngIf="t.descripcion" class="text-xs text-gray-500 dark:text-slate-400 mt-0.5">{{ t.descripcion }}</p>
                  <div class="flex flex-wrap items-center gap-1.5 mt-1.5">
                    <span class="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">{{ t.categoria }}</span>
                    <span class="px-2 py-0.5 rounded text-[10px] font-bold"
                      [ngClass]="{
                        'bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-300': t.prioridad === 'Alta',
                        'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300': t.prioridad === 'Media',
                        'bg-gray-100 text-gray-600 dark:bg-slate-800 dark:text-slate-300': t.prioridad === 'Baja'
                      }">{{ t.prioridad }}</span>
                    <span *ngIf="t.fecha_limite" class="text-[11px] font-semibold text-gray-400">Vence: {{ t.fecha_limite | date }}</span>
                    <a *ngIf="t.idcliente" [routerLink]="['/dashboard/clients', t.idcliente]" class="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline">
                      {{ t.cliente_nombre }} {{ t.cliente_apellido }}
                    </a>
                  </div>
                </div>
              </div>
              <div class="flex items-center gap-1 shrink-0">
                <button (click)="openEditTask(t)" title="Editar" class="p-1.5 text-gray-400 hover:text-indigo-600 rounded-lg hover:bg-indigo-50 dark:hover:bg-indigo-500/15">
                  <lucide-icon [img]="Pencil" class="w-4 h-4"></lucide-icon>
                </button>
                <button (click)="eliminarTarea(t)" title="Eliminar" class="p-1.5 text-gray-400 hover:text-red-500 rounded-lg hover:bg-red-50 dark:hover:bg-red-500/15">
                  <lucide-icon [img]="Trash2" class="w-4 h-4"></lucide-icon>
                </button>
              </div>
            </div>
            <div *ngIf="filteredTareas.length === 0" class="p-10 text-center text-xs text-gray-400 italic">
              No hay tareas creadas todavía. Presiona "Nueva Tarea / Recordatorio".
            </div>
          </div>
        </div>

        <!-- Columna 2: Vencimientos Automáticos de Clientes -->
        <div class="bg-white dark:bg-slate-900 rounded-2xl border border-gray-100 dark:border-slate-800 shadow-sm overflow-hidden flex flex-col">
          <div class="px-5 py-4 border-b border-gray-100 dark:border-slate-800 flex items-center justify-between gap-2">
            <div>
              <h2 class="font-bold text-navy-800 dark:text-slate-100 text-sm">Vencimientos Automáticos de Cartera</h2>
              <p class="text-[11px] text-gray-400">Facturas CxC, Proveedores CxP y Declaraciones Fiscales abiertas</p>
            </div>
            <select [(ngModel)]="origenFilter" class="px-2.5 py-1.5 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg text-xs font-semibold">
              <option value="all">Todos</option>
              <option value="Impuesto">Impuestos</option>
              <option value="CxC">CxC</option>
              <option value="CxP">CxP</option>
            </select>
          </div>

          <div class="divide-y divide-gray-100 dark:divide-slate-800 overflow-auto max-h-[58vh]">
            <div *ngFor="let v of filteredVencimientos" class="p-4 flex items-center justify-between gap-3 hover:bg-gray-50/60 dark:hover:bg-slate-800/40">
              <div class="min-w-0">
                <div class="flex items-center gap-2">
                  <span class="px-2 py-0.5 rounded text-[10px] font-bold"
                    [ngClass]="{
                      'bg-purple-50 text-purple-700 dark:bg-purple-500/15 dark:text-purple-300': v.origen === 'Impuesto',
                      'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300': v.origen === 'CxC',
                      'bg-orange-50 text-orange-700 dark:bg-orange-500/15 dark:text-orange-300': v.origen === 'CxP'
                    }">{{ v.origen }}</span>
                  <p class="font-bold text-xs text-navy-800 dark:text-slate-100 truncate">{{ v.titulo }}</p>
                </div>
                <p class="text-[11px] text-gray-400 mt-0.5 truncate">{{ v.detalle }} · {{ v.fecha ? (v.fecha | date) : 'Sin fecha' }}</p>
                <a [routerLink]="['/dashboard/clients', v.idcliente]" class="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1 mt-0.5">
                  {{ v.cliente }} <lucide-icon [img]="ExternalLink" class="w-3 h-3"></lucide-icon>
                </a>
              </div>
              <div class="text-right shrink-0">
                <p class="font-black text-sm text-navy-800 dark:text-slate-100">\${{ v.monto | number:'1.2-2' }}</p>
                <span class="text-[10px] font-bold" [ngClass]="v.estado === 'Vencida' ? 'text-red-500' : 'text-amber-600'">{{ v.estado }}</span>
              </div>
            </div>
            <div *ngIf="filteredVencimientos.length === 0" class="p-10 text-center text-xs text-gray-400 italic">
              ¡Al día! No hay vencimientos pendientes en esta vista.
            </div>
          </div>
        </div>
      </div>

      <!-- Modal Crear / Editar Tarea -->
      <div *ngIf="showTaskModal" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-800/50 dark:bg-black/70 backdrop-blur-sm" (click)="showTaskModal = false">
        <div class="bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 w-full max-w-md rounded-2xl shadow-2xl overflow-hidden" (click)="$event.stopPropagation()">
          <div class="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-slate-800">
            <h3 class="text-base font-bold text-navy-800 dark:text-slate-100">{{ taskForm.id ? 'Editar Tarea' : 'Nueva Tarea / Recordatorio' }}</h3>
            <button (click)="showTaskModal = false" class="p-1.5 text-gray-400"><lucide-icon [img]="X" class="w-4 h-4"></lucide-icon></button>
          </div>
          <div class="p-6 space-y-3">
            <div>
              <label class="text-[10px] font-bold uppercase text-gray-400 block mb-1">Título</label>
              <input type="text" [(ngModel)]="taskForm.titulo" placeholder="Ej. Presentar ITBMS de Agosto" class="w-full px-3 py-2 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl text-xs" />
            </div>
            <div>
              <label class="text-[10px] font-bold uppercase text-gray-400 block mb-1">Descripción (opcional)</label>
              <textarea [(ngModel)]="taskForm.descripcion" rows="2" placeholder="Detalles adicionales..." class="w-full px-3 py-2 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl text-xs"></textarea>
            </div>
            <div>
              <label class="text-[10px] font-bold uppercase text-gray-400 block mb-1">Cliente relacionado (opcional)</label>
              <select [(ngModel)]="taskForm.idcliente" class="w-full px-3 py-2 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl text-xs">
                <option value="">General del Despacho</option>
                <option *ngFor="let c of clientes" [value]="c.id">{{ c.nombre }} {{ c.apellido }}</option>
              </select>
            </div>
            <div class="grid grid-cols-3 gap-2">
              <div>
                <label class="text-[10px] font-bold uppercase text-gray-400 block mb-1">Categoría</label>
                <select [(ngModel)]="taskForm.categoria" class="w-full px-2 py-2 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl text-xs">
                  <option value="Fiscal">Fiscal</option>
                  <option value="Cierre">Cierre</option>
                  <option value="Nómina">Nómina</option>
                  <option value="Cobro">Cobro</option>
                  <option value="General">General</option>
                </select>
              </div>
              <div>
                <label class="text-[10px] font-bold uppercase text-gray-400 block mb-1">Prioridad</label>
                <select [(ngModel)]="taskForm.prioridad" class="w-full px-2 py-2 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl text-xs">
                  <option value="Alta">Alta</option>
                  <option value="Media">Media</option>
                  <option value="Baja">Baja</option>
                </select>
              </div>
              <div>
                <label class="text-[10px] font-bold uppercase text-gray-400 block mb-1">Fecha Límite</label>
                <input type="date" [(ngModel)]="taskForm.fecha_limite" class="w-full px-2 py-2 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl text-xs" />
              </div>
            </div>
            <div *ngIf="taskForm.id">
              <label class="text-[10px] font-bold uppercase text-gray-400 block mb-1">Estado</label>
              <select [(ngModel)]="taskForm.estado" class="w-full px-3 py-2 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl text-xs">
                <option value="Pendiente">Pendiente</option>
                <option value="En Progreso">En Progreso</option>
                <option value="Completada">Completada</option>
              </select>
            </div>
          </div>
          <div class="flex justify-end gap-2 px-6 py-4 bg-gray-50/50 dark:bg-slate-800/40 border-t border-gray-100 dark:border-slate-800">
            <button (click)="showTaskModal = false" class="px-4 py-2 text-xs font-bold text-gray-500">Cancelar</button>
            <button (click)="saveTask()" [disabled]="saving || !taskForm.titulo.trim()" class="px-5 py-2 bg-navy-800 dark:bg-darkbtn text-white rounded-xl text-xs font-bold disabled:opacity-40">
              {{ saving ? 'Guardando...' : (taskForm.id ? 'Guardar Cambios' : 'Crear Tarea') }}
            </button>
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
export class AgendaFiscalComponent implements OnInit {
  tareas: any[] = [];
  vencimientos: any[] = [];
  clientes: any[] = [];
  taskSearch = '';
  origenFilter = 'all';
  showTaskModal = false;
  saving = false;
  toast: string | null = null;

  taskForm = {
    id: '',
    idcliente: '',
    titulo: '',
    descripcion: '',
    categoria: 'Fiscal',
    prioridad: 'Media',
    fecha_limite: new Date().toISOString().split('T')[0],
    estado: 'Pendiente'
  };

  readonly CalendarClock = CalendarClock;
  readonly Plus = Plus;
  readonly Search = Search;
  readonly CheckCircle = CheckCircle;
  readonly ExternalLink = ExternalLink;
  readonly X = X;
  readonly Trash2 = Trash2;
  readonly Pencil = Pencil;

  constructor(
    private dataService: DataService,
    private authService: AuthService,
    private confirmDialog: ConfirmDialogService
  ) {}

  ngOnInit() {
    this.cargar();
    this.dataService.getclients({
      id: this.authService.getTenantId(),
      idpersonal: this.authService.getPersonalId()
    }).subscribe(r => { if (r?.success) this.clientes = r.data || []; });
  }

  cargar() {
    this.dataService.getAgendaDespacho({
      idcreador: this.authService.getTenantId(),
      idpersonal: this.authService.getPersonalId()
    }).subscribe(resp => {
      if (resp?.ok && resp.data) {
        this.tareas = resp.data.tareas || [];
        this.vencimientos = resp.data.vencimientos || [];
      }
    });
  }

  get tareasPendientes(): number {
    return this.tareas.filter(t => t.estado !== 'Completada').length;
  }
  get tareasCompletadas(): number {
    return this.tareas.filter(t => t.estado === 'Completada').length;
  }
  get totalMontoVencimientos(): number {
    return this.vencimientos.reduce((s, v) => s + Number(v.monto || 0), 0);
  }

  get filteredTareas(): any[] {
    if (!this.taskSearch.trim()) return this.tareas;
    const q = this.taskSearch.trim().toLowerCase();
    return this.tareas.filter(t =>
      String(t.titulo || '').toLowerCase().includes(q) ||
      String(t.descripcion || '').toLowerCase().includes(q) ||
      `${t.cliente_nombre || ''} ${t.cliente_apellido || ''}`.toLowerCase().includes(q)
    );
  }

  get filteredVencimientos(): any[] {
    if (this.origenFilter === 'all') return this.vencimientos;
    return this.vencimientos.filter(v => v.origen === this.origenFilter);
  }

  openNewTask() {
    this.taskForm = {
      id: '',
      idcliente: '',
      titulo: '',
      descripcion: '',
      categoria: 'Fiscal',
      prioridad: 'Media',
      fecha_limite: new Date().toISOString().split('T')[0],
      estado: 'Pendiente'
    };
    this.showTaskModal = true;
  }

  openEditTask(t: any) {
    this.taskForm = {
      id: String(t.id),
      idcliente: t.idcliente ? String(t.idcliente) : '',
      titulo: t.titulo || '',
      descripcion: t.descripcion || '',
      categoria: t.categoria || 'Fiscal',
      prioridad: t.prioridad || 'Media',
      fecha_limite: (t.fecha_limite || '').slice(0, 10),
      estado: t.estado || 'Pendiente'
    };
    this.showTaskModal = true;
  }

  saveTask() {
    if (this.saving || !this.taskForm.titulo.trim()) return;
    this.saving = true;
    const req$ = this.taskForm.id
      ? this.dataService.actualizarTarea(this.taskForm)
      : this.dataService.crearTarea({ ...this.taskForm, idcreador: this.authService.getTenantId() });

    req$.subscribe({
      next: (resp) => {
        this.saving = false;
        if (resp?.ok) {
          this.showTaskModal = false;
          this.cargar();
          this.notify(this.taskForm.id ? 'Tarea actualizada' : 'Tarea creada');
        }
      },
      error: () => { this.saving = false; }
    });
  }

  toggleTarea(t: any) {
    const nuevoEstado = t.estado === 'Completada' ? 'Pendiente' : 'Completada';
    this.dataService.actualizarTarea({
      id: t.id,
      idcliente: t.idcliente || null,
      titulo: t.titulo,
      descripcion: t.descripcion,
      categoria: t.categoria,
      prioridad: t.prioridad,
      fecha_limite: (t.fecha_limite || '').slice(0, 10) || null,
      estado: nuevoEstado
    }).subscribe({
      next: () => {
        t.estado = nuevoEstado;
        this.notify(nuevoEstado === 'Completada' ? 'Tarea completada' : 'Tarea reabierta');
      },
      error: () => this.notify('Error al actualizar la tarea')
    });
  }

  async eliminarTarea(t: any) {
    const confirmed = await this.confirmDialog.confirm({
      title: 'Eliminar tarea fiscal',
      message: `¿Eliminar la tarea "${t.titulo}"?`,
      detail: 'Se quitará de la agenda fiscal de forma permanente.',
      confirmText: 'Sí, eliminar',
      variant: 'danger'
    });
    if (!confirmed) return;
    this.dataService.eliminarTarea({ id: t.id }).subscribe({
      next: () => {
        this.tareas = this.tareas.filter(x => String(x.id) !== String(t.id));
        this.notify('Tarea eliminada');
      },
      error: () => this.notify('Error al eliminar la tarea')
    });
  }

  private notify(msg: string) {
    this.toast = msg;
    setTimeout(() => this.toast = null, 3000);
  }
}
