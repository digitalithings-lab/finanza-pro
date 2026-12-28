import { HttpClient, HttpClientModule } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, of } from 'rxjs';
import { map } from 'rxjs/operators';
import { environment } from 'src/environments/environments';
export interface Client {
  id: string;
  name: string;
  email: string;
  type: 'Individual' | 'Empresa';
  status: 'Activo' | 'Pendiente';
  lastActivity: string;
}

export interface User {
  id: string;
  nombre: string;
  apellido: string;
  usuario: string;
  correo: string;
  rol_id: number;
}

export interface Document {
  id: string;
  clientId: string;
  name: string;
  type: string;
  uploadDate: string;
  size: string;
  url: string;
}

export interface Transaction {
  id: string;
  clientId: string;
  idcategoria?: string;
  date: string;
  description: string;
  category: string;  // nombre de la categoría personalizada
  tipo: 'Ingreso' | 'Gasto' | 'Activo' | 'Pasivo' | 'Costo' | 'Patrimonio';  // tipo derivado de la categoría
  amount: number;
}

export interface Category {
  id: string;
  clientId: string;
  nombre: string;
  codigo?: string;
  tipo: 'Ingreso' | 'Gasto' | 'Activo' | 'Pasivo' | 'Patrimonio' | 'Costo' | 'Grupo';
}

export interface Invoice {
  id: string;
  idcliente: string;
  idcreador: string;
  cliente_final: string;
  concepto: string;
  fecha_emision: string;
  fecha_vencimiento: string;
  subtotal: number;
  iva_porcentaje: number;
  iva_monto: number;
  total: number;
  estado: 'Pendiente' | 'Pagada' | 'Vencida' | 'Anulada';
  fecha_pago: string | null;
}

export interface Employee {
  id: string;
  idcliente: string;
  idcreador: string;
  nombre: string;
  apellido: string;
  cargo: string;
  salario_base: number;
  fecha_ingreso: string;
  estado: 'Activo' | 'Inactivo';
}

export interface PayrollPayment {
  id: string;
  idempleado: string;
  idcliente: string;
  idcreador: string;
  nombre?: string;
  apellido?: string;
  periodo_inicio: string;
  periodo_fin: string;
  salario_bruto: number;
  deducciones: number;
  servicios_profesionales?: number;
  salario_neto: number;
  fecha_pago: string;
  idmovimiento: string | null;
}

export interface TaxConfig {
  idcliente: string;
  idcreador: string;
  iva_porcentaje: number;
  retencion_porcentaje: number;
}

export interface Payable {
  id: string;
  idcliente: string;
  idcreador: string;
  proveedor: string;
  factura: string;
  fecha_emision: string;
  fecha_vencimiento: string;
  monto: number;
  pagado: number;
  saldo: number;
  estado: 'Pendiente' | 'Pagada' | 'Vencida';
  observacion?: string;
}

export interface FixedAsset {
  id: string;
  idcliente: string;
  idcreador: string;
  codigo: string;
  descripcion: string;
  fecha_adquisicion: string;
  costo: number;
  valor_residual: number;
  vida_util: number;
  depreciacion_mensual: number;
  meses_transcurridos: number;
  depreciacion_acumulada: number;
  valor_libros: number;
  estado: string;
}

export interface TaxDeclaration {
  id: string;
  idcliente: string;
  idcreador: string;
  fecha: string;
  tipo_impuesto: string;
  periodo_declarado: string;
  base_imponible: number;
  monto_declarado: number;
  monto_pagado: number;
  fecha_pago?: string;
  referencia?: string;
  banco?: string;
  estado: string;
  observacion?: string;
}

export type EtapaProceso = 'documentos' | 'registro' | 'revision' | 'cierre' | 'declaracion';

export interface ProcesoContable {
  idcliente: string;
  idcreador: string;
  etapa: EtapaProceso;
  nota: string | null;
  fecha_actualizacion: string;
}

@Injectable({
  providedIn: 'root'
})
export class DataService {
  private url = environment.url

