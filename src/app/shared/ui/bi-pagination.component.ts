import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

@Component({
  selector: 'bi-pagination',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (totalItems() > 0) {
      <div class="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] px-5 py-3.5 text-xs">
        <div class="flex items-center gap-3 text-slate-400">
          <span class="tabular-nums">
            Mostrando <strong class="text-slate-200">{{ rangeStart() }}–{{ rangeEnd() }}</strong> de
            <strong class="text-slate-200">{{ totalItems() }}</strong>
          </span>

          <div class="flex items-center gap-1.5">
            <span class="hidden sm:inline">Filas:</span>
            <select
              [value]="pageSize()"
              (change)="onPageSizeChange(+$any($event.target).value)"
              class="bi-focus rounded-lg border border-white/10 bg-[#090d16] px-2 py-1 text-xs text-slate-200"
            >
              @for (sz of pageSizeOptions(); track sz) {
                <option [value]="sz" [selected]="pageSize() === sz">{{ sz }}</option>
              }
            </select>
          </div>
        </div>

        @if (totalPages() > 1) {
          <div class="flex items-center gap-1">
            <button
              type="button"
              [disabled]="page() <= 1"
              (click)="goTo(page() - 1)"
              class="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 font-medium text-slate-300 hover:bg-white/[0.08] disabled:opacity-40 disabled:pointer-events-none transition"
            >
              ‹ Ant.
            </button>

            @for (p of visiblePages(); track $index) {
              @if (p === -1) {
                <span class="px-1.5 text-slate-500">…</span>
              } @else {
                <button
                  type="button"
                  (click)="goTo(p)"
                  [class]="
                    p === page()
                      ? 'bi-btn-primary min-w-[30px] rounded-lg px-2.5 py-1.5 font-semibold tabular-nums'
                      : 'min-w-[30px] rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 font-medium text-slate-300 hover:bg-white/[0.08] tabular-nums transition'
                  "
                >
                  {{ p }}
                </button>
              }
            }

            <button
              type="button"
              [disabled]="page() >= totalPages()"
              (click)="goTo(page() + 1)"
              class="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 font-medium text-slate-300 hover:bg-white/[0.08] disabled:opacity-40 disabled:pointer-events-none transition"
            >
              Sig. ›
            </button>
          </div>
        }
      </div>
    }
  `,
})
export class BiPaginationComponent {
  readonly totalItems = input.required<number>();
  readonly page = input<number>(1);
  readonly pageSize = input<number>(15);
  readonly pageSizeOptions = input<number[]>([10, 15, 25, 50, 100]);

  readonly pageChange = output<number>();
  readonly pageSizeChange = output<number>();

  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.totalItems() / this.pageSize())));
  readonly rangeStart = computed(() => (this.totalItems() === 0 ? 0 : (this.page() - 1) * this.pageSize() + 1));
  readonly rangeEnd = computed(() => Math.min(this.totalItems(), this.page() * this.pageSize()));

  readonly visiblePages = computed<number[]>(() => {
    const total = this.totalPages();
    const curr = this.page();
    if (total <= 7) {
      return Array.from({ length: total }, (_, i) => i + 1);
    }
    const pages: number[] = [1];
    if (curr > 3) pages.push(-1);
    const start = Math.max(2, curr - 1);
    const end = Math.min(total - 1, curr + 1);
    for (let i = start; i <= end; i++) pages.push(i);
    if (curr < total - 2) pages.push(-1);
    pages.push(total);
    return pages;
  });

  goTo(p: number): void {
    const clamped = Math.min(Math.max(1, p), this.totalPages());
    if (clamped !== this.page()) {
      this.pageChange.emit(clamped);
    }
  }

  onPageSizeChange(size: number): void {
    this.pageSizeChange.emit(size);
    this.pageChange.emit(1);
  }
}
