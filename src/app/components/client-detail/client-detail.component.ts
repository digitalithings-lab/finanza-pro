import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import {
  LucideAngularModule,
  ArrowLeft,
  Upload,
  File,
  Calculator,
  ChartBar,
  Plus,
  Download,
  Trash2,
  CircleCheck,
  Clock,
  Tag,
  FolderOpen,
  Receipt,
  Users,
  Percent,
  TrendingUp,
  X,
  FileSpreadsheet,
  Sparkles,
  RefreshCw,
  Search,
  Pencil,
  Check,
  BookOpen
} from 'lucide-angular';
import { PeachtreeModalComponent } from '../peachtree-modal/peachtree-modal.component';
import { DataService, Client, Document, Transaction, Category, Invoice, Employee, PayrollPayment, TaxConfig, ProcesoContable, EtapaProceso, Payable, FixedAsset, TaxDeclaration } from '../../services/data.service';
import { AuthService } from '../../services/auth.service';
import {
  AiReceiptService,
  ReceiptClassificationResult,
  DocumentAnalysisItem,
  AccountType,
  SmartDocumentPlan,
  SmartSectionKey
} from '../../services/ai-receipt.service';
import {
  ExcelAiService,
  ExcelAnalysisResult,
  ExcelCategoryProposal,
  ExcelEmployeeProposal,
  ExcelFixedAssetProposal,
  ExcelInvoiceProposal,
  ExcelModuleType,
  ExcelMovementProposal,
  ExcelPayableProposal,
  ParsedExcelWorkbook,
  PayrollMasterEmployee,
  PayrollParseResult
} from '../../services/excel-ai.service';
import { firstValueFrom } from 'rxjs';
import * as XLSX from 'xlsx';
import { ConfirmDialogService } from '../../services/confirm-dialog.service';

@Component({
  selector: 'app-client-detail',
  standalone: true,
  imports: [CommonModule, FormsModule, LucideAngularModule, RouterLink, PeachtreeModalComponent],
  templateUrl: './client-detail.component.html',
  styleUrls: ['./client-detail.component.css']
})
export class ClientDetailComponent implements OnInit, OnDestroy {
  client: Client | undefined;
  documents: Document[] = [];
  transactions: Transaction[] = [];
  activeTab = 'overview'; // overview, docs, accounting, reports, categories, invoices, payables, assets, payroll, taxes, cashflow, audit
  today = new Date();
  public ids:any
  public datos:any
  // Accounting form
  newDate = new Date().toISOString().split('T')[0];
  newDescription = '';
  newAmount = 0;
  newCategorySelected: any = null;

  // Categories
  categories: Category[] = [];
  newCategoryName = '';
  newCategoryCodigo = '';
  newCategoryTipo: 'Ingreso' | 'Gasto' | 'Activo' | 'Pasivo' | 'Patrimonio' | 'Costo' | 'Grupo' = 'Ingreso';
  showCategoryForm = false;
  importingCatalogo = false;
  notification: string | null = null;
  notificationType: 'success' | 'error' = 'success';

  readonly ArrowLeft = ArrowLeft;
  readonly Upload = Upload;
  readonly File = File;
  readonly Calculator = Calculator;
  readonly BarChart = ChartBar;
  readonly Plus = Plus;
  readonly Download = Download;
  readonly Trash2 = Trash2;
  readonly CheckCircle = CircleCheck;
  readonly Clock = Clock;
  readonly Tag = Tag;
  readonly FolderOpen = FolderOpen;
  readonly Receipt = Receipt;
  readonly Users = Users;
  readonly Percent = Percent;
  readonly TrendingUp = TrendingUp;
  readonly X = X;
  readonly FileSpreadsheet = FileSpreadsheet;
  readonly Search = Search;
  readonly Pencil = Pencil;
  readonly Check = Check;
  readonly BookOpen = BookOpen;

  // Peachtree / Sage 50 integration modal
  showPeachtreeModal = false;
  peachtreeInitialTab: 'export' | 'import' = 'import';

  openPeachtreeModal(tab: 'export' | 'import' = 'import') {
    this.peachtreeInitialTab = tab;
    this.showPeachtreeModal = true;
  }

  onPeachtreeImported(res: {
    categoriesCreated: number;
    movementsImported: number;
    invoicesImported?: number;
    payablesImported?: number;
    employeesCreated?: number;
    payrollImported?: number;
    assetsImported?: number;
    taxesImported?: number;
    documentsArchived?: number;
  }) {
    const parts: string[] = [];
    if (res.categoriesCreated) parts.push(`${res.categoriesCreated} cuentas`);
    if (res.movementsImported) parts.push(`${res.movementsImported} asientos`);
    if (res.invoicesImported) parts.push(`${res.invoicesImported} CxC`);
    if (res.payablesImported) parts.push(`${res.payablesImported} CxP`);
    if (res.employeesCreated) parts.push(`${res.employeesCreated} empleados`);
    if (res.payrollImported) parts.push(`${res.payrollImported} pagos nómina`);
    if (res.assetsImported) parts.push(`${res.assetsImported} activos fijos`);
    if (res.taxesImported) parts.push(`${res.taxesImported} impuestos`);
    if (res.documentsArchived) parts.push(`${res.documentsArchived} archivo(s) en Documentos`);

    this.showNotification(
      parts.length > 0
        ? `Peachtree / Sage 50 importado: ${parts.join(', ')}.`
        : 'Importación Peachtree completada.',
      'success'
    );
    this.documentos();
    this.getCategoriesByTipo();
    this.getmovimientos();
    this.getFacturas();
    this.getCxp();
    this.getActivosFijos();
    this.getDeclaracionesImpuestos();
    this.getEmpleados();
    this.getPagosNomina();
    if (this.activeTab === 'reports' || this.activeTab === 'overview') {
      this.onReportsTab();
    }
  }

  onPeachtreeNotify(ev: { message: string; type: 'success' | 'error' }) {
    this.showNotification(ev.message, ev.type);
  }

  // Table search filters
  txSearch = '';
  catSearch = '';
  invoiceSearch = '';
  employeeSearch = '';
  payrollSearch = '';
  cashflowSearch = '';
  payableSearch = '';
  assetSearch = '';
  taxDeclSearch = '';
  pnlSearch = '';
  auditSearch = '';
  pendingSearch = '';
  overviewMonthSearch = '';
  excelSearchTerm = '';

  // Cuentas por Pagar (CxP)
  payables: Payable[] = [];
  newPayable = {
    proveedor: '',
    factura: '',
    fecha_emision: new Date().toISOString().split('T')[0],
    fecha_vencimiento: '',
    monto: 0,
    pagado: 0,
    observacion: ''
  };

  // Activos Fijos
  fixedAssets: FixedAsset[] = [];
  newAsset = {
    codigo: '',
    descripcion: '',
    fecha_adquisicion: new Date().toISOString().split('T')[0],
    costo: 0,
    valor_residual: 0,
    vida_util: 5,
    meses_transcurridos: 0
  };

  // Declaraciones de Impuestos
  taxDeclarations: TaxDeclaration[] = [];
  newTaxDeclaration = {
    fecha: new Date().toISOString().split('T')[0],
    tipo_impuesto: 'ITBMS',
    periodo_declarado: '',
    base_imponible: 0,
    monto_declarado: 0,
    monto_pagado: 0,
    referencia: '',
    banco: '',
    observacion: ''
  };
  readonly Sparkles = Sparkles;
  readonly RefreshCw = RefreshCw;
  private lastDocsFetchAt = 0;
  private readonly docsRefreshCooldownMs = 60000;
  private readonly onWindowVisible = () => {
    if (document.visibilityState === 'visible' && this.activeTab === 'docs') {
      const now = Date.now();
      if (now - this.lastDocsFetchAt >= this.docsRefreshCooldownMs) {
        this.documentos();
      }
    }
  };

  // AI Receipt Scanner
  isAnalyzingReceipt = false;
  receiptPreviewUrl: string | null = null;
  aiReceiptResult: ReceiptClassificationResult | null = null;
  aiReceiptError: string | null = null;

  // AI Batch Document Analyzer (Tab Documentos)
  isAnalyzingAllDocs = false;
  isApplyingAllDocs = false;
  docAnalysisProgress = { current: 0, total: 0 };
  docAnalysisResults: DocumentAnalysisItem[] = [];

  // Excel AI Importer
  showExcelModal = false;
  isAnalyzingExcel = false;
  isApplyingExcel = false;
  isDraggingExcel = false;
  excelWorkbooks: ParsedExcelWorkbook[] = [];
  excelAnalysis: ExcelAnalysisResult | null = null;
  excelActiveModuleTab: 'movimientos' | 'categorias' | 'cxc' | 'cxp' | 'activos' | 'planilla' | 'impuestos' = 'movimientos';
  excelApplyProgress = '';
  readonly excelAccountTypes: AccountType[] = ['Ingreso', 'Gasto', 'Costo', 'Activo', 'Pasivo', 'Patrimonio'];

  isGeneratingReport = false;
newCategory: any;
  readonly Math = Math;

  // Facturación / Cuentas por Cobrar
  invoices: Invoice[] = [];
  showAgingView = false;
  newInvoice = {
    cliente_final: '',
    concepto: '',
    fecha_emision: new Date().toISOString().split('T')[0],
    fecha_vencimiento: '',
    subtotal: 0,
    iva_porcentaje: 0
  };

  // Nómina
  employees: Employee[] = [];
  payrollPayments: PayrollPayment[] = [];
  payrollSubView: 'empleados' | 'pagos' = 'pagos';
  payrollPeriodFilter = 'ALL';
  payrollDateFrom = '';
  payrollDateTo = '';
  payrollImportResult: PayrollParseResult | null = null;
  payrollImportFile: File | null = null;
  payrollImportPeriodFilter = 'ALL';
  payrollImportReflectAccounting = false;
  payrollImportIncludeServProf = true;
  payrollImportArchiveDoc = true;
  payrollImportParsing = false;
  payrollImportSaving = false;
  payrollImportProgress = '';
  payrollImportView: 'pagos' | 'empleados' = 'pagos';
  newEmployee = {
    nombre: '',
    apellido: '',
    cargo: '',
    salario_base: 0,
    fecha_ingreso: new Date().toISOString().split('T')[0]
  };
  newPayrollPayment = {
    idempleado: null as any,
    periodo_inicio: '',
    periodo_fin: '',
    salario_bruto: 0,
    deducciones: 0,
    servicios_profesionales: 0,
    fecha_pago: new Date().toISOString().split('T')[0],
    reflejarEnContabilidad: true
  };

  // Impuestos
  taxConfig: TaxConfig | null = null;
  taxConfigForm = { iva_porcentaje: 0, retencion_porcentaje: 0 };
  taxPeriod = {
    fecha_inicio: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0],
    fecha_fin: new Date().toISOString().split('T')[0]
  };
  taxResult: any = null;

  // Flujo de caja
  cashFlowLoaded = false;

  // Proceso Contable
  readonly PROCESO_ETAPAS: { key: EtapaProceso; label: string; descripcion: string }[] = [
    { key: 'documentos',   label: 'Documentos',  descripcion: 'Recepción de documentos del cliente' },
    { key: 'registro',     label: 'Registro',    descripcion: 'Registro de movimientos contables' },
    { key: 'revision',     label: 'Revisión',    descripcion: 'Revisión de la contabilidad del período' },
    { key: 'cierre',       label: 'Cierre',      descripcion: 'Cierre del período contable' },
    { key: 'declaracion',  label: 'Declaración', descripcion: 'Presentación de la declaración' },
  ];
  procesoContable: ProcesoContable | null = null;
  procesoEtapaActual: EtapaProceso = 'documentos';
  isEvaluatingProcess = false;
  editingProcesoNota = false;
  procesoNotaDraft = '';
  savingProcesoNota = false;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private dataService: DataService,
    private authService: AuthService,
    private aiReceiptService: AiReceiptService,
    private excelAiService: ExcelAiService,
    private confirmDialog: ConfirmDialogService
  ) {}

  get tenantId(): string | null {
    return this.authService.getTenantId();
  }

  get personalId(): string | null {
    return this.authService.getPersonalId();
  }

  ngOnInit() {
    this.ids = this.route.snapshot.paramMap.get('id');
    this.obtenercliente();
    this.documentos();
    this.getCategoriesByTipo();
    this.getmovimientos();
    this.getFacturas();
    this.getCxp();
    this.getActivosFijos();
    this.getEmpleados();
    this.getPagosNomina();
    this.getConfigImpuestos();
    this.getDeclaracionesImpuestos();
    this.getProcesoContable();
    this.evaluarProcesoConIa(true);
    this.dataService.getCategoriesByClient(this.ids).subscribe(cats => {
      this.categories = cats;
    });
    document.addEventListener('visibilitychange', this.onWindowVisible);
  }

  ngOnDestroy() {
    document.removeEventListener('visibilitychange', this.onWindowVisible);
  }

  getProcesoContable() {
    this.dataService.getProcesoContable({ idcliente: this.ids, idcreador: this.tenantId }).subscribe(resp => {
      if (resp.ok === true) {
        this.procesoContable = resp.data;
        this.procesoEtapaActual = resp.data ? resp.data.etapa : 'documentos';
      }
    });
  }

  actualizarEtapaProceso(etapa: EtapaProceso) {
    if (etapa === this.procesoEtapaActual) return;
    const data = {
      idcliente: this.ids,
      idcreador: this.tenantId,
      etapa,
      nota: this.procesoContable?.nota || null
    };
    this.dataService.guardarProcesoContable(data).subscribe(resp => {
      if (resp.ok === true) {
        this.procesoEtapaActual = etapa;
        this.getProcesoContable();
      }
    });
  }

  startEditProcesoNota() {
    this.procesoNotaDraft = this.procesoContable?.nota || '';
    this.editingProcesoNota = true;
  }

  cancelEditProcesoNota() {
    this.editingProcesoNota = false;
  }

  saveProcesoNota() {
    if (this.savingProcesoNota) return;
    this.savingProcesoNota = true;
    this.dataService.guardarProcesoContable({
      idcliente: this.ids,
      idcreador: this.tenantId,
      etapa: this.procesoEtapaActual,
      nota: this.procesoNotaDraft.trim() || null
    }).subscribe({
      next: (resp) => {
        this.savingProcesoNota = false;
        if (resp?.ok) {
          this.editingProcesoNota = false;
          this.getProcesoContable();
          this.showNotification('Nota del proceso actualizada', 'success');
        } else {
          this.showNotification('No se pudo guardar la nota', 'error');
        }
      },
      error: () => {
        this.savingProcesoNota = false;
        this.showNotification('Error al guardar la nota', 'error');
      }
    });
  }

  get procesoEtapaIndex(): number {
    return this.PROCESO_ETAPAS.findIndex(e => e.key === this.procesoEtapaActual);
  }

  evaluarProcesoConIa(silent = false) {
    if (!this.ids) return;
    this.isEvaluatingProcess = true;
    this.aiReceiptService.evaluateProcess(this.ids, this.tenantId).subscribe({
      next: (resp) => {
        this.isEvaluatingProcess = false;
        if (resp?.ok && resp?.data) {
          this.procesoContable = resp.data;
          this.procesoEtapaActual = resp.data.etapa || 'documentos';
          if (!silent) {
            this.showNotification(
              `Proceso actualizado por IA a "${resp.data.etapa}"`,
              'success'
            );
          }
        }
      },
      error: (err) => {
        this.isEvaluatingProcess = false;
        if (!silent) {
          this.showNotification(
            err?.error?.error || 'No se pudo evaluar el proceso contable con IA.',
            'error'
          );
        }
      }
    });
  }

  obtenercliente() {
    const data = {
      id: this.ids,
      idcreador: this.tenantId,
      idpersonal: this.personalId
    };

    this.dataService.getclientbyid(data).subscribe({
      next: (resp) => {
        if (resp.success === true && resp.data?.length > 0) {
          this.datos = resp.data[0];
        } else {
          this.router.navigate(['/dashboard/clients']);
        }
      },
      error: () => {
        this.router.navigate(['/dashboard/clients']);
      }
    });
  }



public data:any
  async documentos() {
    this.lastDocsFetchAt = Date.now();
    const data = {
      iduser: this.ids
    };
  
    console.log(data);
  
    this.dataService.archivos(data).subscribe({
      next: async (resp) => {
        console.log(resp);
        if (resp.ok === true) {
          this.data = resp.data;
          console.log(resp);
          
        } else {
          this.data = [];
        }
      },
      error: async (err) => {
        console.error(err);
        this.data = [];
      }
    });
  }

  descargar(doc: any) {
    const data={
      ruta:doc.ruta
    }
    this.dataService.descargararchivo(data).subscribe({
      next: (blob: Blob) => {
    
        const url = window.URL.createObjectURL(blob);
    
        const a = document.createElement('a');
        a.href = url;
        a.download = `${doc.nombre}`;    
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
    
        window.URL.revokeObjectURL(url);


        const data={
          nombre:doc.nombre
        }

        this.dataService.actualizarestado(data).subscribe((resp=>{
          console.log(resp);
          this.documentos();
          this.evaluarProcesoConIa(true);
        }))
    
      },
      error: (err:any) => {
        console.error(err);
      }
    });
    
    }




  // Category Methods
  addCategory() {
    if (!this.newCategoryName) return;
    const data={
      nombre:this.newCategoryName,
      codigo:this.newCategoryCodigo || null,
      idcreador: this.tenantId,
      idcliente:this.ids,
      tipo:this.newCategoryTipo
    }

    this.dataService.insertarcategoria(data).subscribe((resp=>{
      if(resp.ok === true){
        this.newCategoryName = '';
        this.newCategoryCodigo = '';
        this.getCategoriesByTipo();
        this.evaluarProcesoConIa(true);
      } else {
        this.showNotification('Error al crear la categoría', 'error');
      }
    }))
   }

  // Nivel de indentación jerárquica según el código del catálogo de cuentas
  // (1 -> nivel 0, 1.01 -> nivel 1, 1.01.01 -> nivel 2...).
  nivelCodigo(codigo: string | null | undefined): number {
    if (!codigo) return 0;
    return codigo.split('.').length - 1;
  }

  onCatalogoFileSelected(event: any) {
    const file: File = event.target.files[0];
    event.target.value = '';
    if (!file) return;

    const formData = new FormData();
    formData.append('archivo', file);
    formData.append('idcliente', this.ids);
    formData.append('idcreador', this.tenantId || '');

    this.importingCatalogo = true;
    this.dataService.importarCatalogoCuentas(formData).subscribe({
      next: (resp) => {
        this.importingCatalogo = false;
        if (resp.ok === true) {
          this.showNotification(`${resp.importadas} cuentas importadas correctamente`, 'success');
          this.getCategoriesByTipo();
        } else {
          this.showNotification(resp.message || 'Error al importar el catálogo', 'error');
        }
      },
      error: (err) => {
        this.importingCatalogo = false;
        this.showNotification(err.error?.message || 'Error de conexión al importar el catálogo', 'error');
      }
    });
  }

  private showNotification(message: string, type: 'success' | 'error' = 'success') {
    this.notification = message;
    this.notificationType = type;
    setTimeout(() => this.notification = null, 3500);
  }

  async deleteCategory(id: string) {
    const confirmed = await this.confirmDialog.confirm({
      title: 'Eliminar categoría',
      message: '¿Estás seguro de eliminar esta categoría del catálogo de cuentas?',
      detail: 'Esta acción no se puede deshacer.',
      confirmText: 'Sí, eliminar',
      variant: 'danger'
    });
    if (!confirmed) return;
    this.dataService.eliminarCategoria({
      id,
      idcliente: this.ids,
      idcreador: this.tenantId
    }).subscribe({
      next: (resp) => {
        if (resp?.ok) {
          this.datas = (this.datas || []).filter((c: any) => String(c.id) !== String(id));
          this.count = this.datas.length;
          this.showNotification('Categoría eliminada correctamente', 'success');
        } else {
          this.showNotification(resp?.message || 'No se pudo eliminar la categoría', 'error');
        }
      },
      error: (err) => {
        this.showNotification(err?.error?.message || 'No se pudo eliminar la categoría', 'error');
      }
    });
  }