  constructor(private http: HttpClient){

  }
  private clientsRaw: Client[] = [
    { id: '1', name: 'Juan Pérez', email: 'juan@example.com', type: 'Individual', status: 'Activo', lastActivity: '2024-05-10' },
    { id: '2', name: 'Tech Solutions S.A.', email: 'admin@techsolutions.com', type: 'Empresa', status: 'Activo', lastActivity: '2024-05-12' },
    { id: '3', name: 'María García', email: 'maria@example.com', type: 'Individual', status: 'Pendiente', lastActivity: '2024-05-08' },
  ];

  private documentsRaw: Document[] = [
    { id: 'd1', clientId: '1', name: 'Cedula_Identidad.pdf', type: 'PDF', uploadDate: '2024-05-01', size: '1.2 MB', url: '#' },
    { id: 'd2', clientId: '1', name: 'Factura_Mayo.pdf', type: 'PDF', uploadDate: '2024-05-14', size: '0.5 MB', url: '#' },
  ];

  private transactionsRaw: Transaction[] = [
    { id: 't1', clientId: '1', date: '2024-05-01', description: 'Venta de Servicios', category: 'Venta de Servicios', tipo: 'Ingreso', amount: 1500 },
    { id: 't2', clientId: '1', date: '2024-05-05', description: 'Pago Alquiler', category: 'Arriendo', tipo: 'Gasto', amount: 500 },
    { id: 't3', clientId: '1', date: '2024-05-10', description: 'Compra Equipos', category: 'Equipos', tipo: 'Activo', amount: 2000 },
  ];

  private usersRaw: User[] = [
    { id: '1', nombre: 'Juan', apellido: 'Pérez', usuario: 'jperez', correo: 'juan@example.com', rol_id: 1 },
    { id: '2', nombre: 'María', apellido: 'García', usuario: 'mgarcia', correo: 'maria@example.com', rol_id: 2 },
  ];

  private categoriesRaw: Category[] = [];

  private clientsSubject = new BehaviorSubject<Client[]>(this.clientsRaw);
  private documentsSubject = new BehaviorSubject<Document[]>(this.documentsRaw);
  private transactionsSubject = new BehaviorSubject<Transaction[]>(this.transactionsRaw);
  private usersSubject = new BehaviorSubject<User[]>(this.usersRaw);
  private categoriesSubject = new BehaviorSubject<Category[]>(this.categoriesRaw);

  getClients(): Observable<Client[]> {
    return this.clientsSubject.asObservable();
  }

  getClientById(id: string): Observable<Client | undefined> {
    return this.clientsSubject.pipe(
      map(clients => clients.find(c => c.id === id))
    );
  }

  getDocumentsByClient(clientId: string): Observable<Document[]> {
    return this.documentsSubject.pipe(
      map(docs => docs.filter(d => d.clientId === clientId))
    );
  }

  getTransactionsByClient(clientId: string): Observable<Transaction[]> {
    return this.transactionsSubject.pipe(
      map(ts => ts.filter(t => t.clientId === clientId))
    );
  }

  // Management Methods
  addClient(client:any) {
    return this.http.post<any>(
      `${this.url}clientes`,
      client
    );  }

  eliminarCliente(data: { id: string | number; idcreador?: string | null }) {
    return this.http.post<any>(`${this.url}deletecliente`, data);
  }

  actualizarCliente(data: any) {
    return this.http.post<any>(`${this.url}updatecliente`, data);
  }



    getclients(data:any){
      return this.http.post<any>(
        `${this.url}getclientes`,
        data
      );  }


      getclientbyid(data:any){
        return this.http.post<any>(
          `${this.url}getclientebyid`,
          data
        );
      }

      archivos (data:any){
        return this.http.post<any>(this.url + `archivosclients`, data);
      }

      subirarchivo(formData: FormData) {
        return this.http.post<any>(this.url + 'subirarchivo', formData);
      }


      descargararchivo (data:any){
        return this.http.post(
          this.url + 'descargar',
          data,
          {
            responseType: 'blob'
          }
        )
    
      }



      insertarcategoria(data:any){
        return this.http.post<any>(
          this.url + 'insertcatego',
          data
        )
      }

