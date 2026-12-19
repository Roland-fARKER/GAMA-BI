import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, viewChild } from '@angular/core';
import * as echarts from 'echarts';
import { InventoryOverviewResponse, InventoryStatus } from '../../core/models/bi.models';
import { BiApiService } from '../../core/services/bi-api.service';
import { BrandingService } from '../../core/services/branding.service';
import { ExcelExportService } from '../../core/services/excel-export.service';
import { FilterStoreService } from '../../core/services/filter-store.service';
import { FormatService } from '../../core/services/format.service';
import { ThemeService } from '../../core/services/theme.service';
import {
  BadgeTone,
  BiBadgeComponent,
  BiCardComponent,
  BiChartCardComponent,
  BiEmptyStateComponent,
  BiFilterBarComponent,
  BiKpiCardComponent,
  BiPaginationComponent,
} from '../../shared/ui';

@Component({
  selector: 'bi-inventory-page',
  standalone: true,
  imports: [
    BiFilterBarComponent,
    BiKpiCardComponent,
    BiChartCardComponent,
    BiCardComponent,
    BiBadgeComponent,
    BiPaginationComponent,
    BiEmptyStateComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-7">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 class="text-lg font-bold tracking-tight text-white">Inteligencia de Inventario</h1>
          <p class="mt-0.5 text-xs text-slate-400">
            Valoración en tiempo real, flujo de entradas vs salidas, capital dormido y motor de recomendaciones de compra (cobertura 30 días + ABC).
          </p>
        </div>

        @if (filteredSkus().length) {
          <button
            type="button"
            (click)="exportPurchasePlan()"
            [disabled]="exporting()"
            class="bi-btn-primary rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-50"
          >
            {{ exporting() ? 'Generando Excel...' : 'Exportar Plan de Reposición (.xlsx)' }}
          </button>
        }
      </div>

      <bi-filter-bar />

      <!-- Inventory Health KPIs -->
      <div class="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <bi-kpi-card
          label="Valor Inventario (Costo)"
          [value]="fmt.currency(data()?.kpis?.cost_value)"
          [sublabel]="'A precio venta: ' + fmt.currency(data()?.kpis?.sale_value)"
          accent="brand"
          [loading]="loading()"
        />
        <bi-kpi-card
          label="SKUs Urgentes / Reponer"
          [value]="fmt.number((data()?.kpis?.urgent_count ?? 0) + (data()?.kpis?.reorder_count ?? 0), 0)"
          [sublabel]="(data()?.kpis?.urgent_count ?? 0) + ' urgentes (<7d) · ' + (data()?.kpis?.reorder_count ?? 0) + ' próximos'"
          accent="rose"
          [loading]="loading()"
        />
        <bi-kpi-card
          label="Capital Dormido (Hueso)"
          [value]="fmt.currency(data()?.kpis?.dead_value)"
          [sublabel]="(data()?.kpis?.dead_count ?? 0) + ' SKU(s) sin rotación 60d o >120d'"
          accent="amber"
          [loading]="loading()"
        />
        <bi-kpi-card
          label="Flujo Entradas / Salidas"
          [value]="'+' + fmt.number(data()?.kpis?.in_qty, 0) + ' / -' + fmt.number(data()?.kpis?.out_qty, 0)"
          [sublabel]="'Unidades en stock actual: ' + fmt.number(data()?.kpis?.total_units, 0)"
          accent="emerald"
          [loading]="loading()"
        />
      </div>

      <!-- Charts Row: In vs Out Flow + Valuation by Brand -->
      <div class="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div class="xl:col-span-7">
          <bi-chart-card
            #flowChart
            title="Flujo de Entradas vs Salidas de Inventario"
            subtitle="Unidades ingresadas (compras/devoluciones) frente a salidas (ventas/ajustes/desechos)"
            [option]="flowOption()"
            [loading]="loading()"
            [empty]="!data()?.flow?.length"
            height="330px"
          />
        </div>
        <div class="xl:col-span-5">
          <bi-chart-card
            title="Capital Invertido por Marca"
            subtitle="Valor del stock actual a costo estándar"
            [option]="brandOption()"
            [loading]="loading()"
            [empty]="!data()?.by_brand?.length"
            height="330px"
          />
        </div>
      </div>

      <!-- Recommendations Table -->
      <bi-card
        title="Motor de Recomendaciones de Compra y Rotación (ABC)"
        [subtitle]="filteredSkus().length + ' SKU(s) mostrados · Basado en velocidad real de venta últimos 60 días'"
        [loading]="loading()"
        [noPadding]="true"
      >
        <div card-actions class="flex flex-wrap items-center gap-2">
          @for (tab of statusTabs; track tab.id) {
            <button
              type="button"
              (click)="statusFilter.set(tab.id); currentPage.set(1)"
              [class]="
                statusFilter() === tab.id
                  ? 'bi-btn-primary rounded-xl px-3 py-1.5 text-xs font-semibold'
                  : 'rounded-xl border border-white/10 bg-[#090d16] px-3 py-1.5 text-xs font-medium text-slate-400 hover:text-white transition'
              "
            >
              {{ tab.label }}
            </button>
          }

          <input
            type="search"
            [value]="query()"
            (input)="query.set($any($event.target).value); currentPage.set(1)"
            placeholder="Buscar SKU, producto o marca..."
            class="bi-focus w-52 rounded-xl border border-white/10 bg-[#090d16] px-3 py-1.5 text-xs text-white placeholder-slate-500"
          />
        </div>

        @if (!filteredSkus().length) {
          <bi-empty-state title="Sin SKUs en esta categoría" message="Prueba cambiar el filtro de estado o marca." />
        } @else {
          <div class="overflow-x-auto">
            <table class="min-w-full divide-y divide-white/[0.07] text-xs sm:text-sm">
              <thead class="bg-[#0b101c]">
                <tr>
                  <th class="px-4 py-3.5 text-center text-xs font-semibold uppercase text-slate-400">ABC</th>
                  <th class="px-4 py-3.5 text-left text-xs font-semibold uppercase text-slate-400">SKU / Producto</th>
                  <th class="px-4 py-3.5 text-left text-xs font-semibold uppercase text-slate-400">Marca</th>
                  <th class="px-4 py-3.5 text-right text-xs font-semibold uppercase text-slate-400">Disponible</th>
                  <th class="px-4 py-3.5 text-right text-xs font-semibold uppercase text-slate-400">Venta 60d</th>
                  <th class="px-4 py-3.5 text-right text-xs font-semibold uppercase text-slate-400">Cobertura</th>
                  <th class="px-4 py-3.5 text-right text-xs font-semibold uppercase text-slate-400">Sug. Compra</th>
                  <th class="px-4 py-3.5 text-left text-xs font-semibold uppercase text-slate-400">Estado / Acción</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-white/[0.05]">
                @for (r of pagedSkus(); track r.id) {
                  <tr class="hover:bg-white/[0.03] transition">
                    <td class="px-4 py-3.5 text-center">
                      <bi-badge [tone]="r.abc_class === 'A' ? 'success' : r.abc_class === 'B' ? 'info' : 'neutral'">
                        {{ r.abc_class }}
                      </bi-badge>
                    </td>
                    <td class="px-4 py-3.5 max-w-[260px]">
                      <div class="truncate font-medium text-white">{{ r.name }}</div>
                      @if (r.sku) {
                        <div class="font-mono text-[11px] text-slate-500">{{ r.sku }}</div>
                      }
                    </td>
                    <td class="px-4 py-3.5 text-slate-300 whitespace-nowrap">{{ r.brand }}</td>
                    <td class="px-4 py-3.5 text-right font-semibold tabular-nums text-white">{{ fmt.number(r.qty_available, 0) }}</td>
                    <td class="px-4 py-3.5 text-right tabular-nums text-slate-300">{{ fmt.number(r.sold_60d, 0) }}</td>
                    <td class="px-4 py-3.5 text-right tabular-nums text-slate-300">
                      {{ r.days_cover < 0 ? '∞' : r.days_cover + ' d' }}
                    </td>
                    <td class="px-4 py-3.5 text-right font-bold tabular-nums bi-brand-text">
                      {{ r.suggested_buy > 0 ? fmt.number(r.suggested_buy, 0) : '—' }}
                    </td>
                    <td class="px-4 py-3.5 whitespace-nowrap">
                      <div class="flex items-center gap-2">
                        <bi-badge [tone]="statusTone(r.status)">{{ statusLabel(r.status) }}</bi-badge>
                        <span class="text-xs text-slate-400">{{ r.recommendation }}</span>
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <bi-pagination
            [totalItems]="filteredSkus().length"
            [page]="currentPage()"
            [pageSize]="pageSize()"
            (pageChange)="currentPage.set($event)"
            (pageSizeChange)="pageSize.set($event)"
          />
        }
      </bi-card>
    </div>
  `,
})
export class InventoryPageComponent {
  private readonly api = inject(BiApiService);
  private readonly branding = inject(BrandingService);
  private readonly filters = inject(FilterStoreService);
  private readonly theme = inject(ThemeService);
  private readonly excel = inject(ExcelExportService);
  readonly fmt = inject(FormatService);
  private readonly flowChart = viewChild<BiChartCardComponent>('flowChart');

  readonly loading = signal(true);
  readonly exporting = signal(false);
  readonly data = signal<InventoryOverviewResponse | null>(null);
  readonly statusFilter = signal<'all' | InventoryStatus | 'class_a'>('all');
  readonly query = signal('');
  readonly currentPage = signal(1);
  readonly pageSize = signal(15);

  readonly statusTabs: { id: 'all' | InventoryStatus | 'class_a'; label: string }[] = [
    { id: 'all', label: 'Todos' },
    { id: 'urgent', label: 'Urgente' },
    { id: 'reorder', label: 'Reponer' },
    { id: 'dead_stock', label: 'Capital Dormido' },
    { id: 'class_a', label: 'Clase A (80%)' },
  ];

  readonly filteredSkus = computed(() => {
    const list = this.data()?.recommendations ?? [];
    const st = this.statusFilter();
    const q = this.query().trim().toLowerCase();
    return list.filter((r) => {
      if (st === 'class_a' && r.abc_class !== 'A') return false;
      if (st !== 'all' && st !== 'class_a' && r.status !== st) return false;
      if (q) {
        const hay = `${r.sku} ${r.name} ${r.brand} ${r.recommendation}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  });

  readonly pagedSkus = computed(() => {
    const start = (this.currentPage() - 1) * this.pageSize();
    return this.filteredSkus().slice(start, start + this.pageSize());
  });

  readonly flowOption = computed<echarts.EChartsCoreOption | null>(() => {
    const rows = this.data()?.flow ?? [];
    if (!rows.length) return null;
    const dark = this.theme.isDark();
    return {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        backgroundColor: dark ? '#090d16' : '#ffffff',
        borderColor: dark ? 'rgba(255,255,255,0.14)' : '#e2e8f0',
        textStyle: { color: dark ? '#f8fafc' : '#0f172a', fontSize: 12 },
      },
      legend: { top: 0, textStyle: { color: dark ? '#cbd5e1' : '#334155', fontSize: 11 } },
      grid: { top: 40, left: 16, right: 16, bottom: 24, containLabel: true },
      xAxis: {
        type: 'category',
        data: rows.map((r) => r.period),
        axisLine: { lineStyle: { color: dark ? '#273244' : '#cbd5e1' } },
        axisLabel: { color: dark ? '#94a3b8' : '#475569', fontSize: 11 },
      },
      yAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: dark ? 'rgba(255,255,255,0.06)' : '#e2e8f0' } },
        axisLabel: { color: dark ? '#94a3b8' : '#475569', fontSize: 11 },
      },
      series: [
        { name: 'Entradas (uds.)', type: 'bar', barMaxWidth: 20, itemStyle: { color: '#10b981', borderRadius: [4, 4, 0, 0] }, data: rows.map((r) => r.in_qty) },
        { name: 'Salidas (uds.)', type: 'bar', barMaxWidth: 20, itemStyle: { color: this.branding.branding().primary_color || '#DC2626', borderRadius: [4, 4, 0, 0] }, data: rows.map((r) => r.out_qty) },
      ],
    };
  });

  readonly brandOption = computed<echarts.EChartsCoreOption | null>(() => {
    const rows = (this.data()?.by_brand ?? []).slice(0, 8);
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
      grid: { top: 10, left: 10, right: 20, bottom: 10, containLabel: true },
      xAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: dark ? 'rgba(255,255,255,0.06)' : '#e2e8f0' } },
        axisLabel: { color: dark ? '#94a3b8' : '#475569', fontSize: 11, formatter: (v: number) => this.fmt.compactCurrency(v) },
      },
      yAxis: {
        type: 'category',
        inverse: true,
        data: rows.map((r) => r.name),
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { color: dark ? '#e2e8f0' : '#1e293b', fontSize: 11 },
      },
      series: [
        { name: 'Valor Costo', type: 'bar', barMaxWidth: 20, itemStyle: { color: '#0ea5e9', borderRadius: [0, 6, 6, 0] }, data: rows.map((r) => r.cost_value) },
      ],
    };
  });

  constructor() {
    effect(() => {
      this.filters.state();
      const manual = this.filters.refreshTick();
      this.load(manual > 0, false);
    });
    effect(() => {
      const silent = this.filters.silentRefreshTick();
      if (silent > 0) this.load(true, true);
    });
  }

  statusTone(st: InventoryStatus): BadgeTone {
    switch (st) {
      case 'urgent': return 'danger';
      case 'reorder': return 'warning';
      case 'dead_stock': return 'info';
      default: return 'success';
    }
  }

  statusLabel(st: InventoryStatus): string {
    switch (st) {
      case 'urgent': return 'Urgente';
      case 'reorder': return 'Reponer';
      case 'dead_stock': return 'Dormido';
      default: return 'Saludable';
    }
  }

  async exportPurchasePlan(): Promise<void> {
    if (this.exporting()) return;
    this.exporting.set(true);
    try {
      const k = this.data()?.kpis;
      await this.excel.exportReport({
        filename: 'bi_reposicion_inventario',
        sheetName: 'Plan de Reposición',
        title: 'Inteligencia de Inventario y Plan de Compra (ABC)',
        columns: [
          { key: 'abc_class', label: 'ABC', format: 'text', width: 8 },
          { key: 'sku', label: 'SKU', format: 'text', width: 14 },
          { key: 'name', label: 'Producto', format: 'text', width: 34 },
          { key: 'brand', label: 'Marca', format: 'text', width: 16 },
          { key: 'qty_available', label: 'Disponible', format: 'integer' },
          { key: 'sold_60d', label: 'Venta 60d', format: 'integer' },
          { key: 'days_cover', label: 'Cobertura (d)', format: 'text', width: 14 },
          { key: 'suggested_buy', label: 'Sugerido Comprar', format: 'integer' },
          { key: 'status_label', label: 'Estado', format: 'text', width: 14 },
          { key: 'recommendation', label: 'Recomendación', format: 'text', width: 30 },
        ],
        rows: this.filteredSkus().map((r) => ({
          abc_class: r.abc_class,
          sku: r.sku || '—',
          name: r.name,
          brand: r.brand,
          qty_available: r.qty_available,
          sold_60d: r.sold_60d,
          days_cover: r.days_cover < 0 ? '∞' : `${r.days_cover} d`,
          suggested_buy: r.suggested_buy,
          status_label: this.statusLabel(r.status),
          recommendation: r.recommendation,
        })),
        kpis: [
          { label: 'Valor Inventario (Costo)', value: this.fmt.currency(k?.cost_value) },
          { label: 'SKUs Urgentes / Reponer', value: this.fmt.number((k?.urgent_count ?? 0) + (k?.reorder_count ?? 0), 0) },
          { label: 'Capital Dormido', value: this.fmt.currency(k?.dead_value) },
          { label: 'Flujo In / Out', value: `+${this.fmt.number(k?.in_qty, 0)} / -${this.fmt.number(k?.out_qty, 0)}` },
        ],
        chartImageDataUrl: this.flowChart()?.getSnapshotDataUrl() ?? null,
        chartTitle: 'Flujo de Entradas vs Salidas de Inventario',
      });
    } finally {
      this.exporting.set(false);
    }
  }

  private load(nocache: boolean, silent: boolean): void {
    if (!silent) this.loading.set(true);
    this.api.getInventoryOverview(nocache).subscribe({
      next: (res) => {
        this.data.set(res);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }
}
