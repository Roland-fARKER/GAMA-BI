import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, viewChild } from '@angular/core';
import * as echarts from 'echarts';
import { AgingResponse } from '../../core/models/bi.models';
import { BiApiService } from '../../core/services/bi-api.service';
import { ExcelKpiItem } from '../../core/services/excel-export.service';
import { FilterStoreService } from '../../core/services/filter-store.service';
import { FormatService } from '../../core/services/format.service';
import { ThemeService } from '../../core/services/theme.service';
import {
  BiChartCardComponent,
  BiDataTableComponent,
  BiFilterBarComponent,
  BiKpiCardComponent,
  BiTableColumn,
} from '../../shared/ui';

@Component({
  selector: 'bi-aging-page',
  standalone: true,
  imports: [BiFilterBarComponent, BiKpiCardComponent, BiChartCardComponent, BiDataTableComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-7">
      <div>
        <h1 class="text-lg font-bold tracking-tight text-white">Antigüedad de Cartera (Aging)</h1>
        <p class="mt-0.5 text-xs text-slate-400">
          Clasificación exacta de saldos por cobrar según días de vencimiento (Al día, 1–30, 31–60, 61–90 y +90 días crítico).
        </p>
      </div>

      <bi-filter-bar />

      <div class="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <bi-kpi-card
          label="Al Día / 1–30 Días"
          [value]="fmt.currency((data()?.buckets?.current ?? 0) + (data()?.buckets?.d1_30 ?? 0))"
          [sublabel]="'Al día: ' + fmt.currency(data()?.buckets?.current) + ' · 1–30d: ' + fmt.currency(data()?.buckets?.d1_30)"
          accent="emerald"
          [loading]="loading()"
        />
        <bi-kpi-card
          label="Mora 31–60 Días"
          [value]="fmt.currency(data()?.buckets?.d31_60)"
          sublabel="Seguimiento preventivo"
          accent="amber"
          [loading]="loading()"
        />
        <bi-kpi-card
          label="Mora 61–90 Días"
          [value]="fmt.currency(data()?.buckets?.d61_90)"
          sublabel="Gestión prioritaria"
          accent="rose"
          [loading]="loading()"
        />
        <bi-kpi-card
          label="Mora Crítica +90 Días"
          [value]="fmt.currency(data()?.buckets?.d90_plus)"
          [sublabel]="'Cartera total: ' + fmt.currency(data()?.buckets?.total)"
          accent="rose"
          [loading]="loading()"
        />
      </div>

      <bi-chart-card
        title="Antigüedad de Cartera por Ruta de Venta"
        subtitle="Distribución apilada de saldos vigentes y vencidos por ruta"
        [option]="routeOption()"
        [loading]="loading()"
        [empty]="!data()?.by_route?.length"
        height="340px"
      />

      <bi-data-table
        title="Detalle de Antigüedad por Cliente"
        subtitle="Ordena por cualquier tramo de mora o exporta a Excel (.xlsx) para gestión de cobro"
        [columns]="columns"
        [rows]="clientRows()"
        [loading]="loading()"
        exportFilename="bi_antiguedad_cartera"
        [exportKpis]="exportKpis()"
        [exportChartProvider]="chartSnapshot"
        exportChartTitle="Antigüedad de Cartera por Ruta de Venta"
      />
    </div>
  `,
})
export class AgingPageComponent {
  private readonly api = inject(BiApiService);
  private readonly filters = inject(FilterStoreService);
  private readonly theme = inject(ThemeService);
  readonly fmt = inject(FormatService);
  private readonly routeChart = viewChild(BiChartCardComponent);

  readonly chartSnapshot = () => this.routeChart()?.getSnapshotDataUrl() ?? null;

  readonly loading = signal(true);
  readonly data = signal<AgingResponse | null>(null);

  readonly clientRows = computed(() => (this.data()?.clients ?? []) as unknown as Record<string, unknown>[]);

  readonly exportKpis = computed<ExcelKpiItem[]>(() => {
    const b = this.data()?.buckets;
    return [
      { label: 'Al Día / 1–30 Días', value: this.fmt.currency((b?.current ?? 0) + (b?.d1_30 ?? 0)) },
      { label: 'Mora 31–60 Días', value: this.fmt.currency(b?.d31_60) },
      { label: 'Mora 61–90 Días', value: this.fmt.currency(b?.d61_90) },
      { label: 'Mora Crítica +90 Días', value: this.fmt.currency(b?.d90_plus) },
    ];
  });

  readonly columns: BiTableColumn<Record<string, unknown>>[] = [
    { key: 'name', label: 'Cliente', align: 'left', format: 'text' },
    { key: 'route', label: 'Ruta', align: 'left', format: 'text' },
    { key: 'vendor', label: 'Vendedor', align: 'left', format: 'text' },
    { key: 'invoices', label: 'Fact.', align: 'right', format: 'integer' },
    { key: 'current', label: 'Al Día', align: 'right', format: 'currency' },
    { key: 'd1_30', label: '1–30 d', align: 'right', format: 'currency' },
    { key: 'd31_60', label: '31–60 d', align: 'right', format: 'currency' },
    { key: 'd61_90', label: '61–90 d', align: 'right', format: 'currency' },
    { key: 'd90_plus', label: '+90 d', align: 'right', format: 'currency' },
    { key: 'total', label: 'Total', align: 'right', format: 'currency' },
  ];

  readonly routeOption = computed<echarts.EChartsCoreOption | null>(() => {
    const rows = this.data()?.by_route ?? [];
    if (!rows.length) return null;
    const dark = this.theme.isDark();
    return {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        backgroundColor: dark ? '#090d16' : '#ffffff',
        borderColor: dark ? 'rgba(255,255,255,0.14)' : '#e2e8f0',
        textStyle: { color: dark ? '#f8fafc' : '#0f172a', fontSize: 12 },
        valueFormatter: (v: unknown) => this.fmt.currency(Number(v ?? 0)),
      },
      legend: { type: 'scroll', top: 0, textStyle: { color: dark ? '#cbd5e1' : '#334155', fontSize: 11 } },
      grid: { top: 44, left: 16, right: 16, bottom: 24, containLabel: true },
      xAxis: {
        type: 'category',
        data: rows.map((r) => r.name),
        axisLine: { lineStyle: { color: dark ? '#273244' : '#cbd5e1' } },
        axisLabel: { color: dark ? '#94a3b8' : '#475569', fontSize: 11, rotate: rows.length > 5 ? 16 : 0 },
      },
      yAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: dark ? 'rgba(255,255,255,0.06)' : '#e2e8f0' } },
        axisLabel: { color: dark ? '#94a3b8' : '#475569', fontSize: 11, formatter: (v: number) => this.fmt.compactCurrency(v) },
      },
      series: [
        { name: 'Al Día', type: 'bar', stack: 'aging', itemStyle: { color: '#10b981' }, data: rows.map((r) => r.current) },
        { name: '1–30 d', type: 'bar', stack: 'aging', itemStyle: { color: '#0ea5e9' }, data: rows.map((r) => r.d1_30) },
        { name: '31–60 d', type: 'bar', stack: 'aging', itemStyle: { color: '#f59e0b' }, data: rows.map((r) => r.d31_60) },
        { name: '61–90 d', type: 'bar', stack: 'aging', itemStyle: { color: '#f97316' }, data: rows.map((r) => r.d61_90) },
        { name: '+90 d Crítico', type: 'bar', stack: 'aging', itemStyle: { color: '#dc2626' }, data: rows.map((r) => r.d90_plus) },
      ],
    };
  });

  constructor() {
    effect(() => {
      this.filters.state();
      this.filters.refreshTick();
      this.load(false);
    });
    effect(() => {
      const silent = this.filters.silentRefreshTick();
      if (silent > 0) this.load(true);
    });
  }

  private load(silent: boolean): void {
    if (!silent) this.loading.set(true);
    this.api.getReceivablesAging().subscribe({
      next: (res) => {
        this.data.set(res);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }
}