      importarCatalogoCuentas(formData: FormData){
        return this.http.post<any>(
          this.url + 'importarcategorias',
          formData
        )
      }



      insertarmovimiento(data: any) {
        return this.http.post<any>(this.url + 'insertarmovimiento', data);
      }

      insertarmovimientosbulk(data: any) {
        return this.http.post<any>(this.url + 'insertarmovimientosbulk', data);
      }

      getmovimientos(data: any) {
        return this.http.post<any>(this.url + 'getmovimientos', data);
      }

      eliminarMovimiento(data: { id: string | number; idcliente?: string | null; idcreador?: string | null }) {
        return this.http.post<any>(this.url + 'deletemovimiento', data);
      }

      actualizarMovimiento(data: any) {
        return this.http.post<any>(this.url + 'updatemovimiento', data);
      }

      eliminarCategoria(data: { id: string | number; idcliente?: string | null; idcreador?: string | null }) {
        return this.http.post<any>(this.url + 'deletecategoria', data);
      }

      actualizarCategoria(data: any) {
        return this.http.post<any>(this.url + 'updatecategoria', data);
      }

      eliminarDocumento(data: { id: string | number; idcliente?: string | null }) {
        return this.http.post<any>(this.url + 'deletedocumento', data);
      }

      actualizarDocumento(data: any) {
        return this.http.post<any>(this.url + 'updatedocumento', data);
      }

      eliminarUsuario(data: { id: string | number }) {
        return this.http.post<any>(this.url + 'deleteusuario', data);
      }

      actualizarUsuario(data: any) {
        return this.http.post<any>(this.url + 'updateusuario', data);
      }

      desasignarCliente(data: { idcliente: string | number; idpersonal: string | number }) {
        return this.http.post<any>(this.url + 'desasignarcliente', data);
      }

      getResumenDespacho(data: { idcreador: string | null; idpersonal?: string | null }) {
        return this.http.post<any>(this.url + 'getresumendespacho', data);
      }

      getDocumentosDespacho(data: { idcreador: string | null; idpersonal?: string | null }) {
        return this.http.post<any>(this.url + 'getdocumentosdespacho', data);
      }

      getCarteraDespacho(data: { idcreador: string | null; idpersonal?: string | null }) {
        return this.http.post<any>(this.url + 'getcarteradespacho', data);
      }

      getAgendaDespacho(data: { idcreador: string | null; idpersonal?: string | null }) {
        return this.http.post<any>(this.url + 'getagendadespacho', data);
      }

      crearTarea(data: any) {
        return this.http.post<any>(this.url + 'creartarea', data);
      }

      actualizarTarea(data: any) {
        return this.http.post<any>(this.url + 'actualizartarea', data);
      }

      eliminarTarea(data: { id: string | number }) {
        return this.http.post<any>(this.url + 'eliminartarea', data);
      }

      actualizarestado (data:any){
        return this.http.post<any>(
          this.url + 'actualizar',
          data,
         
        )
    
      }
      getpersonal(data:any){
        return this.http.post<any>(this.url+`getpersonal`,data);

      }

      addUsuario(data:any){
        return this.http.post<any>(this.url + 'usuarios', data);
      }

      getUsuarios(data:any){
        return this.http.post<any>(this.url + 'getusuarios', data);
      }
    
      gettype (data:any){
        return this.http.post<any>(
          this.url + 'getype',
          data,
        )
      }

      getPersonalAsignado(data: any) {
        return this.http.post<any>(this.url + 'getpersonalasignado', data);
      }

      asignarcliente(data: any) {
        return this.http.post<any>(this.url + 'asignacion', data);
      }

      // Facturación / Cuentas por Cobrar
      crearFactura(data: any) {
        return this.http.post<any>(this.url + 'facturas', data);
      }

      getFacturas(data: any) {
        return this.http.post<any>(this.url + 'getfacturas', data);
      }

      marcarFacturaPagada(data: any) {
        return this.http.post<any>(this.url + 'facturas/marcarpagada', data);
      }

