import { ChangeDetectionStrategy, Component, HostListener, input, output } from '@angular/core';
import { BiSkeletonComponent } from './bi-skeleton.component';

@Component({
  selector: 'bi-drawer',
  standalone: true,
  imports: [BiSkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (open()) {
      <div class="fixed inset-0 z-50 flex justify-end">
        <div
          (click)="closed.emit()"
          class="fixed inset-0 bg-black/60 backdrop-blur-[2px] transition-opacity"
        ></div>

        <aside
          class="relative z-10 flex h-full w-full max-w-2xl flex-col border-l border-white/10 bg-[#0c111d] shadow-2xl"
        >
          <header class="flex shrink-0 items-start justify-between gap-4 border-b border-white/[0.08] px-6 py-4">
            <div class="min-w-0">
              <h2 class="truncate text-base font-bold text-white">{{ title() }}</h2>
              @if (subtitle()) {
                <p class="mt-0.5 text-xs text-slate-400">{{ subtitle() }}</p>
              }
            </div>
            <div class="flex items-center gap-2 shrink-0">
              <ng-content select="[drawer-actions]" />
              <button
                type="button"
                (click)="closed.emit()"
                aria-label="Cerrar panel"
                class="rounded-xl border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-xs font-semibold text-slate-300 hover:bg-white/10 hover:text-white transition"
              >
                ✕
              </button>
            </div>
          </header>

          <div class="flex-1 overflow-y-auto p-6">
            @if (loading()) {
              <div class="space-y-3">
                <bi-skeleton height="64px" />
                <bi-skeleton height="240px" />
              </div>
            } @else {
              <ng-content />
            }
          </div>
        </aside>
      </div>
    }
  `,
})
export class BiDrawerComponent {
  readonly open = input<boolean>(false);
  readonly title = input<string>('Detalle');
  readonly subtitle = input<string>('');
  readonly loading = input<boolean>(false);
  readonly closed = output<void>();

  @HostListener('document:keydown.escape')
  onEsc(): void {
    if (this.open()) {
      this.closed.emit();
    }
  }
}
