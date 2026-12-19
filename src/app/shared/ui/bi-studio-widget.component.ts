import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import * as echarts from 'echarts';
import {
  BreakdownRow,
  DashboardSummaryResponse,
  StudioWidget,
} from '../../core/models/bi.models';
import { BiApiService } from '../../core/services/bi-api.service';
import { BrandingService } from '../../core/services/branding.service';
import { FilterStoreService } from '../../core/services/filter-store.service';
import { FormatService } from '../../core/services/format.service';
import { ThemeService } from '../../core/services/theme.service';
import { BiChartCardComponent, ChartClickEvent } from './bi-chart-card.component';
import { BiDataTableComponent, BiTableColumn } from './bi-data-table.component';
import { BiKpiCardComponent, KpiAccent } from './bi-kpi-card.component';

@Component({
  selector: 'bi-studio-widget',
  standalone: true,
  imports: [BiKpiCardComponent, BiChartCardComponent, BiDataTableComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @switch (widget().kind) {
      @case ('kpi') {
        <bi-kpi-card
          [label]="widget().title"
          [value]="kpiDisplay().value"
          [sublabel]="kpiDisplay().sublabel"
          [deltaPct]="kpiDisplay().delta"
          [accent]="kpiDisplay().accent"
          [loading]="summaryLoading()"
        />
      }

      @case ('trend') {
        <bi-chart-card
          [title]="widget().title"
          [subtitle]="trendSubtitle()"
          [option]="trendOption()"
          [loading]="summaryLoading()"
          [empty]="!summary()?.trend?.length"
          height="320px"
        />
      }

      @case ('chart') {
        <bi-chart-card
          [title]="widget().title"
          [subtitle]="chartSubtitle()"
          [option]="breakdownOption()"
          [loading]="loading()"
          [empty]="!rows().length"
          height="320px"
          (itemClick)="onDrilldown($event)"
        />
      }

      @case ('table') {
        <bi-data-table
          [title]="widget().title"
          [subtitle]="chartSubtitle()"
          [columns]="tableColumns()"
          [rows]="tableRows()"
          [loading]="loading()"
          [defaultPageSize]="8"
          [exportFilename]="'studio_' + (widget().dimension || 'data')"
        />
      }
    }
  `,
})
export class BiStudioWidgetComponent {
  private readonly api = inject(BiApiService);
  private readonly branding = inject(BrandingService);
  private readonly filters = inject(FilterStoreService);
  private readonly theme = inject(ThemeService);
  private readonly fmt = inject(FormatService);

  readonly widget = input.required<StudioWidget>();
  readonly summary = input<DashboardSummaryResponse | null>(null);
  readonly summaryLoading = input<boolean>(false);

  readonly loading = signal(false);
  readonly rows = signal<BreakdownRow[]>([]);

  readonly tableColumns = computed<BiTableColumn<Record<string, unknown>>[]>(() => [
    { key: 'name', label: 'Elemento', align: 'left', format: 'text' },
    { key: 'sales', label: 'Ventas', align: 'right', format: 'currency' },
    { key: 'share_pct', label: '% Part.', align: 'right', format: 'percent' },
    { key: 'units', label: 'Uds.', align: 'right', format: 'integer' },
    { key: 'orders', label: 'Ped.', align: 'right', format: 'integer' },
    { key: 'margin', label: 'Margen', align: 'right', format: 'currency' },
  ]);

  readonly tableRows = computed(() => this.rows() as unknown as Record<string, unknown>[]);

  readonly kpiDisplay = computed<{
    value: string;
    sublabel: string;
    delta: number | null;
    accent: KpiAccent;
  }>(() => {
    const s = this.summary()?.kpis;
    switch (this.widget().kpiKey) {
      case 'collections_total':
        return {
          value: this.fmt.currency(s?.collections_total.value),
          sublabel: `${s?.collections_total.count ?? 0} recibo(s) confirmados`,
          delta: s?.collections_total.delta_pct ?? null,
          accent: 'emerald',
        };
      case 'gross_margin':
        return {
          value: this.fmt.currency(s?.gross_margin.value),
          sublabel: `Margen real: ${this.fmt.percent(s?.gross_margin.margin_pct)}`,
          delta: s?.gross_margin.delta_pct ?? null,
          accent: 'sky',
        };
      case 'orders_count':
        return {
          value: this.fmt.number(s?.orders_count.value, 0),
          sublabel: `Anterior: ${this.fmt.number(s?.orders_count.prev, 0)}`,
          delta: s?.orders_count.delta_pct ?? null,
          accent: 'brand',
        };
      case 'avg_ticket':
        return {
          value: this.fmt.currency(s?.avg_ticket.value),
          sublabel: `Anterior: ${this.fmt.currency(s?.avg_ticket.prev)}`,
          delta: s?.avg_ticket.delta_pct ?? null,
          accent: 'amber',
        };
      case 'units_sold':
        return {
          value: this.fmt.number(s?.units_sold.value, 0),
          sublabel: `Anterior: ${this.fmt.number(s?.units_sold.prev, 0)}`,
          delta: s?.units_sold.delta_pct ?? null,
          accent: 'amber',
        };
      case 'receivable_total':
        return {
          value: this.fmt.currency(s?.receivable_total.value),
          sublabel: `En mora: ${this.fmt.currency(s?.receivable_total.overdue)}`,
          delta: null,
          accent: 'rose',
        };
      default:
        return {
          value: this.fmt.currency(s?.sales_total.value),
          sublabel: `Anterior: ${this.fmt.currency(s?.sales_total.prev)}`,
          delta: s?.sales_total.delta_pct ?? null,
          accent: 'brand',
        };
    }
  });

  readonly trendSubtitle = computed(() => {
    const p = this.summary()?.period;
    return p ? `Del ${p.date_from} al ${p.date_to}` : 'Evolución del período';
  });

  readonly chartSubtitle = computed(() => {
    const w = this.widget();
    const total = this.rows().reduce((acc, r) => acc + this.metricVal(r), 0);
    const metricTxt =
      w.metric === 'units'
        ? `${this.fmt.number(total, 0)} uds.`
        : w.metric === 'orders'
          ? `${this.fmt.number(total, 0)} ped.`
          : w.metric === 'margin_pct'
            ? 'Porcentaje de margen'
            : this.fmt.currency(total);
    return `Top ${w.limit || 10} · ${metricTxt} · Clic para filtrar`;
  });

  readonly trendOption = computed<echarts.EChartsCoreOption | null>(() => {
    const rows = this.summary()?.trend ?? [];
    if (!rows.length) return null;
    const dark = this.theme.isDark();
    const color = this.widget().color || this.branding.branding().primary_color || '#DC2626';
    const isBar = this.widget().viz === 'bar_v';

    return {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        backgroundColor: dark ? '#090d16' : '#ffffff',
        borderColor: dark ? 'rgba(255,255,255,0.14)' : '#e2e8f0',
        textStyle: { color: dark ? '#f8fafc' : '#0f172a', fontSize: 12 },
        valueFormatter: (v: unknown) => this.fmt.currency(Number(v ?? 0)),
      },
      grid: { top: 20, left: 16, right: 16, bottom: 26, containLabel: true },
      xAxis: {
        type: 'category',
        data: rows.map((r) => r.period),
        axisLine: { lineStyle: { color: dark ? '#273244' : '#cbd5e1' } },
        axisLabel: { color: dark ? '#94a3b8' : '#475569', fontSize: 11 },
      },
      yAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: dark ? 'rgba(255,255,255,0.06)' : '#e2e8f0' } },
        axisLabel: {
          color: dark ? '#94a3b8' : '#475569',
          fontSize: 11,
          formatter: (v: number) => this.fmt.compactCurrency(v),
        },
      },
      series: [
        isBar
          ? {
              name: 'Ventas',
              type: 'bar',
              barMaxWidth: 28,
              itemStyle: { borderRadius: [6, 6, 0, 0], color },
              data: rows.map((r) => r.sales),
            }
          : {
              name: 'Ventas',
              type: 'line',
              smooth: true,
              showSymbol: rows.length <= 20,
              lineStyle: { width: 3, color },
              itemStyle: { color },
              areaStyle: {
                color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                  { offset: 0, color: `${color}44` },
                  { offset: 1, color: `${color}04` },
                ]),
              },
              data: rows.map((r) => r.sales),
            },
      ],
    };
  });

  readonly breakdownOption = computed<echarts.EChartsCoreOption | null>(() => {
    const w = this.widget();
    const list = [...this.rows()]
      .sort((a, b) => this.metricVal(b) - this.metricVal(a))
      .slice(0, w.limit || 10);
    if (!list.length) return null;

    const dark = this.theme.isDark();
    const color = w.color || this.branding.branding().primary_color || '#DC2626';
    const secondary = this.branding.branding().secondary_color || '#F59E0B';
    const palette = [color, secondary, '#10b981', '#0ea5e9', '#8b5cf6', '#f43f5e', '#f97316', '#64748b'];
    const viz = w.viz || 'bar_h';

    if (viz === 'pie') {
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
            return `${item.name}<br/><strong>${this.formatVal(item.value)}</strong> (${item.percent}%)`;
          },
        },
        legend: {
          type: 'scroll',
          orient: 'vertical',
          right: 8,
          top: 'middle',
          textStyle: { color: dark ? '#cbd5e1' : '#334155', fontSize: 11 },
        },
        series: [
          {
            type: 'pie',
            radius: ['46%', '74%'],
            center: ['35%', '50%'],
            label: { show: false },
            data: list.map((r) => ({ name: r.name, value: Math.max(0, this.metricVal(r)) })),
          },
        ],
      };
    }

    if (viz === 'treemap') {
      return {
        backgroundColor: 'transparent',
        color: palette,
        tooltip: {
          backgroundColor: dark ? '#090d16' : '#ffffff',
          borderColor: dark ? 'rgba(255,255,255,0.14)' : '#e2e8f0',
          textStyle: { color: dark ? '#f8fafc' : '#0f172a', fontSize: 12 },
          formatter: (p: unknown) => {
            const item = p as { name: string; value: number };
            return `${item.name}<br/><strong>${this.formatVal(item.value)}</strong>`;
          },
        },
        series: [
          {
            type: 'treemap',
            roam: false,
            nodeClick: false,
            breadcrumb: { show: false },
            itemStyle: { borderColor: dark ? '#090d16' : '#ffffff', borderWidth: 2 },
            label: { show: true, formatter: '{b}', color: '#ffffff', fontSize: 11 },
            data: list.map((r) => ({ name: r.name, value: Math.max(0, this.metricVal(r)) })),
          },
        ],
      };
    }

    if (viz === 'bar_v' || viz === 'line') {
      return {
        backgroundColor: 'transparent',
        tooltip: {
          trigger: 'axis',
          axisPointer: { type: viz === 'bar_v' ? 'shadow' : 'line' },
          backgroundColor: dark ? '#090d16' : '#ffffff',
          borderColor: dark ? 'rgba(255,255,255,0.14)' : '#e2e8f0',
          textStyle: { color: dark ? '#f8fafc' : '#0f172a', fontSize: 12 },
          valueFormatter: (v: unknown) => this.formatVal(Number(v ?? 0)),
        },
        grid: { top: 18, left: 16, right: 16, bottom: 32, containLabel: true },
        xAxis: {
          type: 'category',
          data: list.map((r) => r.name),
          axisLine: { lineStyle: { color: dark ? '#273244' : '#cbd5e1' } },
          axisLabel: {
            color: dark ? '#94a3b8' : '#475569',
            fontSize: 11,
            rotate: list.length > 5 ? 18 : 0,
            formatter: (val: string) => (val.length > 16 ? `${val.slice(0, 15)}…` : val),
          },
        },
        yAxis: {
          type: 'value',
          splitLine: { lineStyle: { color: dark ? 'rgba(255,255,255,0.06)' : '#e2e8f0' } },
          axisLabel: {
            color: dark ? '#94a3b8' : '#475569',
            fontSize: 11,
            formatter: (v: number) => this.compactVal(v),
          },
        },
        series: [
          viz === 'line'
            ? {
                type: 'line',
                smooth: true,
                lineStyle: { width: 3, color },
                itemStyle: { color },
                data: list.map((r) => this.metricVal(r)),
              }
            : {
                type: 'bar',
                barMaxWidth: 30,
                itemStyle: { borderRadius: [6, 6, 0, 0], color },
                data: list.map((r) => this.metricVal(r)),
              },
        ],
      };
    }

    // Default: Horizontal bars (great for long names like brands/vendors/clients)
    return {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        backgroundColor: dark ? '#090d16' : '#ffffff',
        borderColor: dark ? 'rgba(255,255,255,0.14)' : '#e2e8f0',
        textStyle: { color: dark ? '#f8fafc' : '#0f172a', fontSize: 12 },
        valueFormatter: (v: unknown) => this.formatVal(Number(v ?? 0)),
      },
      grid: { top: 10, left: 10, right: 20, bottom: 10, containLabel: true },
      xAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: dark ? 'rgba(255,255,255,0.06)' : '#e2e8f0' } },
        axisLabel: {
          color: dark ? '#94a3b8' : '#475569',
          fontSize: 11,
          formatter: (v: number) => this.compactVal(v),
        },
      },
      yAxis: {
        type: 'category',
        inverse: true,
        data: list.map((r) => r.name),
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: {
          color: dark ? '#e2e8f0' : '#1e293b',
          fontSize: 11,
          formatter: (val: string) => (val.length > 22 ? `${val.slice(0, 21)}…` : val),
        },
      },
      series: [
        {
          type: 'bar',
          barMaxWidth: 20,
          itemStyle: { borderRadius: [0, 6, 6, 0], color },
          data: list.map((r) => this.metricVal(r)),
        },
      ],
    };
  });

  constructor() {
    effect(() => {
      const w = this.widget();
      this.filters.state();
      const manual = this.filters.refreshTick();
      if (w.kind === 'chart' || w.kind === 'table') {
        this.fetchBreakdown(w, manual > 0, false);
      }
    });
    effect(() => {
      const silent = this.filters.silentRefreshTick();
      const w = this.widget();
      if (silent > 0 && (w.kind === 'chart' || w.kind === 'table')) {
        this.fetchBreakdown(w, true, true);
      }
    });
  }

  onDrilldown(ev: ChartClickEvent): void {
    const dim = this.widget().dimension;
    const row = [...this.rows()]
      .sort((a, b) => this.metricVal(b) - this.metricVal(a))[ev.dataIndex];
    if (!row || row.id === null || row.id === undefined) return;
    if (dim === 'brand' && typeof row.id === 'number') {
      const cur = this.filters.state().brand_ids;
      this.filters.patch({ brand_ids: cur[0] === row.id ? [] : [row.id] });
    } else if (dim === 'vendor' && typeof row.id === 'number') {
      const cur = this.filters.state().vendor_ids;
      this.filters.patch({ vendor_ids: cur[0] === row.id ? [] : [row.id] });
    } else if (dim === 'route' && typeof row.id === 'number') {
      const cur = this.filters.state().route_ids;
      this.filters.patch({ route_ids: cur[0] === row.id ? [] : [row.id] });
    } else if (dim === 'modality' && typeof row.id === 'string') {
      const cur = this.filters.state().vendor_type;
      this.filters.patch({ vendor_type: cur === row.id ? '' : (row.id as 'presale' | 'van_sale') });
    } else if (dim === 'payment_condition' && typeof row.id === 'string') {
      const cur = this.filters.state().payment_condition;
      this.filters.patch({ payment_condition: cur === row.id ? '' : (row.id as 'cash' | 'credit') });
    }
  }

  private metricVal(r: BreakdownRow): number {
    const m = this.widget().metric || 'sales';
    return r[m] ?? 0;
  }

  private formatVal(v: number): string {
    const m = this.widget().metric || 'sales';
    if (m === 'margin_pct') return this.fmt.percent(v, 1);
    if (m === 'units' || m === 'orders') return this.fmt.number(v, 0);
    return this.fmt.currency(v);
  }

  private compactVal(v: number): string {
    const m = this.widget().metric || 'sales';
    if (m === 'margin_pct') return `${v}%`;
    if (m === 'units' || m === 'orders') return this.fmt.number(v, 0);
    return this.fmt.compactCurrency(v);
  }

  private fetchBreakdown(w: StudioWidget, nocache: boolean, silent: boolean): void {
    if (!silent) this.loading.set(true);
    const limit = w.kind === 'table' ? Math.max(w.limit || 25, 25) : Math.max(w.limit || 10, 10);
    this.api.getBreakdown(w.dimension || 'brand', limit, nocache).subscribe({
      next: (res) => {
        this.rows.set(res.rows);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }
}
