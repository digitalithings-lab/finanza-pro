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
  Search
} from 'lucide-angular';
import { DataService, Client, Document, Transaction, Category, Invoice, Employee, PayrollPayment, TaxConfig, ProcesoContable, EtapaProceso, Payable, FixedAsset, TaxDeclaration } from '../../services/data.service';
import { AuthService } from '../../services/auth.service';
import { AiReceiptService, ReceiptClassificationResult, DocumentAnalysisItem, AccountType } from '../../services/ai-receipt.service';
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
  ParsedExcelWorkbook
} from '../../services/excel-ai.service';
import { firstValueFrom } from 'rxjs';

@Component({
  selector: 'app-client-detail',
  standalone: true,
  imports: [CommonModule, FormsModule, LucideAngularModule, RouterLink],
  templateUrl: './client-detail.component.html',
  styleUrls: ['./client-detail.component.css']
})
export class ClientDetailComponent implements OnInit, OnDestroy {
  client: Client | undefined;
  documents: Document[] = [];
  transactions: Transaction[] = [];
  activeTab = 'docs'; // docs, accounting, reports
  today = new Date();
  public ids:any
  public datos:any
  // Accounting form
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
  payrollSubView: 'empleados' | 'pagos' = 'empleados';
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

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private dataService: DataService,
    private authService: AuthService,
    private aiReceiptService: AiReceiptService,
    private excelAiService: ExcelAiService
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
      etapa
    };
    this.dataService.guardarProcesoContable(data).subscribe(resp => {
      if (resp.ok === true) {
        this.procesoEtapaActual = etapa;
        this.getProcesoContable();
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

  deleteCategory(id: string) {
    this.dataService.deleteCategory(id);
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
  onFileSelected(event: any) {
    const file: File = event.target.files[0];
    if (file && this.client) {
      const newDoc: Document = {
        id: 'd' + Date.now(),
        clientId: this.client.id,
        name: file.name,
        type: file.type.split('/')[1].toUpperCase() || 'PDF',
        uploadDate: new Date().toISOString().split('T')[0],
        size: (file.size / (1024 * 1024)).toFixed(2) + ' MB',
        url: '#'
      };
      this.dataService.addDocument(newDoc);
    }
  }


 

  deleteDocument(id: string) {
    this.dataService.deleteDocument(id);
  }

  get pendingAiDocuments(): any[] {
    return (this.data || []).filter((doc: any) => !doc.status || Number(doc.status) < 2);
  }

  get analyzedAiDocuments(): any[] {
    return (this.data || []).filter((doc: any) => Number(doc.status) >= 2);
  }

  async analyzeSingleDocumentWithAi(doc: any) {
    await this.runAiDocumentAnalysis([doc]);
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
    await this.runAiDocumentAnalysis(targets);
  }

  private async runAiDocumentAnalysis(docs: any[]) {
    if (!docs || docs.length === 0) return;

    this.isAnalyzingAllDocs = true;
    this.docAnalysisResults = [];
    this.docAnalysisProgress = { current: 0, total: docs.length };

    const clientName = this.datos?.nombre || this.client?.name;

    for (const doc of docs) {
      this.docAnalysisProgress.current++;
      try {
        const blob = await firstValueFrom(
          this.dataService.descargararchivo({ ruta: doc.ruta })
        );
        const result = await this.aiReceiptService.analyzeDocumentForAccount(
          blob,
          doc,
          this.datas || [],
          clientName
        );
        this.docAnalysisResults.push(result);
        try {
          await firstValueFrom(this.dataService.actualizarestado({ nombre: doc.nombre }));
          doc.status = 2;
        } catch (updateErr) {
          console.error('No se pudo actualizar estado del documento:', updateErr);
        }
      } catch (err: any) {
        this.docAnalysisResults.push({
          doc,
          fileName: String(doc?.nombre || 'Documento'),
          isImage: false,
          matchedCategoryId: null,
          suggestedCategoryName: 'Gastos Generales',
          accountType: 'Gasto',
          description: String(doc?.nombre || 'Documento'),
          amount: 0,
          vendor: null,
          confidence: 'baja',
          reasoning: err?.message || 'No se pudo descargar o analizar el archivo.',
          status: 'error',
          errorMessage: err?.message || 'Error al analizar documento'
        });
      }
    }

    this.isAnalyzingAllDocs = false;
    this.documentos();
    this.evaluarProcesoConIa(true);
    this.showNotification(
      `Se examinaron ${this.docAnalysisResults.length} documento(s) con IA.`,
      'success'
    );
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
      date: new Date().toISOString().split('T')[0],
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
      tipo: this.newCategorySelected.tipo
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
          date:        row.fecha,
          description: row.descripcion,
          category:    row.nombre_categoria,
          tipo:        row.tipo,
          amount:      Number(row.monto)
        }));
      }
    });
  }

  deleteEntry(id: string) {
    this.dataService.deleteTransaction(id);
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

  get totalGastos() {
    return this.transactions.filter(t => t.tipo === 'Gasto').reduce((acc, t) => acc + t.amount, 0);
  }

  get utilidadNeta() {
    return this.totalIngresos - this.totalGastos;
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
    return Object.entries(grouped).map(([nombre, total]) => ({ nombre, total }));
  }

  get estadoGastos(): { nombre: string; total: number }[] {
    const grouped: { [k: string]: number } = {};
    this.transactions.filter(t => t.tipo === 'Gasto').forEach(t => {
      grouped[t.category] = (grouped[t.category] || 0) + t.amount;
    });
    return Object.entries(grouped).map(([nombre, total]) => ({ nombre, total }));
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
          fecha_pago: new Date().toISOString().split('T')[0],
          reflejarEnContabilidad: true
        };
      }
    });
  }

  get totalNominaPagada(): number {
    return this.payrollPayments.reduce((acc, p) => acc + p.salario_neto, 0);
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
    this.getPagosNomina();
  }

  get cajaYBancos(): number {
    return this.saldoAcumuladoTotal;
  }

  get totalActivosBalance(): number {
    return this.cajaYBancos + this.totalPorCobrar + this.totalAssets;
  }

  get impuestosPorPagarBalance(): number {
    return this.taxResult && !this.taxResult.saldo_a_favor ? Number(this.taxResult.total_a_pagar) : 0;
  }

  get totalPasivosBalance(): number {
    return this.totalLiabilities + this.impuestosPorPagarBalance;
  }

  get patrimonioBalance(): number {
    return this.totalActivosBalance - this.totalPasivosBalance;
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
    const q = this.payrollSearch.trim().toLowerCase();
    if (!q) return this.payrollPayments || [];
    return (this.payrollPayments || []).filter((p: PayrollPayment) =>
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
    this.dataService.pagarCxp({ id: item.id }).subscribe(resp => {
      if (resp?.ok) this.getCxp();
    });
  }

  eliminarCxp(item: Payable) {
    this.dataService.eliminarCxp({ id: item.id }).subscribe(resp => {
      if (resp?.ok) this.getCxp();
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

  eliminarActivoFijo(item: FixedAsset) {
    this.dataService.eliminarActivoFijo({ id: item.id }).subscribe(resp => {
      if (resp?.ok) this.getActivosFijos();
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
    this.dataService.pagarDeclaracionImpuesto({ id: item.id }).subscribe(resp => {
      if (resp?.ok) this.getDeclaracionesImpuestos();
    });
  }

  eliminarDeclaracionImpuesto(item: TaxDeclaration) {
    this.dataService.eliminarDeclaracionImpuesto({ id: item.id }).subscribe(resp => {
      if (resp?.ok) this.getDeclaracionesImpuestos();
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
    return (this.excelAnalysis?.movements ?? []).filter((m) => m.selected && Number(m.amount) > 0);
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
            `${e.nombre} ${e.apellido}`.trim().toLowerCase() ===
            `${emp.nombre} ${emp.apellido}`.trim().toLowerCase()
        );

        if (!existingEmp) {
          const resp = await firstValueFrom(
            this.dataService.crearEmpleado({
              idcliente: this.ids,
              idcreador: this.tenantId,
              nombre: emp.nombre,
              apellido: emp.apellido,
              cargo: emp.cargo,
              salario_base: emp.salario_base,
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
                  `${e.nombre} ${e.apellido}`.trim().toLowerCase() ===
                  `${emp.nombre} ${emp.apellido}`.trim().toLowerCase()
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
