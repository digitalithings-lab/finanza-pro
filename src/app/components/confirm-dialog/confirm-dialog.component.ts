import { Component, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { LucideAngularModule, Trash2, AlertTriangle, Info, X } from 'lucide-angular';
import { ConfirmDialogService, ConfirmDialogState } from '../../services/confirm-dialog.service';

@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  imports: [CommonModule, LucideAngularModule],
  template: `
    <div
      *ngIf="state$ | async as dialog"
      class="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      [attr.aria-labelledby]="'nox-dialog-title'"
      (click)="onBackdropClick($event, dialog)"
    >
      <div
        class="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 shadow-2xl overflow-hidden animate-scale-in"
        (click)="$event.stopPropagation()"
      >
        <!-- Header + Content -->
        <div class="p-6">
          <div class="flex items-start gap-4">
            <!-- Icon Badge -->
            <div
              class="shrink-0 w-11 h-11 rounded-2xl flex items-center justify-center"
              [ngClass]="{
                'bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-400': dialog.variant === 'danger',
                'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400': dialog.variant === 'warning',
                'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400': dialog.variant === 'info'
              }"
            >
              <lucide-icon *ngIf="dialog.variant === 'danger'" [img]="Trash2" class="w-5 h-5"></lucide-icon>
              <lucide-icon *ngIf="dialog.variant === 'warning'" [img]="AlertTriangle" class="w-5 h-5"></lucide-icon>
              <lucide-icon *ngIf="dialog.variant === 'info'" [img]="Info" class="w-5 h-5"></lucide-icon>
            </div>

            <div class="flex-1 min-w-0 pt-0.5">
              <div class="flex items-start justify-between gap-2">
                <h3
                  id="nox-dialog-title"
                  class="text-base font-extrabold text-navy-800 dark:text-slate-100 leading-snug"
                >
                  {{ dialog.title }}
                </h3>
                <button
                  *ngIf="dialog.showCancel"
                  type="button"
                  (click)="cancel()"
                  class="p-1 -mr-1 -mt-1 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-slate-200 hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors"
                  aria-label="Cerrar"
                >
                  <lucide-icon [img]="X" class="w-4 h-4"></lucide-icon>
                </button>
              </div>

              <p class="mt-1.5 text-sm text-gray-600 dark:text-slate-300 leading-relaxed">
                {{ dialog.message }}
              </p>

              <p
                *ngIf="dialog.detail"
                class="mt-3 px-3 py-2 rounded-xl text-xs font-medium"
                [ngClass]="{
                  'bg-red-50/70 text-red-700 border border-red-100 dark:bg-red-500/10 dark:text-red-300 dark:border-red-500/20': dialog.variant === 'danger',
                  'bg-amber-50/70 text-amber-800 border border-amber-100 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/20': dialog.variant === 'warning',
                  'bg-indigo-50/70 text-indigo-700 border border-indigo-100 dark:bg-indigo-500/10 dark:text-indigo-300 dark:border-indigo-500/20': dialog.variant === 'info'
                }"
              >
                {{ dialog.detail }}
              </p>
            </div>
          </div>
        </div>

        <!-- Footer Actions -->
        <div class="px-6 py-4 bg-gray-50/80 dark:bg-slate-800/60 border-t border-gray-100 dark:border-slate-800 flex items-center justify-end gap-2.5">
          <button
            *ngIf="dialog.showCancel"
            type="button"
            (click)="cancel()"
            class="px-4 py-2.5 rounded-xl text-xs font-bold text-gray-600 dark:text-slate-300 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 hover:bg-gray-100 dark:hover:bg-slate-700 transition-all active:scale-[0.98]"
          >
            {{ dialog.cancelText }}
          </button>
          <button
            type="button"
            (click)="accept()"
            class="px-5 py-2.5 rounded-xl text-xs font-bold text-white shadow-sm transition-all active:scale-[0.98]"
            [ngClass]="{
              'bg-red-600 hover:bg-red-700 shadow-red-600/20': dialog.variant === 'danger',
              'bg-amber-600 hover:bg-amber-700 shadow-amber-600/20': dialog.variant === 'warning',
              'bg-navy-800 hover:bg-navy-900 dark:bg-darkbtn dark:hover:bg-darkbtn-hover': dialog.variant === 'info'
            }"
          >
            {{ dialog.confirmText }}
          </button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    @keyframes noxFadeIn {
      from { opacity: 0; }
      to { opacity: 1; }
    }
    @keyframes noxScaleIn {
      from { opacity: 0; transform: scale(0.95) translateY(6px); }
      to { opacity: 1; transform: scale(1) translateY(0); }
    }
    .animate-fade-in { animation: noxFadeIn 0.16s ease-out; }
    .animate-scale-in { animation: noxScaleIn 0.18s cubic-bezier(0.16, 1, 0.3, 1); }
  `]
})
export class ConfirmDialogComponent {
  readonly Trash2 = Trash2;
  readonly AlertTriangle = AlertTriangle;
  readonly Info = Info;
  readonly X = X;

  readonly state$ = this.dialogService.state$;

  constructor(private readonly dialogService: ConfirmDialogService) {}

  accept(): void {
    this.dialogService.resolve(true);
  }

  cancel(): void {
    this.dialogService.resolve(false);
  }

  onBackdropClick(_event: MouseEvent, dialog: ConfirmDialogState): void {
    if (dialog.showCancel) {
      this.cancel();
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.dialogService.resolve(false);
  }
}