      anularFactura(data: any) {
        return this.http.post<any>(this.url + 'facturas/anular', data);
      }

      actualizarFactura(data: any) {
        return this.http.post<any>(this.url + 'facturas/actualizar', data);
      }

      eliminarFactura(data: { id: string | number }) {
        return this.http.post<any>(this.url + 'facturas/eliminar', data);
      }

      exportFacturaPDF(data: any) {
        return this.http.post(this.url + 'facturas/pdf', data, { responseType: 'blob' });
      }

      // Nómina
      crearEmpleado(data: any) {
        return this.http.post<any>(this.url + 'empleados', data);
      }

      getEmpleados(data: any) {
        return this.http.post<any>(this.url + 'getempleados', data);
      }

      cambiarEstadoEmpleado(data: any) {
        return this.http.post<any>(this.url + 'empleados/estado', data);
      }

      actualizarEmpleado(data: any) {
        return this.http.post<any>(this.url + 'empleados/actualizar', data);
      }

      eliminarEmpleado(data: { id: string | number }) {
        return this.http.post<any>(this.url + 'empleados/eliminar', data);
      }

      registrarPagoNomina(data: any) {
        return this.http.post<any>(this.url + 'nomina/pagos', data);
      }

      getPagosNomina(data: any) {
        return this.http.post<any>(this.url + 'nomina/getpagos', data);
      }

      actualizarPagoNomina(data: any) {
        return this.http.post<any>(this.url + 'nomina/pagos/actualizar', data);
      }

      eliminarPagoNomina(data: { id: string | number }) {
        return this.http.post<any>(this.url + 'nomina/pagos/eliminar', data);
      }

      // Impuestos
      guardarConfigImpuestos(data: any) {
        return this.http.post<any>(this.url + 'impuestos/config', data);
      }

      getConfigImpuestos(data: any) {
        return this.http.post<any>(this.url + 'impuestos/getconfig', data);
      }

      calcularImpuestos(data: any) {
        return this.http.post<any>(this.url + 'impuestos/calcular', data);
      }

      // Cuentas por Pagar (CxP)
      getCxp(data: any) {
        return this.http.post<any>(this.url + 'getcxp', data);
      }

      crearCxp(data: any) {
        return this.http.post<any>(this.url + 'crearcxp', data);
      }

      pagarCxp(data: any) {
        return this.http.post<any>(this.url + 'pagarcxp', data);
      }

      actualizarCxp(data: any) {
        return this.http.post<any>(this.url + 'actualizarcxp', data);
      }

      eliminarCxp(data: any) {
        return this.http.post<any>(this.url + 'eliminarcxp', data);
      }

      // Activos Fijos
      getActivosFijos(data: any) {
        return this.http.post<any>(this.url + 'getactivosfijos', data);
      }

      crearActivoFijo(data: any) {
        return this.http.post<any>(this.url + 'crearactivofijo', data);
      }

      actualizarActivoFijo(data: any) {
        return this.http.post<any>(this.url + 'actualizaractivofijo', data);
      }

      eliminarActivoFijo(data: any) {
        return this.http.post<any>(this.url + 'eliminaractivofijo', data);
      }

      // Declaraciones de Impuestos
      getDeclaracionesImpuestos(data: any) {
        return this.http.post<any>(this.url + 'getdeclaracionesimpuestos', data);
      }

      crearDeclaracionImpuesto(data: any) {
        return this.http.post<any>(this.url + 'creardeclaracionimpuesto', data);
      }

      pagarDeclaracionImpuesto(data: any) {
        return this.http.post<any>(this.url + 'pagardeclaracionimpuesto', data);
      }

      actualizarDeclaracionImpuesto(data: any) {
        return this.http.post<any>(this.url + 'actualizardeclaracionimpuesto', data);
      }

      eliminarDeclaracionImpuesto(data: any) {
        return this.http.post<any>(this.url + 'eliminardeclaracionimpuesto', data);
      }

      // Exportación PDF/Excel
      exportEstadoResultadosPDF(data: any) {
        return this.http.post(this.url + 'export/estadoresultados/pdf', data, { responseType: 'blob' });
      }

