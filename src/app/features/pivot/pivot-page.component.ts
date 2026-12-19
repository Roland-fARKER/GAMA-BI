import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, viewChild } from '@angular/core';
import * as echarts from 'echarts';
import { DrilldownLine, PivotDimension, PivotMetric, PivotResponse } from '../../core/models/bi.models';
import { BiApiService } from '../../core/services/bi-api.service';
import { BrandingService } from '../../core/services/branding.service';
import { ExcelColumnDef, ExcelExportService } from '../../core/services/excel-export.service';
import { FilterStoreService } from '../../core/services/filter-store.service';
import { FormatService } from '../../core/services/format.service';
import { ThemeService } from '../../core/services/theme.service';
import {
  BiCardComponent,
  BiChartCardComponent,
  BiDrawerComponent,
  BiEmptyStateComponent,
  BiFilterBarComponent,
  BiPaginationComponent,
  BiSelectComponent,
  BiSelectOption,
} from '../../shared/ui';

type PivotCalcMode = 'value' | 'row_pct' | 'col_pct' | 'total_pct';

@Component({
  selector: 'bi-pivot-page',
  standalone: true,
  imports: [
    BiFilterBarComponent,
    BiCardComponent,
    BiChartCardComponent,
    BiDrawerComponent,
    BiEmptyStateComponent,
    BiPaginationComponent,
    BiSelectComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-7">
      <bi-filter-bar />

      <!-- Quick Pivot Presets + Builder Controls -->
      <div class="rounded-2xl border border-white/[0.08] bg-[#101624] p-5 sm:p-6 space-y-5 shadow-md shadow-black/25">
        <div class="flex flex-wrap items-center gap-2">
          <span class="text-xs font-semibold text-slate-400 mr-1">Cruces rápidos:</span>
          @for (p of quickPresets; track p.label) {
            <button
              type="button"
              (click)="applyPreset(p.row, p.col, p.metric)"
              class="rounded-xl border border-white/10 bg-[#090d16] px-3 py-1.5 text-xs font-medium text-slate-300 hover:border-white/25 hover:text-white transition"
            >
              {{ p.label }}
            </button>
          }
        </div>

        <div class="flex flex-wrap items-end gap-4 border-t border-white/[0.06] pt-5">
          <bi-select
            label="Filas"
            [options]="rowOptions"
            [value]="rowDim()"
            [clearable]="false"
            (valueChange)="rowDim.set($any($event))"
            minWidth="185px"
          />

          <bi-select
            label="Columnas"
            [options]="colOptions"
            [value]="colDim()"
            [clearable]="false"
            (valueChange)="colDim.set($any($event))"
            minWidth="195px"
          />

          <bi-select
            label="Métrica"
            [options]="metricOptions"
            [value]="metric()"
            [searchable]="false"
            [clearable]="false"
            (valueChange)="metric.set($any($event))"
            minWidth="185px"
          />

          <button
            type="button"
            (click)="swapAxes()"
            class="rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-white/[0.09] transition"
          >
            ⇄ Invertir Ejes
          </button>

          <button
            type="button"
            (click)="showChart.update(v => !v)"
            class="rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-white/[0.09] transition"
          >
            {{ showChart() ? 'Ocultar Gráfica' : 'Ver Gráfica Apilada' }}
          </button>

          @if (filteredRows().length) {
            <button
              type="button"
              (click)="exportExcel()"
              [disabled]="exporting()"
              class="bi-btn-primary ml-auto rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-50"
            >
              {{ exporting() ? 'Generando Excel...' : 'Exportar Excel (.xlsx)' }}
            </button>
          }
        </div>
      </div>

      <!-- Optional Stacked Bar Chart on top of Pivot -->
      @if (showChart()) {
        <bi-chart-card
          [title]="'Cruce Visual: ' + labelFor(rowDim()) + ' × ' + (colDim() === 'none' ? 'Total' : labelFor($any(colDim())))"
          [subtitle]="'Top 10 filas apiladas · Total: ' + formatMetric(pivot()?.grand_total ?? 0)"
          [option]="stackedOption()"
          [loading]="loading()"
          [empty]="!filteredRows().length"
          height="320px"
        />
      }

      <!-- Pivot Matrix with Heatmap Intensity + Search -->
      <bi-card
        title="Matriz Dinámica (Pivot)"
        [subtitle]="filteredRows().length + ' fila(s) · Total general: ' + formatMetric(pivot()?.grand_total ?? 0)"
        [loading]="loading()"
        [noPadding]="true"
      >
        <div card-actions class="flex flex-wrap items-center gap-2">
          <!-- Calculation Mode Switcher (Excel-style) -->
          <div class="inline-flex rounded-xl bg-[#090d16] p-1 ring-1 ring-white/10">
            @for (m of calcModes; track m.id) {
              <button
                type="button"
                (click)="calcMode.set(m.id)"
                [class]="calcMode() === m.id ? 'bi-btn-primary rounded-lg px-2.5 py-1 text-[11px] font-semibold' : 'rounded-lg px-2.5 py-1 text-[11px] text-slate-400 hover:text-white'"
              >
                {{ m.label }}
              </button>
            }
          </div>

          <input
            type="search"
            [value]="rowQuery()"
            (input)="rowQuery.set($any($event.target).value); currentPage.set(1)"
            placeholder="Buscar fila..."
            class="bi-focus w-44 rounded-xl border border-white/10 bg-[#090d16] px-3 py-1.5 text-xs text-white placeholder-slate-500"
          />
          <button
            type="button"
            (click)="heatmap.update(v => !v)"
            [class]="heatmap() ? 'rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white' : 'rounded-xl border border-white/10 px-3 py-1.5 text-xs text-slate-400'"
          >
            Calor
          </button>
        </div>

        @if (!filteredRows().length) {
          <bi-empty-state />
        } @else {
          <div class="overflow-x-auto">
            <table class="min-w-full divide-y divide-white/[0.07] text-xs sm:text-sm">
              <thead class="bg-[#0b101c]">
                <tr>
                  <th class="sticky left-0 z-10 min-w-[170px] border-r border-white/10 bg-[#0b101c] px-5 py-4 text-left text-xs font-semibold uppercase tracking-wider text-slate-400 shadow-[6px_0_12px_-6px_rgba(0,0,0,0.4)]">
                    {{ labelFor(rowDim()) }}
                  </th>
                  @for (col of pivot()!.columns; track col) {
                    <th
                      (click)="toggleColSort(col)"
                      title="Clic para ordenar por esta columna"
                      class="cursor-pointer select-none px-5 py-4 text-right text-xs font-semibold uppercase tracking-wider text-slate-400 hover:text-white whitespace-nowrap"
                    >
                      {{ col }}
                      @if (sortCol() === col) {
                        <span class="bi-brand-text ml-1">{{ sortDir() === 'asc' ? '▲' : '▼' }}</span>
                      }
                    </th>
                  }
                  <th
                    (click)="toggleColSort('__total__')"
                    class="cursor-pointer select-none px-5 py-4 text-right text-xs font-bold uppercase tracking-wider text-white whitespace-nowrap"
                  >
                    Total
                    @if (sortCol() === '__total__') {
                      <span class="bi-brand-text ml-1">{{ sortDir() === 'asc' ? '▲' : '▼' }}</span>
                    }
                  </th>
                  <th class="px-5 py-4 text-right text-xs font-semibold uppercase tracking-wider text-slate-400 whitespace-nowrap">
                    % Part.
                  </th>
                </tr>
              </thead>
              <tbody class="divide-y divide-white/[0.05]">
                @for (row of pagedRows(); track row.label) {
                  <tr class="hover:bg-white/[0.03] transition">
                    <td class="sticky left-0 z-10 min-w-[170px] border-r border-white/10 bg-[#101624] px-5 py-3.5 font-medium text-slate-100 whitespace-nowrap shadow-[6px_0_12px_-6px_rgba(0,0,0,0.35)]">
                      {{ row.label }}
                    </td>
                    @for (col of pivot()!.columns; track col) {
                      <td
                        (click)="row.values[col] && openCellDrilldown(row.label, col)"
                        [title]="row.values[col] ? 'Clic para ver detalle de pedidos' : ''"
                        class="px-5 py-3.5 text-right tabular-nums text-slate-200 whitespace-nowrap"
                        [class.cursor-pointer]="!!row.values[col]"
                        [class.hover:underline]="!!row.values[col]"
                        [style.background-color]="cellHeatColor(row.values[col] || 0)"
                      >
                        {{ formatCellDisplay(row.values[col] || 0, row.total, pivot()!.col_totals[col] || 0) }}
                      </td>
                    }
                    <td
                      (click)="openCellDrilldown(row.label, '')"
                      title="Clic para ver todos los pedidos de esta fila"
                      class="cursor-pointer px-5 py-3.5 text-right font-bold tabular-nums text-white hover:underline whitespace-nowrap"
                    >
                      {{ formatMetric(row.total) }}
                    </td>
                    <td class="px-5 py-3.5 text-right tabular-nums text-slate-400 whitespace-nowrap">
                      {{ fmt.percent(pivot()!.grand_total > 0 ? (row.total / pivot()!.grand_total) * 100 : 0) }}
                    </td>
                  </tr>
                }
              </tbody>
              <tfoot class="bg-[#0b101c] border-t border-white/10">
                <tr>
                  <td class="sticky left-0 z-10 min-w-[170px] border-r border-white/10 bg-[#0b101c] px-5 py-4 font-bold text-white shadow-[6px_0_12px_-6px_rgba(0,0,0,0.4)]">TOTAL GENERAL</td>
                  @for (col of pivot()!.columns; track col) {
                    <td class="px-5 py-4 text-right font-bold tabular-nums text-slate-200 whitespace-nowrap">
                      {{ formatMetric(pivot()!.col_totals[col] || 0) }}
                    </td>
                  }
                  <td class="px-5 py-4 text-right font-extrabold tabular-nums bi-brand-text whitespace-nowrap">
                    {{ formatMetric(pivot()!.grand_total) }}
                  </td>
                  <td class="px-5 py-4 text-right font-bold tabular-nums text-slate-300">100.0%</td>
                </tr>
              </tfoot>
            </table>
          </div>

          <bi-pagination
            [totalItems]="filteredRows().length"
            [page]="currentPage()"
            [pageSize]="pageSize()"
            (pageChange)="currentPage.set($event)"
            (pageSizeChange)="pageSize.set($event)"
          />
        }
      </bi-card>

      <!-- Drill-Down Slide-Over Drawer -->
      <bi-drawer
        [open]="drawerOpen()"
        [title]="drawerTitle()"
        [subtitle]="drawerSubtitle()"
        [loading]="drawerLoading()"
        (closed)="drawerOpen.set(false)"
      >
        <div class="space-y-3">
          @for (ln of drawerRows(); track ln.id) {
            <div class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-[#101624] px-4 py-3 text-xs">
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-2">
                  <span class="font-bold text-white">{{ ln.order_name }}</span>
                  <span class="text-slate-500">·</span>
                  <span class="truncate text-slate-300">{{ ln.partner }}</span>
                </div>
                <p class="mt-1 truncate text-slate-400">
                  @if (ln.sku) { <span class="font-mono">[{{ ln.sku }}]</span> }
                  {{ ln.product }}
                </p>
                <p class="mt-0.5 text-[11px] text-slate-500">
                  {{ ln.date }} · {{ ln.vendor }} · {{ fmt.number(ln.qty, 0) }} uds. × {{ fmt.currency(ln.price_unit) }}
                  @if (ln.discount > 0) { (-{{ ln.discount }}%) }
                </p>
              </div>
              <div class="text-right shrink-0">
                <div class="font-bold text-white tabular-nums">{{ fmt.currency(ln.total) }}</div>
                <a [href]="ln.odoo_url" target="_blank" rel="noopener" class="mt-0.5 inline-block text-[11px] font-semibold bi-brand-text hover:underline">
                  Odoo ↗
                </a>
              </div>
            </div>
          } @empty {
            <bi-empty-state title="Sin líneas para esta celda" message="Intenta ampliar el rango de fechas." />
          }
        </div>
      </bi-drawer>
    </div>
  `,
})
export class PivotPageComponent {
  private readonly api = inject(BiApiService);
  private readonly branding = inject(BrandingService);
  private readonly filters = inject(FilterStoreService);
  private readonly theme = inject(ThemeService);
  private readonly excel = inject(ExcelExportService);
  readonly fmt = inject(FormatService);
  private readonly chartCard = viewChild(BiChartCardComponent);

  readonly exporting = signal(false);

  readonly rowDim = signal<PivotDimension>('brand');
  readonly colDim = signal<PivotDimension | 'none'>('month');
  readonly metric = signal<PivotMetric>('sales');
  readonly loading = signal(true);
  readonly pivot = signal<PivotResponse | null>(null);
  readonly rowQuery = signal('');
  readonly heatmap = signal(true);
  readonly showChart = signal(true);
  readonly calcMode = signal<PivotCalcMode>('value');
  readonly sortCol = signal<string>('__total__');
  readonly sortDir = signal<'asc' | 'desc'>('desc');
  readonly currentPage = signal(1);
  readonly pageSize = signal(15);

  readonly drawerOpen = signal(false);
  readonly drawerLoading = signal(false);
  readonly drawerTitle = signal('');
  readonly drawerSubtitle = signal('');
  readonly drawerRows = signal<DrilldownLine[]>([]);

  readonly calcModes: { id: PivotCalcMode; label: string }[] = [
    { id: 'value', label: 'Valores' },
    { id: 'row_pct', label: '% Fila' },
    { id: 'col_pct', label: '% Col.' },
    { id: 'total_pct', label: '% Total' },
  ];

  readonly quickPresets: { label: string; row: PivotDimension; col: PivotDimension | 'none'; metric: PivotMetric }[] = [
    { label: 'Marca × Mes', row: 'brand', col: 'month', metric: 'sales' },
    { label: 'Vendedor × Modalidad', row: 'vendor', col: 'modality', metric: 'sales' },
    { label: 'Ruta × Contado/Crédito', row: 'route', col: 'payment_condition', metric: 'sales' },
    { label: 'Cliente × Marca', row: 'client', col: 'brand', metric: 'sales' },
  ];

  readonly rowOptions: BiSelectOption[] = [
    { value: 'brand', label: 'Marca' },
    { value: 'vendor', label: 'Vendedor' },
    { value: 'route', label: 'Ruta' },
    { value: 'zone', label: 'Zona' },
    { value: 'client', label: 'Cliente' },
    { value: 'product', label: 'Producto / SKU' },
    { value: 'month', label: 'Mes' },
    { value: 'modality', label: 'Modalidad' },
    { value: 'payment_condition', label: 'Contado / Crédito' },
  ];

  readonly colOptions: BiSelectOption[] = [
    { value: 'none', label: 'Sin columnas (Solo Total)' },
    ...this.rowOptions,
  ];

  readonly metricOptions: BiSelectOption[] = [
    { value: 'sales', label: 'Ventas Totales' },
    { value: 'units', label: 'Unidades Vendidas' },
    { value: 'orders', label: 'Cantidad de Pedidos' },
    { value: 'margin', label: 'Margen Bruto' },
  ];

  readonly isCurrency = computed(() => this.metric() === 'sales' || this.metric() === 'margin');

  readonly filteredRows = computed(() => {
    const list = this.pivot()?.rows ?? [];
    const q = this.rowQuery().trim().toLowerCase();
    const filtered = q ? list.filter((r) => r.label.toLowerCase().includes(q)) : [...list];
    const col = this.sortCol();
    const dir = this.sortDir() === 'asc' ? 1 : -1;
    return filtered.sort((a, b) => {
      const av = col === '__total__' ? a.total : (a.values[col] || 0);
      const bv = col === '__total__' ? b.total : (b.values[col] || 0);
      return (av - bv) * dir;
    });
  });

  readonly pagedRows = computed(() => {
    const start = (this.currentPage() - 1) * this.pageSize();
    return this.filteredRows().slice(start, start + this.pageSize());
  });

  readonly maxCellValue = computed(() => {
    let max = 0;
    for (const r of this.filteredRows()) {
      for (const v of Object.values(r.values)) {
        if (v > max) max = v;
      }
    }
    return max;
  });

  readonly stackedOption = computed<echarts.EChartsCoreOption | null>(() => {
    const p = this.pivot();
    const rows = this.filteredRows().slice(0, 10);
    if (!p || !rows.length) return null;
    const dark = this.theme.isDark();
    const primary = this.branding.branding().primary_color || '#DC2626';
    const rawSec = this.branding.branding().secondary_color || '#F59E0B';
    const secondary = rawSec.toLowerCase() === '#000000' ? '#F59E0B' : rawSec;
    const palette = [primary, secondary, '#10b981', '#0ea5e9', '#8b5cf6', '#f43f5e', '#f97316', '#64748b'];

    return {
      backgroundColor: 'transparent',
      color: palette,
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        backgroundColor: dark ? '#090d16' : '#ffffff',
        borderColor: dark ? 'rgba(255,255,255,0.14)' : '#e2e8f0',
        textStyle: { color: dark ? '#f8fafc' : '#0f172a', fontSize: 12 },
        valueFormatter: (val: unknown) => this.formatMetric(Number(val ?? 0)),
      },
      legend: {
        type: 'scroll',
        top: 0,
        left: 0,
        right: 0,
        textStyle: { color: dark ? '#cbd5e1' : '#334155', fontSize: 11 },
        pageIconColor: dark ? '#e2e8f0' : '#334155',
        pageTextStyle: { color: dark ? '#94a3b8' : '#64748b' },
      },
      grid: { top: 48, left: 16, right: 20, bottom: 28, containLabel: true },
      xAxis: {
        type: 'category',
        data: rows.map((r) => r.label),
        axisLine: { lineStyle: { color: dark ? '#273244' : '#cbd5e1' } },
        axisLabel: { color: dark ? '#94a3b8' : '#475569', fontSize: 11, rotate: rows.length > 6 ? 18 : 0 },
      },
      yAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: dark ? 'rgba(255,255,255,0.06)' : '#e2e8f0' } },
        axisLabel: {
          color: dark ? '#94a3b8' : '#475569',
          fontSize: 11,
          formatter: (v: number) => (this.isCurrency() ? this.fmt.compactCurrency(v) : this.fmt.number(v, 0)),
        },
      },
      series: p.columns.slice(0, 8).map((col) => ({
        name: col,
        type: 'bar',
        stack: 'total',
        barMaxWidth: 34,
        data: rows.map((r) => r.values[col] || 0),
      })),
    };
  });

  constructor() {
    effect(() => {
      const r = this.rowDim();
      const c = this.colDim();
      const m = this.metric();
      this.filters.state();
      this.filters.refreshTick();
      this.load(r, c, m, false);
    });
    effect(() => {
      const silent = this.filters.silentRefreshTick();
      if (silent > 0) this.load(this.rowDim(), this.colDim(), this.metric(), true);
    });
  }

  applyPreset(row: PivotDimension, col: PivotDimension | 'none', metric: PivotMetric): void {
    this.rowDim.set(row);
    this.colDim.set(col);
    this.metric.set(metric);
  }

  cellHeatColor(val: number): string | null {
    if (!this.heatmap() || !val) return null;
    const max = this.maxCellValue();
    if (!max) return null;
    const alpha = Math.min(0.28, Math.max(0.04, (val / max) * 0.28));
    return `rgb(var(--bi-primary-rgb) / ${alpha.toFixed(2)})`;
  }

  labelFor(id: PivotDimension): string {
    return this.rowOptions.find((d) => d.value === id)?.label ?? id;
  }

  formatMetric(val: number): string {
    return this.isCurrency() ? this.fmt.currency(val) : this.fmt.number(val, 0);
  }

  formatCellDisplay(val: number, rowTotal: number, colTotal: number): string {
    if (!val) return '—';
    const mode = this.calcMode();
    if (mode === 'row_pct') return rowTotal > 0 ? this.fmt.percent((val / rowTotal) * 100, 1) : '0.0%';
    if (mode === 'col_pct') return colTotal > 0 ? this.fmt.percent((val / colTotal) * 100, 1) : '0.0%';
    if (mode === 'total_pct') {
      const gt = this.pivot()?.grand_total ?? 0;
      return gt > 0 ? this.fmt.percent((val / gt) * 100, 1) : '0.0%';
    }
    return this.formatMetric(val);
  }

  toggleColSort(col: string): void {
    if (this.sortCol() === col) {
      this.sortDir.update((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      this.sortCol.set(col);
      this.sortDir.set('desc');
    }
    this.currentPage.set(1);
  }

  openCellDrilldown(rowLabel: string, colLabel: string): void {
    this.drawerTitle.set(colLabel ? `${rowLabel} × ${colLabel}` : rowLabel);
    this.drawerSubtitle.set('Cargando líneas de pedido...');
    this.drawerOpen.set(true);
    this.drawerLoading.set(true);
    this.drawerRows.set([]);

    const colDim = colLabel && this.colDim() !== 'none' ? this.colDim() : '';
    this.api.getDrilldown(this.rowDim(), rowLabel, colDim, colLabel).subscribe({
      next: (res) => {
        this.drawerRows.set(res.rows);
        this.drawerSubtitle.set(
          `${res.count} línea(s) · ${this.fmt.number(res.total_qty, 0)} uds. · Total ${this.fmt.currency(res.total_amount)}`
        );
        this.drawerLoading.set(false);
      },
      error: () => {
        this.drawerSubtitle.set('Error cargando detalle.');
        this.drawerLoading.set(false);
      },
    });
  }

  swapAxes(): void {
    const c = this.colDim();
    if (c === 'none') return;
    const r = this.rowDim();
    this.rowDim.set(c);
    this.colDim.set(r);
  }

  async exportExcel(): Promise<void> {
    const p = this.pivot();
    if (!p || this.exporting()) return;
    this.exporting.set(true);
    try {
      const mode = this.calcMode();
      const valFmt: ExcelColumnDef['format'] =
        mode === 'value' ? (this.isCurrency() ? 'currency' : 'integer') : 'percent';
      const totalFmt: ExcelColumnDef['format'] = this.isCurrency() ? 'currency' : 'integer';

      const columns: ExcelColumnDef[] = [
        { key: 'label', label: this.labelFor(this.rowDim()), format: 'text', width: 26 },
        ...p.columns.map((c) => ({ key: `c_${c}`, label: c, format: valFmt })),
        { key: 'total', label: 'Total', format: totalFmt },
        { key: 'share_pct', label: '% Part.', format: 'percent' as const },
      ];

      const rows = this.filteredRows().map((row) => {
        const rec: Record<string, unknown> = {
          label: row.label,
          total: row.total,
          share_pct: p.grand_total > 0 ? (row.total / p.grand_total) * 100 : 0,
        };
        for (const c of p.columns) {
          const v = row.values[c] ?? 0;
          if (mode === 'row_pct') {
            rec[`c_${c}`] = row.total > 0 ? (v / row.total) * 100 : 0;
          } else if (mode === 'col_pct') {
            const ct = p.col_totals[c] ?? 0;
            rec[`c_${c}`] = ct > 0 ? (v / ct) * 100 : 0;
          } else if (mode === 'total_pct') {
            rec[`c_${c}`] = p.grand_total > 0 ? (v / p.grand_total) * 100 : 0;
          } else {
            rec[`c_${c}`] = v;
          }
        }
        return rec;
      });

      const totalsRow: Record<string, unknown> = {
        label: 'TOTAL GENERAL',
        total: p.grand_total,
        share_pct: 100,
      };
      for (const c of p.columns) {
        const ct = p.col_totals[c] ?? 0;
        totalsRow[`c_${c}`] =
          mode === 'value'
            ? ct
            : mode === 'col_pct'
              ? 100
              : p.grand_total > 0
                ? (ct / p.grand_total) * 100
                : 0;
      }

      const colTitle = this.colDim() === 'none' ? 'Total' : this.labelFor(this.colDim() as PivotDimension);
      const metricLabel = this.metricOptions.find((m) => m.value === this.metric())?.label ?? this.metric();

      await this.excel.exportReport({
        filename: `bi_pivot_${this.rowDim()}_${this.colDim()}`,
        sheetName: 'Matriz Dinámica',
        title: `Tabla Dinámica: ${this.labelFor(this.rowDim())} × ${colTitle}`,
        columns,
        rows,
        totalsRow,
        kpis: [
          { label: 'Métrica', value: metricLabel },
          { label: 'Modo de Cálculo', value: this.calcModes.find((m) => m.id === mode)?.label ?? 'Valores' },
          { label: 'Filas Analizadas', value: String(rows.length) },
          { label: 'Total General', value: this.formatMetric(p.grand_total) },
        ],
        chartImageDataUrl: this.chartCard()?.getSnapshotDataUrl() ?? null,
        chartTitle: `Cruce Visual: ${this.labelFor(this.rowDim())} × ${colTitle}`,
      });
    } finally {
      this.exporting.set(false);
    }
  }

  private load(r: PivotDimension, c: PivotDimension | 'none', m: PivotMetric, silent: boolean): void {
    if (!silent) this.loading.set(true);
    this.api.getPivot(r, c, m).subscribe({
      next: (res) => {
        this.pivot.set(res);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }
}
