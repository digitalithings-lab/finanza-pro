import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

export type ConfirmDialogVariant = 'danger' | 'warning' | 'info';

export interface ConfirmDialogOptions {
  title: string;
  message: string;
  detail?: string;
  confirmText?: string;
  cancelText?: string;
  variant?: ConfirmDialogVariant;
  showCancel?: boolean;
}

export interface ConfirmDialogState {
  title: string;
  message: string;
  detail?: string;
  confirmText: string;
  cancelText: string;
  variant: ConfirmDialogVariant;
  showCancel: boolean;
}

@Injectable({ providedIn: 'root' })
export class ConfirmDialogService {
  private readonly stateSubject = new BehaviorSubject<ConfirmDialogState | null>(null);
  readonly state$ = this.stateSubject.asObservable();

  private pendingResolver: ((result: boolean) => void) | null = null;

  confirm(input: ConfirmDialogOptions | string): Promise<boolean> {
    if (this.pendingResolver) {
      this.pendingResolver(false);
      this.pendingResolver = null;
    }

    const opts: ConfirmDialogOptions = typeof input === 'string'
      ? { title: 'Confirmar acción', message: input }
      : input;

    this.stateSubject.next({
      title: opts.title,
      message: opts.message,
      detail: opts.detail,
      confirmText: opts.confirmText || (opts.variant === 'info' ? 'Aceptar' : 'Sí, eliminar'),
      cancelText: opts.cancelText || 'Cancelar',
      variant: opts.variant || 'danger',
      showCancel: opts.showCancel !== false
    });

    return new Promise<boolean>(resolve => {
      this.pendingResolver = resolve;
    });
  }

  alert(title: string, message: string, variant: ConfirmDialogVariant = 'info'): Promise<void> {
    return this.confirm({
      title,
      message,
      variant,
      confirmText: 'Entendido',
      showCancel: false
    }).then(() => undefined);
  }

  resolve(result: boolean): void {
    const resolver = this.pendingResolver;
    this.pendingResolver = null;
    this.stateSubject.next(null);
    if (resolver) {
      resolver(result);
    }
  }
}
