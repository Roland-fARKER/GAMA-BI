import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { ExcelExportService, ExcelKpiItem } from '../../core/services/excel-export.service';
import { FormatService } from '../../core/services/format.service';
import { BiCardComponent } from './bi-card.component';
import { BiEmptyStateComponent } from './bi-empty-state.component';
import { BiPaginationComponent } from './bi-pagination.component';

export interface BiTableColumn<T = Record<string, unknown>> {
  key: keyof T & string;
  label: string;
  align?: 'left' | 'right' | 'center';
  format?: 'text' | 'currency' | 'number' | 'integer' | 'percent';
  sortable?: boolean;
}

@Component({
  selector: 'bi-data-table',
  standalone: true,
  imports: [BiCardComponent, BiEmptyStateComponent, BiPaginationComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <bi-card [title]="title()" [subtitle]="subtitle()" [loading]="loading()" [noPadding]="true">
      <div card-actions class="flex items-center gap-2">
        @if (searchable()) {
          <input
            type="search"
            [value]="query()"
            (input)="onSearch($any($event.target).value)"
            placeholder="Filtrar filas..."
            class="bi-focus w-40 sm:w-52 rounded-xl border border-white/10 bg-[#090d16] px-3 py-1.5 text-xs text-slate-200 placeholder-slate-500"
          />
        }
        @if (exportable() && sortedRows().length > 0) {
          <button
            type="button"
            (click)="exportExcel()"
            [disabled]="exporting()"
            class="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-50 transition"
          >
            <svg class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 16.5m0 0L7.5 12m4.5 4.5V3" />
            </svg>
            {{ exporting() ? 'Generando...' : 'Excel (.xlsx)' }}
          </button>
        }
      </div>

      @if (sortedRows().length === 0) {
        <bi-empty-state />
      } @else {
        <div class="overflow-x-auto">
          <table class="min-w-full divide-y divide-white/[0.07] text-sm">
            <thead class="bg-[#0b101c]">
              <tr>
                @for (col of columns(); track col.key) {
                  <th
                    scope="col"
                    (click)="col.sortable !== false && toggleSort(col.key)"
                    [class]="headerClass(col)"
                  >
                    <span class="inline-flex items-center gap-1">
                      {{ col.label }}
                      @if (sortKey() === col.key) {
                        <span class="bi-brand-text">{{ sortDir() === 'asc' ? '▲' : '▼' }}</span>
                      }
                    </span>
                  </th>
                }
              </tr>
            </thead>
            <tbody class="divide-y divide-white/[0.05]">
              @for (row of pagedRows(); track $index) {
                <tr
                  (click)="rowClick.emit(row)"
                  class="transition hover:bg-white/[0.03]"
                  [class.cursor-pointer]="clickable()"
                >
                  @for (col of columns(); track col.key) {
                    <td [class]="cellClass(col)">
                      {{ formatCell(row, col) }}
                    </td>
                  }
                </tr>
              }
            </tbody>
          </table>
        </div>

        <bi-pagination
          [totalItems]="sortedRows().length"
          [page]="currentPage()"
          [pageSize]="pageSize()"
          (pageChange)="currentPage.set($event)"
          (pageSizeChange)="pageSize.set($event)"
        />
      }
    </bi-card>
  `,
})
export class BiDataTableComponent<T extends Record<string, unknown> = Record<string, unknown>> {
  private readonly fmt = inject(FormatService);
  private readonly excel = inject(ExcelExportService);

  readonly title = input<string>('');
  readonly subtitle = input<string>('');
  readonly columns = input.required<BiTableColumn<T>[]>();
  readonly rows = input<T[]>([]);
  readonly loading = input<boolean>(false);
  readonly searchable = input<boolean>(true);
  readonly exportable = input<boolean>(true);
  readonly clickable = input<boolean>(false);
  readonly defaultPageSize = input<number>(15);
  readonly exportFilename = input<string>('sginic_bi_export');
  readonly exportKpis = input<ExcelKpiItem[]>([]);
  readonly exportTotalsRow = input<Record<string, unknown> | undefined>(undefined);
  readonly exportChartProvider = input<(() => string | null) | null>(null);
  readonly exportChartTitle = input<string>('');
  readonly rowClick = output<T>();

  readonly query = signal('');
  readonly sortKey = signal<string>('');
  readonly sortDir = signal<'asc' | 'desc'>('desc');
  readonly currentPage = signal<number>(1);
  readonly pageSize = signal<number>(15);
  readonly exporting = signal(false);

  constructor() {
    effect(() => {
      this.pageSize.set(this.defaultPageSize());
    });
    effect(() => {
      this.rows();
      this.currentPage.set(1);
    });
  }

  readonly sortedRows = computed(() => {
    const q = this.query().trim().toLowerCase();
    let list = this.rows();
    if (q) {
      list = list.filter((row) =>
        Object.values(row).some((v) => String(v ?? '').toLowerCase().includes(q))
      );
    }
    const key = this.sortKey();
    if (!key) return list;

    const dir = this.sortDir() === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      const av = a[key];
      const bv = b[key];
      if (typeof av === 'number' && typeof bv === 'number') {
        return (av - bv) * dir;
      }
      return String(av ?? '').localeCompare(String(bv ?? '')) * dir;
    });
  });

  readonly pagedRows = computed(() => {
    const start = (this.currentPage() - 1) * this.pageSize();
    return this.sortedRows().slice(start, start + this.pageSize());
  });

  onSearch(val: string): void {
    this.query.set(val);
    this.currentPage.set(1);
  }

  toggleSort(key: string): void {
    if (this.sortKey() === key) {
      this.sortDir.update((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      this.sortKey.set(key);
      this.sortDir.set('desc');
    }
    this.currentPage.set(1);
  }

  headerClass(col: BiTableColumn<T>): string {
    const align = col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left';
    const cursor = col.sortable !== false ? 'cursor-pointer select-none hover:text-slate-200' : '';
    return `px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-400 whitespace-nowrap ${align} ${cursor}`;
  }

  cellClass(col: BiTableColumn<T>): string {
    const align = col.align === 'right' ? 'text-right tabular-nums' : col.align === 'center' ? 'text-center' : 'text-left';
    return `px-5 py-3.5 text-xs sm:text-sm text-slate-200 whitespace-nowrap ${align}`;
  }

  formatCell(row: T, col: BiTableColumn<T>): string {
    const val = row[col.key];
    switch (col.format) {
      case 'currency':
        return this.fmt.currency(Number(val ?? 0));
      case 'number':
        return this.fmt.number(Number(val ?? 0), 2);
      case 'integer':
        return this.fmt.number(Number(val ?? 0), 0);
      case 'percent':
        return this.fmt.percent(Number(val ?? 0), 1);
      default:
        return String(val ?? '—');
    }
  }

  async exportExcel(): Promise<void> {
    if (this.exporting()) return;
    this.exporting.set(true);
    try {
      const provider = this.exportChartProvider();
      await this.excel.exportReport({
        filename: this.exportFilename(),
        sheetName: (this.title() || 'Datos').slice(0, 31),
        title: this.title() || 'Reporte Ejecutivo',
        columns: this.columns().map((c) => ({
          key: c.key,
          label: c.label,
          format: c.format ?? 'text',
        })),
        rows: this.sortedRows(),
        totalsRow: this.exportTotalsRow(),
        kpis: this.exportKpis(),
        chartImageDataUrl: provider ? provider() : null,
        chartTitle: this.exportChartTitle() || this.title(),
      });
    } finally {
      this.exporting.set(false);
    }
  }
}
