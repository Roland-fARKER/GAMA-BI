import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

@Component({
  selector: 'bi-empty-state',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col items-center justify-center py-12 px-4 text-center">
      <div class="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-800/80 text-slate-400 ring-1 ring-slate-700">
        <svg class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
          <path stroke-linecap="round" stroke-linejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 0 1 3 19.875v-6.75ZM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 0 1-1.125-1.125V8.625ZM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 0 1-1.125-1.125V4.125Z" />
        </svg>
      </div>
      <p class="text-sm font-semibold text-slate-200">{{ title() }}</p>
      @if (message()) {
        <p class="mt-1 max-w-sm text-xs text-slate-400">{{ message() }}</p>
      }
      @if (showRetry()) {
        <button
          type="button"
          (click)="retry.emit()"
          class="mt-4 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 transition"
        >
          Reintentar
        </button>
      }
    </div>
  `,
})
export class BiEmptyStateComponent {
  readonly title = input<string>('Sin datos para el período seleccionado');
  readonly message = input<string>('Prueba ajustando el rango de fechas o los filtros globales.');
  readonly showRetry = input<boolean>(false);
  readonly retry = output<void>();
}
