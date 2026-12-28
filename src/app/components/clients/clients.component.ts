import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule, Search, Filter, Plus, ChevronRight, Trash2, X, UserPlus, CheckCircle, Pencil } from 'lucide-angular';
import { DataService } from '../../services/data.service';
import { AuthService } from '../../services/auth.service';
import { ConfirmDialogService } from '../../services/confirm-dialog.service';

@Component({
  selector: 'app-clients',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule, LucideAngularModule],
  templateUrl: './clients.component.html',
  styleUrls: ['./clients.component.css']
})
export class ClientsComponent implements OnInit {
  searchTerm = '';
  filterTipo: 'todos' | 'natural' | 'juridica' = 'todos';

  nombre = '';
  apellido = '';
  correo = '';
  usuario = '';
  password = '';
  rol_id = 2;
  showModal = false;
  notification: string | null = null;

  readonly Search = Search;
  readonly Filter = Filter;
  readonly Plus = Plus;
  readonly ChevronRight = ChevronRight;
  readonly Trash2 = Trash2;
  readonly X = X;
  readonly UserPlus = UserPlus;
  readonly CheckCircle = CheckCircle;
  readonly Pencil = Pencil;

  showEditModal = false;
  savingEdit = false;
  editClientModel = {
    id: '',
    nombre: '',
    apellido: '',
    correo: '',
    usuario: '',
    tipo: 'juridica',
    password: ''
  };

  showAsignarModal = false;
  selectedClient: any = null;
  selectedPersonal: any = null;
  personalAsignado: any[] = [];
  loadingPersonal = false;
  asignando = false;
  notificationType: 'success' | 'error' = 'success';

  get hasRole(): boolean {
    return !!localStorage.getItem('role');
  }

  get naturalCount(): number {
    return (this.tabla || []).filter((c: any) => c.tipo === 'natural').length;
  }

  get juridicaCount(): number {
    return (this.tabla || []).filter((c: any) => c.tipo === 'juridica').length;
  }

  constructor(
    private dataService: DataService,
    private authService: AuthService,
    private confirmDialog: ConfirmDialogService
  ) {}

  ngOnInit() {
    this.getusers();
    if (!this.hasRole) {
      this.getpersonal();
    }
  }

  get filteredTabla(): any[] {
    let result: any[] = this.tabla || [];

    if (this.filterTipo !== 'todos') {
      result = result.filter((u: any) => u.tipo === this.filterTipo);
    }

    if (this.searchTerm) {
      const term = this.searchTerm.toLowerCase();
      result = result.filter((u: any) =>
        u.nombre?.toLowerCase().includes(term) ||
        u.apellido?.toLowerCase().includes(term) ||
        u.usuario?.toLowerCase().includes(term) ||
        u.correo?.toLowerCase().includes(term)
      );
    }

    return result;
  }

  toggleModal() {
    this.showModal = !this.showModal;
    if (!this.showModal) {
      this.nombre = '';
      this.apellido = '';
      this.correo = '';
      this.usuario = '';
      this.password = '';
      this.rol_id = 2;
    }
  }

  public tabla: any[] = [];
  getusers() {
    const data = {
      id: this.authService.getTenantId(),
      idpersonal: this.authService.getPersonalId()
    };

    this.dataService.getclients(data).subscribe({
      next: (resp) => {
        if (resp.success === true) {
          this.tabla = resp.data || [];
        } else {
          this.tabla = [];
        }
      },
      error: () => {
        this.tabla = [];
      }
    });
  }
  public rol: any;
  saveUser() {
    if (this.rol_id === 1) {
      this.rol = 'natural';
    } else {
      this.rol = 'juridica';
    }
    const data = {
      nombre: this.nombre,
      apellido: this.apellido,
      user: this.usuario,
      password: this.password,
      idcreador: this.authService.getTenantId(),
      correo: this.correo,
      tipo: this.rol
    };
    

    this.dataService.addClient(data).subscribe({
      next: (resp) => {
        console.log(resp);
        if (resp.success === true) {
          this.toggleModal();
          this.showNotification('Cliente creado correctamente', 'success');
          this.getusers();
        } else {
          this.showNotification('Error al crear el cliente', 'error');
        }
      },
      error: () => {
        this.showNotification('Error de conexión al crear el cliente', 'error');
      }
    });
  }
public data:any