      exportEstadoResultadosExcel(data: any) {
        return this.http.post(this.url + 'export/estadoresultados/excel', data, { responseType: 'blob' });
      }

      exportBalancePDF(data: any) {
        return this.http.post(this.url + 'export/balance/pdf', data, { responseType: 'blob' });
      }

      exportBalanceExcel(data: any) {
        return this.http.post(this.url + 'export/balance/excel', data, { responseType: 'blob' });
      }

      exportFlujoCajaPDF(data: any) {
        return this.http.post(this.url + 'export/flujocaja/pdf', data, { responseType: 'blob' });
      }

      exportFlujoCajaExcel(data: any) {
        return this.http.post(this.url + 'export/flujocaja/excel', data, { responseType: 'blob' });
      }

      exportFacturasPDF(data: any) {
        return this.http.post(this.url + 'export/facturas/pdf', data, { responseType: 'blob' });
      }

      exportFacturasExcel(data: any) {
        return this.http.post(this.url + 'export/facturas/excel', data, { responseType: 'blob' });
      }

      // Exportación Peachtree / Sage 50 Accounting
      exportPeachtreeChartCSV(data: any) {
        return this.http.post(this.url + 'export/peachtree/chart', data, { responseType: 'blob' });
      }

      exportPeachtreeJournalCSV(data: any) {
        return this.http.post(this.url + 'export/peachtree/journal', data, { responseType: 'blob' });
      }

      exportPeachtreeSalesCSV(data: any) {
        return this.http.post(this.url + 'export/peachtree/sales', data, { responseType: 'blob' });
      }

      exportPeachtreePurchasesCSV(data: any) {
        return this.http.post(this.url + 'export/peachtree/purchases', data, { responseType: 'blob' });
      }

      exportPeachtreeEmployeesCSV(data: any) {
        return this.http.post(this.url + 'export/peachtree/employees', data, { responseType: 'blob' });
      }

      // Proceso Contable
      guardarProcesoContable(data: any) {
        return this.http.post<any>(this.url + 'proceso/estado', data);
      }

      getProcesoContable(data: any) {
        return this.http.post<any>(this.url + 'proceso/getestado', data);
      }

  getCategoriesByClient(clientId: string): Observable<Category[]> {
    return this.categoriesSubject.pipe(
      map(cats => cats.filter(c => c.clientId === clientId))
    );
  }

  addCategory(category: Category) {
    this.categoriesRaw = [...this.categoriesRaw, category];
    this.categoriesSubject.next(this.categoriesRaw);
  }

  deleteCategory(id: string) {
    this.categoriesRaw = this.categoriesRaw.filter(c => c.id !== id);
    this.categoriesSubject.next(this.categoriesRaw);
  }

  deleteClient(id: string) {
    this.clientsRaw = this.clientsRaw.filter(c => c.id !== id);
    this.clientsSubject.next(this.clientsRaw);
  }

  addTransaction(transaction: Transaction) {
    this.transactionsRaw = [...this.transactionsRaw, transaction];
    this.transactionsSubject.next(this.transactionsRaw);
  }

  deleteTransaction(id: string) {
    this.transactionsRaw = this.transactionsRaw.filter(t => t.id !== id);
    this.transactionsSubject.next(this.transactionsRaw);
  }

  addDocument(doc: Document) {
    this.documentsRaw = [...this.documentsRaw, doc];
    this.documentsSubject.next(this.documentsRaw);
  }

  deleteDocument(id: string) {
    this.documentsRaw = this.documentsRaw.filter(d => d.id !== id);
    this.documentsSubject.next(this.documentsRaw);
  }

  getUsers(): Observable<User[]> {
    return this.usersSubject.asObservable();
  }

  addUser(user: User) {
    this.usersRaw = [...this.usersRaw, user];
    this.usersSubject.next(this.usersRaw);
  }

  deleteUserById(id: string) {
    this.usersRaw = this.usersRaw.filter(u => u.id !== id);
    this.usersSubject.next(this.usersRaw);
  }


  
}
