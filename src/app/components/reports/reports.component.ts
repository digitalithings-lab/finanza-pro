import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  LucideAngularModule,
  FileText,
  Download,
  Clock,
  FileSpreadsheet,
  ArrowRight,
  CheckCircle
} from 'lucide-angular';
import { DataService } from '../../services/data.service';
import { AuthService } from '../../services/auth.service';

interface ReportCard {
  key: 'balance' | 'estadoresultados' | 'flujocaja' | 'facturas';
  name: string;
  description: string;
  badge: string;
  needsDateRange: boolean;
}

@Component({
  selector: 'app-reports',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, LucideAngularModule],
  templateUrl: './reports.component.html',
  styleUrls: ['./reports.component.css']
})
export class ReportsComponent implements OnInit {
  clients: any[] = [];
  selectedClientId: string | null = null;
  downloadingKey: string | null = null;

  fechaInicio = new Date(new Date().getFullYear(), 0, 1).toISOString().split('T')[0];
  fechaFin = new Date().toISOString().split('T')[0];

  reportCards: ReportCard[] = [
    {
      key: 'balance',
      name: 'Balance General Ejecutivo',
      description: 'Reporte corporativo con KPIs, Activos/Pasivos/Patrimonio con origen y estado, resumen de resultados, flujo mensual y firmas.',
      badge: 'Corporativo PDF + Excel',
      needsDateRange: false
    },
    {
      key: 'estadoresultados',
      name: 'Estado de Resultados',
      description: 'Desglose de ingresos, costos directos, gastos operativos, utilidad neta y margen % del período seleccionado.',
      badge: 'Por Rango de Fechas',
      needsDateRange: true
    },
    {
      key: 'flujocaja',
      name: 'Flujo de Caja Mensual',
      description: 'Entradas, salidas, saldo mensual y evolución de liquidez acumulada mes a mes en base a fechas reales.',
      badge: 'Mensual',
      needsDateRange: false
    },
    {
      key: 'facturas',
      name: 'Facturación y Cartera (CxC)',
      description: 'Listado completo de facturas emitidas, cobradas, pendientes y vencidas con totales y estados actualizados.',
      badge: 'Cartera CxC',
      needsDateRange: false
    }
  ];

  readonly FileText = FileText;
  readonly Download = Download;
  readonly Clock = Clock;
  readonly FileSpreadsheet = FileSpreadsheet;
  readonly ArrowRight = ArrowRight;
  readonly CheckCircle = CheckCircle;

  notification: string | null = null;
  notificationType: 'success' | 'error' = 'success';

  constructor(private dataService: DataService, private authService: AuthService) {}

  get selectedClient(): any {
    return this.clients.find(c => String(c.id) === String(this.selectedClientId)) || null;
  }

  ngOnInit() {
    const idcreador = this.authService.getTenantId();
    const idpersonal = this.authService.getPersonalId();

    this.dataService.getResumenDespacho({ idcreador, idpersonal }).subscribe({
      next: (resp) => {
        if (resp?.ok && Array.isArray(resp.data?.clientes)) {
          this.clients = resp.data.clientes;
          if (this.clients.length > 0) this.selectedClientId = this.clients[0].id;
        } else {
          this.fallbackLoadClients();
        }
      },
      error: () => this.fallbackLoadClients()
    });
  }

  private fallbackLoadClients() {
    this.dataService.getclients({
      id: this.authService.getTenantId(),
      idpersonal: this.authService.getPersonalId()
    }).subscribe({
      next: (resp) => {
        if (resp.success === true) {
          this.clients = resp.data || [];
          if (this.clients.length > 0) this.selectedClientId = this.clients[0].id;
        }
      },
      error: () => { this.clients = []; }
    });
  }

  applyDatePreset(preset: 'mes' | 'mes_anterior' | 'trimestre' | 'anio') {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth();
    const fmt = (d: Date) => d.toISOString().split('T')[0];

    if (preset === 'mes') {
      this.fechaInicio = fmt(new Date(y, m, 1));
      this.fechaFin = fmt(now);
    } else if (preset === 'mes_anterior') {
      this.fechaInicio = fmt(new Date(y, m - 1, 1));
      this.fechaFin = fmt(new Date(y, m, 0));
    } else if (preset === 'trimestre') {
      this.fechaInicio = fmt(new Date(y, m - 2, 1));
      this.fechaFin = fmt(now);
    } else {
      this.fechaInicio = fmt(new Date(y, 0, 1));
      this.fechaFin = fmt(now);
    }
  }

  private baseData() {
    return {
      idcliente: this.selectedClientId,
      idcreador: this.authService.getTenantId(),
      fecha_inicio: this.fechaInicio,
      fecha_fin: this.fechaFin
    };
  }

  private safeClientSlug(): string {
    const name = this.selectedClient?.nombre || 'cliente';
    return String(name).replace(/[^a-zA-Z0-9_-]/g, '_');
  }

  private descargarBlob(obs: any, filename: string, key: string) {
    if (!this.selectedClientId) {
      this.showNotification('Selecciona un cliente primero.', 'error');
      return;
    }
    this.downloadingKey = key;
    obs.subscribe({
      next: (blob: Blob) => {
        this.downloadingKey = null;
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
        this.showNotification(`Archivo "${filename}" descargado correctamente.`, 'success');
      },
      error: () => {
        this.downloadingKey = null;
        this.showNotification('Error al generar el archivo. Verifica conexión con el servidor.', 'error');
      }
    });
  }

  exportPDF(card: ReportCard) {
    const data = this.baseData();
    const slug = this.safeClientSlug();
    const key = `${card.key}-pdf`;
    switch (card.key) {
      case 'estadoresultados':
        this.descargarBlob(this.dataService.exportEstadoResultadosPDF(data), `estado_resultados_${slug}.pdf`, key);
        break;
      case 'balance':
        this.descargarBlob(this.dataService.exportBalancePDF(data), `balance_general_${slug}.pdf`, key);
        break;
      case 'flujocaja':
        this.descargarBlob(this.dataService.exportFlujoCajaPDF(data), `flujo_caja_${slug}.pdf`, key);
        break;
      case 'facturas':
        this.descargarBlob(this.dataService.exportFacturasPDF(data), `facturas_${slug}.pdf`, key);
        break;
    }
  }

  exportExcel(card: ReportCard) {
    const data = this.baseData();
    const slug = this.safeClientSlug();
    const key = `${card.key}-xlsx`;
    switch (card.key) {
      case 'estadoresultados':
        this.descargarBlob(this.dataService.exportEstadoResultadosExcel(data), `estado_resultados_${slug}.xlsx`, key);
        break;
      case 'balance':
        this.descargarBlob(this.dataService.exportBalanceExcel(data), `balance_general_${slug}.xlsx`, key);
        break;
      case 'flujocaja':
        this.descargarBlob(this.dataService.exportFlujoCajaExcel(data), `flujo_caja_${slug}.xlsx`, key);
        break;
      case 'facturas':
        this.descargarBlob(this.dataService.exportFacturasExcel(data), `facturas_${slug}.xlsx`, key);
        break;
    }
  }

  private showNotification(message: string, type: 'success' | 'error' = 'success') {
    this.notification = message;
    this.notificationType = type;
    setTimeout(() => (this.notification = null), 3500);
  }
}
