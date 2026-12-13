import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  LucideAngularModule,
  Users,
  Building2,
  User,
  UserCog,
  TrendingUp,
  TrendingDown,
  FileText,
  Search,
  ArrowRight,
  Clock,
  Wallet
} from 'lucide-angular';
import { DataService } from '../../services/data.service';
import { AuthService } from '../../services/auth.service';

export interface ClientPortfolioSummary {
  id: string;
  nombre: string;
  apellido: string;
  tipo: string;
  correo: string;
  usuario: string;
  ingresos: number;
  egresos: number;
  utilidad: number;
  movCount: number;
  cxcPendiente: number;
  cxpPendiente: number;
  docsPendientes: number;
  etapa: string;
}

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, LucideAngularModule],
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.css']
})
export class HomeComponent implements OnInit {
  loading = true;

  clientsCount = 0;
  naturalCount = 0;
  juridicaCount = 0;
  personalCount = 0;
  totalIngresos = 0;
  totalEgresos = 0;
  utilidadConsolidada = 0;
  totalCxc = 0;
  totalCxp = 0;
  totalDocsPendientes = 0;

  etapasCount = { documentos: 0, registro: 0, revision: 0, cierre: 0, declaracion: 0 };
  clientes: ClientPortfolioSummary[] = [];

  searchTerm = '';
  filterEtapa = 'todas';

  readonly ETAPAS = [
    { key: 'documentos', label: 'Documentos', color: 'bg-slate-400' },
    { key: 'registro', label: 'Registro', color: 'bg-blue-500' },
    { key: 'revision', label: 'Revisión', color: 'bg-amber-500' },
    { key: 'cierre', label: 'Cierre', color: 'bg-purple-500' },
    { key: 'declaracion', label: 'Declaración', color: 'bg-emerald-500' }
  ] as const;

  readonly Users = Users;
  readonly Building2 = Building2;
  readonly User = User;
  readonly UserCog = UserCog;
  readonly TrendingUp = TrendingUp;
  readonly TrendingDown = TrendingDown;
  readonly FileText = FileText;
  readonly Search = Search;
  readonly ArrowRight = ArrowRight;
  readonly Clock = Clock;
  readonly Wallet = Wallet;

  get nombreUsuario(): string {
    return localStorage.getItem('nombre') || 'Usuario';
  }

  get hasRole(): boolean {
    return !!localStorage.getItem('role');
  }

  get margenConsolidado(): number {
    return this.totalIngresos > 0
      ? Math.round((this.utilidadConsolidada / this.totalIngresos) * 1000) / 10
      : 0;
  }

  get filteredClientes(): ClientPortfolioSummary[] {
    const q = this.searchTerm.trim().toLowerCase();
    return this.clientes.filter(c => {
      const matchText = !q || `${c.nombre} ${c.apellido} ${c.correo} ${c.usuario} ${c.tipo}`.toLowerCase().includes(q);
      const matchEtapa = this.filterEtapa === 'todas' || c.etapa === this.filterEtapa;
      return matchText && matchEtapa;
    });
  }

  getEtapaCount(key: string): number {
    return (this.etapasCount as any)[key] || 0;
  }

  getEtapaPct(key: string): number {
    if (this.clientsCount === 0) return 0;
    return Math.round((this.getEtapaCount(key) / this.clientsCount) * 100);
  }

  getEtapaLabel(etapa: string): string {
    return this.ETAPAS.find(e => e.key === etapa)?.label || 'Documentos';
  }

  constructor(private dataService: DataService, private authService: AuthService) {}

  ngOnInit() {
    this.cargarResumen();
  }

  cargarResumen() {
    this.loading = true;
    const idcreador = this.authService.getTenantId();
    const idpersonal = this.authService.getPersonalId();

    this.dataService.getResumenDespacho({ idcreador, idpersonal }).subscribe({
      next: (resp) => {
        if (resp?.ok && resp.data) {
          const d = resp.data;
          this.clientsCount = d.clientsCount || 0;
          this.naturalCount = d.naturalCount || 0;
          this.juridicaCount = d.juridicaCount || 0;
          this.personalCount = d.personalCount || 0;
          this.totalIngresos = d.totalIngresos || 0;
          this.totalEgresos = d.totalEgresos || 0;
          this.utilidadConsolidada = d.utilidadConsolidada || 0;
          this.totalCxc = d.totalCxc || 0;
          this.totalCxp = d.totalCxp || 0;
          this.totalDocsPendientes = d.totalDocsPendientes || 0;
          this.etapasCount = d.etapasCount || this.etapasCount;
          this.clientes = d.clientes || [];
          this.loading = false;
        } else {
          this.fallbackBasicLoad();
        }
      },
      error: () => {
        this.fallbackBasicLoad();
      }
    });
  }

  private fallbackBasicLoad() {
    const id = this.authService.getTenantId();
    const idpersonal = this.authService.getPersonalId();
    this.dataService.getclients({ id, idpersonal }).subscribe({
      next: (resp) => {
        this.loading = false;
        if (resp?.success && Array.isArray(resp.data)) {
          const list = resp.data;
          this.clientsCount = list.length;
          this.naturalCount = list.filter((c: any) => c.tipo === 'natural').length;
          this.juridicaCount = list.filter((c: any) => c.tipo === 'juridica').length;
          this.clientes = list.map((c: any) => ({
            id: String(c.id),
            nombre: c.nombre,
            apellido: c.apellido,
            tipo: c.tipo,
            correo: c.correo,
            usuario: c.usuario,
            ingresos: 0,
            egresos: 0,
            utilidad: 0,
            movCount: 0,
            cxcPendiente: 0,
            cxpPendiente: 0,
            docsPendientes: 0,
            etapa: 'documentos'
          }));
        }
      },
      error: () => {
        this.loading = false;
      }
    });
  }
}