public count:any
public filter:any
public datas:any
  getCategoriesByTipo() {
    const data={
      idcliente:this.ids,
      idcreador: this.tenantId
    }

    this.dataService.gettype(data).subscribe((resp=>{
      this.count =resp.data.length
      this.datas= resp.data
    }))
  }

  // Document Methods
  uploadingDocuments = false;
  autoAnalyzeOnUpload = true;
  smartDocPlans: SmartDocumentPlan[] = [];
  smartApplyProgress = '';

  async onFileSelected(event: any) {
    const input = event?.target as HTMLInputElement;
    const files: File[] = input?.files ? Array.from(input.files) : [];
    if (input) input.value = '';
    if (files.length === 0 || !this.ids) return;

    const idencargado = this.tenantId || this.datos?.idcreador || this.datos?.idasignado || '';
    this.uploadingDocuments = true;
    let ok = 0;
    let fail = 0;
    const uploadedEntries: { doc: any; localFile: File }[] = [];

    for (const file of files) {
      const fd = new FormData();
      fd.append('archivo', file);
      fd.append('idcliente', String(this.ids));
      fd.append('idencargado', String(idencargado));
      try {
        const resp = await firstValueFrom(this.dataService.subirarchivo(fd));
        if (resp?.success !== false && resp?.ok !== false) {
          ok++;
          uploadedEntries.push({
            doc: {
              id: resp?.id,
              nombre: file.name,
              ruta: resp?.bucket_key || resp?.ruta || '',
              status: 1
            },
            localFile: file
          });
        } else {
          fail++;
        }
      } catch {
        fail++;
      }
    }

    this.uploadingDocuments = false;
    if (ok > 0) {
      this.showNotification(
        fail === 0
          ? `${ok} documento(s) subido(s) correctamente al expediente.`
          : `${ok} documento(s) subido(s), ${fail} fallaron.`,
        fail === 0 ? 'success' : 'error'
      );
      this.documentos();
      if (this.autoAnalyzeOnUpload && uploadedEntries.length > 0) {
        await this.runSmartDocumentAnalysis(
          uploadedEntries.map((u) => u.doc),
          new Map(uploadedEntries.map((u) => [u.doc, u.localFile]))
        );
      }
    } else {
      this.showNotification('No se pudo subir el documento. Verifica tu conexión o el tamaño del archivo (máx. 15 MB).', 'error');
    }
  }


 

  async deleteDocument(id: string) {
    const confirmed = await this.confirmDialog.confirm({
      title: 'Eliminar documento',
      message: '¿Estás seguro de eliminar este documento del expediente del cliente?',
      detail: 'El archivo se quitará de forma permanente.',
      confirmText: 'Sí, eliminar',
      variant: 'danger'
    });
    if (!confirmed) return;
    this.dataService.eliminarDocumento({ id, idcliente: this.ids }).subscribe({
      next: (resp) => {
        if (resp?.ok) {
          this.data = (this.data || []).filter((d: any) => String(d.id) !== String(id));
          this.showNotification('Documento eliminado correctamente', 'success');
        } else {
          this.showNotification('No se pudo eliminar el documento', 'error');
        }
      },
      error: () => this.showNotification('Error al eliminar el documento', 'error')
    });
  }

  get pendingAiDocuments(): any[] {
    return (this.data || []).filter((doc: any) => !doc.status || Number(doc.status) < 2);
  }

  get analyzedAiDocuments(): any[] {
    return (this.data || []).filter((doc: any) => Number(doc.status) >= 2);
  }

  async analyzeSingleDocumentWithAi(doc: any) {
    await this.runSmartDocumentAnalysis([doc]);
  }

  async analyzeAllDocumentsWithAi() {
    const targets = this.pendingAiDocuments;
    if (targets.length === 0) {
      this.showNotification(
        this.data?.length > 0
          ? 'Todos los documentos ya fueron analizados por la IA.'
          : 'No hay documentos para examinar.',
        this.data?.length > 0 ? 'success' : 'error'
      );
      return;
    }
    await this.runSmartDocumentAnalysis(targets);
  }

  async runSmartDocumentAnalysis(docs: any[], localFilesMap?: Map<any, File>) {
    if (!docs || docs.length === 0) return;

    this.isAnalyzingAllDocs = true;
    this.docAnalysisProgress = { current: 0, total: docs.length };

    const clientName = this.datos?.nombre || this.client?.name || '';
    const newPlans: SmartDocumentPlan[] = [];

    for (const doc of docs) {
      this.docAnalysisProgress.current++;
      const fileName = String(doc?.nombre || 'Documento');
      const isPdf = /\.pdf$/i.test(fileName);
      try {
        let blob: Blob | null = localFilesMap?.get(doc) || null;
        // For PDFs with stored ruta, backend reads directly from Vercel Blob via pdf-parse (faster, zero download)
        if (!blob && !isPdf && doc?.ruta) {
          blob = await firstValueFrom(this.dataService.descargararchivo({ ruta: doc.ruta }));
        }
        const plan = await this.aiReceiptService.analyzeDocumentSmart(
          blob,
          doc,
          this.datas || [],
          clientName
        );
        newPlans.push(plan);
        try {
          if (!doc.status || Number(doc.status) < 2) {
            await firstValueFrom(this.dataService.actualizarestado({ nombre: doc.nombre }));
            doc.status = 2;
          }
        } catch {
          // non-blocking
        }
      } catch (err: any) {
        newPlans.push({
          doc,
          fileName,
          fileKind: isPdf ? 'pdf' : 'other',
          sourceEngine: 'ai-backend',
          documentType: 'Error de lectura',
          isUsefulForAccounting: false,
          summary: err?.message || 'No se pudo leer o analizar el archivo.',
          primarySection: 'ninguna',
          totalDetectedAmount: 0,
          confidence: 'baja',
          pageOrSheetInfo: '',
          reflectPayrollInAccounting: false,
          activePreviewSection: 'ninguna',
          showDiscarded: true,
          usefulItems: {
            categories: [],
            movements: [],
            invoices: [],
            payables: [],
            employees: [],
            fixedAssets: [],
            taxes: []
          },
          discardedItems: [
            { label: fileName, reason: err?.message || 'Error al analizar documento' }
          ],
          status: 'error',
          errorMessage: err?.message || 'Error al analizar documento'
        });
      }
    }

    // Replace existing plans for same doc name or append cleanly
    const incomingNames = new Set(newPlans.map((p) => p.fileName));
    this.smartDocPlans = [
      ...newPlans,
      ...this.smartDocPlans.filter((p) => !incomingNames.has(p.fileName) && p.status !== 'saved')
    ];

    this.isAnalyzingAllDocs = false;
    this.documentos();
    this.evaluarProcesoConIa(true);
    this.showNotification(
      `IA examinó ${newPlans.length} documento(s): revisa qué sirve, qué se descarta y pulsa "Ubicar en sus secciones".`,
      'success'
    );
  }

  countSelectedSmartItems(plan: SmartDocumentPlan): number {
    const u = plan.usefulItems;
    return (
      u.categories.filter((c) => c.selected && !c.alreadyExists).length +
      u.movements.filter((m) => m.selected).length +
      u.invoices.filter((i) => i.selected).length +
      u.payables.filter((p) => p.selected).length +
      u.employees.filter((e) => e.selected).length +
      u.fixedAssets.filter((a) => a.selected).length +
      u.taxes.filter((t) => t.selected).length
    );
  }

  getSmartSectionLabel(key: SmartSectionKey): string {
    const map: Record<SmartSectionKey, string> = {
      movimientos: 'Contabilidad / Diario',
      nomina: 'Nómina / Planilla',
      cxc: 'Facturas (CxC)',
      cxp: 'Por Pagar (CxP)',
      activos: 'Activos Fijos',
      impuestos: 'Impuestos',
      categorias: 'Catálogo de Cuentas',
      ninguna: 'Solo Informativo'
    };
    return map[key] || key;
  }

  removeSmartDocPlan(plan: SmartDocumentPlan) {
    this.smartDocPlans = this.smartDocPlans.filter((p) => p !== plan);
  }

  clearSmartDocPlans() {
    this.smartDocPlans = [];
  }

  async applySmartDocumentPlan(plan: SmartDocumentPlan, refreshAfter = true): Promise<boolean> {
    if (plan.status === 'saved' || plan.status === 'saving') return false;
    const totalSelected = this.countSelectedSmartItems(plan);
    if (totalSelected === 0) {
      // Even if nothing is selected (e.g. purely informational document), allow marking as reviewed/processed
      if (plan.doc?.id) {
        try {
          await firstValueFrom(
            this.dataService.actualizarDocumento({
              id: plan.doc.id,
              idcliente: this.ids,
              nombre: plan.doc.nombre,
              status: 3
            })
          );
          plan.doc.status = 3;
        } catch {
          // ignore
        }
      }
      plan.status = 'saved';
      plan.savedSummary = 'Revisado y descartado (sin registros para importar).';
      if (refreshAfter) {
        this.documentos();
        this.showNotification(`"${plan.fileName}" marcado como revisado sin duplicar registros.`, 'success');
      }
      return true;
    }

    plan.status = 'saving';
    plan.errorMessage = undefined;
    const u = plan.usefulItems;
    const stats = {
      cats: 0,
      movs: 0,
      cxc: 0,
      cxp: 0,
      emps: 0,
      pays: 0,
      skippedPays: 0,
      assets: 0,
      taxes: 0,
      errors: 0
    };

    try {
      // 1. Ensure current categories loaded & create selected new categories
      let currentCats: any[] = (this.datas || []).filter((c: any) => c && c.tipo !== 'Grupo');
      const catByNorm = new Map<string, any>();
      const indexCats = (list: any[]) => {
        catByNorm.clear();
        for (const c of list) {
          if (c && c.tipo !== 'Grupo') {
            catByNorm.set(`${String(c.nombre || '').trim().toLowerCase()}|${c.tipo}`, c);
            catByNorm.set(String(c.nombre || '').trim().toLowerCase(), c);
          }
        }
      };
      indexCats(currentCats);

      const catsToCreate = u.categories.filter((c) => c.selected && !c.alreadyExists);
      for (const c of catsToCreate) {
        const key = `${c.nombre.trim().toLowerCase()}|${c.tipo}`;
        if (catByNorm.has(key)) continue;
        this.smartApplyProgress = `Creando cuenta "${c.nombre}"...`;
        try {
          const resp = await firstValueFrom(
            this.dataService.insertarcategoria({
              nombre: c.nombre.trim(),
              codigo: c.codigo || null,
              idcreador: this.tenantId,
              idcliente: this.ids,
              tipo: c.tipo
            })
          );
          if (resp?.ok) stats.cats++;
          else stats.errors++;
        } catch {
          stats.errors++;
        }
      }

      // Auto-create categories needed by selected movements
      const selectedMovs = u.movements.filter((m) => m.selected && Math.abs(Number(m.amount)) > 0);
      if (stats.cats > 0) {
        const catResp = await firstValueFrom(this.dataService.gettype({ idcliente: this.ids, idcreador: this.tenantId }));
        currentCats = (catResp?.data || []).filter((c: any) => c && c.tipo !== 'Grupo');
        this.datas = catResp?.data || [];
        this.count = this.datas.length;
        indexCats(currentCats);
      }

      let createdExtraCat = false;
      for (const m of selectedMovs) {
        const existing =
          (m.matchedCategoryId ? currentCats.find((c) => String(c.id) === String(m.matchedCategoryId)) : null) ||
          catByNorm.get(`${m.suggestedCategoryName.trim().toLowerCase()}|${m.tipo}`) ||
          catByNorm.get(m.suggestedCategoryName.trim().toLowerCase());
        if (!existing && m.suggestedCategoryName?.trim()) {
          try {
            const resp = await firstValueFrom(
              this.dataService.insertarcategoria({
                nombre: m.suggestedCategoryName.trim(),
                codigo: null,
                idcreador: this.tenantId,
                idcliente: this.ids,
                tipo: m.tipo
              })
            );
            if (resp?.ok) {
              stats.cats++;
              createdExtraCat = true;
              catByNorm.set(`${m.suggestedCategoryName.trim().toLowerCase()}|${m.tipo}`, { pending: true });
            }
          } catch {
            // continue
          }
        }
      }

      if (createdExtraCat) {
        const catResp = await firstValueFrom(this.dataService.gettype({ idcliente: this.ids, idcreador: this.tenantId }));
        currentCats = (catResp?.data || []).filter((c: any) => c && c.tipo !== 'Grupo');
        this.datas = catResp?.data || [];
        this.count = this.datas.length;
        indexCats(currentCats);
      }

      // 2. Insert selected movements (Contabilidad / Libro Diario)
      if (selectedMovs.length > 0) {
        this.smartApplyProgress = `Registrando ${selectedMovs.length} asiento(s) en Contabilidad...`;
        const bulkPayload: any[] = [];
        for (const m of selectedMovs) {
          const cat =
            (m.matchedCategoryId ? currentCats.find((c) => String(c.id) === String(m.matchedCategoryId)) : null) ||
            catByNorm.get(`${m.suggestedCategoryName.trim().toLowerCase()}|${m.tipo}`) ||
            catByNorm.get(m.suggestedCategoryName.trim().toLowerCase()) ||
            currentCats.find((c) => c.tipo === m.tipo) ||
            currentCats[0];
          if (!cat?.id) {
            stats.errors++;
            continue;
          }
          bulkPayload.push({
            idcliente: this.ids,
            idcreador: this.tenantId,
            descripcion: m.description || plan.fileName,
            monto: Math.round(Number(m.amount) * 100) / 100,
            idcategoria: cat.id,
            tipo: cat.tipo,
            fecha_creacion: m.date || new Date().toISOString().slice(0, 10)
          });
        }
        if (bulkPayload.length > 0) {
          try {
            const bulkResp = await firstValueFrom(
              this.dataService.insertarmovimientosbulk({
                idcliente: this.ids,
                idcreador: this.tenantId,
                movimientos: bulkPayload
              })
            );
            if (bulkResp?.ok) {
              stats.movs += bulkPayload.length;
            } else {
              for (const item of bulkPayload) {
                const r = await firstValueFrom(this.dataService.insertarmovimiento(item));
                if (r?.ok) stats.movs++;
                else stats.errors++;
              }
            }
          } catch {
            for (const item of bulkPayload) {
              try {
                const r = await firstValueFrom(this.dataService.insertarmovimiento(item));
                if (r?.ok) stats.movs++;
                else stats.errors++;
              } catch {
                stats.errors++;
              }
            }
          }
        }
      }

      // 3. Insert selected CxC Invoices
      const selectedInvoices = u.invoices.filter((i) => i.selected && Number(i.subtotal) > 0);
      for (const inv of selectedInvoices) {
        this.smartApplyProgress = `Registrando factura CxC (${inv.cliente_final})...`;
        try {
          const resp = await firstValueFrom(
            this.dataService.crearFactura({
              idcliente: this.ids,
              idcreador: this.tenantId,
              cliente_final: inv.cliente_final,
              concepto: inv.concepto,
              fecha_emision: inv.fecha_emision,
              fecha_vencimiento: inv.fecha_vencimiento,
              subtotal: inv.subtotal,
              iva_porcentaje: inv.iva_porcentaje
            })
          );
          if (resp?.ok) {
            stats.cxc++;
            const createdId = resp?.data?.id || resp?.id;
            if (inv.estado === 'Pagada' && createdId) {
              await firstValueFrom(this.dataService.marcarFacturaPagada({ id: createdId }));
            }
          } else {
            stats.errors++;
          }
        } catch {
          stats.errors++;
        }
      }

      // 4. Insert selected CxP Payables
      const selectedPayables = u.payables.filter((p) => p.selected && Number(p.monto) > 0);
      for (const p of selectedPayables) {
        this.smartApplyProgress = `Registrando cuenta por pagar (${p.proveedor})...`;
        try {
          const resp = await firstValueFrom(
            this.dataService.crearCxp({
              idcliente: this.ids,
              idcreador: this.tenantId,
              proveedor: p.proveedor,
              factura: p.factura,
              fecha_emision: p.fecha_emision,
              fecha_vencimiento: p.fecha_vencimiento,
              monto: p.monto,
              pagado: p.pagado,
              saldo: p.saldo,
              estado: p.estado,
              observacion: p.observacion
            })
          );
          if (resp?.ok) stats.cxp++;
          else stats.errors++;
        } catch {
          stats.errors++;
        }
      }

      // 5. Insert selected Employees & Payroll Payments (Nómina) with deduplication
      const selectedEmps = u.employees.filter((e) => e.selected);
      if (selectedEmps.length > 0) {
        this.smartApplyProgress = 'Sincronizando colaboradores y pagos en Nómina...';
        const [empResp, payResp] = await Promise.all([
          firstValueFrom(this.dataService.getEmpleados({ idcliente: this.ids, idcreador: this.tenantId })),
          firstValueFrom(this.dataService.getPagosNomina({ idcliente: this.ids, idcreador: this.tenantId }))
        ]);

        let currentEmployees: Employee[] = empResp?.ok
          ? (empResp.data || []).map((row: any) => ({
              id: String(row.id),
              idcliente: String(row.idcliente),
              idcreador: String(row.idcreador),
              nombre: row.nombre,
              apellido: row.apellido,
              cargo: row.cargo,
              salario_base: Number(row.salario_base),
              fecha_ingreso: row.fecha_ingreso,
              estado: row.estado
            }))
          : [...this.employees];

        const existingPayKeys = new Set<string>(
          (payResp?.ok ? payResp.data || [] : this.payrollPayments).map(
            (p: any) =>
              `${String(p.idempleado)}|${String(p.periodo_inicio || '').slice(0, 10)}|${String(p.periodo_fin || '').slice(0, 10)}`
          )
        );

        const uniqueEmpsToCreate = new Map<string, typeof selectedEmps[0]>();
        for (const e of selectedEmps) {
          const key = this.normalizeEmpName(e.nombre, e.apellido);
          if (!currentEmployees.some((ce) => this.normalizeEmpName(ce.nombre, ce.apellido) === key) && !uniqueEmpsToCreate.has(key)) {
            uniqueEmpsToCreate.set(key, e);
          }
        }

        for (const [, e] of uniqueEmpsToCreate) {
          try {
            const resp = await firstValueFrom(
              this.dataService.crearEmpleado({
                idcliente: this.ids,
                idcreador: this.tenantId,
                nombre: e.nombre,
                apellido: e.apellido || '-',
                cargo: e.cargo || 'Colaborador',
                salario_base: e.salario_mensual > 0 ? e.salario_mensual : e.salario_bruto,
                fecha_ingreso: e.fecha_ingreso || new Date().toISOString().slice(0, 10)
              })
            );
            if (resp?.ok) stats.emps++;
            else stats.errors++;
          } catch {
            stats.errors++;
          }
        }

        if (stats.emps > 0) {
          const refreshed = await firstValueFrom(
            this.dataService.getEmpleados({ idcliente: this.ids, idcreador: this.tenantId })
          );
          if (refreshed?.ok) {
            currentEmployees = (refreshed.data || []).map((row: any) => ({
              id: String(row.id),
              idcliente: String(row.idcliente),
              idcreador: String(row.idcreador),
              nombre: row.nombre,
              apellido: row.apellido,
              cargo: row.cargo,
              salario_base: Number(row.salario_base),
              fecha_ingreso: row.fecha_ingreso,
              estado: row.estado
            }));
          }
        }

        for (const e of selectedEmps.filter((x) => x.registrarPago)) {
          const key = this.normalizeEmpName(e.nombre, e.apellido);
          const emp = currentEmployees.find((ce) => this.normalizeEmpName(ce.nombre, ce.apellido) === key);
          if (!emp) {
            stats.errors++;
            continue;
          }
          const payKey = `${emp.id}|${e.periodo_inicio.slice(0, 10)}|${e.periodo_fin.slice(0, 10)}`;
          if (existingPayKeys.has(payKey)) {
            stats.skippedPays++;
            continue;
          }
          try {
            const resp = await firstValueFrom(
              this.dataService.registrarPagoNomina({
                idempleado: emp.id,
                idcliente: this.ids,
                idcreador: this.tenantId,
                periodo_inicio: e.periodo_inicio,
                periodo_fin: e.periodo_fin,
                salario_bruto: e.salario_bruto,
                deducciones: e.deducciones,
                servicios_profesionales: plan.includeServProfInPayroll !== false ? (e.servicios_profesionales || 0) : 0,
                fecha_pago: e.fecha_pago,
                reflejarEnContabilidad: plan.reflectPayrollInAccounting
              })
            );
            if (resp?.ok) {
              stats.pays++;
              existingPayKeys.add(payKey);
            } else {
              stats.errors++;
            }
          } catch {
            stats.errors++;
          }
        }
      }

      // 6. Insert selected Fixed Assets (Activos Fijos)
      const selectedAssets = u.fixedAssets.filter((a) => a.selected && Number(a.costo) > 0);
      for (const a of selectedAssets) {
        this.smartApplyProgress = `Registrando activo fijo (${a.descripcion})...`;
        try {
          const resp = await firstValueFrom(
            this.dataService.crearActivoFijo({
              idcliente: this.ids,
              idcreador: this.tenantId,
              codigo: a.codigo,
              descripcion: a.descripcion,
              fecha_adquisicion: a.fecha_adquisicion,
              costo: a.costo,
              valor_residual: a.valor_residual,
              vida_util: a.vida_util,
              meses_transcurridos: 0,
              depreciacion_acumulada: a.depreciacion_acumulada,
              estado: a.estado || 'En uso'
            })
          );
          if (resp?.ok) stats.assets++;
          else stats.errors++;
        } catch {
          stats.errors++;
        }
      }

      // 7. Insert selected Taxes (Impuestos)
      const selectedTaxes = u.taxes.filter((t) => t.selected && (Number(t.monto_declarado) > 0 || Number(t.monto_pagado) > 0));
      for (const t of selectedTaxes) {
        this.smartApplyProgress = `Registrando impuesto (${t.tipo_impuesto})...`;
        try {
          const resp = await firstValueFrom(
            this.dataService.crearDeclaracionImpuesto({
              idcliente: this.ids,
              idcreador: this.tenantId,
              fecha: t.fecha_pago || new Date().toISOString().slice(0, 10),
              tipo_impuesto: t.tipo_impuesto,
              periodo_declarado: t.periodo,
              base_imponible: t.base_imponible,
              monto_declarado: t.monto_declarado,
              monto_pagado: t.monto_pagado,
              fecha_pago: t.fecha_pago,
              referencia: t.referencia,
              banco: '',
              estado: t.estado || 'Pendiente',
              observacion: t.reason
            })
          );
          if (resp?.ok) stats.taxes++;
          else stats.errors++;
        } catch {
          stats.errors++;
        }
      }

      // 8. Mark document as Procesado (status = 3)
      if (plan.doc?.id) {
        try {
          await firstValueFrom(
            this.dataService.actualizarDocumento({
              id: plan.doc.id,
              idcliente: this.ids,
              nombre: plan.doc.nombre,
              status: 3
            })
          );
          plan.doc.status = 3;
        } catch {
          // non-blocking
        }
      }

      const parts: string[] = [];
      if (stats.cats > 0) parts.push(`${stats.cats} cuenta(s) en Catálogo`);
      if (stats.movs > 0) parts.push(`${stats.movs} asiento(s) en Contabilidad`);
      if (stats.emps > 0) parts.push(`${stats.emps} empleado(s) en Nómina`);
      if (stats.pays > 0) parts.push(`${stats.pays} pago(s) en Nómina`);
      if (stats.skippedPays > 0) parts.push(`${stats.skippedPays} pago(s) ya existían`);
      if (stats.cxc > 0) parts.push(`${stats.cxc} factura(s) en CxC`);
      if (stats.cxp > 0) parts.push(`${stats.cxp} cuenta(s) en CxP`);
      if (stats.assets > 0) parts.push(`${stats.assets} activo(s) en Activos Fijos`);
      if (stats.taxes > 0) parts.push(`${stats.taxes} registro(s) en Impuestos`);

      plan.savedSummary = parts.length > 0 ? `Ubicado: ${parts.join(' · ')}.` : 'Sin nuevos registros (ya estaban registrados).';
      plan.status = 'saved';
      this.smartApplyProgress = '';

      if (refreshAfter) {
        this.getCategoriesByTipo();
        this.getmovimientos();
        this.getFacturas();
        this.getCxp();
        this.getActivosFijos();
        this.getEmpleados();
        this.getPagosNomina();
        this.getDeclaracionesImpuestos();
        this.documentos();
        this.evaluarProcesoConIa(true);
        this.showNotification(plan.savedSummary, stats.errors > 0 && parts.length === 0 ? 'error' : 'success');
      }
      return true;
    } catch (err: any) {
      plan.status = 'error';
      plan.errorMessage = err?.message || 'Error al ubicar los datos en sus secciones.';
      this.smartApplyProgress = '';
      if (refreshAfter) this.showNotification(plan.errorMessage!, 'error');
      return false;
    }
  }

  async applyAllSmartDocumentPlans() {
    const pending = this.smartDocPlans.filter((p) => p.status === 'pending');
    if (pending.length === 0) return;

    this.isApplyingAllDocs = true;
    let okCount = 0;
    for (const plan of pending) {
      const ok = await this.applySmartDocumentPlan(plan, false);
      if (ok) okCount++;
    }
    this.getCategoriesByTipo();
    this.getmovimientos();
    this.getFacturas();
    this.getCxp();
    this.getActivosFijos();
    this.getEmpleados();
    this.getPagosNomina();
    this.getDeclaracionesImpuestos();
    this.documentos();
    this.evaluarProcesoConIa(true);
    this.isApplyingAllDocs = false;
    this.smartApplyProgress = '';
    this.showNotification(`Se ubicaron los datos de ${okCount} documento(s) en sus secciones correspondientes.`, 'success');
  }

  async applyDocumentAnalysisItem(item: DocumentAnalysisItem, refreshAfter = true): Promise<boolean> {
    if (item.status === 'saved' || item.status === 'saving') return false;
    if (!item.suggestedCategoryName?.trim()) {
      this.showNotification('Ingresa un nombre de categoría antes de guardar.', 'error');
      return false;
    }

    item.status = 'saving';
    item.errorMessage = undefined;

    try {
      const currentCats: any[] = (this.datas || []).filter((c: any) => c.tipo !== 'Grupo');
      let category = currentCats.find(
        (c) => item.matchedCategoryId && String(c.id) === String(item.matchedCategoryId)
      );

      if (!category) {
        const targetName = item.suggestedCategoryName.trim().toLowerCase();
        category = currentCats.find(
          (c) =>
            String(c.nombre || '').trim().toLowerCase() === targetName &&
            c.tipo === item.accountType
        );
      }

      if (!category) {
        const createCatResp = await firstValueFrom(
          this.dataService.insertarcategoria({
            nombre: item.suggestedCategoryName.trim(),
            codigo: null,
            idcreador: this.tenantId,
            idcliente: this.ids,
            tipo: item.accountType
          })
        );

        if (!createCatResp?.ok) {
          throw new Error(createCatResp?.message || 'No se pudo crear la categoría.');
        }

        const catListResp = await firstValueFrom(
          this.dataService.gettype({ idcliente: this.ids, idcreador: this.tenantId })
        );
        this.datas = catListResp?.data || [];
        this.count = this.datas.length;

        const targetName = item.suggestedCategoryName.trim().toLowerCase();
        category = (this.datas || []).find(
          (c: any) =>
            c.tipo !== 'Grupo' &&
            String(c.nombre || '').trim().toLowerCase() === targetName &&
            c.tipo === item.accountType
        );
      }

      if (!category) {
        throw new Error('La categoría se creó pero no se pudo recuperar su ID.');
      }

      if (Number(item.amount) > 0) {
        const movResp = await firstValueFrom(
          this.dataService.insertarmovimiento({
            idcliente: this.ids,
            idcreador: this.tenantId,
            descripcion: item.description || item.fileName,
            monto: Number(item.amount),
            idcategoria: category.id,
            tipo: category.tipo
          })
        );

        if (!movResp?.ok) {
          throw new Error(movResp?.message || 'No se pudo registrar el movimiento.');
        }
      }

      item.matchedCategoryId = String(category.id);
      item.status = 'saved';

      if (refreshAfter) {
        this.docAnalysisResults = this.docAnalysisResults.filter((i) => i !== item);
        this.getCategoriesByTipo();
        this.getmovimientos();
        this.evaluarProcesoConIa(true);
        this.showNotification(
          Number(item.amount) > 0
            ? `Categoría "${category.nombre}" (${category.tipo}) y movimiento registrados.`
            : `Categoría "${category.nombre}" (${category.tipo}) creada.`,
          'success'
        );
      }
      return true;
    } catch (err: any) {
      item.status = 'error';
      item.errorMessage = err?.message || 'Error al guardar en contabilidad.';
      if (refreshAfter) {
        this.showNotification(item.errorMessage!, 'error');
      }
      return false;
    }
  }

  async applyAllDocumentAnalyses() {
    const pendingItems = this.docAnalysisResults.filter((i) => i.status === 'pending');
    if (pendingItems.length === 0) return;

    this.isApplyingAllDocs = true;
    let savedCount = 0;

    for (const item of pendingItems) {
      const ok = await this.applyDocumentAnalysisItem(item, false);
      if (ok) savedCount++;
    }

    this.docAnalysisResults = this.docAnalysisResults.filter((i) => i.status !== 'saved');
    this.getCategoriesByTipo();
    this.getmovimientos();
    this.evaluarProcesoConIa(true);
    this.isApplyingAllDocs = false;

    this.showNotification(
      `Se registraron ${savedCount} de ${pendingItems.length} documento(s) en categorías y contabilidad.`,
      savedCount > 0 ? 'success' : 'error'
    );
  }

  clearDocumentAnalyses() {
    this.docAnalysisResults = [];
  }

 
  // Accounting Methods
  onReceiptImageSelected(event: any) {
    const file: File | undefined = event?.target?.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      this.showNotification('Por favor selecciona una imagen (JPG, PNG o WebP).', 'error');
      return;
    }

    if (!this.datas || this.datas.length === 0) {
      this.showNotification('Primero crea categorías antes de escanear una factura.', 'error');
      return;
    }

    this.aiReceiptError = null;
    this.aiReceiptResult = null;
    this.isAnalyzingReceipt = true;

    const reader = new FileReader();
    reader.onload = () => {
      this.receiptPreviewUrl = String(reader.result);
    };
    reader.readAsDataURL(file);

    this.aiReceiptService.classifyReceiptImage(file, this.datas, this.client?.name).subscribe({
      next: (resp) => {
        this.isAnalyzingReceipt = false;
        if (!resp.ok || !resp.data) {
          this.aiReceiptError = resp.error || 'No se pudo clasificar la imagen.';
          this.showNotification(this.aiReceiptError, 'error');
          return;
        }

        const result = resp.data;
        this.aiReceiptResult = result;

        const usableCategories = (this.datas || []).filter((c: any) => c.tipo !== 'Grupo');
        let matched = usableCategories.find(
          (c: any) => result.categoryId !== null && String(c.id) === String(result.categoryId)
        );
        if (!matched && result.categoryName) {
          const targetName = result.categoryName.trim().toLowerCase();
          matched = usableCategories.find(
            (c: any) => String(c.nombre || '').trim().toLowerCase() === targetName
          );
        }

        if (matched) {
          this.newCategorySelected = matched;
        }
        if (result.description) {
          this.newDescription = result.description;
        }
        const parsedAmount = Number(result.amount);
        if (Number.isFinite(parsedAmount) && parsedAmount > 0) {
          this.newAmount = parsedAmount;
        }

        this.showNotification(
          matched
            ? `Factura clasificada en "${matched.nombre}"`
            : 'Datos extraídos. Selecciona la categoría manualmente.',
          'success'
        );
      },
      error: (err) => {
        this.isAnalyzingReceipt = false;
        this.aiReceiptError =
          err?.error?.error?.message ||
          err?.message ||
          'No se pudo conectar con el agente de IA de Groq.';
        this.showNotification(this.aiReceiptError!, 'error');
      }
    });

    if (event?.target) {
      event.target.value = '';
    }
  }

  clearReceiptScan() {
    this.receiptPreviewUrl = null;
    this.aiReceiptResult = null;
    this.aiReceiptError = null;
  }

  addEntry() {
    if (!this.newCategorySelected || !this.newDescription || !this.newAmount) return;

    const entry: Transaction = {
      id: 't' + Date.now(),
      clientId: this.ids,
      date: this.newDate || new Date().toISOString().split('T')[0],
      description: this.newDescription,
      category: this.newCategorySelected.nombre,
      tipo: this.newCategorySelected.tipo,
      amount: this.newAmount
    };

    const data = {
      idcliente: this.ids,
      idcreador: this.tenantId,
      descripcion: this.newDescription,
      monto: this.newAmount,
      idcategoria: this.newCategorySelected.id,
      tipo: this.newCategorySelected.tipo,
      fecha: this.newDate || new Date().toISOString().split('T')[0]
    };
    this.dataService.insertarmovimiento(data).subscribe(resp => {
      console.log(resp);
      if(resp.ok === true){
   this.getmovimientos();
   this.evaluarProcesoConIa(true);
      }
    });

    this.dataService.addTransaction(entry);
    this.newDescription = '';
    this.newAmount = 0;
    this.newCategorySelected = null;
    this.clearReceiptScan();
  }
  getmovimientos() {
    const data = {
      idcliente: this.ids,
      idcreador: this.tenantId
    };
    this.dataService.getmovimientos(data).subscribe((resp) => {
      console.log(resp);
      if (resp.ok === true) {
        this.transactions = resp.data.map((row: any) => ({
          id:          String(row.id),
          clientId:    String(this.ids),
          idcategoria: row.idcategoria != null ? String(row.idcategoria) : undefined,
          date:        row.fecha,
          description: row.descripcion,
          category:    row.nombre_categoria,
          tipo:        row.tipo,
          amount:      Number(row.monto)
        }));
      }
    });
  }

  // Inline Edit in Libro Diario
  inlineEditTxId: string | null = null;
  savingInlineTx = false;
  inlineEditTx = {
    id: '',
    fecha: '',
    descripcion: '',
    monto: 0,
    idcategoria: '' as any,
    tipo: 'Gasto'
  };

  startInlineEditTx(t: Transaction) {
    const matchedCat = this.usableCategoriesList.find(
      (c: any) =>
        (t.idcategoria && String(c.id) === String(t.idcategoria)) ||
        String(c.nombre || '').toLowerCase() === String(t.category || '').toLowerCase()
    );
    this.inlineEditTxId = t.id;
    this.inlineEditTx = {
      id: t.id,
      fecha: (t.date || '').slice(0, 10),
      descripcion: t.description || '',
      monto: Number(t.amount) || 0,
      idcategoria: matchedCat ? String(matchedCat.id) : String(this.usableCategoriesList[0]?.id ?? ''),
      tipo: t.tipo || (matchedCat ? matchedCat.tipo : 'Gasto')
    };
  }

  onInlineTxCategoryChange() {
    const cat = this.usableCategoriesList.find((c: any) => String(c.id) === String(this.inlineEditTx.idcategoria));
    if (cat) this.inlineEditTx.tipo = cat.tipo;
  }

  cancelInlineEditTx() {
    if (this.savingInlineTx) return;
    this.inlineEditTxId = null;
  }

  saveInlineEditTx() {
    if (this.savingInlineTx || !this.inlineEditTx.descripcion.trim() || !this.inlineEditTx.idcategoria) return;
    this.savingInlineTx = true;
    this.dataService.actualizarMovimiento({
      id: this.inlineEditTx.id,
      idcliente: this.ids,
      idcreador: this.tenantId,
      descripcion: this.inlineEditTx.descripcion.trim(),
      monto: Number(this.inlineEditTx.monto),
      idcategoria: this.inlineEditTx.idcategoria,
      tipo: this.inlineEditTx.tipo,
      fecha: this.inlineEditTx.fecha
    }).subscribe({
      next: (resp) => {
        this.savingInlineTx = false;
        if (resp?.ok) {
          this.inlineEditTxId = null;
          this.getmovimientos();
          this.showNotification('Movimiento actualizado en el Libro Diario', 'success');
        } else {
          this.showNotification(resp?.message || 'No se pudo actualizar el movimiento', 'error');
        }
      },
      error: () => {
        this.savingInlineTx = false;
        this.showNotification('Error al actualizar el movimiento', 'error');
      }
    });
  }

  // Edit / Reclassify Movement Modal
  showEditTxModal = false;
  savingEditTx = false;
  editTxModel = {
    id: '',
    fecha: '',
    descripcion: '',
    monto: 0,
    idcategoria: '' as any,
    tipo: 'Gasto'
  };

  get usableCategoriesList(): any[] {
    return (this.datas || []).filter((c: any) => c.tipo !== 'Grupo');
  }

  openEditTxModal(t: Transaction) {
    const matchedCat = this.usableCategoriesList.find(
      (c: any) =>
        (t.idcategoria && String(c.id) === String(t.idcategoria)) ||
        String(c.nombre || '').toLowerCase() === String(t.category || '').toLowerCase()
    );
    this.editTxModel = {
      id: t.id,
      fecha: (t.date || '').slice(0, 10),
      descripcion: t.description || '',
      monto: Number(t.amount) || 0,
      idcategoria: matchedCat ? String(matchedCat.id) : String(this.usableCategoriesList[0]?.id ?? ''),
      tipo: t.tipo || (matchedCat ? matchedCat.tipo : 'Gasto')
    };
    this.showEditTxModal = true;
  }

  onEditTxCategoryChange() {
    const cat = this.usableCategoriesList.find((c: any) => String(c.id) === String(this.editTxModel.idcategoria));
    if (cat) this.editTxModel.tipo = cat.tipo;
  }

  closeEditTxModal() {
    if (this.savingEditTx) return;
    this.showEditTxModal = false;
  }

  saveEditTx() {
    if (this.savingEditTx || !this.editTxModel.descripcion.trim() || !this.editTxModel.idcategoria) return;
    this.savingEditTx = true;
    this.dataService.actualizarMovimiento({
      id: this.editTxModel.id,
      idcliente: this.ids,
      idcreador: this.tenantId,
      descripcion: this.editTxModel.descripcion.trim(),
      monto: Number(this.editTxModel.monto),
      idcategoria: this.editTxModel.idcategoria,
      tipo: this.editTxModel.tipo,
      fecha: this.editTxModel.fecha
    }).subscribe({
      next: (resp) => {
        this.savingEditTx = false;
        if (resp?.ok) {
          this.showEditTxModal = false;
          this.getmovimientos();
          this.showNotification('Movimiento actualizado correctamente', 'success');
        } else {
          this.showNotification(resp?.message || 'No se pudo actualizar el movimiento', 'error');
        }
      },
      error: () => {
        this.savingEditTx = false;
        this.showNotification('Error al actualizar movimiento', 'error');
      }
    });
  }

  // ============ UNIVERSAL EDIT MODALS (ALL ENTITIES) ============

  // 1. Edit Client Info
  showEditClientModal = false;
  savingEditClient = false;
  editClientForm = { id: '', nombre: '', apellido: '', correo: '', usuario: '', tipo: 'juridica', password: '' };

  openEditClientModal() {
    if (!this.datos) return;
    this.editClientForm = {
      id: String(this.datos.id || this.ids),
      nombre: this.datos.nombre || '',
      apellido: this.datos.apellido || '',
      correo: this.datos.correo || '',
      usuario: this.datos.usuario || '',
      tipo: this.datos.tipo === 'natural' ? 'natural' : 'juridica',
      password: ''
    };
    this.showEditClientModal = true;
  }

  saveEditClient() {
    if (this.savingEditClient || !this.editClientForm.nombre.trim()) return;
    this.savingEditClient = true;
    this.dataService.actualizarCliente({
      ...this.editClientForm,
      password: this.editClientForm.password.trim() || undefined
    }).subscribe({
      next: (resp) => {
        this.savingEditClient = false;
        if (resp?.ok || resp?.success) {
          this.showEditClientModal = false;
          this.obtenercliente();
          this.showNotification('Datos del cliente actualizados', 'success');
        } else {
          this.showNotification('No se pudo actualizar el cliente', 'error');
        }
      },
      error: () => {
        this.savingEditClient = false;
        this.showNotification('Error al actualizar el cliente', 'error');
      }
    });
  }

  // 2. Edit Category
  showEditCatModal = false;
  savingEditCat = false;
  editCatForm = { id: '', codigo: '', nombre: '', tipo: 'Gasto' as any };

  openEditCatModal(cat: any) {
    this.editCatForm = {
      id: String(cat.id),
      codigo: cat.codigo || '',
      nombre: cat.nombre || '',
      tipo: cat.tipo || 'Gasto'
    };
    this.showEditCatModal = true;
  }

  saveEditCat() {
    if (this.savingEditCat || !this.editCatForm.nombre.trim()) return;
    this.savingEditCat = true;
    this.dataService.actualizarCategoria({
      id: this.editCatForm.id,
      idcliente: this.ids,
      idcreador: this.tenantId,
      codigo: this.editCatForm.codigo.trim() || null,
      nombre: this.editCatForm.nombre.trim(),
      tipo: this.editCatForm.tipo
    }).subscribe({
      next: (resp) => {
        this.savingEditCat = false;
        if (resp?.ok) {
          this.showEditCatModal = false;
          this.getCategoriesByTipo();
          this.getmovimientos();
          this.showNotification('Categoría actualizada correctamente', 'success');
        } else {
          this.showNotification('No se pudo actualizar la categoría', 'error');
        }
      },
      error: () => {
        this.savingEditCat = false;
        this.showNotification('Error al actualizar categoría', 'error');
      }
    });
  }

  // 3. Edit Document
  showEditDocModal = false;
  savingEditDoc = false;
  editDocForm = { id: '', nombre: '', status: 1 };

  openEditDocModal(doc: any) {
    this.editDocForm = {
      id: String(doc.id),
      nombre: doc.nombre || '',
      status: Number(doc.status) || 1
    };
    this.showEditDocModal = true;
  }

  saveEditDoc() {
    if (this.savingEditDoc || !this.editDocForm.nombre.trim()) return;
    this.savingEditDoc = true;
    this.dataService.actualizarDocumento({
      id: this.editDocForm.id,
      idcliente: this.ids,
      nombre: this.editDocForm.nombre.trim(),
      status: Number(this.editDocForm.status)
    }).subscribe({
      next: (resp) => {
        this.savingEditDoc = false;
        if (resp?.ok) {
          this.showEditDocModal = false;
          this.documentos();
          this.showNotification('Documento actualizado correctamente', 'success');
        } else {
          this.showNotification('No se pudo actualizar el documento', 'error');
        }
      },
      error: () => {
        this.savingEditDoc = false;
        this.showNotification('Error al actualizar documento', 'error');
      }
    });
  }

  // 4. Edit / Delete Invoice (CxC)
  showEditInvoiceModal = false;
  savingEditInvoice = false;
  editInvoiceForm = {
    id: '',
    cliente_final: '',
    concepto: '',
    fecha_emision: '',
    fecha_vencimiento: '',
    subtotal: 0,
    iva_porcentaje: 0,
    estado: 'Pendiente',
    fecha_pago: ''
  };

  openEditInvoiceModal(f: Invoice) {
    this.editInvoiceForm = {
      id: f.id,
      cliente_final: f.cliente_final || '',
      concepto: f.concepto || '',
      fecha_emision: (f.fecha_emision || '').slice(0, 10),
      fecha_vencimiento: (f.fecha_vencimiento || '').slice(0, 10),
      subtotal: Number(f.subtotal) || 0,
      iva_porcentaje: Number(f.iva_porcentaje) || 0,
      estado: f.estado || 'Pendiente',
      fecha_pago: (f.fecha_pago || '').slice(0, 10)
    };
    this.showEditInvoiceModal = true;
  }

  saveEditInvoice() {
    if (this.savingEditInvoice || !this.editInvoiceForm.cliente_final.trim() || !this.editInvoiceForm.concepto.trim()) return;
    this.savingEditInvoice = true;
    this.dataService.actualizarFactura({
      ...this.editInvoiceForm,
      subtotal: Number(this.editInvoiceForm.subtotal),
      iva_porcentaje: Number(this.editInvoiceForm.iva_porcentaje)
    }).subscribe({
      next: (resp) => {
        this.savingEditInvoice = false;
        if (resp?.ok) {
          this.showEditInvoiceModal = false;
          this.getFacturas();
          this.showNotification('Factura actualizada correctamente', 'success');
        } else {
          this.showNotification('No se pudo actualizar la factura', 'error');
        }
      },
      error: () => {
        this.savingEditInvoice = false;
        this.showNotification('Error al actualizar factura', 'error');
      }
    });
  }

  async eliminarFactura(f: Invoice) {
    const confirmed = await this.confirmDialog.confirm({
      title: 'Eliminar factura',
      message: `¿Eliminar la factura de ${f.cliente_final}?`,
      detail: 'Esta acción eliminará el registro de cuentas por cobrar de forma permanente.',
      confirmText: 'Sí, eliminar',
      variant: 'danger'
    });
    if (!confirmed) return;
    this.dataService.eliminarFactura({ id: f.id }).subscribe({
      next: (resp) => {
        if (resp?.ok) {
          this.getFacturas();
          this.showNotification('Factura eliminada', 'success');
        }
      },
      error: () => this.showNotification('Error al eliminar factura', 'error')
    });
  }

  // 5. Edit CxP
  showEditCxpModal = false;
  savingEditCxp = false;
  editCxpForm = {
    id: '',
    proveedor: '',
    factura: '',
    fecha_emision: '',
    fecha_vencimiento: '',
    monto: 0,
    pagado: 0,
    estado: 'Pendiente',
    observacion: ''
  };

  openEditCxpModal(p: Payable) {
    this.editCxpForm = {
      id: p.id,
      proveedor: p.proveedor || '',
      factura: p.factura || '',
      fecha_emision: (p.fecha_emision || '').slice(0, 10),
      fecha_vencimiento: (p.fecha_vencimiento || '').slice(0, 10),
      monto: Number(p.monto) || 0,
      pagado: Number(p.pagado) || 0,
      estado: p.estado || 'Pendiente',
      observacion: p.observacion || ''
    };
    this.showEditCxpModal = true;
  }

  saveEditCxp() {
    if (this.savingEditCxp || !this.editCxpForm.proveedor.trim()) return;
    this.savingEditCxp = true;
    this.dataService.actualizarCxp({
      ...this.editCxpForm,
      monto: Number(this.editCxpForm.monto),
      pagado: Number(this.editCxpForm.pagado)
    }).subscribe({
      next: (resp) => {
        this.savingEditCxp = false;
        if (resp?.ok) {
          this.showEditCxpModal = false;
          this.getCxp();
          this.showNotification('Cuenta por pagar actualizada', 'success');
        } else {
          this.showNotification('No se pudo actualizar CxP', 'error');
        }
      },
      error: () => {
        this.savingEditCxp = false;
        this.showNotification('Error al actualizar CxP', 'error');
      }
    });
  }

  // 6. Edit Fixed Asset
  showEditAssetModal = false;
  savingEditAsset = false;
  editAssetForm = {
    id: '',
    codigo: '',
    descripcion: '',
    fecha_adquisicion: '',
    costo: 0,
    valor_residual: 0,
    vida_util: 5,
    meses_transcurridos: 0,
    estado: 'En uso'
  };

  openEditAssetModal(a: FixedAsset) {
    this.editAssetForm = {
      id: a.id,
      codigo: a.codigo || '',
      descripcion: a.descripcion || '',
      fecha_adquisicion: (a.fecha_adquisicion || '').slice(0, 10),
      costo: Number(a.costo) || 0,
      valor_residual: Number(a.valor_residual) || 0,
      vida_util: Number(a.vida_util) || 5,
      meses_transcurridos: Number(a.meses_transcurridos) || 0,
      estado: a.estado || 'En uso'
    };
    this.showEditAssetModal = true;
  }

  saveEditAsset() {
    if (this.savingEditAsset || !this.editAssetForm.descripcion.trim()) return;
    this.savingEditAsset = true;
    this.dataService.actualizarActivoFijo({
      ...this.editAssetForm,
      costo: Number(this.editAssetForm.costo),
      valor_residual: Number(this.editAssetForm.valor_residual),
      vida_util: Number(this.editAssetForm.vida_util),
      meses_transcurridos: Number(this.editAssetForm.meses_transcurridos)
    }).subscribe({
      next: (resp) => {
        this.savingEditAsset = false;
        if (resp?.ok) {
          this.showEditAssetModal = false;
          this.getActivosFijos();
          this.showNotification('Activo fijo actualizado', 'success');
        } else {
          this.showNotification('No se pudo actualizar el activo', 'error');
        }
      },
      error: () => {
        this.savingEditAsset = false;
        this.showNotification('Error al actualizar activo fijo', 'error');
      }
    });
  }

  // 7. Edit / Delete Employee
  showEditEmpModal = false;
  savingEditEmp = false;
  editEmpForm = { id: '', nombre: '', apellido: '', cargo: '', salario_base: 0, fecha_ingreso: '', estado: 'Activo' };

  openEditEmpModal(e: Employee) {
    this.editEmpForm = {
      id: e.id,
      nombre: e.nombre || '',
      apellido: e.apellido || '',
      cargo: e.cargo || '',
      salario_base: Number(e.salario_base) || 0,
      fecha_ingreso: (e.fecha_ingreso || '').slice(0, 10),
      estado: e.estado || 'Activo'
    };
    this.showEditEmpModal = true;
  }

  saveEditEmp() {
    if (this.savingEditEmp || !this.editEmpForm.nombre.trim() || !this.editEmpForm.apellido.trim()) return;
    this.savingEditEmp = true;
    this.dataService.actualizarEmpleado({
      ...this.editEmpForm,
      salario_base: Number(this.editEmpForm.salario_base)
    }).subscribe({
      next: (resp) => {
        this.savingEditEmp = false;
        if (resp?.ok) {
          this.showEditEmpModal = false;
          this.getEmpleados();
          this.showNotification('Empleado actualizado correctamente', 'success');
        } else {
          this.showNotification('No se pudo actualizar el empleado', 'error');
        }
      },
      error: () => {
        this.savingEditEmp = false;
        this.showNotification('Error al actualizar empleado', 'error');
      }
    });
  }

  async eliminarEmpleado(e: Employee) {
    const confirmed = await this.confirmDialog.confirm({
      title: 'Eliminar colaborador',
      message: `¿Eliminar a ${e.nombre} ${e.apellido} de la nómina?`,
      detail: 'También se eliminarán sus pagos de planilla asociados. Esta acción no se puede deshacer.',
      confirmText: 'Sí, eliminar',
      variant: 'danger'
    });
    if (!confirmed) return;
    this.dataService.eliminarEmpleado({ id: e.id }).subscribe({
      next: (resp) => {
        if (resp?.ok) {
          this.getEmpleados();
          this.getPagosNomina();
          this.showNotification('Empleado eliminado', 'success');
        }
      },
      error: () => this.showNotification('Error al eliminar empleado', 'error')
    });
  }

  // 8. Edit / Delete Payroll Payment
  showEditPayModal = false;
  savingEditPay = false;
  editPayForm = {
    id: '',
    idempleado: '',
    periodo_inicio: '',
    periodo_fin: '',
    salario_bruto: 0,
    deducciones: 0,
    servicios_profesionales: 0,
    fecha_pago: ''
  };

  openEditPayModal(p: PayrollPayment) {
    this.editPayForm = {
      id: p.id,
      idempleado: String(p.idempleado),
      periodo_inicio: (p.periodo_inicio || '').slice(0, 10),
      periodo_fin: (p.periodo_fin || '').slice(0, 10),
      salario_bruto: Number(p.salario_bruto) || 0,
      deducciones: Number(p.deducciones) || 0,
      servicios_profesionales: Number(p.servicios_profesionales) || 0,
      fecha_pago: (p.fecha_pago || '').slice(0, 10)
    };
    this.showEditPayModal = true;
  }

  saveEditPay() {
    if (this.savingEditPay) return;
    this.savingEditPay = true;
    this.dataService.actualizarPagoNomina({
      ...this.editPayForm,
      salario_bruto: Number(this.editPayForm.salario_bruto),
      deducciones: Number(this.editPayForm.deducciones),
      servicios_profesionales: Number(this.editPayForm.servicios_profesionales) || 0
    }).subscribe({
      next: (resp) => {
        this.savingEditPay = false;
        if (resp?.ok) {
          this.showEditPayModal = false;
          this.getPagosNomina();
          this.getmovimientos();
          this.showNotification('Pago de nómina actualizado', 'success');
        } else {
          this.showNotification('No se pudo actualizar el pago', 'error');
        }
      },
      error: () => {
        this.savingEditPay = false;
        this.showNotification('Error al actualizar pago de nómina', 'error');
      }
    });
  }

  async eliminarPagoNomina(p: PayrollPayment) {
    const confirmed = await this.confirmDialog.confirm({
      title: 'Eliminar pago de nómina',
      message: `¿Eliminar este pago de nómina de ${p.nombre} ${p.apellido}?`,
      detail: 'Si el pago estaba contabilizado, también se actualizará el libro diario.',
      confirmText: 'Sí, eliminar',
      variant: 'danger'
    });
    if (!confirmed) return;
    this.dataService.eliminarPagoNomina({ id: p.id }).subscribe({
      next: (resp) => {
        if (resp?.ok) {
          this.getPagosNomina();
          this.getmovimientos();
          this.showNotification('Pago de nómina eliminado', 'success');
        }
      },
      error: () => this.showNotification('Error al eliminar pago de nómina', 'error')
    });
  }

  // 9. Edit Tax Declaration
  showEditTaxDeclModal = false;
  savingEditTaxDecl = false;
  editTaxDeclForm = {
    id: '',
    fecha: '',
    tipo_impuesto: '',
    periodo_declarado: '',
    base_imponible: 0,
    monto_declarado: 0,
    monto_pagado: 0,
    fecha_pago: '',
    referencia: '',
    banco: '',
    estado: 'Pendiente',
    observacion: ''
  };

  openEditTaxDeclModal(d: TaxDeclaration) {
    this.editTaxDeclForm = {
      id: d.id,
      fecha: (d.fecha || '').slice(0, 10),
      tipo_impuesto: d.tipo_impuesto || '',
      periodo_declarado: d.periodo_declarado || '',
      base_imponible: Number(d.base_imponible) || 0,
      monto_declarado: Number(d.monto_declarado) || 0,
      monto_pagado: Number(d.monto_pagado) || 0,
      fecha_pago: (d.fecha_pago || '').slice(0, 10),
      referencia: d.referencia || '',
      banco: d.banco || '',
      estado: d.estado || 'Pendiente',
      observacion: d.observacion || ''
    };
    this.showEditTaxDeclModal = true;
  }

  saveEditTaxDecl() {
    if (this.savingEditTaxDecl || !this.editTaxDeclForm.tipo_impuesto.trim()) return;
    this.savingEditTaxDecl = true;
    this.dataService.actualizarDeclaracionImpuesto({
      ...this.editTaxDeclForm,
      base_imponible: Number(this.editTaxDeclForm.base_imponible),
      monto_declarado: Number(this.editTaxDeclForm.monto_declarado),
      monto_pagado: Number(this.editTaxDeclForm.monto_pagado)
    }).subscribe({
      next: (resp) => {
        this.savingEditTaxDecl = false;
        if (resp?.ok) {
          this.showEditTaxDeclModal = false;
          this.getDeclaracionesImpuestos();
          this.showNotification('Declaración fiscal actualizada', 'success');
        } else {
          this.showNotification('No se pudo actualizar la declaración', 'error');
        }
      },
      error: () => {
        this.savingEditTaxDecl = false;
        this.showNotification('Error al actualizar declaración fiscal', 'error');
      }
    });
  }

  async deleteEntry(id: string) {
    const confirmed = await this.confirmDialog.confirm({
      title: 'Eliminar movimiento contable',
      message: '¿Estás seguro de eliminar este movimiento del libro diario?',
      detail: 'Se recalcularán los saldos y estados financieros del cliente.',
      confirmText: 'Sí, eliminar',
      variant: 'danger'
    });
    if (!confirmed) return;
    this.dataService.eliminarMovimiento({
      id,
      idcliente: this.ids,
      idcreador: this.tenantId
    }).subscribe({
      next: (resp) => {
        if (resp?.ok) {
          this.transactions = this.transactions.filter(t => String(t.id) !== String(id));
          this.showNotification('Movimiento eliminado correctamente', 'success');
        } else {
          this.showNotification('No se pudo eliminar el movimiento', 'error');
        }
      },
      error: () => this.showNotification('Error al eliminar movimiento', 'error')
    });
  }

  // Report Methods
  generateReport() {
    this.isGeneratingReport = true;
    setTimeout(() => {
      this.isGeneratingReport = false;
      this.activeTab = 'reports';
    }, 2000);
  }

  // Totals
  get totalIngresos() {
    return this.transactions.filter(t => t.tipo === 'Ingreso').reduce((acc, t) => acc + t.amount, 0);
  }

  get totalCostos() {
    return this.transactions.filter(t => String(t.tipo) === 'Costo').reduce((acc, t) => acc + t.amount, 0);
  }

  get totalGastos() {
    return this.transactions.filter(t => t.tipo === 'Gasto').reduce((acc, t) => acc + t.amount, 0);
  }

  get totalCostosYGastos() {
    return this.totalCostos + this.totalGastos;
  }

  get utilidadBruta() {
    return this.totalIngresos - this.totalCostos;
  }

  get utilidadNeta() {
    return this.totalIngresos - this.totalCostos - this.totalGastos;
  }

  get margenBrutoPct(): number {
    return this.totalIngresos > 0 ? Math.round((this.utilidadBruta / this.totalIngresos) * 1000) / 10 : 0;
  }

  get margenNetoPct(): number {
    return this.totalIngresos > 0 ? Math.round((this.utilidadNeta / this.totalIngresos) * 1000) / 10 : 0;
  }

  get totalBalance() {
    return this.utilidadNeta;
  }

  get totalAssets() {
    return this.transactions.filter(t => t.tipo === 'Activo').reduce((acc, t) => acc + t.amount, 0);
  }

  get totalLiabilities() {
    return this.transactions.filter(t => t.tipo === 'Pasivo').reduce((acc, t) => acc + t.amount, 0);
  }

  // Estado de Resultados: agrupa por categoría nombre
  get estadoIngresos(): { nombre: string; total: number }[] {
    const grouped: { [k: string]: number } = {};
    this.transactions.filter(t => t.tipo === 'Ingreso').forEach(t => {
      grouped[t.category] = (grouped[t.category] || 0) + t.amount;
    });
    return Object.entries(grouped)
      .map(([nombre, total]) => ({ nombre, total }))
      .sort((a, b) => b.total - a.total);
  }

  get estadoCostos(): { nombre: string; total: number }[] {
    const grouped: { [k: string]: number } = {};
    this.transactions.filter(t => String(t.tipo) === 'Costo').forEach(t => {
      grouped[t.category] = (grouped[t.category] || 0) + t.amount;
    });
    return Object.entries(grouped)
      .map(([nombre, total]) => ({ nombre, total }))
      .sort((a, b) => b.total - a.total);
  }

  get estadoGastos(): { nombre: string; total: number }[] {
    const grouped: { [k: string]: number } = {};
    this.transactions.filter(t => t.tipo === 'Gasto').forEach(t => {
      grouped[t.category] = (grouped[t.category] || 0) + t.amount;
    });
    return Object.entries(grouped)
      .map(([nombre, total]) => ({ nombre, total }))
      .sort((a, b) => b.total - a.total);
  }

  // ============ Facturación / Cuentas por Cobrar ============

  onInvoicesTab() {
    this.getFacturas();
    if (!this.taxConfig) this.getConfigImpuestos();
  }

  getFacturas() {
    const data = { idcliente: this.ids, idcreador: this.tenantId };
    this.dataService.getFacturas(data).subscribe(resp => {
      if (resp.ok === true) {
        this.invoices = resp.data.map((row: any) => ({
          id: String(row.id),
          idcliente: String(row.idcliente),
          idcreador: String(row.idcreador),
          cliente_final: row.cliente_final,
          concepto: row.concepto,
          fecha_emision: row.fecha_emision,
          fecha_vencimiento: row.fecha_vencimiento,
          subtotal: Number(row.subtotal),
          iva_porcentaje: Number(row.iva_porcentaje),
          iva_monto: Number(row.iva_monto),
          total: Number(row.total),
          estado: row.estado,
          fecha_pago: row.fecha_pago
        }));
      }
    });
  }

  crearFactura() {
    if (!this.newInvoice.cliente_final || !this.newInvoice.concepto || !this.newInvoice.fecha_vencimiento || !this.newInvoice.subtotal) return;

    const data = {
      idcliente: this.ids,
      idcreador: this.tenantId,
      cliente_final: this.newInvoice.cliente_final,
      concepto: this.newInvoice.concepto,
      fecha_emision: this.newInvoice.fecha_emision,
      fecha_vencimiento: this.newInvoice.fecha_vencimiento,
      subtotal: this.newInvoice.subtotal,
      iva_porcentaje: this.newInvoice.iva_porcentaje
    };

    this.dataService.crearFactura(data).subscribe(resp => {
      if (resp.ok === true) {
        this.getFacturas();
        this.newInvoice = {
          cliente_final: '',
          concepto: '',
          fecha_emision: new Date().toISOString().split('T')[0],
          fecha_vencimiento: '',
          subtotal: 0,
          iva_porcentaje: this.taxConfigForm.iva_porcentaje
        };
      }
    });
  }

  marcarFacturaPagada(factura: Invoice) {
    this.dataService.marcarFacturaPagada({ id: factura.id }).subscribe(resp => {
      if (resp.ok === true) this.getFacturas();
    });
  }

  anularFactura(factura: Invoice) {
    this.dataService.anularFactura({ id: factura.id }).subscribe(resp => {
      if (resp.ok === true) this.getFacturas();
    });
  }

  descargarFacturaPDF(factura: Invoice) {
    this.dataService.exportFacturaPDF({ id: factura.id }).subscribe({
      next: (blob: Blob) => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `factura_${factura.id}.pdf`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
      },
      error: (err: any) => console.error(err)
    });
  }

  get newInvoiceIvaMonto(): number {
    return Math.round((this.newInvoice.subtotal * this.newInvoice.iva_porcentaje / 100) * 100) / 100;
  }

  get newInvoiceTotal(): number {
    return Math.round((this.newInvoice.subtotal + this.newInvoiceIvaMonto) * 100) / 100;
  }

  get totalFacturado(): number {
    return this.invoices.reduce((acc, f) => acc + f.total, 0);
  }

  get totalCobrado(): number {
    return this.invoices.filter(f => f.estado === 'Pagada').reduce((acc, f) => acc + f.total, 0);
  }

  get totalPendiente(): number {
    return this.invoices.filter(f => f.estado === 'Pendiente').reduce((acc, f) => acc + f.total, 0);
  }

  get totalVencido(): number {
    return this.invoices.filter(f => f.estado === 'Vencida').reduce((acc, f) => acc + f.total, 0);
  }

  get facturasPendientesOVencidas(): Invoice[] {
    return this.invoices.filter(f => f.estado === 'Pendiente' || f.estado === 'Vencida');
  }

  get agingBuckets() {
    const hoy = new Date();
    const buckets = { b0_30: 0, b31_60: 0, b61_90: 0, b90mas: 0 };
    this.facturasPendientesOVencidas.forEach(f => {
      const dias = Math.floor((hoy.getTime() - new Date(f.fecha_vencimiento).getTime()) / 86400000);
      if (dias <= 30) buckets.b0_30 += f.total;
      else if (dias <= 60) buckets.b31_60 += f.total;
      else if (dias <= 90) buckets.b61_90 += f.total;
      else buckets.b90mas += f.total;
    });
    return buckets;
  }

  get totalPorCobrar(): number {
    return this.facturasPendientesOVencidas.reduce((acc, f) => acc + f.total, 0);
  }

  // ============ Nómina ============

  onPayrollTab() {
    this.getEmpleados();
    this.getPagosNomina();
  }

  getEmpleados() {
    const data = { idcliente: this.ids, idcreador: this.tenantId };
    this.dataService.getEmpleados(data).subscribe(resp => {
      if (resp.ok === true) {
        this.employees = resp.data.map((row: any) => ({
          id: String(row.id),
          idcliente: String(row.idcliente),
          idcreador: String(row.idcreador),
          nombre: row.nombre,
          apellido: row.apellido,
          cargo: row.cargo,
          salario_base: Number(row.salario_base),
          fecha_ingreso: row.fecha_ingreso,
          estado: row.estado
        }));
      }
    });
  }

  crearEmpleado() {
    if (!this.newEmployee.nombre || !this.newEmployee.apellido || !this.newEmployee.salario_base) return;

    const data = {
      idcliente: this.ids,
      idcreador: this.tenantId,
      nombre: this.newEmployee.nombre,
      apellido: this.newEmployee.apellido,
      cargo: this.newEmployee.cargo,
      salario_base: this.newEmployee.salario_base,
      fecha_ingreso: this.newEmployee.fecha_ingreso
    };

    this.dataService.crearEmpleado(data).subscribe(resp => {
      if (resp.ok === true) {
        this.getEmpleados();
        this.newEmployee = {
          nombre: '',
          apellido: '',
          cargo: '',
          salario_base: 0,
          fecha_ingreso: new Date().toISOString().split('T')[0]
        };
      }
    });
  }

  cambiarEstadoEmpleado(empleado: Employee) {
    const nuevoEstado = empleado.estado === 'Activo' ? 'Inactivo' : 'Activo';
    this.dataService.cambiarEstadoEmpleado({ id: empleado.id, estado: nuevoEstado }).subscribe(resp => {
      if (resp.ok === true) this.getEmpleados();
    });
  }

  getPagosNomina() {
    const data = { idcliente: this.ids, idcreador: this.tenantId };
    this.dataService.getPagosNomina(data).subscribe(resp => {
      if (resp.ok === true) {
        this.payrollPayments = resp.data.map((row: any) => ({
          id: String(row.id),
          idempleado: String(row.idempleado),
          idcliente: String(row.idcliente),
          idcreador: String(row.idcreador),
          nombre: row.nombre,
          apellido: row.apellido,
          periodo_inicio: row.periodo_inicio,
          periodo_fin: row.periodo_fin,
          salario_bruto: Number(row.salario_bruto),
          deducciones: Number(row.deducciones),
          servicios_profesionales: Number(row.servicios_profesionales || 0),
          salario_neto: Number(row.salario_neto),
          fecha_pago: row.fecha_pago,
          idmovimiento: row.idmovimiento != null ? String(row.idmovimiento) : null
        }));
      }
    });
  }

  onEmployeeSelectedForPayroll() {
    const emp = this.employees.find(e => e.id === this.newPayrollPayment.idempleado);
    if (emp) this.newPayrollPayment.salario_bruto = emp.salario_base;
  }

  registrarPagoNomina() {
    if (!this.newPayrollPayment.idempleado || !this.newPayrollPayment.periodo_inicio || !this.newPayrollPayment.periodo_fin || !this.newPayrollPayment.salario_bruto) return;

    const data = {
      idempleado: this.newPayrollPayment.idempleado,
      idcliente: this.ids,
      idcreador: this.tenantId,
      periodo_inicio: this.newPayrollPayment.periodo_inicio,
      periodo_fin: this.newPayrollPayment.periodo_fin,
      salario_bruto: this.newPayrollPayment.salario_bruto,
      deducciones: this.newPayrollPayment.deducciones,
      servicios_profesionales: Number(this.newPayrollPayment.servicios_profesionales) || 0,
      fecha_pago: this.newPayrollPayment.fecha_pago,
      reflejarEnContabilidad: this.newPayrollPayment.reflejarEnContabilidad
    };

    this.dataService.registrarPagoNomina(data).subscribe(resp => {
      if (resp.ok === true) {
        this.getPagosNomina();
        if (this.newPayrollPayment.reflejarEnContabilidad) this.getmovimientos();
        this.newPayrollPayment = {
          idempleado: null,
          periodo_inicio: '',
          periodo_fin: '',
          salario_bruto: 0,
          deducciones: 0,
          servicios_profesionales: 0,
          fecha_pago: new Date().toISOString().split('T')[0],
          reflejarEnContabilidad: true
        };
      }
    });
  }

  get totalNominaPagada(): number {
    return this.filteredPayrollPayments.reduce((acc, p) => acc + p.salario_neto, 0);
  }

  get payrollFilteredTotals(): { bruto: number; deducciones: number; servProf: number; neto: number } {
    return this.filteredPayrollPayments.reduce(
      (acc, p) => ({
        bruto: acc.bruto + (Number(p.salario_bruto) || 0),
        deducciones: acc.deducciones + (Number(p.deducciones) || 0),
        servProf: acc.servProf + (Number(p.servicios_profesionales) || 0),
        neto: acc.neto + (Number(p.salario_neto) || 0)
      }),
      { bruto: 0, deducciones: 0, servProf: 0, neto: 0 }
    );
  }

  limpiarFiltroNomina(): void {
    this.payrollPeriodFilter = 'ALL';
    this.payrollDateFrom = '';
    this.payrollDateTo = '';
    this.payrollSearch = '';
  }

  get payrollAvailablePeriods(): { key: string; label: string; count: number }[] {
    const map = new Map<string, { key: string; label: string; count: number }>();
    for (const p of this.payrollPayments || []) {
      const ini = String(p.periodo_inicio || '').slice(0, 10);
      const fin = String(p.periodo_fin || '').slice(0, 10);
      if (!ini || !fin) continue;
      const key = `${ini}|${fin}`;
      const existing = map.get(key);
      if (existing) {
        existing.count++;
      } else {
        map.set(key, { key, label: `${ini} al ${fin}`, count: 1 });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.key.localeCompare(a.key));
  }

  exportarPlanillaExcel(usarFiltroActivo = true): void {
    const allEmployees = this.employees || [];
    const allPayments = this.payrollPayments || [];
    const hasFilter = usarFiltroActivo && (this.payrollPeriodFilter !== 'ALL' || !!this.payrollSearch.trim() || !!this.payrollDateFrom || !!this.payrollDateTo);
    const pagos = hasFilter ? this.filteredPayrollPayments : allPayments;

    if (allEmployees.length === 0 && pagos.length === 0) {
      this.showNotification('No hay colaboradores ni pagos de planilla para exportar.', 'error');
      return;
    }

    const round2 = (n: any) => Math.round((Number(n) || 0) * 100) / 100;
    const fmtDate = (d: any) => (d ? String(d).slice(0, 10) : '');

    const empMap = new Map<string, Employee>();
    for (const e of allEmployees) {
      empMap.set(String(e.id), e);
    }

    const companyName = this.datos?.nombre
      ? `${this.datos.nombre}${this.datos.apellido ? ' ' + this.datos.apellido : ''}`.trim()
      : 'Cliente';
    const today = new Date().toISOString().split('T')[0];

    let periodLabel = 'Todos los períodos';
    let periodTag = 'Completa';
    if (hasFilter && this.payrollPeriodFilter !== 'ALL') {
      const [ini, fin] = this.payrollPeriodFilter.split('|');
      periodLabel = `Período ${ini} al ${fin}`;
      periodTag = `${ini}_a_${fin}`;
    } else if (hasFilter && (this.payrollDateFrom || this.payrollDateTo)) {
      periodLabel = `Fechas de pago ${this.payrollDateFrom || 'inicio'} al ${this.payrollDateTo || 'hoy'}`;
      periodTag = `${this.payrollDateFrom || 'inicio'}_a_${this.payrollDateTo || 'hoy'}`;
    } else if (hasFilter && this.payrollSearch.trim()) {
      periodLabel = `Filtro búsqueda: "${this.payrollSearch.trim()}"`;
      periodTag = 'Filtrada';
    }

    const activeEmployees = allEmployees.filter(e => (e.estado || 'Activo') === 'Activo');
    const nominaMensualBase = round2(activeEmployees.reduce((s, e) => s + (Number(e.salario_base) || 0), 0));
    const totalBruto = round2(pagos.reduce((s, p) => s + (Number(p.salario_bruto) || 0), 0));
    const totalDeducciones = round2(pagos.reduce((s, p) => s + (Number(p.deducciones) || 0), 0));
    const totalNetoPlanilla = round2(pagos.reduce((s, p) => s + ((Number(p.salario_bruto) || 0) - (Number(p.deducciones) || 0)), 0));
    const totalServProf = round2(pagos.reduce((s, p) => s + (Number(p.servicios_profesionales) || 0), 0));
    const totalNetoPagar = round2(pagos.reduce((s, p) => s + (Number(p.salario_neto) || 0), 0));

    // Aportes patronales estimados (referencia Panamá sobre salario bruto de planilla)
    const cssPatronalEst = round2(totalBruto * 0.1225);
    const sePatronalEst = round2(totalBruto * 0.015);
    const riesgosProfEst = round2(totalBruto * 0.015);
    const totalAportesPatronalesEst = round2(cssPatronalEst + sePatronalEst + riesgosProfEst);
    const costoTotalEmpresaEst = round2(totalBruto + totalAportesPatronalesEst + totalServProf);

    const wb = XLSX.utils.book_new();

    const formatCurrencyCells = (ws: XLSX.WorkSheet, colIndices: number[], startRow: number) => {
      if (!ws['!ref']) return;
      const range = XLSX.utils.decode_range(ws['!ref']);
      for (let r = startRow; r <= range.e.r; r++) {
        for (const c of colIndices) {
          const ref = XLSX.utils.encode_cell({ r, c });
          const cell = ws[ref];
          if (cell && typeof cell.v === 'number') {
            cell.z = '$#,##0.00';
          }
        }
      }
    };

    // ---- HOJA 1: Resumen_Planilla ----
    const periodMap = new Map<string, {
      ini: string;
      fin: string;
      count: number;
      bruto: number;
      deducciones: number;
      netoPlanilla: number;
      servProf: number;
      netoTotal: number;
      contabilizados: number;
    }>();

    for (const p of pagos) {
      const ini = fmtDate(p.periodo_inicio) || 'Sin fecha';
      const fin = fmtDate(p.periodo_fin) || 'Sin fecha';
      const key = `${ini}|${fin}`;
      const bruto = Number(p.salario_bruto) || 0;
      const ded = Number(p.deducciones) || 0;
      const sp = Number(p.servicios_profesionales) || 0;
      const neto = Number(p.salario_neto) || 0;
      const cur = periodMap.get(key) || {
        ini, fin, count: 0, bruto: 0, deducciones: 0, netoPlanilla: 0, servProf: 0, netoTotal: 0, contabilizados: 0
      };
      cur.count++;
      cur.bruto = round2(cur.bruto + bruto);
      cur.deducciones = round2(cur.deducciones + ded);
      cur.netoPlanilla = round2(cur.netoPlanilla + (bruto - ded));
      cur.servProf = round2(cur.servProf + sp);
      cur.netoTotal = round2(cur.netoTotal + neto);
      if (p.idmovimiento) cur.contabilizados++;
      periodMap.set(key, cur);
    }

    const resumenRows: any[][] = [
      ['REPORTE DETALLADO DE NÓMINA Y PLANILLA — NOX CONTABLE'],
      ['Empresa / Cliente', companyName, '', 'Fecha de Generación', today],
      ['Correo', this.datos?.correo || '—', '', 'Filtro Aplicado', periodLabel],
      [],
      ['RESUMEN EJECUTIVO', 'VALOR', 'DETALLE'],
      ['Colaboradores Activos', activeEmployees.length, `de ${allEmployees.length} registrado(s)`],
      ['Nómina Mensual Base (Activos)', nominaMensualBase, `Quincena base estimada: $${round2(nominaMensualBase / 2).toFixed(2)}`],
      ['Pagos Incluidos en Reporte', pagos.length, `${pagos.filter(p => !!p.idmovimiento).length} contabilizado(s)`],
      ['Total Salario Bruto', totalBruto, 'Suma de salarios brutos del período'],
      ['Total Deducciones', totalDeducciones, 'CSS, Seguro Educativo, ISR y otras deducciones'],
      ['Total Salario Neto Planilla', totalNetoPlanilla, 'Salario Bruto - Deducciones'],
      ['Total Servicios Profesionales', totalServProf, 'Pagos adicionales sin deducciones legales'],
      ['TOTAL NETO A PAGAR', totalNetoPagar, 'Total líquido recibido por colaboradores'],
      [],
      ['ESTIMACIÓN REFERENCIAL APORTES PATRONALES (PANAMÁ)', 'MONTO EST.', 'BASE DE CÁLCULO'],
      ['CSS Patronal (12.25%)', cssPatronalEst, 'Sobre Salario Bruto de Planilla'],
      ['Seguro Educativo Patronal (1.50%)', sePatronalEst, 'Sobre Salario Bruto de Planilla'],
      ['Riesgos Profesionales Ref. (1.50%)', riesgosProfEst, 'Tasa referencial promedio'],
      ['Total Aportes Patronales Estimados', totalAportesPatronalesEst, '15.25% referencial sobre bruto'],
      ['Costo Total Empresa Estimado', costoTotalEmpresaEst, 'Salario Bruto + Aportes Patronales + Serv. Prof.'],
      [],
      ['RESUMEN POR PERÍODO / QUINCENA'],
      ['Período Inicio', 'Período Fin', 'Pagos', 'Salario Bruto', 'Deducciones', 'Neto Planilla', 'Serv. Prof.', 'Total Neto', 'Contabilizados']
    ];

    const periodList = Array.from(periodMap.values()).sort((a, b) => b.ini.localeCompare(a.ini));
    for (const per of periodList) {
      resumenRows.push([
        per.ini,
        per.fin,
        per.count,
        per.bruto,
        per.deducciones,
        per.netoPlanilla,
        per.servProf,
        per.netoTotal,
        `${per.contabilizados}/${per.count}`
      ]);
    }
    if (periodList.length > 0) {
      resumenRows.push([
        'TOTALES',
        '',
        pagos.length,
        totalBruto,
        totalDeducciones,
        totalNetoPlanilla,
        totalServProf,
        totalNetoPagar,
        `${pagos.filter(p => !!p.idmovimiento).length}/${pagos.length}`
      ]);
    }

    const wsResumen = XLSX.utils.aoa_to_sheet(resumenRows);
    wsResumen['!cols'] = [
      { wch: 36 }, { wch: 18 }, { wch: 12 }, { wch: 16 }, { wch: 16 }, { wch: 16 }, { wch: 16 }, { wch: 16 }, { wch: 16 }
    ];
    // Formatear montos en KPIs (filas 6-12 y 15-19, col B = 1) y tabla de períodos (desde fila 23, cols D..H = 3..7)
    for (const r of [6, 8, 9, 10, 11, 12, 15, 16, 17, 18, 19]) {
      const ref = XLSX.utils.encode_cell({ r, c: 1 });
      if (wsResumen[ref] && typeof wsResumen[ref].v === 'number') wsResumen[ref].z = '$#,##0.00';
    }
    formatCurrencyCells(wsResumen, [3, 4, 5, 6, 7], 23);
    XLSX.utils.book_append_sheet(wb, wsResumen, 'Resumen_Planilla');

    // ---- HOJA 2: Detalle_Pagos ----
    const pagosRows: any[][] = [[
      '#', 'ID Pago', 'Colaborador', 'Cargo', 'Período Inicio', 'Período Fin', 'Fecha Pago',
      'Salario Bruto', 'Deducciones', 'Neto Planilla', 'Servicios Profesionales', 'Total Neto a Recibir',
      'Contabilizado', 'ID Asiento'
    ]];

    pagos.forEach((p, idx) => {
      const emp = empMap.get(String(p.idempleado));
      const fullName = `${p.nombre || emp?.nombre || ''} ${p.apellido || emp?.apellido || ''}`.trim() || `Empleado #${p.idempleado}`;
      const bruto = round2(p.salario_bruto);
      const ded = round2(p.deducciones);
      const sp = round2(p.servicios_profesionales || 0);
      const netoPlanilla = round2(bruto - ded);
      const netoTotal = round2(p.salario_neto);
      pagosRows.push([
        idx + 1,
        p.id,
        fullName,
        emp?.cargo || '—',
        fmtDate(p.periodo_inicio),
        fmtDate(p.periodo_fin),
        fmtDate(p.fecha_pago),
        bruto,
        ded,
        netoPlanilla,
        sp,
        netoTotal,
        p.idmovimiento ? 'Sí' : 'No',
        p.idmovimiento || ''
      ]);
    });

    if (pagos.length > 0) {
      pagosRows.push([
        '', '', 'TOTALES', '', '', '', `${pagos.length} pago(s)`,
        totalBruto, totalDeducciones, totalNetoPlanilla, totalServProf, totalNetoPagar, '', ''
      ]);
    }

    const wsPagos = XLSX.utils.aoa_to_sheet(pagosRows);
    wsPagos['!cols'] = [
      { wch: 6 }, { wch: 10 }, { wch: 28 }, { wch: 22 }, { wch: 14 }, { wch: 14 }, { wch: 14 },
      { wch: 15 }, { wch: 15 }, { wch: 15 }, { wch: 22 }, { wch: 20 }, { wch: 14 }, { wch: 12 }
    ];
    formatCurrencyCells(wsPagos, [7, 8, 9, 10, 11], 1);
    XLSX.utils.book_append_sheet(wb, wsPagos, 'Detalle_Pagos');

    // ---- HOJA 3: Resumen_Colaboradores ----
    const byEmpMap = new Map<string, {
      nombre: string;
      cargo: string;
      estado: string;
      salarioBase: number;
      cantPagos: number;
      bruto: number;
      deducciones: number;
      netoPlanilla: number;
      servProf: number;
      netoTotal: number;
    }>();

    for (const e of allEmployees) {
      byEmpMap.set(String(e.id), {
        nombre: `${e.nombre || ''} ${e.apellido || ''}`.trim(),
        cargo: e.cargo || '—',
        estado: e.estado || 'Activo',
        salarioBase: round2(e.salario_base),
        cantPagos: 0,
        bruto: 0,
        deducciones: 0,
        netoPlanilla: 0,
        servProf: 0,
        netoTotal: 0
      });
    }

    for (const p of pagos) {
      const key = String(p.idempleado);
      const existing = byEmpMap.get(key) || {
        nombre: `${p.nombre || ''} ${p.apellido || ''}`.trim() || `Empleado #${key}`,
        cargo: '—',
        estado: 'Activo',
        salarioBase: 0,
        cantPagos: 0,
        bruto: 0,
        deducciones: 0,
        netoPlanilla: 0,
        servProf: 0,
        netoTotal: 0
      };
      const bruto = Number(p.salario_bruto) || 0;
      const ded = Number(p.deducciones) || 0;
      const sp = Number(p.servicios_profesionales) || 0;
      const neto = Number(p.salario_neto) || 0;
      existing.cantPagos++;
      existing.bruto = round2(existing.bruto + bruto);
      existing.deducciones = round2(existing.deducciones + ded);
      existing.netoPlanilla = round2(existing.netoPlanilla + (bruto - ded));
      existing.servProf = round2(existing.servProf + sp);
      existing.netoTotal = round2(existing.netoTotal + neto);
      byEmpMap.set(key, existing);
    }

    const resEmpRows: any[][] = [[
      'Colaborador', 'Cargo', 'Estado', 'Salario Mensual Base', 'Cant. Pagos',
      'Total Bruto', 'Total Deducciones', 'Total Neto Planilla', 'Total Serv. Prof.', 'Total Neto Recibido'
    ]];
    const empSummaryList = Array.from(byEmpMap.values());
    for (const item of empSummaryList) {
      resEmpRows.push([
        item.nombre, item.cargo, item.estado, item.salarioBase, item.cantPagos,
        item.bruto, item.deducciones, item.netoPlanilla, item.servProf, item.netoTotal
      ]);
    }
    if (empSummaryList.length > 0) {
      resEmpRows.push([
        'TOTALES', '', `${activeEmployees.length} activo(s)`, nominaMensualBase, pagos.length,
        totalBruto, totalDeducciones, totalNetoPlanilla, totalServProf, totalNetoPagar
      ]);
    }

    const wsResEmp = XLSX.utils.aoa_to_sheet(resEmpRows);
    wsResEmp['!cols'] = [
      { wch: 28 }, { wch: 22 }, { wch: 12 }, { wch: 20 }, { wch: 13 },
      { wch: 15 }, { wch: 17 }, { wch: 18 }, { wch: 17 }, { wch: 19 }
    ];
    formatCurrencyCells(wsResEmp, [3, 5, 6, 7, 8, 9], 1);
    XLSX.utils.book_append_sheet(wb, wsResEmp, 'Resumen_Colaboradores');

    // ---- HOJA 4: Colaboradores ----
    const empRows: any[][] = [[
      '#', 'ID', 'Nombre', 'Apellido', 'Nombre Completo', 'Cargo / Cédula',
      'Salario Mensual Base', 'Quincena Estimada', 'Fecha Ingreso', 'Estado'
    ]];
    allEmployees.forEach((e, idx) => {
      const base = round2(e.salario_base);
      empRows.push([
        idx + 1,
        e.id,
        e.nombre || '',
        e.apellido || '',
        `${e.nombre || ''} ${e.apellido || ''}`.trim(),
        e.cargo || '—',
        base,
        round2(base / 2),
        fmtDate(e.fecha_ingreso),
        e.estado || 'Activo'
      ]);
    });
    if (allEmployees.length > 0) {
      empRows.push([
        '', '', '', '', `TOTAL ACTIVOS (${activeEmployees.length})`, '',
        nominaMensualBase, round2(nominaMensualBase / 2), '', ''
      ]);
    }

    const wsEmp = XLSX.utils.aoa_to_sheet(empRows);
    wsEmp['!cols'] = [
      { wch: 6 }, { wch: 10 }, { wch: 18 }, { wch: 18 }, { wch: 28 }, { wch: 24 },
      { wch: 20 }, { wch: 18 }, { wch: 14 }, { wch: 12 }
    ];
    formatCurrencyCells(wsEmp, [6, 7], 1);
    XLSX.utils.book_append_sheet(wb, wsEmp, 'Colaboradores');

    const safeName = (this.datos?.nombre || 'Cliente').replace(/[^a-zA-Z0-9_-]/g, '_');
    const fileName = `Planilla_${safeName}_${periodTag}_${today}.xlsx`;
    XLSX.writeFile(wb, fileName);
    this.showNotification(`Planilla exportada: ${fileName} (${pagos.length} pago(s), ${allEmployees.length} colaborador(es))`, 'success');
  }

  // ============ Importador Excel de Nómina / Planilla ============

  async onPayrollExcelSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    this.payrollImportParsing = true;
    this.payrollImportFile = file;
    this.payrollImportArchiveDoc = true;
    try {
      const parsed = await this.excelAiService.parsePayrollFile(file, file.name);
      if (!parsed.isPayroll && parsed.masterEmployees.length === 0 && parsed.payments.length === 0) {
        this.showNotification(
          'No se detectaron tablas de nómina o colaboradores en ese archivo Excel. Verifica que incluya hojas como PLANILLA, COLABORADORES o columnas de Empleado y Salario.',
          'error'
        );
        this.payrollImportFile = null;
        return;
      }
      this.payrollImportResult = parsed;
      this.payrollImportPeriodFilter = 'ALL';
      this.payrollImportView = parsed.payments.length > 0 ? 'pagos' : 'empleados';
      this.showNotification(
        `Planilla leída: ${parsed.kpis.activeEmployees} colaboradores activos · ${parsed.payments.length} pagos · Costo quincena $${parsed.kpis.quincenaCostoTotal.toFixed(2)}.`,
        'success'
      );
    } catch (err: any) {
      this.showNotification(err?.message || 'No se pudo leer el archivo Excel de nómina.', 'error');
      this.payrollImportFile = null;
    } finally {
      this.payrollImportParsing = false;
    }
  }

  openPayrollImportFromAiDoc(item: DocumentAnalysisItem) {
    if (!item?.payrollData) return;
    this.activeTab = 'payroll';
    this.onPayrollTab();
    this.payrollImportResult = item.payrollData;
    this.payrollImportFile = null;
    this.payrollImportArchiveDoc = false;
    this.payrollImportPeriodFilter = 'ALL';
    this.payrollImportView = item.payrollData.payments.length > 0 ? 'pagos' : 'empleados';
  }

  cancelPayrollImport() {
    this.payrollImportResult = null;
    this.payrollImportFile = null;
    this.payrollImportProgress = '';
  }

  get filteredPayrollImportPayments(): ExcelEmployeeProposal[] {
    if (!this.payrollImportResult) return [];
    const list = this.payrollImportResult.payments;
    if (this.payrollImportPeriodFilter === 'ALL') return list;
    return list.filter(
      p => (p.periodo || `${p.periodo_inicio}..${p.periodo_fin}`) === this.payrollImportPeriodFilter
    );
  }

  get selectedPayrollImportEmployees(): PayrollMasterEmployee[] {
    if (!this.payrollImportResult) return [];
    return this.payrollImportResult.masterEmployees.filter(e => e.selected);
  }

  get selectedPayrollImportPayments(): ExcelEmployeeProposal[] {
    return this.filteredPayrollImportPayments.filter(p => p.selected);
  }

  get selectedPayrollImportBruto(): number {
    return this.selectedPayrollImportPayments.reduce((s, p) => s + p.salario_base, 0);
  }

  get selectedPayrollImportNeto(): number {
    return this.selectedPayrollImportPayments.reduce(
      (s, p) => s + p.salario_neto + (this.payrollImportIncludeServProf ? (p.servicios_profesionales || 0) : 0),
      0
    );
  }

  toggleAllPayrollImportPayments(checked: boolean) {
    for (const p of this.filteredPayrollImportPayments) {
      p.selected = checked;
    }
  }

  toggleAllPayrollImportEmployees(checked: boolean) {
    if (!this.payrollImportResult) return;
    for (const e of this.payrollImportResult.masterEmployees) {
      e.selected = checked;
    }
  }

  private normalizeEmpName(nombre: string, apellido: string): string {
    return `${nombre || ''} ${apellido || ''}`
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  async applyPayrollExcelImport() {
    if (!this.payrollImportResult || this.payrollImportSaving) return;

    const selectedEmps = this.selectedPayrollImportEmployees;
    const selectedPays = this.selectedPayrollImportPayments;
    if (selectedEmps.length === 0 && selectedPays.length === 0) {
      this.showNotification('Selecciona al menos un colaborador o un pago de planilla para importar.', 'error');
      return;
    }

    this.payrollImportSaving = true;
    this.payrollImportProgress = 'Sincronizando colaboradores existentes...';

    let createdEmps = 0;
    let createdPays = 0;
    let skippedDuplicatePays = 0;
    let errors = 0;

    try {
      // 1. Refresh existing employees & payroll payments from backend
      const [empResp, payResp] = await Promise.all([
        firstValueFrom(this.dataService.getEmpleados({ idcliente: this.ids, idcreador: this.tenantId })),
        firstValueFrom(this.dataService.getPagosNomina({ idcliente: this.ids, idcreador: this.tenantId }))
      ]);

      let currentEmployees: Employee[] = empResp?.ok
        ? (empResp.data || []).map((row: any) => ({
            id: String(row.id),
            idcliente: String(row.idcliente),
            idcreador: String(row.idcreador),
            nombre: row.nombre,
            apellido: row.apellido,
            cargo: row.cargo,
            salario_base: Number(row.salario_base),
            fecha_ingreso: row.fecha_ingreso,
            estado: row.estado
          }))
        : [...this.employees];

      const existingPayKeys = new Set<string>(
        (payResp?.ok ? payResp.data || [] : this.payrollPayments).map((p: any) => {
          const ini = String(p.periodo_inicio || '').slice(0, 10);
          const fin = String(p.periodo_fin || '').slice(0, 10);
          return `${String(p.idempleado)}|${ini}|${fin}`;
        })
      );

      // 2. Gather unique employees to ensure exist (selected master + referenced by selected payments)
      const empsToEnsureMap = new Map<string, { nombre: string; apellido: string; cargo: string; salario_base: number; fecha_ingreso: string }>();
      for (const e of selectedEmps) {
        const key = this.normalizeEmpName(e.nombre, e.apellido);
        empsToEnsureMap.set(key, {
          nombre: e.nombre,
          apellido: e.apellido || '-',
          cargo: e.cargo || 'Colaborador',
          salario_base: e.salario_mensual > 0 ? e.salario_mensual : Math.round((e.tasa_hora * 196) * 100) / 100,
          fecha_ingreso: e.fecha_ingreso || new Date().toISOString().split('T')[0]
        });
      }
      for (const p of selectedPays) {
        const key = this.normalizeEmpName(p.nombre, p.apellido);
        if (!empsToEnsureMap.has(key)) {
          empsToEnsureMap.set(key, {
            nombre: p.nombre,
            apellido: p.apellido || '-',
            cargo: p.cargo || 'Colaborador',
            salario_base: p.salario_mensual && p.salario_mensual > 0 ? p.salario_mensual : p.salario_base,
            fecha_ingreso: p.fecha_ingreso || new Date().toISOString().split('T')[0]
          });
        }
      }

      const empsToCreate = Array.from(empsToEnsureMap.entries()).filter(
        ([key]) => !currentEmployees.some(ce => this.normalizeEmpName(ce.nombre, ce.apellido) === key)
      );

      for (let i = 0; i < empsToCreate.length; i++) {
        const [, e] = empsToCreate[i];
        this.payrollImportProgress = `Creando colaborador ${i + 1}/${empsToCreate.length}: ${e.nombre} ${e.apellido}...`;
        try {
          const resp = await firstValueFrom(
            this.dataService.crearEmpleado({
              idcliente: this.ids,
              idcreador: this.tenantId,
              nombre: e.nombre,
              apellido: e.apellido,
              cargo: e.cargo,
              salario_base: e.salario_base,
              fecha_ingreso: e.fecha_ingreso
            })
          );
          if (resp?.ok) createdEmps++;
          else errors++;
        } catch {
          errors++;
        }
      }

      // Reload employees once after creation so we have real DB ids
      if (createdEmps > 0) {
        const refreshed = await firstValueFrom(
          this.dataService.getEmpleados({ idcliente: this.ids, idcreador: this.tenantId })
        );
        if (refreshed?.ok) {
          currentEmployees = (refreshed.data || []).map((row: any) => ({
            id: String(row.id),
            idcliente: String(row.idcliente),
            idcreador: String(row.idcreador),
            nombre: row.nombre,
            apellido: row.apellido,
            cargo: row.cargo,
            salario_base: Number(row.salario_base),
            fecha_ingreso: row.fecha_ingreso,
            estado: row.estado
          }));
        }
      }

      // 3. Register selected payroll payments (deduplicated by employee + period)
      for (let i = 0; i < selectedPays.length; i++) {
        const p = selectedPays[i];
        this.payrollImportProgress = `Registrando pago ${i + 1}/${selectedPays.length}: ${p.nombre} ${p.apellido}...`;
        const key = this.normalizeEmpName(p.nombre, p.apellido);
        const emp = currentEmployees.find(ce => this.normalizeEmpName(ce.nombre, ce.apellido) === key);
        if (!emp) {
          errors++;
          continue;
        }
        const payKey = `${emp.id}|${p.periodo_inicio.slice(0, 10)}|${p.periodo_fin.slice(0, 10)}`;
        if (existingPayKeys.has(payKey)) {
          skippedDuplicatePays++;
          continue;
        }
        try {
          const resp = await firstValueFrom(
            this.dataService.registrarPagoNomina({
              idempleado: emp.id,
              idcliente: this.ids,
              idcreador: this.tenantId,
              periodo_inicio: p.periodo_inicio,
              periodo_fin: p.periodo_fin,
              salario_bruto: p.salario_base,
              deducciones: p.deducciones,
              servicios_profesionales: this.payrollImportIncludeServProf ? (p.servicios_profesionales || 0) : 0,
              fecha_pago: p.fecha_pago,
              reflejarEnContabilidad: this.payrollImportReflectAccounting
            })
          );
          if (resp?.ok) {
            createdPays++;
            existingPayKeys.add(payKey);
          } else {
            errors++;
          }
        } catch {
          errors++;
        }
      }

      // 4. Archive Excel in Documentos with status=3 (Procesado) if requested
      if (this.payrollImportArchiveDoc && this.payrollImportFile) {
        this.payrollImportProgress = 'Archivando planilla en Documentos...';
        try {
          const fd = new FormData();
          fd.append('archivo', this.payrollImportFile, this.payrollImportFile.name);
          fd.append('idcliente', String(this.ids));
          fd.append('idencargado', String(this.tenantId || this.datos?.idcreador || this.datos?.idasignado || ''));
          fd.append('status', '3');
          await firstValueFrom(this.dataService.subirarchivo(fd));
        } catch {
          // non-blocking
        }
      }

      this.getEmpleados();
      this.getPagosNomina();
      this.documentos();
      if (this.payrollImportReflectAccounting) this.getmovimientos();
      this.evaluarProcesoConIa(true);

      const summaryParts: string[] = [];
      if (createdEmps > 0) summaryParts.push(`${createdEmps} empleado(s) nuevos`);
      if (createdPays > 0) summaryParts.push(`${createdPays} pago(s) de nómina registrados`);
      if (skippedDuplicatePays > 0) summaryParts.push(`${skippedDuplicatePays} ya existían`);
      if (errors > 0) summaryParts.push(`${errors} con error`);

      this.showNotification(
        summaryParts.length > 0
          ? `Planilla importada: ${summaryParts.join(' · ')}.`
          : 'Todos los colaboradores y pagos seleccionados ya estaban registrados.',
        errors > 0 && createdEmps === 0 && createdPays === 0 ? 'error' : 'success'
      );

      this.payrollImportResult = null;
      this.payrollImportFile = null;
      this.payrollSubView = createdPays > 0 ? 'pagos' : 'empleados';
    } finally {
      this.payrollImportSaving = false;
      this.payrollImportProgress = '';
    }
  }

  // ============ Impuestos ============

  onTaxesTab() {
    this.getConfigImpuestos();
    this.getDeclaracionesImpuestos();
  }

  getConfigImpuestos() {
    this.dataService.getConfigImpuestos({ idcliente: this.ids, idcreador: this.tenantId }).subscribe(resp => {
      if (resp.ok === true && resp.data) {
        this.taxConfig = {
          idcliente: String(resp.data.idcliente),
          idcreador: String(resp.data.idcreador),
          iva_porcentaje: Number(resp.data.iva_porcentaje),
          retencion_porcentaje: Number(resp.data.retencion_porcentaje)
        };
        this.taxConfigForm = {
          iva_porcentaje: this.taxConfig.iva_porcentaje,
          retencion_porcentaje: this.taxConfig.retencion_porcentaje
        };
        this.newInvoice.iva_porcentaje = this.taxConfig.iva_porcentaje;
      }
    });
  }

  guardarConfigImpuestos() {
    const data = {
      idcliente: this.ids,
      idcreador: this.tenantId,
      iva_porcentaje: this.taxConfigForm.iva_porcentaje,
      retencion_porcentaje: this.taxConfigForm.retencion_porcentaje
    };

    this.dataService.guardarConfigImpuestos(data).subscribe(resp => {
      if (resp.ok === true) this.getConfigImpuestos();
    });
  }

  calcularImpuestos() {
    const data = {
      idcliente: this.ids,
      idcreador: this.tenantId,
      fecha_inicio: this.taxPeriod.fecha_inicio,
      fecha_fin: this.taxPeriod.fecha_fin
    };

    this.dataService.calcularImpuestos(data).subscribe(resp => {
      if (resp.ok === true) this.taxResult = resp.data;
    });
  }

  // ============ Flujo de Caja ============

  onCashflowTab() {
    if (!this.cashFlowLoaded) {
      this.getFacturas();
      this.getPagosNomina();
      this.cashFlowLoaded = true;
    }
  }

  get cashFlowByMonth(): { mes: string; entradas: number; salidas: number; saldoMes: number; saldoAcumulado: number }[] {
    const map: { [mes: string]: { entradas: number; salidas: number } } = {};

    this.transactions.filter(t => t.tipo === 'Ingreso').forEach(t => {
      const mes = t.date.slice(0, 7);
      if (!map[mes]) map[mes] = { entradas: 0, salidas: 0 };
      map[mes].entradas += t.amount;
    });

    this.invoices.filter(f => f.estado === 'Pagada' && f.fecha_pago).forEach(f => {
      const mes = f.fecha_pago!.slice(0, 7);
      if (!map[mes]) map[mes] = { entradas: 0, salidas: 0 };
      map[mes].entradas += f.total;
    });

    this.transactions.filter(t => t.tipo === 'Gasto' || String(t.tipo) === 'Costo').forEach(t => {
      const mes = t.date.slice(0, 7);
      if (!map[mes]) map[mes] = { entradas: 0, salidas: 0 };
      map[mes].salidas += t.amount;
    });

    // Solo se suman los pagos de nómina que NO fueron reflejados en movimientos,
    // para no duplicar el gasto (ese ya viene contado arriba vía tipo 'Gasto').
    this.payrollPayments.filter(p => !p.idmovimiento).forEach(p => {
      const mes = p.fecha_pago.slice(0, 7);
      if (!map[mes]) map[mes] = { entradas: 0, salidas: 0 };
      map[mes].salidas += p.salario_neto;
    });

    const meses = Object.keys(map).sort();
    let acumulado = 0;
    return meses.map(mes => {
      const { entradas, salidas } = map[mes];
      const saldoMes = entradas - salidas;
      acumulado += saldoMes;
      return { mes, entradas, salidas, saldoMes, saldoAcumulado: acumulado };
    });
  }

  get saldoAcumuladoTotal(): number {
    const flujo = this.cashFlowByMonth;
    return flujo.length > 0 ? flujo[flujo.length - 1].saldoAcumulado : 0;
  }

  get maxAbsCashFlow(): number {
    return Math.max(1, ...this.cashFlowByMonth.map(f => Math.abs(f.saldoAcumulado)));
  }

  // ============ Estados Financieros / Balance General (datos reales) ============

  onReportsTab() {
    this.getmovimientos();
    this.getFacturas();
    this.getCxp();
    this.getActivosFijos();
    this.getPagosNomina();
    this.getDeclaracionesImpuestos();
  }

  get cajaYBancos(): number {
    return this.saldoAcumuladoTotal;
  }

  get totalActivosBalance(): number {
    return this.cajaYBancos + this.totalPorCobrar + this.totalValorLibros + this.totalAssets;
  }

  get totalImpuestosDeclaradosPendientes(): number {
    return this.taxDeclarations
      .filter(d => d.estado !== 'Pagado')
      .reduce((acc, d) => acc + Math.max(0, d.monto_declarado - d.monto_pagado), 0);
  }

  get impuestosPorPagarBalance(): number {
    const calc = this.taxResult && !this.taxResult.saldo_a_favor ? Number(this.taxResult.total_a_pagar) : 0;
    return this.totalImpuestosDeclaradosPendientes > 0 ? this.totalImpuestosDeclaradosPendientes : calc;
  }

  get totalPasivosBalance(): number {
    return this.totalPorPagar + this.totalLiabilities + this.impuestosPorPagarBalance;
  }

  get patrimonioBalance(): number {
    return this.totalActivosBalance - this.totalPasivosBalance;
  }

  // ============ Motor Gerencial, Matriz Mensual y Control Contable (Nivel Excel) ============

  formatMonthLabel(ym: string): string {
    const [y, m] = (ym || '').split('-');
    const names = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
    const idx = Number(m) - 1;
    return idx >= 0 && idx < 12 ? `${names[idx]} ${y}` : ym;
  }

  get pnlMonths(): string[] {
    const set = new Set<string>();
    this.transactions.forEach(t => {
      if (t.date && t.date.length >= 7) set.add(t.date.slice(0, 7));
    });
    return Array.from(set).sort();
  }

  get pnlMonthlyMatrix() {
    const months = this.pnlMonths;
    const q = this.pnlSearch.trim().toLowerCase();

    const buildRows = (filterFn: (t: Transaction) => boolean) => {
      const catMap: Record<string, { nombre: string; byMonth: Record<string, number>; total: number }> = {};
      this.transactions.filter(filterFn).forEach(t => {
        const key = t.category || 'Sin categoría';
        const m = (t.date || '').slice(0, 7);
        if (!catMap[key]) catMap[key] = { nombre: key, byMonth: {}, total: 0 };
        if (m) catMap[key].byMonth[m] = (catMap[key].byMonth[m] || 0) + t.amount;
        catMap[key].total += t.amount;
      });
      return Object.values(catMap)
        .filter(r => !q || r.nombre.toLowerCase().includes(q))
        .sort((a, b) => b.total - a.total);
    };

    const incomeRows = buildRows(t => t.tipo === 'Ingreso');
    const costRows = buildRows(t => String(t.tipo) === 'Costo');
    const expenseRows = buildRows(t => t.tipo === 'Gasto');

    const sumByMonth = (filterFn: (t: Transaction) => boolean) => {
      const res: Record<string, number> = {};
      months.forEach(m => (res[m] = 0));
      this.transactions.filter(filterFn).forEach(t => {
        const m = (t.date || '').slice(0, 7);
        if (m in res) res[m] += t.amount;
      });
      return res;
    };

    const incomeByMonth = sumByMonth(t => t.tipo === 'Ingreso');
    const costByMonth = sumByMonth(t => String(t.tipo) === 'Costo');
    const expenseByMonth = sumByMonth(t => t.tipo === 'Gasto');
    const grossProfitByMonth: Record<string, number> = {};
    const netProfitByMonth: Record<string, number> = {};
    const netMarginByMonth: Record<string, number> = {};

    months.forEach(m => {
      grossProfitByMonth[m] = (incomeByMonth[m] || 0) - (costByMonth[m] || 0);
      netProfitByMonth[m] = grossProfitByMonth[m] - (expenseByMonth[m] || 0);
      netMarginByMonth[m] = incomeByMonth[m] > 0
        ? Math.round((netProfitByMonth[m] / incomeByMonth[m]) * 1000) / 10
        : 0;
    });

    return {
      months,
      incomeRows,
      costRows,
      expenseRows,
      incomeByMonth,
      costByMonth,
      expenseByMonth,
      grossProfitByMonth,
      netProfitByMonth,
      netMarginByMonth
    };
  }

  get avgMonthlyExpense(): number {
    const mCount = Math.max(1, this.pnlMonths.length);
    return this.totalCostosYGastos / mCount;
  }

  get cashCoverageMonths(): number {
    if (this.avgMonthlyExpense <= 0) return 0;
    return Math.round((this.cajaYBancos / this.avgMonthlyExpense) * 10) / 10;
  }

  get deficitMonthsCount(): number {
    return this.cashFlowByMonth.filter(m => m.saldoMes < 0).length;
  }

  get maxMonthlyBarValue(): number {
    const vals = this.cashFlowByMonth.flatMap(m => [m.entradas, m.salidas]);
    return Math.max(1, ...vals);
  }

  get filteredOverviewMonths() {
    const q = this.overviewMonthSearch.trim().toLowerCase();
    const list = this.cashFlowByMonth;
    if (!q) return list;
    return list.filter(m => m.mes.toLowerCase().includes(q) || this.formatMonthLabel(m.mes).toLowerCase().includes(q));
  }

  get topExpenseCategories(): { nombre: string; total: number; pct: number }[] {
    const combined = [...this.estadoCostos, ...this.estadoGastos].sort((a, b) => b.total - a.total);
    const denom = Math.max(1, this.totalCostosYGastos);
    return combined.slice(0, 6).map(item => ({
      nombre: item.nombre,
      total: item.total,
      pct: Math.round((item.total / denom) * 1000) / 10
    }));
  }

  get topIncomeCategories(): { nombre: string; total: number; pct: number }[] {
    const denom = Math.max(1, this.totalIngresos);
    return this.estadoIngresos.slice(0, 6).map(item => ({
      nombre: item.nombre,
      total: item.total,
      pct: Math.round((item.total / denom) * 1000) / 10
    }));
  }

  get executiveNarrative(): { title: string; summary: string; liquidityNote: string; actionNote: string } {
    const monthsCount = this.cashFlowByMonth.length;
    if (this.transactions.length === 0) {
      return {
        title: 'Sin movimientos contables cargados todavía',
        summary: 'Sube uno o más archivos Excel con el botón superior "Importar Excel con IA" o registra asientos manuales en Contabilidad para activar el tablero ejecutivo, los estados mensuales y el control de auditoría.',
        liquidityNote: 'Una vez cargados los movimientos bancarios, el sistema calculará automáticamente la liquidez, meses de cobertura de gasto y resultados mensuales.',
        actionNote: 'Paso recomendado: importa tu libro financiero de Excel o carga primero el catálogo de cuentas.'
      };
    }

    const resWord = this.utilidadNeta >= 0 ? 'Utilidad acumulada positiva' : 'Pérdida acumulada';
    const title = `${resWord} de $${Math.abs(this.utilidadNeta).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} · Margen ${this.margenNetoPct}% · ${this.deficitMonthsCount} de ${monthsCount} meses en déficit`;

    const summary = `Durante los ${monthsCount} mes(es) registrados se generaron ingresos por $${this.totalIngresos.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} frente a costos y gastos por $${this.totalCostosYGastos.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}.`;

    const liquidityNote = this.cashCoverageMonths >= 3
      ? `Liquidez sólida: la caja actual ($${this.cajaYBancos.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}) cubre ${this.cashCoverageMonths} meses de gasto operativo promedio (meta gerencial: 3 meses).`
      : `Atención a la liquidez: la caja actual ($${this.cajaYBancos.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}) cubre ${this.cashCoverageMonths} meses de gasto operativo promedio (por debajo de la meta recomendada de 3 meses).`;

    const pendingCount = this.pendingOrGenericTransactions.length;
    const actionNote = pendingCount > 0
      ? `Hay ${pendingCount} movimiento(s) en categorías genéricas o pendientes de identificar. Revisa la pestaña "Control y Auditoría" para depurarlos y elevar el score contable (${this.accountingQualityScore}%).`
      : `Clasificación limpia. Score de calidad contable actual: ${this.accountingQualityScore}% (${this.accountingQualityLabel}).`;

    return { title, summary, liquidityNote, actionNote };
  }

  get balanceSheetRows(): {
    section: 'ACTIVOS' | 'PASIVOS' | 'PATRIMONIO';
    codigo: string;
    cuenta: string;
    monto: number;
    origen: string;
    estado: 'DETERMINADO' | 'PARCIAL' | 'PENDIENTE';
  }[] {
    return [
      {
        section: 'ACTIVOS',
        codigo: '1101',
        cuenta: 'Caja y Bancos (flujo neto acumulado)',
        monto: this.cajaYBancos,
        origen: this.transactions.length > 0 ? 'Flujo acumulado de movimientos bancarios' : 'Sin movimientos cargados',
        estado: this.transactions.length > 0 ? 'DETERMINADO' : 'PENDIENTE'
      },
      {
        section: 'ACTIVOS',
        codigo: '1201',
        cuenta: 'Cuentas por Cobrar a Clientes (CxC)',
        monto: this.totalPorCobrar,
        origen: this.invoices.length > 0 ? `${this.facturasPendientesOVencidas.length} factura(s) pendientes/vencidas en módulo CxC` : 'Módulo Facturación (CxC) vacío',
        estado: this.invoices.length > 0 ? 'DETERMINADO' : 'PENDIENTE'
      },
      {
        section: 'ACTIVOS',
        codigo: '1300',
        cuenta: 'Otros Activos / Cuentas Relacionadas',
        monto: this.totalAssets,
        origen: this.totalAssets > 0 ? 'Movimientos clasificados como Activo en Contabilidad' : 'Sin movimientos de tipo Activo',
        estado: this.totalAssets > 0 ? 'PARCIAL' : 'PENDIENTE'
      },
      {
        section: 'ACTIVOS',
        codigo: '1501',
        cuenta: 'Activos Fijos Netos (valor en libros)',
        monto: this.totalValorLibros,
        origen: this.fixedAssets.length > 0 ? `${this.fixedAssets.length} activo(s) menos depreciación acumulada ($${this.totalDepAcumulada.toFixed(2)})` : 'Módulo Activos Fijos sin registros',
        estado: this.fixedAssets.length > 0 ? 'DETERMINADO' : 'PENDIENTE'
      },
      {
        section: 'PASIVOS',
        codigo: '2101',
        cuenta: 'Cuentas por Pagar a Proveedores (CxP)',
        monto: this.totalPorPagar,
        origen: this.payables.length > 0 ? `${this.payables.filter(p => p.estado !== 'Pagada').length} obligación(es) pendientes en módulo CxP` : 'Módulo CxP sin registros',
        estado: this.payables.length > 0 ? 'DETERMINADO' : 'PENDIENTE'
      },
      {
        section: 'PASIVOS',
        codigo: '2150',
        cuenta: 'Impuestos por Pagar (ITBMS / ISR)',
        monto: this.impuestosPorPagarBalance,
        origen: this.taxDeclarations.length > 0 ? 'Declaraciones fiscales pendientes en módulo Impuestos' : (this.taxResult ? 'Cálculo fiscal del período' : 'Sin declaraciones cargadas'),
        estado: this.taxDeclarations.length > 0 || this.taxResult ? 'DETERMINADO' : 'PENDIENTE'
      },
      {
        section: 'PASIVOS',
        codigo: '2501',
        cuenta: 'Préstamos y Otros Pasivos',
        monto: this.totalLiabilities,
        origen: this.totalLiabilities > 0 ? 'Movimientos clasificados como Pasivo en Contabilidad' : 'Sin pasivos financieros registrados',
        estado: this.totalLiabilities > 0 ? 'PARCIAL' : 'PENDIENTE'
      },
      {
        section: 'PATRIMONIO',
        codigo: '3100',
        cuenta: 'Resultados del Ejercicio (Utilidad / Pérdida Neta)',
        monto: this.utilidadNeta,
        origen: 'Estado de Resultados acumulado (Ingresos − Costos − Gastos)',
        estado: this.transactions.length > 0 ? 'DETERMINADO' : 'PENDIENTE'
      },
      {
        section: 'PATRIMONIO',
        codigo: '3200',
        cuenta: 'Patrimonio Neto Determinado (Activos − Pasivos)',
        monto: this.patrimonioBalance,
        origen: 'Diferencia contable de partidas determinadas (sin balance de apertura previo)',
        estado: this.transactions.length > 0 ? 'PARCIAL' : 'PENDIENTE'
      }
    ];
  }

  get pendingOrGenericTransactions(): Transaction[] {
    return this.transactions.filter(t => {
      const cat = (t.category || '').toLowerCase();
      return (
        !cat ||
        cat.includes('pendiente') ||
        cat.includes('identificar') ||
        cat.includes('clasificar') ||
        cat.includes('generales') ||
        cat === '0'
      );
    });
  }

  get potentialDuplicateTransactions(): Transaction[] {
    const seen = new Map<string, number>();
    this.transactions.forEach(t => {
      const key = `${(t.date || '').slice(0, 10)}|${Number(t.amount).toFixed(2)}|${(t.description || '').trim().toLowerCase().slice(0, 40)}`;
      seen.set(key, (seen.get(key) || 0) + 1);
    });
    return this.transactions.filter(t => {
      const key = `${(t.date || '').slice(0, 10)}|${Number(t.amount).toFixed(2)}|${(t.description || '').trim().toLowerCase().slice(0, 40)}`;
      return (seen.get(key) || 0) > 1;
    });
  }

  get filteredPendingTransactions(): Transaction[] {
    const q = this.pendingSearch.trim().toLowerCase();
    const list = this.pendingOrGenericTransactions;
    if (!q) return list;
    return list.filter(t => `${t.date} ${t.description} ${t.category} ${t.amount}`.toLowerCase().includes(q));
  }

  get controlChecks(): {
    num: number;
    prueba: string;
    cumple: boolean;
    peso: number;
    puntaje: number;
    explicacion: string;
    detalles: string[];
    modulo: string;
    targetTab: string;
    searchHint?: string;
  }[] {
    const fmtMoney = (v: any) =>
      `$${(Number(v) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    const pendingList = this.pendingOrGenericTransactions;
    const pendingDetalles: string[] = [];
    if (this.transactions.length === 0) {
      pendingDetalles.push('No existen movimientos registrados todavía para validar su clasificación.');
    } else if (pendingList.length > 0) {
      pendingList.slice(0, 4).forEach(t => {
        pendingDetalles.push(
          `${String(t.date || '').slice(0, 10) || 'Sin fecha'} · ${t.description || 'Sin descripción'} · ${fmtMoney(t.amount)} (Cat: ${t.category || 'Vacía'})`
        );
      });
      if (pendingList.length > 4) {
        pendingDetalles.push(`… y ${pendingList.length - 4} movimiento(s) más pendientes por reclasificar.`);
      }
    }

    const dupList = this.potentialDuplicateTransactions;
    const dupDetalles: string[] = [];
    if (this.transactions.length === 0) {
      dupDetalles.push('No hay movimientos cargados para verificar duplicidad.');
    } else if (dupList.length > 0) {
      dupList.slice(0, 4).forEach(t => {
        dupDetalles.push(
          `${String(t.date || '').slice(0, 10) || 'Sin fecha'} · ${t.description || 'Sin descripción'} · ${fmtMoney(t.amount)}`
        );
      });
      if (dupList.length > 4) {
        dupDetalles.push(`… y ${dupList.length - 4} registro(s) duplicado(s) más.`);
      }
    }

    const monthlyExpenseAvg = this.avgMonthlyExpense;
    const cashDeficit = Math.max(0, monthlyExpenseAvg - this.cajaYBancos);
    const liquidityDetalles: string[] = [];
    if (this.transactions.length === 0) {
      liquidityDetalles.push('No hay ingresos ni gastos registrados para calcular cobertura de liquidez.');
    } else if (this.cashCoverageMonths < 1) {
      liquidityDetalles.push(
        `Caja y bancos actual: ${fmtMoney(this.cajaYBancos)} · Gasto mensual prom.: ${fmtMoney(monthlyExpenseAvg)}`
      );
      if (cashDeficit > 0) {
        liquidityDetalles.push(`Faltan ${fmtMoney(cashDeficit)} para cubrir al menos 1 mes de operación.`);
      }
    }

    const checks = [
      {
        prueba: 'Catálogo contable de categorías cargado',
        cumple: (this.datas || []).length > 0,
        peso: 10,
        explicacion: (this.datas || []).length > 0 ? `${this.datas.length} categorías configuradas.` : 'No hay categorías creadas.',
        detalles: (this.datas || []).length > 0 ? [] : ['El catálogo contable está vacío. Crea cuentas manualmente o importa tu catálogo desde Excel/Peachtree.'],
        modulo: 'Categorías',
        targetTab: 'categories'
      },
      {
        prueba: 'Movimientos bancarios/contables registrados',
        cumple: this.transactions.length > 0,
        peso: 15,
        explicacion: this.transactions.length > 0 ? `${this.transactions.length} movimientos en ${this.pnlMonths.length} mes(es).` : 'Aún no se cargan movimientos.',
        detalles: this.transactions.length > 0 ? [] : ['El libro diario no tiene asientos registrados. Registra movimientos o importa un archivo Excel/PDF.'],
        modulo: 'Contabilidad',
        targetTab: 'accounting'
      },
      {
        prueba: 'Todos los movimientos tienen categoría específica (sin pendientes)',
        cumple: this.transactions.length > 0 && pendingList.length === 0,
        peso: 15,
        explicacion: pendingList.length === 0 && this.transactions.length > 0
          ? 'Ningún movimiento pendiente de clasificar.'
          : this.transactions.length === 0
            ? 'Sin movimientos para evaluar.'
            : `${pendingList.length} movimiento(s) en categorías pendientes o genéricas.`,
        detalles: pendingDetalles,
        modulo: 'Contabilidad',
        targetTab: 'accounting',
        searchHint: pendingList[0]?.category || pendingList[0]?.description || ''
      },
      {
        prueba: 'Ausencia de posibles movimientos duplicados',
        cumple: this.transactions.length > 0 && dupList.length === 0,
        peso: 10,
        explicacion: dupList.length === 0 && this.transactions.length > 0
          ? 'Sin duplicados detectados por fecha + monto + descripción.'
          : this.transactions.length === 0
            ? 'Sin movimientos para evaluar.'
            : `${dupList.length} registro(s) con posible coincidencia duplicada.`,
        detalles: dupDetalles,
        modulo: 'Contabilidad',
        targetTab: 'accounting',
        searchHint: dupList[0]?.description || ''
      },
      {
        prueba: 'Cobertura de liquidez >= 1 mes de gasto operativo',
        cumple: this.transactions.length > 0 && this.cashCoverageMonths >= 1,
        peso: 10,
        explicacion: `Cobertura actual: ${this.cashCoverageMonths} mes(es) (meta gerencial: 3 meses).`,
        detalles: liquidityDetalles,
        modulo: 'Flujo de Caja',
        targetTab: 'cashflow'
      },
      {
        prueba: 'Cartera de Cuentas por Cobrar (CxC) cargada',
        cumple: this.invoices.length > 0,
        peso: 10,
        explicacion: this.invoices.length > 0 ? `${this.invoices.length} factura(s) registradas.` : 'Sin facturas en CxC.',
        detalles: this.invoices.length > 0 ? [] : ['No hay facturas registradas en Facturación (CxC) para controlar cobros y antigüedad de saldos.'],
        modulo: 'Facturación (CxC)',
        targetTab: 'invoices'
      },
      {
        prueba: 'Cartera de Cuentas por Pagar (CxP) cargada',
        cumple: this.payables.length > 0,
        peso: 5,
        explicacion: this.payables.length > 0 ? `${this.payables.length} obligación(es) en CxP.` : 'Sin proveedores en CxP.',
        detalles: this.payables.length > 0 ? [] : ['No hay facturas de proveedores en CxP para reflejar pasivos a corto plazo.'],
        modulo: 'CxP (Proveedores)',
        targetTab: 'payables'
      },
      {
        prueba: 'Planilla / Nómina formal registrada',
        cumple: this.employees.length > 0 || this.payrollPayments.length > 0,
        peso: 10,
        explicacion: this.employees.length > 0 || this.payrollPayments.length > 0
          ? `${this.employees.length} colaborador(es) y ${this.payrollPayments.length} pago(s).`
          : 'Módulo Nómina vacío.',
        detalles: (this.employees.length > 0 || this.payrollPayments.length > 0)
          ? []
          : ['No hay colaboradores ni pagos de planilla registrados. Sube tu Excel de planilla o registra empleados en Nómina.'],
        modulo: 'Nómina',
        targetTab: 'payroll'
      },
      {
        prueba: 'Declaraciones de Impuestos cargadas',
        cumple: this.taxDeclarations.length > 0,
        peso: 10,
        explicacion: this.taxDeclarations.length > 0 ? `${this.taxDeclarations.length} declaración(es) fiscales.` : 'Sin declaraciones fiscales cargadas.',
        detalles: this.taxDeclarations.length > 0 ? [] : ['No hay declaraciones de ITBMS / ISR registradas para este cliente.'],
        modulo: 'Impuestos',
        targetTab: 'taxes'
      },
      {
        prueba: 'Inventario de Activos Fijos registrado',
        cumple: this.fixedAssets.length > 0,
        peso: 5,
        explicacion: this.fixedAssets.length > 0 ? `${this.fixedAssets.length} activo(s) fijos con depreciación.` : 'Módulo Activos Fijos vacío.',
        detalles: this.fixedAssets.length > 0 ? [] : ['No hay activos fijos registrados para calcular depreciación acumulada y valor en libros.'],
        modulo: 'Activos Fijos',
        targetTab: 'assets'
      }
    ];

    return checks.map((c, idx) => ({
      num: idx + 1,
      ...c,
      puntaje: c.cumple ? c.peso : 0
    }));
  }

  get accountingQualityScore(): number {
    return this.controlChecks.reduce((acc, c) => acc + c.puntaje, 0);
  }

  get accountingQualityLabel(): string {
    const s = this.accountingQualityScore;
    if (s >= 80) return 'ÓPTIMO';
    if (s >= 55) return 'ACEPTABLE — MEJORABLE';
    return 'REQUIERE DEPURACIÓN';
  }

  get controlAlerts(): {
    nivel: 'CRÍTICO' | 'ALTO' | 'MODERADO' | 'NORMAL';
    alerta: string;
    valor: string;
    criterio: string;
    accion: string;
    modulo: string;
    targetTab: string;
  }[] {
    const alerts: {
      nivel: 'CRÍTICO' | 'ALTO' | 'MODERADO' | 'NORMAL';
      alerta: string;
      valor: string;
      criterio: string;
      accion: string;
      modulo: string;
      targetTab: string;
    }[] = [];

    const pendingCount = this.pendingOrGenericTransactions.length;
    alerts.push({
      nivel: pendingCount > 15 ? 'CRÍTICO' : pendingCount > 0 ? 'ALTO' : 'NORMAL',
      alerta: 'Movimientos pendientes o sin categoría específica',
      valor: `${pendingCount} mov(s)`,
      criterio: 'Debe ser 0 para estados financieros definitivos',
      accion: 'Reclasificar los movimientos en Contabilidad o reimportar con reglas',
      modulo: 'Contabilidad',
      targetTab: 'accounting'
    });

    const dupCount = this.potentialDuplicateTransactions.length;
    alerts.push({
      nivel: dupCount > 0 ? 'MODERADO' : 'NORMAL',
      alerta: 'Posibles movimientos duplicados',
      valor: `${dupCount} fila(s)`,
      criterio: 'Coincidencia de fecha + monto + descripción',
      accion: 'Verificar contra extracto bancario y eliminar duplicados',
      modulo: 'Contabilidad',
      targetTab: 'accounting'
    });

    alerts.push({
      nivel: this.deficitMonthsCount >= 3 ? 'ALTO' : this.deficitMonthsCount > 0 ? 'MODERADO' : 'NORMAL',
      alerta: 'Meses con flujo de caja negativo',
      valor: `${this.deficitMonthsCount} de ${this.cashFlowByMonth.length} mes(es)`,
      criterio: 'Flujo neto mensual menor que cero',
      accion: 'Revisar calendario de cobros y egresos en Flujo de Caja',
      modulo: 'Flujo de Caja',
      targetTab: 'cashflow'
    });

    alerts.push({
      nivel: this.cashCoverageMonths < 1 && this.transactions.length > 0 ? 'CRÍTICO' : this.cashCoverageMonths < 3 && this.transactions.length > 0 ? 'MODERADO' : 'NORMAL',
      alerta: 'Cobertura de gasto operativo en caja',
      valor: `${this.cashCoverageMonths} meses`,
      criterio: 'Meta gerencial: >= 3 meses de gasto operativo',
      accion: 'Fortalecer reserva de liquidez y acelerar cobranza CxC',
      modulo: 'Resumen Gerencial',
      targetTab: 'overview'
    });

    const topExp = this.topExpenseCategories[0];
    if (topExp) {
      alerts.push({
        nivel: topExp.pct >= 45 ? 'MODERADO' : 'NORMAL',
        alerta: `Concentración de egresos (${topExp.nombre})`,
        valor: `${topExp.pct}%`,
        criterio: 'Participación de la categoría principal en el total de egresos',
        accion: 'Validar respaldo contractual y control presupuestario de este rubro',
        modulo: 'Estados Financieros',
        targetTab: 'reports'
      });
    }

    if (this.employees.length === 0) {
      alerts.push({
        nivel: 'ALTO',
        alerta: 'Planilla formal no cargada',
        valor: '0 empleados',
        criterio: 'Separar salarios, CSS obrero/patronal, SE e ISR',
        accion: 'Cargar hoja 09_PLANILLA o registrar colaboradores manualmente',
        modulo: 'Nómina',
        targetTab: 'payroll'
      });
    }

    if (this.taxDeclarations.length === 0) {
      alerts.push({
        nivel: 'ALTO',
        alerta: 'Declaraciones de impuestos no cargadas',
        valor: '0 registros',
        criterio: 'Determinar obligaciones reales de ITBMS / ISR',
        accion: 'Cargar hoja 10_IMPUESTOS o registrar declaraciones del período',
        modulo: 'Impuestos',
        targetTab: 'taxes'
      });
    }

    if (this.invoices.length === 0) {
      alerts.push({
        nivel: 'MODERADO',
        alerta: 'Cartera por cobrar (CxC) vacía',
        valor: '0 facturas',
        criterio: 'Control de antigüedad de saldos (0-30, 31-60, +90 días)',
        accion: 'Cargar hoja 11_CXC o emitir facturas en Facturación (CxC)',
        modulo: 'Facturación (CxC)',
        targetTab: 'invoices'
      });
    }

    if (this.payables.length === 0) {
      alerts.push({
        nivel: 'MODERADO',
        alerta: 'Cartera por pagar (CxP) vacía',
        valor: '0 proveedores',
        criterio: 'Visibilidad completa de pasivos a corto plazo',
        accion: 'Cargar hoja 12_CXP o registrar facturas de proveedores',
        modulo: 'CxP (Proveedores)',
        targetTab: 'payables'
      });
    }

    return alerts;
  }

  get filteredControlAlerts() {
    const q = this.auditSearch.trim().toLowerCase();
    const list = this.controlAlerts;
    if (!q) return list;
    return list.filter(a =>
      `${a.nivel} ${a.alerta} ${a.modulo} ${a.accion} ${a.criterio}`.toLowerCase().includes(q)
    );
  }

  get alertCounts() {
    const list = this.controlAlerts;
    return {
      criticas: list.filter(a => a.nivel === 'CRÍTICO').length,
      altas: list.filter(a => a.nivel === 'ALTO').length,
      moderadas: list.filter(a => a.nivel === 'MODERADO').length,
      normales: list.filter(a => a.nivel === 'NORMAL').length
    };
  }

  goToTab(tab: string, searchHint?: string) {
    this.activeTab = tab;
    if (tab === 'accounting') {
      if (searchHint && searchHint.trim()) {
        this.txSearch = searchHint.trim();
      }
      this.getmovimientos();
    } else if (tab === 'categories') {
      this.getCategoriesByTipo();
    } else if (tab === 'reports') {
      this.onReportsTab();
    } else if (tab === 'invoices') {
      this.onInvoicesTab();
    } else if (tab === 'payables') {
      this.onPayablesTab();
    } else if (tab === 'assets') {
      this.onAssetsTab();
    } else if (tab === 'payroll') {
      this.onPayrollTab();
    } else if (tab === 'taxes') {
      this.onTaxesTab();
    } else if (tab === 'cashflow') {
      this.onCashflowTab();
    }
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  exportExecutiveExcelReport() {
    const wb = XLSX.utils.book_new();
    const matrix = this.pnlMonthlyMatrix;
    const months = matrix.months;

    // Sheet 1: Estado de Resultados Mensual
    const erHeader = ['Sección', 'Categoría', ...months.map(m => this.formatMonthLabel(m)), 'Acumulado', '% Ingreso'];
    const erRows: any[][] = [erHeader];
    const pct = (v: number) => this.totalIngresos > 0 ? `${Math.round((v / this.totalIngresos) * 1000) / 10}%` : '0%';

    matrix.incomeRows.forEach(r => erRows.push(['INGRESOS', r.nombre, ...months.map(m => r.byMonth[m] || 0), r.total, pct(r.total)]));
    erRows.push(['TOTAL', 'TOTAL INGRESOS', ...months.map(m => matrix.incomeByMonth[m] || 0), this.totalIngresos, '100%']);

    matrix.costRows.forEach(r => erRows.push(['COSTOS', r.nombre, ...months.map(m => r.byMonth[m] || 0), r.total, pct(r.total)]));
    erRows.push(['TOTAL', 'TOTAL COSTOS DIRECTOS', ...months.map(m => matrix.costByMonth[m] || 0), this.totalCostos, pct(this.totalCostos)]);
    erRows.push(['SUBTOTAL', 'UTILIDAD BRUTA', ...months.map(m => matrix.grossProfitByMonth[m] || 0), this.utilidadBruta, `${this.margenBrutoPct}%`]);

    matrix.expenseRows.forEach(r => erRows.push(['GASTOS', r.nombre, ...months.map(m => r.byMonth[m] || 0), r.total, pct(r.total)]));
    erRows.push(['TOTAL', 'TOTAL GASTOS OPERATIVOS', ...months.map(m => matrix.expenseByMonth[m] || 0), this.totalGastos, pct(this.totalGastos)]);
    erRows.push(['RESULTADO', 'UTILIDAD / PÉRDIDA NETA', ...months.map(m => matrix.netProfitByMonth[m] || 0), this.utilidadNeta, `${this.margenNetoPct}%`]);

    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(erRows), 'Estado_Resultados');

    // Sheet 2: Balance General
    const bgRows: any[][] = [['Sección', 'Código', 'Cuenta', 'Saldo', 'Origen del dato', 'Estado']];
    this.balanceSheetRows.forEach(b => bgRows.push([b.section, b.codigo, b.cuenta, b.monto, b.origen, b.estado]));
    bgRows.push(['TOTAL', '', 'TOTAL ACTIVOS', this.totalActivosBalance, '', '']);
    bgRows.push(['TOTAL', '', 'TOTAL PASIVOS', this.totalPasivosBalance, '', '']);
    bgRows.push(['TOTAL', '', 'PATRIMONIO NETO', this.patrimonioBalance, '', '']);
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(bgRows), 'Balance_General');

    // Sheet 3: Flujo de Caja Mensual
    const cfRows: any[][] = [['Mes', 'Entradas', 'Salidas', 'Saldo del Mes', 'Saldo Acumulado']];
    this.cashFlowByMonth.forEach(f => cfRows.push([f.mes, f.entradas, f.salidas, f.saldoMes, f.saldoAcumulado]));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(cfRows), 'Flujo_de_Caja');

    // Sheet 4: Control Contable y Alertas
    const ctrlRows: any[][] = [
      ['SCORE DE CALIDAD CONTABLE', `${this.accountingQualityScore}%`, this.accountingQualityLabel],
      [],
      ['#', 'Prueba de Control', 'Resultado', 'Peso %', 'Puntaje', 'Explicación']
    ];
    this.controlChecks.forEach(c => ctrlRows.push([c.num, c.prueba, c.cumple ? 'OK' : 'FALLA', c.peso, c.puntaje, c.explicacion]));
    ctrlRows.push([], ['Nivel', 'Alerta', 'Valor', 'Criterio', 'Acción Recomendada', 'Módulo']);
    this.controlAlerts.forEach(a => ctrlRows.push([a.nivel, a.alerta, a.valor, a.criterio, a.accion, a.modulo]));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(ctrlRows), 'Control_y_Alertas');

    const safeName = (this.datos?.nombre || 'Cliente').replace(/[^a-zA-Z0-9_-]/g, '_');
    XLSX.writeFile(wb, `Informe_Financiero_${safeName}_${new Date().toISOString().split('T')[0]}.xlsx`);
    this.showNotification('Informe Financiero Gerencial exportado en Excel (.xlsx)', 'success');
  }

  descargarBalancePDF() {
    const data = { idcliente: this.ids, idcreador: this.tenantId };
    this.dataService.exportBalancePDF(data).subscribe({
      next: (blob: Blob) => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'balance.pdf';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
      },
      error: (err: any) => console.error(err)
    });
  }

  get filteredTransactions(): Transaction[] {
    const q = this.txSearch.trim().toLowerCase();
    if (!q) return this.transactions || [];
    return (this.transactions || []).filter((t: any) =>
      `${t.date || ''} ${t.description || ''} ${t.category || ''} ${t.tipo || ''} ${t.amount ?? ''}`.toLowerCase().includes(q)
    );
  }

  get filteredCategories(): any[] {
    const q = this.catSearch.trim().toLowerCase();
    if (!q) return this.datas || [];
    return (this.datas || []).filter((c: any) =>
      `${c.codigo || ''} ${c.nombre || ''} ${c.tipo || ''}`.toLowerCase().includes(q)
    );
  }

  get filteredInvoices(): Invoice[] {
    const q = this.invoiceSearch.trim().toLowerCase();
    if (!q) return this.invoices || [];
    return (this.invoices || []).filter((f: Invoice) =>
      `${f.cliente_final || ''} ${f.concepto || ''} ${f.estado || ''} ${f.fecha_emision || ''} ${f.fecha_vencimiento || ''} ${f.total ?? ''}`.toLowerCase().includes(q)
    );
  }

  get filteredEmployees(): Employee[] {
    const q = this.employeeSearch.trim().toLowerCase();
    if (!q) return this.employees || [];
    return (this.employees || []).filter((e: Employee) =>
      `${e.nombre || ''} ${e.apellido || ''} ${e.cargo || ''} ${e.estado || ''} ${e.salario_base ?? ''}`.toLowerCase().includes(q)
    );
  }

  get filteredPayrollPayments(): PayrollPayment[] {
    let list = this.payrollPayments || [];
    if (this.payrollPeriodFilter !== 'ALL') {
      list = list.filter(
        (p: PayrollPayment) =>
          `${String(p.periodo_inicio || '').slice(0, 10)}|${String(p.periodo_fin || '').slice(0, 10)}` === this.payrollPeriodFilter
      );
    }
    if (this.payrollDateFrom || this.payrollDateTo) {
      list = list.filter((p: PayrollPayment) => {
        const ref = String(p.fecha_pago || p.periodo_fin || p.periodo_inicio || '').slice(0, 10);
        if (!ref) return false;
        if (this.payrollDateFrom && ref < this.payrollDateFrom) return false;
        if (this.payrollDateTo && ref > this.payrollDateTo) return false;
        return true;
      });
    }
    const q = this.payrollSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter((p: PayrollPayment) =>
      `${p.nombre || ''} ${p.apellido || ''} ${p.periodo_inicio || ''} ${p.periodo_fin || ''} ${p.fecha_pago || ''}`.toLowerCase().includes(q)
    );
  }

  get filteredCashFlow(): { mes: string; entradas: number; salidas: number; saldoMes: number; saldoAcumulado: number }[] {
    const q = this.cashflowSearch.trim().toLowerCase();
    const list = this.cashFlowByMonth;
    if (!q) return list;
    return list.filter((f) => `${f.mes}`.toLowerCase().includes(q));
  }

  get filteredExcelMovements(): ExcelMovementProposal[] {
    const list = this.excelAnalysis?.movements ?? [];
    const q = this.excelSearchTerm.trim().toLowerCase();
    if (!q) return list;
    return list.filter((m) =>
      `${m.date} ${m.description} ${m.suggestedCategoryName} ${m.tipo} ${m.sheetName} ${m.amount}`.toLowerCase().includes(q)
    );
  }

  get filteredExcelCategories(): ExcelCategoryProposal[] {
    const list = this.excelAnalysis?.categories ?? [];
    const q = this.excelSearchTerm.trim().toLowerCase();
    if (!q) return list;
    return list.filter((c) =>
      `${c.code || ''} ${c.name} ${c.tipo} ${c.sheetName}`.toLowerCase().includes(q)
    );
  }

  get filteredExcelInvoices(): ExcelInvoiceProposal[] {
    const list = this.excelAnalysis?.invoices ?? [];
    const q = this.excelSearchTerm.trim().toLowerCase();
    if (!q) return list;
    return list.filter((i) =>
      `${i.cliente_final} ${i.concepto} ${i.fecha_vencimiento} ${i.subtotal}`.toLowerCase().includes(q)
    );
  }

  get filteredExcelEmployees(): ExcelEmployeeProposal[] {
    const list = this.excelAnalysis?.employees ?? [];
    const q = this.excelSearchTerm.trim().toLowerCase();
    if (!q) return list;
    return list.filter((e) =>
      `${e.nombre} ${e.apellido} ${e.cargo} ${e.salario_base}`.toLowerCase().includes(q)
    );
  }

  get filteredExcelTaxes() {
    const list = this.excelAnalysis?.taxes ?? [];
    const q = this.excelSearchTerm.trim().toLowerCase();
    if (!q) return list;
    return list.filter((t) =>
      `${t.label} ${t.periodo_declarado} ${t.iva_porcentaje} ${t.retencion_porcentaje} ${t.amount}`.toLowerCase().includes(q)
    );
  }

  get filteredExcelPayables(): ExcelPayableProposal[] {
    const list = this.excelAnalysis?.payables ?? [];
    const q = this.excelSearchTerm.trim().toLowerCase();
    if (!q) return list;
    return list.filter((p) =>
      `${p.proveedor} ${p.factura} ${p.fecha_vencimiento} ${p.monto} ${p.estado}`.toLowerCase().includes(q)
    );
  }

  get filteredExcelAssets(): ExcelFixedAssetProposal[] {
    const list = this.excelAnalysis?.fixedAssets ?? [];
    const q = this.excelSearchTerm.trim().toLowerCase();
    if (!q) return list;
    return list.filter((a) =>
      `${a.codigo} ${a.descripcion} ${a.costo} ${a.estado}`.toLowerCase().includes(q)
    );
  }

  // ============ Cuentas por Pagar (CxP) ============

  onPayablesTab() {
    this.getCxp();
  }

  getCxp() {
    this.dataService.getCxp({ idcliente: this.ids, idcreador: this.tenantId }).subscribe(resp => {
      if (resp?.ok) {
        this.payables = (resp.data || []).map((r: any) => ({
          id: String(r.id),
          idcliente: String(r.idcliente),
          idcreador: String(r.idcreador),
          proveedor: r.proveedor,
          factura: r.factura,
          fecha_emision: r.fecha_emision,
          fecha_vencimiento: r.fecha_vencimiento,
          monto: Number(r.monto),
          pagado: Number(r.pagado),
          saldo: Number(r.saldo),
          estado: r.estado,
          observacion: r.observacion
        }));
      }
    });
  }

  crearCxp() {
    if (!this.newPayable.proveedor || !this.newPayable.monto) return;
    this.dataService.crearCxp({
      idcliente: this.ids,
      idcreador: this.tenantId,
      ...this.newPayable
    }).subscribe(resp => {
      if (resp?.ok) {
        this.getCxp();
        this.newPayable = {
          proveedor: '',
          factura: '',
          fecha_emision: new Date().toISOString().split('T')[0],
          fecha_vencimiento: '',
          monto: 0,
          pagado: 0,
          observacion: ''
        };
      }
    });
  }

  pagarCxp(item: Payable) {
    this.dataService.pagarCxp({ id: item.id }).subscribe({
      next: resp => {
        if (resp?.ok) {
          this.getCxp();
          this.showNotification('Cuenta por pagar marcada como pagada', 'success');
        }
      },
      error: () => this.showNotification('Error al marcar la cuenta por pagar', 'error')
    });
  }

  async eliminarCxp(item: Payable) {
    const confirmed = await this.confirmDialog.confirm({
      title: 'Eliminar cuenta por pagar',
      message: `¿Eliminar la cuenta por pagar de ${item.proveedor || 'este proveedor'}?`,
      detail: 'Esta acción eliminará el registro de forma permanente.',
      confirmText: 'Sí, eliminar',
      variant: 'danger'
    });
    if (!confirmed) return;
    this.dataService.eliminarCxp({ id: item.id }).subscribe({
      next: resp => {
        if (resp?.ok) {
          this.getCxp();
          this.showNotification('Cuenta por pagar eliminada', 'success');
        }
      },
      error: () => this.showNotification('Error al eliminar cuenta por pagar', 'error')
    });
  }

  get filteredPayables(): Payable[] {
    const q = this.payableSearch.trim().toLowerCase();
    if (!q) return this.payables;
    return this.payables.filter(p =>
      `${p.proveedor} ${p.factura} ${p.estado} ${p.observacion || ''}`.toLowerCase().includes(q)
    );
  }

  get totalPorPagar(): number {
    return this.payables.filter(p => p.estado !== 'Pagada').reduce((a, b) => a + b.saldo, 0);
  }

  get totalCxpPagado(): number {
    return this.payables.reduce((a, b) => a + b.pagado, 0);
  }

  get totalCxpVencido(): number {
    return this.payables.filter(p => p.estado === 'Vencida').reduce((a, b) => a + b.saldo, 0);
  }

  // ============ Activos Fijos ============

  onAssetsTab() {
    this.getActivosFijos();
  }

  getActivosFijos() {
    this.dataService.getActivosFijos({ idcliente: this.ids, idcreador: this.tenantId }).subscribe(resp => {
      if (resp?.ok) {
        this.fixedAssets = (resp.data || []).map((r: any) => ({
          id: String(r.id),
          idcliente: String(r.idcliente),
          idcreador: String(r.idcreador),
          codigo: r.codigo,
          descripcion: r.descripcion,
          fecha_adquisicion: r.fecha_adquisicion,
          costo: Number(r.costo),
          valor_residual: Number(r.valor_residual),
          vida_util: Number(r.vida_util),
          depreciacion_mensual: Number(r.depreciacion_mensual),
          meses_transcurridos: Number(r.meses_transcurridos),
          depreciacion_acumulada: Number(r.depreciacion_acumulada),
          valor_libros: Number(r.valor_libros),
          estado: r.estado
        }));
      }
    });
  }

  crearActivoFijo() {
    if (!this.newAsset.descripcion || !this.newAsset.costo) return;
    this.dataService.crearActivoFijo({
      idcliente: this.ids,
      idcreador: this.tenantId,
      ...this.newAsset
    }).subscribe(resp => {
      if (resp?.ok) {
        this.getActivosFijos();
        this.newAsset = {
          codigo: '',
          descripcion: '',
          fecha_adquisicion: new Date().toISOString().split('T')[0],
          costo: 0,
          valor_residual: 0,
          vida_util: 5,
          meses_transcurridos: 0
        };
      }
    });
  }

  async eliminarActivoFijo(item: FixedAsset) {
    const confirmed = await this.confirmDialog.confirm({
      title: 'Eliminar activo fijo',
      message: `¿Eliminar el activo "${item.descripcion || item.codigo}"?`,
      detail: 'Se quitará del registro de activos fijos y del balance general.',
      confirmText: 'Sí, eliminar',
      variant: 'danger'
    });
    if (!confirmed) return;
    this.dataService.eliminarActivoFijo({ id: item.id }).subscribe({
      next: resp => {
        if (resp?.ok) {
          this.getActivosFijos();
          this.showNotification('Activo fijo eliminado', 'success');
        }
      },
      error: () => this.showNotification('Error al eliminar activo fijo', 'error')
    });
  }

  get filteredFixedAssets(): FixedAsset[] {
    const q = this.assetSearch.trim().toLowerCase();
    if (!q) return this.fixedAssets;
    return this.fixedAssets.filter(a =>
      `${a.codigo} ${a.descripcion} ${a.estado}`.toLowerCase().includes(q)
    );
  }

  get totalCostoActivos(): number {
    return this.fixedAssets.reduce((a, b) => a + b.costo, 0);
  }

  get totalDepAcumulada(): number {
    return this.fixedAssets.reduce((a, b) => a + b.depreciacion_acumulada, 0);
  }

  get totalValorLibros(): number {
    return this.fixedAssets.reduce((a, b) => a + b.valor_libros, 0);
  }

  // ============ Declaraciones de Impuestos ============

  getDeclaracionesImpuestos() {
    this.dataService.getDeclaracionesImpuestos({ idcliente: this.ids, idcreador: this.tenantId }).subscribe(resp => {
      if (resp?.ok) {
        this.taxDeclarations = (resp.data || []).map((r: any) => ({
          id: String(r.id),
          idcliente: String(r.idcliente),
          idcreador: String(r.idcreador),
          fecha: r.fecha,
          tipo_impuesto: r.tipo_impuesto,
          periodo_declarado: r.periodo_declarado,
          base_imponible: Number(r.base_imponible),
          monto_declarado: Number(r.monto_declarado),
          monto_pagado: Number(r.monto_pagado),
          fecha_pago: r.fecha_pago,
          referencia: r.referencia,
          banco: r.banco,
          estado: r.estado,
          observacion: r.observacion
        }));
      }
    });
  }

  crearDeclaracionImpuesto() {
    if (!this.newTaxDeclaration.tipo_impuesto) return;
    this.dataService.crearDeclaracionImpuesto({
      idcliente: this.ids,
      idcreador: this.tenantId,
      ...this.newTaxDeclaration
    }).subscribe(resp => {
      if (resp?.ok) {
        this.getDeclaracionesImpuestos();
        this.newTaxDeclaration = {
          fecha: new Date().toISOString().split('T')[0],
          tipo_impuesto: 'ITBMS',
          periodo_declarado: '',
          base_imponible: 0,
          monto_declarado: 0,
          monto_pagado: 0,
          referencia: '',
          banco: '',
          observacion: ''
        };
      }
    });
  }

  pagarDeclaracionImpuesto(item: TaxDeclaration) {
    this.dataService.pagarDeclaracionImpuesto({ id: item.id }).subscribe({
      next: resp => {
        if (resp?.ok) {
          this.getDeclaracionesImpuestos();
          this.showNotification('Declaración marcada como pagada', 'success');
        }
      },
      error: () => this.showNotification('Error al actualizar la declaración', 'error')
    });
  }

  async eliminarDeclaracionImpuesto(item: TaxDeclaration) {
    const confirmed = await this.confirmDialog.confirm({
      title: 'Eliminar declaración de impuesto',
      message: `¿Eliminar la declaración ${item.tipo_impuesto} (${item.periodo_declarado || 'sin período'})?`,
      detail: 'Esta acción eliminará el registro fiscal de forma permanente.',
      confirmText: 'Sí, eliminar',
      variant: 'danger'
    });
    if (!confirmed) return;
    this.dataService.eliminarDeclaracionImpuesto({ id: item.id }).subscribe({
      next: resp => {
        if (resp?.ok) {
          this.getDeclaracionesImpuestos();
          this.showNotification('Declaración fiscal eliminada', 'success');
        }
      },
      error: () => this.showNotification('Error al eliminar la declaración', 'error')
    });
  }

  get filteredTaxDeclarations(): TaxDeclaration[] {
    const q = this.taxDeclSearch.trim().toLowerCase();
    if (!q) return this.taxDeclarations;
    return this.taxDeclarations.filter(d =>
      `${d.tipo_impuesto} ${d.periodo_declarado} ${d.estado} ${d.referencia || ''} ${d.banco || ''}`.toLowerCase().includes(q)
    );
  }

  // ==================== EXCEL + IA ====================

  openExcelModal() {
    this.showExcelModal = true;
    this.excelWorkbooks = [];
    this.excelAnalysis = null;
    this.isDraggingExcel = false;
    this.excelApplyProgress = '';
    this.excelActiveModuleTab = 'movimientos';
  }

  closeExcelModal() {
    if (this.isApplyingExcel) return;
    this.showExcelModal = false;
    this.excelWorkbooks = [];
    this.excelAnalysis = null;
    this.isDraggingExcel = false;
    this.excelApplyProgress = '';
  }

  onExcelDragOver(event: DragEvent) {
    event.preventDefault();
    this.isDraggingExcel = true;
  }

  onExcelDrop(event: DragEvent) {
    event.preventDefault();
    this.isDraggingExcel = false;
    const files = Array.from(event.dataTransfer?.files ?? []).filter((f) =>
      /\.(xlsx|xls|csv)$/i.test(f.name)
    );
    if (files.length > 0) {
      this.processExcelFiles(files);
    }
  }

  async onExcelFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input?.files ?? []);
    if (input) input.value = '';
    if (files.length === 0) return;
    await this.processExcelFiles(files);
  }

  private async processExcelFiles(files: File[]) {
    this.isAnalyzingExcel = true;
    try {
      const parsedList = await this.excelAiService.parseFiles(files);
      const valid = parsedList.filter((wb) => wb.sheets.length > 0);

      if (valid.length === 0) {
        this.showNotification('Ninguno de los archivos Excel seleccionados contiene tablas con datos.', 'error');
        this.isAnalyzingExcel = false;
        return;
      }

      this.excelWorkbooks = [...this.excelWorkbooks, ...valid];
      await this.runExcelAnalysis();
    } catch (err) {
      console.error(err);
      this.showNotification('No se pudo leer uno o más archivos Excel.', 'error');
      this.isAnalyzingExcel = false;
    }
  }

  resetExcelImport() {
    this.excelWorkbooks = [];
    this.excelAnalysis = null;
    this.excelApplyProgress = '';
  }

  private async runExcelAnalysis() {
    if (this.excelWorkbooks.length === 0) return;

    const categories = (this.datas || [])
      .filter((c: any) => c.tipo !== 'Grupo')
      .map((c: any) => ({
        id: c.id,
        codigo: c.codigo ?? null,
        nombre: c.nombre,
        tipo: c.tipo
      }));

    try {
      const result = await firstValueFrom(
        this.excelAiService.analyzeWorkbooks(this.excelWorkbooks, categories, {
          idcliente: String(this.ids || ''),
          nombre: this.datos?.nombre || ''
        })
      );
      this.excelAnalysis = result;

      if (result.movements.length > 0) this.excelActiveModuleTab = 'movimientos';
      else if (result.categories.length > 0) this.excelActiveModuleTab = 'categorias';
      else if (result.invoices.length > 0) this.excelActiveModuleTab = 'cxc';
      else if (result.payables.length > 0) this.excelActiveModuleTab = 'cxp';
      else if (result.fixedAssets.length > 0) this.excelActiveModuleTab = 'activos';
      else if (result.employees.length > 0) this.excelActiveModuleTab = 'planilla';
      else if (result.taxes.length > 0) this.excelActiveModuleTab = 'impuestos';
    } catch (err) {
      console.error(err);
      this.showNotification('Error al analizar los archivos Excel.', 'error');
    } finally {
      this.isAnalyzingExcel = false;
    }
  }

  get selectedExcelMovements(): ExcelMovementProposal[] {
    return (this.excelAnalysis?.movements ?? []).filter((m) => m.selected && Number(m.amount) !== 0);
  }

  isPositiveCashImpact(t: Transaction): boolean {
    const isOutflowType = t.tipo === 'Gasto' || t.tipo === 'Costo' || t.tipo === 'Pasivo';
    return isOutflowType ? Number(t.amount) < 0 : Number(t.amount) >= 0;
  }

  absAmount(val: number): number {
    return Math.abs(Number(val) || 0);
  }

  get selectedExcelCategories(): ExcelCategoryProposal[] {
    return (this.excelAnalysis?.categories ?? []).filter((c) => c.selected && !c.alreadyExists && c.name.trim().length > 0);
  }

  get selectedExcelInvoices(): ExcelInvoiceProposal[] {
    return (this.excelAnalysis?.invoices ?? []).filter((i) => i.selected && Number(i.subtotal) > 0);
  }

  get selectedExcelEmployees(): ExcelEmployeeProposal[] {
    return (this.excelAnalysis?.employees ?? []).filter((e) => e.selected && Number(e.salario_base) > 0);
  }

  get selectedExcelPayables(): ExcelPayableProposal[] {
    return (this.excelAnalysis?.payables ?? []).filter((p) => p.selected && Number(p.monto) > 0);
  }

  get selectedExcelAssets(): ExcelFixedAssetProposal[] {
    return (this.excelAnalysis?.fixedAssets ?? []).filter((a) => a.selected && Number(a.costo) > 0);
  }

  get totalExcelSelectedCount(): number {
    const taxCount = (this.excelAnalysis?.taxes ?? []).filter((t) => t.selected).length;
    return (
      this.selectedExcelCategories.length +
      this.selectedExcelMovements.length +
      this.selectedExcelInvoices.length +
      this.selectedExcelPayables.length +
      this.selectedExcelAssets.length +
      this.selectedExcelEmployees.length +
      taxCount
    );
  }

  get allExcelMovementsSelected(): boolean {
    const list = this.excelAnalysis?.movements ?? [];
    return list.length > 0 && list.every((m) => m.selected);
  }

  get allExcelCategoriesSelected(): boolean {
    const list = (this.excelAnalysis?.categories ?? []).filter((c) => !c.alreadyExists);
    return list.length > 0 && list.every((c) => c.selected);
  }

  get excelSelectedIncome(): number {
    return this.selectedExcelMovements
      .filter((m) => m.tipo === 'Ingreso')
      .reduce((s, m) => s + Number(m.amount || 0), 0);
  }

  get excelSelectedExpenses(): number {
    return this.selectedExcelMovements
      .filter((m) => m.tipo === 'Gasto' || m.tipo === 'Costo')
      .reduce((s, m) => s + Number(m.amount || 0), 0);
  }

  toggleAllExcelMovements(event: Event) {
    const checked = (event.target as HTMLInputElement).checked;
    this.excelAnalysis?.movements.forEach((m) => (m.selected = checked));
  }

  toggleAllExcelCategories(event: Event) {
    const checked = (event.target as HTMLInputElement).checked;
    this.excelAnalysis?.categories.forEach((c) => {
      if (!c.alreadyExists) c.selected = checked;
    });
  }

  getExcelModuleBadgeClass(module: ExcelModuleType): string {
    switch (module) {
      case 'movimientos': return 'bg-blue-500/15 text-blue-600 dark:text-blue-300';
      case 'categorias': return 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300';
      case 'cxc': return 'bg-amber-500/15 text-amber-600 dark:text-amber-300';
      case 'cxp': return 'bg-orange-500/15 text-orange-600 dark:text-orange-300';
      case 'activos': return 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-300';
      case 'planilla': return 'bg-purple-500/15 text-purple-600 dark:text-purple-300';
      case 'impuestos': return 'bg-rose-500/15 text-rose-600 dark:text-rose-300';
      default: return 'bg-gray-500/15 text-gray-500 dark:text-slate-400';
    }
  }

  async confirmExcelImport() {
    if (this.totalExcelSelectedCount === 0 || this.isApplyingExcel) return;

    this.isApplyingExcel = true;
    let savedCats = 0;
    let savedMovs = 0;
    let savedInvoices = 0;
    let savedEmployees = 0;
    let errors = 0;

    // 1. Create selected new categories
    const catsToCreate = this.selectedExcelCategories.filter(
      (c) => c.name.trim() && !/^\d+(\.\d+)?$/.test(c.name.trim())
    );
    for (let i = 0; i < catsToCreate.length; i++) {
      const cat = catsToCreate[i];
      this.excelApplyProgress = `Creando categorías (${i + 1}/${catsToCreate.length})...`;
      try {
        const resp = await firstValueFrom(
          this.dataService.insertarcategoria({
            nombre: cat.name.trim(),
            codigo: cat.code || null,
            idcreador: this.tenantId,
            idcliente: this.ids,
            tipo: cat.tipo
          })
        );
        if (resp?.ok) savedCats++;
        else errors++;
      } catch {
        errors++;
      }
    }

    if (catsToCreate.length > 0) {
      try {
        const catListResp = await firstValueFrom(
          this.dataService.gettype({ idcliente: this.ids, idcreador: this.tenantId })
        );
        this.datas = catListResp?.data || [];
        this.count = this.datas.length;
      } catch {
        // ignore refresh failure
      }
    }

    // 2. Ensure all movement categories exist, then bulk-insert movements with their real Excel dates
    const movsToCreate = this.selectedExcelMovements;
    const bulkMovements: { idcategoria: any; descripcion: string; monto: number; tipo: string; fecha: string }[] = [];

    for (let i = 0; i < movsToCreate.length; i++) {
      const mov = movsToCreate[i];
      this.excelApplyProgress = `Preparando categorías de movimientos (${i + 1}/${movsToCreate.length})...`;
      try {
        const rawTarget = (mov.suggestedCategoryName || '').trim();
        const validTarget = rawTarget && !/^\d+(\.\d+)?$/.test(rawTarget)
          ? rawTarget
          : (mov.tipo === 'Ingreso' ? 'Ingresos Generales' : 'Gastos Generales');
        const targetName = validTarget.toLowerCase();

        let category = (this.datas || []).find(
          (c: any) =>
            c.tipo !== 'Grupo' &&
            ((mov.categoryId && String(c.id) === String(mov.categoryId)) ||
              (targetName && String(c.nombre || '').trim().toLowerCase() === targetName && c.tipo === mov.tipo))
        );

        if (!category && validTarget) {
          const createCatResp = await firstValueFrom(
            this.dataService.insertarcategoria({
              nombre: validTarget,
              codigo: null,
              idcreador: this.tenantId,
              idcliente: this.ids,
              tipo: mov.tipo
            })
          );
          if (createCatResp?.ok) {
            const catListResp = await firstValueFrom(
              this.dataService.gettype({ idcliente: this.ids, idcreador: this.tenantId })
            );
            this.datas = catListResp?.data || [];
            this.count = this.datas.length;
            category = (this.datas || []).find(
              (c: any) =>
                c.tipo !== 'Grupo' &&
                String(c.nombre || '').trim().toLowerCase() === targetName &&
                c.tipo === mov.tipo
            );
          }
        }

        if (!category) {
          errors++;
          continue;
        }

        bulkMovements.push({
          idcategoria: category.id,
          descripcion: mov.description.trim(),
          monto: Number(mov.amount),
          tipo: category.tipo,
          fecha: mov.date
        });
      } catch {
        errors++;
      }
    }

    const CHUNK = 80;
    for (let i = 0; i < bulkMovements.length; i += CHUNK) {
      const chunk = bulkMovements.slice(i, i + CHUNK);
      this.excelApplyProgress = `Guardando movimientos (${Math.min(i + CHUNK, bulkMovements.length)}/${bulkMovements.length})...`;
      try {
        const bulkResp = await firstValueFrom(
          this.dataService.insertarmovimientosbulk({
            idcliente: this.ids,
            idcreador: this.tenantId,
            movimientos: chunk
          })
        );
        if (bulkResp?.ok) savedMovs += Number(bulkResp.count ?? chunk.length);
        else errors += chunk.length;
      } catch {
        errors += chunk.length;
      }
    }

    // 3. Register selected CxC invoices
    const invsToCreate = this.selectedExcelInvoices;
    for (let i = 0; i < invsToCreate.length; i++) {
      const inv = invsToCreate[i];
      this.excelApplyProgress = `Registrando CxC (${i + 1}/${invsToCreate.length})...`;
      try {
        const resp = await firstValueFrom(
          this.dataService.crearFactura({
            idcliente: this.ids,
            idcreador: this.tenantId,
            cliente_final: inv.cliente_final,
            concepto: inv.concepto,
            fecha_emision: inv.fecha_emision,
            fecha_vencimiento: inv.fecha_vencimiento,
            subtotal: inv.subtotal,
            iva_porcentaje: inv.iva_porcentaje
          })
        );
        if (resp?.ok) {
          savedInvoices++;
          const createdId = resp?.data?.id ?? resp?.id;
          if (inv.estado === 'Pagada' && createdId) {
            await firstValueFrom(this.dataService.marcarFacturaPagada({ id: createdId }));
          }
        } else {
          errors++;
        }
      } catch {
        errors++;
      }
    }

    // 4. Register selected employees & payroll payments
    const empsToCreate = this.selectedExcelEmployees;
    let savedPayrollPayments = 0;
    if (empsToCreate.length > 0 && (!this.employees || this.employees.length === 0)) {
      try {
        const empListResp = await firstValueFrom(
          this.dataService.getEmpleados({ idcliente: this.ids, idcreador: this.tenantId })
        );
        if (empListResp?.ok) {
          this.employees = (empListResp.data || []).map((row: any) => ({
            id: String(row.id),
            idcliente: String(row.idcliente),
            idcreador: String(row.idcreador),
            nombre: row.nombre,
            apellido: row.apellido,
            cargo: row.cargo,
            salario_base: Number(row.salario_base),
            fecha_ingreso: row.fecha_ingreso,
            estado: row.estado
          }));
        }
      } catch {
        // ignore
      }
    }

    for (let i = 0; i < empsToCreate.length; i++) {
      const emp = empsToCreate[i];
      this.excelApplyProgress = `Registrando nómina (${i + 1}/${empsToCreate.length})...`;
      try {
        let existingEmp = (this.employees || []).find(
          (e) =>
            this.normalizeEmpName(e.nombre, e.apellido) ===
            this.normalizeEmpName(emp.nombre, emp.apellido)
        );

        if (!existingEmp) {
          const resp = await firstValueFrom(
            this.dataService.crearEmpleado({
              idcliente: this.ids,
              idcreador: this.tenantId,
              nombre: emp.nombre,
              apellido: emp.apellido,
              cargo: emp.cargo,
              salario_base: emp.salario_mensual && emp.salario_mensual > 0 ? emp.salario_mensual : emp.salario_base,
              fecha_ingreso: emp.fecha_ingreso
            })
          );
          if (resp?.ok) {
            savedEmployees++;
            const empListResp = await firstValueFrom(
              this.dataService.getEmpleados({ idcliente: this.ids, idcreador: this.tenantId })
            );
            if (empListResp?.ok) {
              this.employees = (empListResp.data || []).map((row: any) => ({
                id: String(row.id),
                idcliente: String(row.idcliente),
                idcreador: String(row.idcreador),
                nombre: row.nombre,
                apellido: row.apellido,
                cargo: row.cargo,
                salario_base: Number(row.salario_base),
                fecha_ingreso: row.fecha_ingreso,
                estado: row.estado
              }));
              existingEmp = this.employees.find(
                (e) =>
                  this.normalizeEmpName(e.nombre, e.apellido) ===
                  this.normalizeEmpName(emp.nombre, emp.apellido)
              );
            }
          } else {
            errors++;
          }
        }

        if (emp.registrarPago && existingEmp) {
          const payResp = await firstValueFrom(
            this.dataService.registrarPagoNomina({
              idempleado: existingEmp.id,
              idcliente: this.ids,
              idcreador: this.tenantId,
              periodo_inicio: emp.periodo_inicio,
              periodo_fin: emp.periodo_fin,
              salario_bruto: emp.salario_base,
              deducciones: emp.deducciones,
              fecha_pago: emp.fecha_pago,
              reflejarEnContabilidad: emp.reflejarEnContabilidad
            })
          );
          if (payResp?.ok) savedPayrollPayments++;
          else errors++;
        }
      } catch {
        errors++;
      }
    }

    // 5. Register selected CxP payables
    let savedPayables = 0;
    const cxpToCreate = this.selectedExcelPayables;
    for (let i = 0; i < cxpToCreate.length; i++) {
      const p = cxpToCreate[i];
      this.excelApplyProgress = `Registrando CxP (${i + 1}/${cxpToCreate.length})...`;
      try {
        const resp = await firstValueFrom(
          this.dataService.crearCxp({
            idcliente: this.ids,
            idcreador: this.tenantId,
            proveedor: p.proveedor,
            factura: p.factura,
            fecha_emision: p.fecha_emision,
            fecha_vencimiento: p.fecha_vencimiento,
            monto: p.monto,
            pagado: p.pagado,
            saldo: p.saldo,
            estado: p.estado,
            observacion: p.observacion
          })
        );
        if (resp?.ok) savedPayables++;
        else errors++;
      } catch {
        errors++;
      }
    }

    // 6. Register selected Fixed Assets
    let savedAssets = 0;
    const assetsToCreate = this.selectedExcelAssets;
    for (let i = 0; i < assetsToCreate.length; i++) {
      const a = assetsToCreate[i];
      this.excelApplyProgress = `Registrando Activos Fijos (${i + 1}/${assetsToCreate.length})...`;
      try {
        const resp = await firstValueFrom(
          this.dataService.crearActivoFijo({
            idcliente: this.ids,
            idcreador: this.tenantId,
            codigo: a.codigo,
            descripcion: a.descripcion,
            fecha_adquisicion: a.fecha_adquisicion,
            costo: a.costo,
            valor_residual: a.valor_residual,
            vida_util: a.vida_util,
            meses_transcurridos: a.meses_transcurridos,
            depreciacion_acumulada: a.depreciacion_acumulada,
            estado: a.estado
          })
        );
        if (resp?.ok) savedAssets++;
        else errors++;
      } catch {
        errors++;
      }
    }

    // 7. Apply tax declarations & tax rate config if selected
    let savedTaxDecls = 0;
    const selectedTaxes = (this.excelAnalysis?.taxes ?? []).filter((t) => t.selected);
    for (let i = 0; i < selectedTaxes.length; i++) {
      const t = selectedTaxes[i];
      this.excelApplyProgress = `Registrando Impuestos (${i + 1}/${selectedTaxes.length})...`;
      try {
        const resp = await firstValueFrom(
          this.dataService.crearDeclaracionImpuesto({
            idcliente: this.ids,
            idcreador: this.tenantId,
            fecha: t.fecha,
            tipo_impuesto: t.label,
            periodo_declarado: t.periodo_declarado,
            base_imponible: t.base_imponible,
            monto_declarado: t.monto_declarado,
            monto_pagado: t.monto_pagado,
            fecha_pago: t.fecha_pago,
            referencia: t.referencia,
            banco: t.banco,
            estado: t.estado,
            observacion: t.observacion
          })
        );
        if (resp?.ok) savedTaxDecls++;
        else errors++;
      } catch {
        errors++;
      }
    }
    const selectedTax = selectedTaxes[0];
    if (selectedTax) {
      try {
        await firstValueFrom(
          this.dataService.guardarConfigImpuestos({
            idcliente: this.ids,
            idcreador: this.tenantId,
            iva_porcentaje: selectedTax.iva_porcentaje,
            retencion_porcentaje: selectedTax.retencion_porcentaje
          })
        );
      } catch {
        // ignore config error
      }
    }

    this.isApplyingExcel = false;
    this.excelApplyProgress = '';
    this.showExcelModal = false;
    this.excelWorkbooks = [];
    this.excelAnalysis = null;

    this.getCategoriesByTipo();
    this.getmovimientos();
    if (savedInvoices > 0) this.getFacturas();
    if (savedPayables > 0) this.getCxp();
    if (savedAssets > 0) this.getActivosFijos();
    if (savedEmployees > 0 || savedPayrollPayments > 0) {
      this.getEmpleados();
      this.getPagosNomina();
    }
    if (selectedTax || savedTaxDecls > 0) {
      this.getConfigImpuestos();
      this.getDeclaracionesImpuestos();
    }
    this.evaluarProcesoConIa(true);

    const summaryParts: string[] = [];
    if (savedCats > 0) summaryParts.push(`${savedCats} categorías`);
    if (savedMovs > 0) summaryParts.push(`${savedMovs} movimientos`);
    if (savedInvoices > 0) summaryParts.push(`${savedInvoices} facturas CxC`);
    if (savedPayables > 0) summaryParts.push(`${savedPayables} CxP`);
    if (savedAssets > 0) summaryParts.push(`${savedAssets} activos fijos`);
    if (savedEmployees > 0) summaryParts.push(`${savedEmployees} colaboradores`);
    if (savedPayrollPayments > 0) summaryParts.push(`${savedPayrollPayments} pagos de nómina`);
    if (savedTaxDecls > 0) summaryParts.push(`${savedTaxDecls} declaraciones fiscales`);

    this.showNotification(
      errors === 0
        ? `Importación completada: ${summaryParts.join(', ')}.`
        : `Importado: ${summaryParts.join(', ')}. ${errors} con error.`,
      errors === 0 ? 'success' : 'error'
    );
  }
}
