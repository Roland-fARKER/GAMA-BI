import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, viewChild } from '@angular/core';
import * as echarts from 'echarts';
import { BreakdownDimension, BreakdownRow, DrilldownLine } from '../../core/models/bi.models';
import { BiApiService } from '../../core/services/bi-api.service';
import { BrandingService } from '../../core/services/branding.service';
import { ExcelKpiItem } from '../../core/services/excel-export.service';
import { FilterStoreService } from '../../core/services/filter-store.service';
import { FormatService } from '../../core/services/format.service';
import { ThemeService } from '../../core/services/theme.service';
import {
  BiCardComponent,
  BiChartCardComponent,
  BiDataTableComponent,
  BiDrawerComponent,
  BiEmptyStateComponent,
  BiFilterBarComponent,
  BiKpiCardComponent,
  BiSelectComponent,
  BiSelectOption,
  BiTableColumn,
  ChartClickEvent,
} from '../../shared/ui';

type AnalyticsMetric = 'sales' | 'units' | 'orders' | 'margin';

@Component({
  selector: 'bi-analytics',
  standalone: true,
  imports: [
    BiFilterBarComponent,
    BiKpiCardComponent,
    BiChartCardComponent,
    BiCardComponent,
    BiDataTableComponent,
    BiDrawerComponent,
    BiEmptyStateComponent,
    BiSelectComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-7">
      <bi-filter-bar />

      <!-- Dimension & Metric Controls -->
      <div class="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-white/[0.08] bg-[#101624] p-5">
        <div class="flex flex-wrap items-end gap-4">
          <bi-select
            label="Dimensión a analizar"
            [options]="dimensionOptions"
            [value]="dimension()"
            [clearable]="false"
            (valueChange)="dimension.set($any($event))"
            minWidth="200px"
          />
          <bi-select
            label="Métrica principal"
            [options]="metricOptions"
            [value]="metric()"
            [searchable]="false"
            [clearable]="false"
            (valueChange)="metric.set($any($event))"
            minWidth="185px"
          />
        </div>

        <div class="inline-flex rounded-xl bg-[#090d16] p-1 ring-1 ring-white/[0.08]">
          <button
            type="button"
            (click)="chartType.set('bar')"
            [class]="chartType() === 'bar' ? 'bi-btn-primary rounded-lg px-3.5 py-1.5 text-xs font-semibold' : 'px-3.5 py-1.5 text-xs font-medium text-slate-400 hover:text-white'"
          >
            Barras
          </button>
          <button
            type="button"
            (click)="chartType.set('pie')"
            [class]="chartType() === 'pie' ? 'bi-btn-primary rounded-lg px-3.5 py-1.5 text-xs font-semibold' : 'px-3.5 py-1.5 text-xs font-medium text-slate-400 hover:text-white'"
          >
            Dona
          </button>
          <button
            type="button"
            (click)="chartType.set('treemap')"
            [class]="chartType() === 'treemap' ? 'bi-btn-primary rounded-lg px-3.5 py-1.5 text-xs font-semibold' : 'px-3.5 py-1.5 text-xs font-medium text-slate-400 hover:text-white'"
          >
            Mapa de Bloques
          </button>
        </div>
      </div>

      <!-- Dimension Executive Summary KPIs -->
      <div class="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <bi-kpi-card
          label="Líder #1"
          [value]="leaderRow() ? leaderRow()!.name : '—'"
          [sublabel]="leaderRow() ? formatMetric(metricValue(leaderRow()!)) + ' (' + fmt.percent(leaderRow()!.share_pct) + ')' : 'Sin datos'"
          accent="brand"
          [loading]="loading()"
        />
        <bi-kpi-card
          label="Concentración Top 3"
          [value]="fmt.percent(top3Share())"
          sublabel="Peso de los 3 principales sobre el total"
          accent="amber"
          [loading]="loading()"
        />
        <bi-kpi-card
          label="Total Analizado"
          [value]="formatMetric(metricTotal())"
          [sublabel]="rows().length + ' registro(s) activos en ' + activeDimensionLabel()"
          accent="emerald"
          [loading]="loading()"
        />
        <bi-kpi-card
          label="Promedio por Elemento"
          [value]="formatMetric(metricAvg())"
          [sublabel]="'Margen promedio: ' + fmt.percent(avgMarginPct())"
          accent="sky"
          [loading]="loading()"
        />
      </div>

      <!-- Dual Visual Row: Main Chart + Pareto Share Ranking -->
      <div class="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div class="xl:col-span-8">
          <bi-chart-card
            [title]="activeMetricLabel() + ' por ' + activeDimensionLabel()"
            [subtitle]="'Top 12 elementos · Total: ' + formatMetric(metricTotal()) + ' · Clic en una barra para ver detalle'"
            [option]="chartOption()"
            [loading]="loading()"
            [empty]="!rows().length"
            height="360px"
            (itemClick)="onChartDrilldown($event)"
          />
        </div>

        <div class="xl:col-span-4">
          <bi-card
            title="Participación (Pareto Top 8)"
            subtitle="Peso porcentual de cada elemento"
            [loading]="loading()"
          >
            <div class="space-y-4">
              @for (r of top8Rows(); track r.name) {
                <div>
                  <div class="mb-1.5 flex items-center justify-between gap-2 text-xs">
                    <span class="truncate font-medium text-slate-200">{{ r.name }}</span>
                    <span class="shrink-0 font-semibold tabular-nums text-white">
                      {{ fmt.percent(rowShare(r)) }}
                    </span>
                  </div>
                  <div class="h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
                    <div
                      class="h-full rounded-full transition-all duration-300"
                      [style.width.%]="rowShare(r)"
                      [style.background-color]="branding.branding().primary_color"
                    ></div>
                  </div>
                  <div class="mt-1 flex justify-between text-[11px] text-slate-500 tabular-nums">
                    <span>{{ formatMetric(metricValue(r)) }}</span>
                    <span>{{ r.orders }} ped. · {{ fmt.number(r.units, 0) }} uds.</span>
                  </div>
                </div>
              } @empty {
                <p class="py-10 text-center text-xs text-slate-500">Sin datos para mostrar.</p>
              }
            </div>
          </bi-card>
        </div>
      </div>

      <!-- Full Detail Sortable + Searchable + Excel Table -->
      <bi-data-table
        [title]="'Tabla Completa por ' + activeDimensionLabel()"
        subtitle="Incluye variación vs período anterior (Δ%) y clase ABC · Clic en cualquier fila para ver pedidos"
        [columns]="columns"
        [rows]="tableRows()"
        [loading]="loading()"
        [clickable]="true"
        [exportFilename]="'bi_' + dimension()"
        [exportKpis]="exportKpis()"
        [exportChartProvider]="chartSnapshot"
        [exportChartTitle]="activeMetricLabel() + ' por ' + activeDimensionLabel()"
        (rowClick)="openRowDrilldown($any($event))"
      />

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
            <bi-empty-state title="Sin pedidos encontrados" message="Prueba ampliar el período seleccionado." />
          }
        </div>
      </bi-drawer>
    </div>
  `,
})
export class AnalyticsComponent {
  private readonly api = inject(BiApiService);
  readonly branding = inject(BrandingService);
  private readonly filters = inject(FilterStoreService);
  private readonly theme = inject(ThemeService);
  readonly fmt = inject(FormatService);
  private readonly mainChart = viewChild(BiChartCardComponent);

  readonly chartSnapshot = () => this.mainChart()?.getSnapshotDataUrl() ?? null;

  readonly dimension = signal<BreakdownDimension>('brand');
  readonly metric = signal<AnalyticsMetric>('sales');
  readonly chartType = signal<'bar' | 'pie' | 'treemap'>('bar');
  readonly loading = signal(true);
  readonly rows = signal<BreakdownRow[]>([]);
  readonly drawerOpen = signal(false);
  readonly drawerLoading = signal(false);
  readonly drawerTitle = signal('');
  readonly drawerSubtitle = signal('');
  readonly drawerRows = signal<DrilldownLine[]>([]);

  readonly dimensionOptions: BiSelectOption[] = [
    { value: 'brand', label: 'Marca' },
    { value: 'vendor', label: 'Vendedor' },
    { value: 'route', label: 'Ruta' },
    { value: 'zone', label: 'Zona' },
    { value: 'client', label: 'Cliente' },
    { value: 'product', label: 'Producto / SKU' },
    { value: 'modality', label: 'Modalidad' },
    { value: 'payment_condition', label: 'Contado / Crédito' },
  ];

  readonly metricOptions: BiSelectOption[] = [
    { value: 'sales', label: 'Ventas Totales' },
    { value: 'units', label: 'Unidades Vendidas' },
    { value: 'orders', label: 'Cantidad de Pedidos' },
    { value: 'margin', label: 'Margen Bruto' },
  ];

  readonly columns: BiTableColumn<Record<string, unknown>>[] = [
    { key: 'abc_class', label: 'ABC', align: 'center', format: 'text' },
    { key: 'name', label: 'Dimensión', align: 'left', format: 'text' },
    { key: 'sales', label: 'Ventas Totales', align: 'right', format: 'currency' },
    { key: 'delta_pct', label: 'Δ% vs Ant.', align: 'right', format: 'percent' },
    { key: 'share_pct', label: '% Part.', align: 'right', format: 'percent' },
    { key: 'units', label: 'Unidades', align: 'right', format: 'integer' },
    { key: 'orders', label: 'Pedidos', align: 'right', format: 'integer' },
    { key: 'margin', label: 'Margen Bruto', align: 'right', format: 'currency' },
    { key: 'margin_pct', label: '% Margen', align: 'right', format: 'percent' },
  ];

  readonly sortedByMetric = computed(() => {
    const list = [...this.rows()];
    return list.sort((a, b) => this.metricValue(b) - this.metricValue(a));
  });

  readonly top8Rows = computed(() => this.sortedByMetric().slice(0, 8));
  readonly leaderRow = computed(() => this.sortedByMetric()[0] ?? null);
  readonly metricTotal = computed(() =>
    this.sortedByMetric().reduce((acc, r) => acc + this.metricValue(r), 0)
  );
  readonly metricAvg = computed(() =>
    this.rows().length ? this.metricTotal() / this.rows().length : 0
  );
  readonly top3Share = computed(() => {
    const total = this.metricTotal();
    if (!total) return 0;
    const sum3 = this.sortedByMetric()
      .slice(0, 3)
      .reduce((acc, r) => acc + this.metricValue(r), 0);
    return (sum3 / total) * 100;
  });
  readonly avgMarginPct = computed(() => {
    const untaxed = this.rows().reduce((a, r) => a + r.sales_untaxed, 0);
    const margin = this.rows().reduce((a, r) => a + r.margin, 0);
    return untaxed > 0 ? (margin / untaxed) * 100 : 0;
  });

  readonly tableRows = computed(() => this.sortedByMetric() as unknown as Record<string, unknown>[]);

  readonly exportKpis = computed<ExcelKpiItem[]>(() => [
    { label: 'Líder #1', value: this.leaderRow()?.name ?? '—' },
    { label: 'Concentración Top 3', value: this.fmt.percent(this.top3Share()) },
    { label: `Total (${this.activeMetricLabel()})`, value: this.formatMetric(this.metricTotal()) },
    { label: 'Margen Promedio', value: this.fmt.percent(this.avgMarginPct()) },
  ]);

  readonly activeDimensionLabel = computed(
    () => this.dimensionOptions.find((d) => d.value === this.dimension())?.label ?? ''
  );
  readonly activeMetricLabel = computed(
    () => this.metricOptions.find((m) => m.value === this.metric())?.label ?? ''
  );

  metricValue(r: BreakdownRow): number {
    return r[this.metric()];
  }

  rowShare(r: BreakdownRow): number {
    const total = this.metricTotal();
    return total > 0 ? (this.metricValue(r) / total) * 100 : 0;
  }

  formatMetric(val: number): string {
    const m = this.metric();
    return m === 'sales' || m === 'margin' ? this.fmt.currency(val) : this.fmt.number(val, 0);
  }

  readonly chartOption = computed<echarts.EChartsCoreOption | null>(() => {
    const top = this.sortedByMetric().slice(0, 12);
    if (!top.length) return null;
    const dark = this.theme.isDark();
    const primary = this.branding.branding().primary_color || '#DC2626';
    const rawSec = this.branding.branding().secondary_color || '#F59E0B';
    const secondary = rawSec.toLowerCase() === '#000000' ? '#F59E0B' : rawSec;
    const palette = [primary, secondary, '#10b981', '#0ea5e9', '#8b5cf6', '#f43f5e', '#f97316', '#64748b'];

    if (this.chartType() === 'treemap') {
      return {
        backgroundColor: 'transparent',
        color: palette,
        tooltip: {
          backgroundColor: dark ? '#090d16' : '#ffffff',
          borderColor: dark ? 'rgba(255,255,255,0.14)' : '#e2e8f0',
          textStyle: { color: dark ? '#f8fafc' : '#0f172a', fontSize: 12 },
          formatter: (p: unknown) => {
            const item = p as { name: string; value: number };
            return `${item.name}<br/><strong>${this.formatMetric(item.value)}</strong>`;
          },
        },
        series: [
          {
            type: 'treemap',
            roam: false,
            nodeClick: false,
            breadcrumb: { show: false },
            itemStyle: { borderColor: dark ? '#090d16' : '#ffffff', borderWidth: 2, gapWidth: 2 },
            label: { show: true, formatter: '{b}', color: '#ffffff', fontSize: 12 },
            data: top.map((r) => ({ name: r.name, value: Math.max(0, this.metricValue(r)) })),
          },
        ],
      };
    }

    if (this.chartType() === 'pie') {
      return {
        backgroundColor: 'transparent',
        color: palette,
        tooltip: {
          trigger: 'item',
          backgroundColor: dark ? '#090d16' : '#ffffff',
          borderColor: dark ? 'rgba(255,255,255,0.14)' : '#e2e8f0',
          textStyle: { color: dark ? '#f8fafc' : '#0f172a', fontSize: 12 },
          formatter: (p: unknown) => {
            const item = p as { name: string; value: number; percent: number };
            return `${item.name}<br/><strong>${this.formatMetric(item.value)}</strong> (${item.percent}%)`;
          },
        },
        legend: {
          orient: 'vertical',
          right: 12,
          top: 'middle',
          textStyle: { color: dark ? '#cbd5e1' : '#334155', fontSize: 11 },
        },
        series: [
          {
            type: 'pie',
            radius: ['46%', '74%'],
            center: ['36%', '50%'],
            label: { show: false },
            data: top.map((r) => ({ name: r.name, value: Math.max(0, this.metricValue(r)) })),
          },
        ],
      };
    }

    return {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        backgroundColor: dark ? '#090d16' : '#ffffff',
        borderColor: dark ? 'rgba(255,255,255,0.14)' : '#e2e8f0',
        textStyle: { color: dark ? '#f8fafc' : '#0f172a', fontSize: 12 },
        valueFormatter: (val: unknown) => this.formatMetric(Number(val ?? 0)),
      },
      grid: { top: 18, left: 16, right: 16, bottom: 32, containLabel: true },
      xAxis: {
        type: 'category',
        data: top.map((r) => r.name),
        axisLine: { lineStyle: { color: dark ? '#273244' : '#cbd5e1' } },
        axisLabel: {
          color: dark ? '#94a3b8' : '#475569',
          fontSize: 11,
          rotate: top.length > 6 ? 20 : 0,
          formatter: (val: string) => (val.length > 18 ? `${val.slice(0, 17)}…` : val),
        },
      },
      yAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: dark ? 'rgba(255,255,255,0.06)' : '#e2e8f0' } },
        axisLabel: {
          color: dark ? '#94a3b8' : '#475569',
          fontSize: 11,
          formatter: (v: number) =>
            this.metric() === 'sales' || this.metric() === 'margin'
              ? this.fmt.compactCurrency(v)
              : this.fmt.number(v, 0),
        },
      },
      series: [
        {
          name: this.activeMetricLabel(),
          type: 'bar',
          barMaxWidth: 34,
          itemStyle: { borderRadius: [6, 6, 0, 0], color: primary },
          data: top.map((r) => this.metricValue(r)),
        },
      ],
    };
  });

  constructor() {
    effect(() => {
      const dim = this.dimension();
      this.filters.state();
      const manual = this.filters.refreshTick();
      this.load(dim, manual > 0, false);
    });
    effect(() => {
      const silent = this.filters.silentRefreshTick();
      if (silent > 0) this.load(this.dimension(), true, true);
    });
  }

  private load(dim: BreakdownDimension, nocache: boolean, silent: boolean): void {
    if (!silent) this.loading.set(true);
    this.api.getBreakdown(dim, 80, nocache).subscribe({
      next: (res) => {
        this.rows.set(res.rows);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  onChartDrilldown(ev: ChartClickEvent): void {
    const row = this.sortedByMetric()[ev.dataIndex];
    if (row) this.openRowDrilldown(row);
  }

  openRowDrilldown(row: BreakdownRow): void {
    this.drawerTitle.set(`${this.activeDimensionLabel()}: ${row.name}`);
    this.drawerSubtitle.set('Cargando pedidos...');
    this.drawerOpen.set(true);
    this.drawerLoading.set(true);
    this.drawerRows.set([]);

    this.api.getDrilldown(this.dimension(), row.name).subscribe({
      next: (res) => {
        this.drawerRows.set(res.rows);
        this.drawerSubtitle.set(
          `${res.count} línea(s) · ${this.fmt.number(res.total_qty, 0)} uds. · Total ${this.fmt.currency(res.total_amount)}`
        );
        this.drawerLoading.set(false);
      },
      error: () => {
        this.drawerSubtitle.set('Error al cargar detalle.');
        this.drawerLoading.set(false);
      },
    });
  }
}