  getpersonal() {
    const id = this.authService.getTenantId();
    const data = { id };

    this.dataService.getpersonal(data).subscribe({
      next: (resp) => {
        if (resp.success === true) {
          this.personalAsignado = resp.data || [];
          const currentAssignedId = this.selectedClient?.personal_asignado?.[0]?.id;
          if (currentAssignedId) {
            this.selectedPersonal = this.personalAsignado.find((p: any) => p.id === currentAssignedId) || null;
          }
        } else {
          this.personalAsignado = [];
        }
        this.loadingPersonal = false;
      },
      error: () => {
        this.personalAsignado = [];
        this.loadingPersonal = false;
      }
    });
  }

  openAsignarModal(client: any) {
    this.selectedClient = client;
    this.selectedPersonal = null;
    this.personalAsignado = [];
    this.showAsignarModal = true;
    this.loadingPersonal = true;
    this.getpersonal();
  }

  closeAsignarModal() {
    this.showAsignarModal = false;
    this.selectedClient = null;
    this.selectedPersonal = null;
    this.personalAsignado = [];
  }

  asignarCliente() {
    if (!this.selectedPersonal || !this.selectedClient || this.asignando) return;
    this.asignando = true;
    const data = {
      idcliente: this.selectedClient.id,
      idpersonal: this.selectedPersonal.id,
      idcreador: this.authService.getTenantId()
    };
    this.dataService.asignarcliente(data).subscribe({
      next: (resp) => {
        this.asignando = false;
        if (resp.ok) {
          this.showNotification('Cliente asignado correctamente', 'success');
          this.closeAsignarModal();
          this.getusers();
        } else {
          this.showNotification('No se pudo asignar el cliente', 'error');
        }
      },
      error: () => {
        this.asignando = false;
        this.showNotification('Error de conexión al asignar', 'error');
      }
    });
  }

  openEditClientModal(event: Event, user: any) {
    event.stopPropagation();
    this.editClientModel = {
      id: String(user.id),
      nombre: user.nombre || '',
      apellido: user.apellido || '',
      correo: user.correo || '',
      usuario: user.usuario || '',
      tipo: user.tipo === 'natural' ? 'natural' : 'juridica',
      password: ''
    };
    this.showEditModal = true;
  }

  closeEditClientModal() {
    if (this.savingEdit) return;
    this.showEditModal = false;
  }

  saveEditClient() {
    if (this.savingEdit || !this.editClientModel.nombre.trim() || !this.editClientModel.apellido.trim()) return;
    this.savingEdit = true;
    this.dataService.actualizarCliente({
      id: this.editClientModel.id,
      nombre: this.editClientModel.nombre.trim(),
      apellido: this.editClientModel.apellido.trim(),
      correo: this.editClientModel.correo.trim(),
      usuario: this.editClientModel.usuario.trim(),
      tipo: this.editClientModel.tipo,
      password: this.editClientModel.password.trim() || undefined
    }).subscribe({
      next: (resp) => {
        this.savingEdit = false;
        if (resp?.ok || resp?.success) {
          this.showEditModal = false;
          this.showNotification('Cliente actualizado correctamente', 'success');
          this.getusers();
        } else {
          this.showNotification(resp?.message || 'Error al actualizar cliente', 'error');
        }
      },
      error: () => {
        this.savingEdit = false;
        this.showNotification('Error de conexión al actualizar cliente', 'error');
      }
    });
  }

  async deleteUser(event: Event, id: string) {
    event.stopPropagation();
    const confirmed = await this.confirmDialog.confirm({
      title: 'Eliminar cliente',
      message: '¿Estás seguro de eliminar este cliente?',
      detail: 'Se quitará de tu cartera activa. Esta acción no se puede deshacer.',
      confirmText: 'Sí, eliminar',
      variant: 'danger'
    });
    if (!confirmed) return;

    this.dataService.eliminarCliente({ id, idcreador: this.authService.getTenantId() }).subscribe({
      next: (resp) => {
        if (resp?.ok) {
          this.tabla = this.tabla.filter((c: any) => String(c.id) !== String(id));
          this.showNotification('Cliente eliminado correctamente', 'success');
          this.getusers();
        } else {
          this.showNotification(resp?.msg || 'No se pudo eliminar el cliente', 'error');
        }
      },
      error: (err) => {
        const msg = err?.status === 404
          ? 'El servidor aún no tiene habilitada la ruta deletecliente.'
          : 'Error al eliminar el cliente';
        this.showNotification(msg, 'error');
      }
    });
  }

  private showNotification(message: string, type: 'success' | 'error' = 'success') {
    this.notification = message;
    this.notificationType = type;
    setTimeout(() => this.notification = null, 3500);
  }
}
