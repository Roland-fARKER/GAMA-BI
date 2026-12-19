import { CdkDragDrop, DragDropModule, moveItemInArray } from '@angular/cdk/drag-drop';
import { ChangeDetectionStrategy, Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import * as echarts from 'echarts';
import { forkJoin } from 'rxjs';
import {
  BiSavedView,
  BiWidgetConfig,
  BreakdownRow,
  DashboardSummaryResponse,
  PulseEvent,
  WidgetChartMode,
  WidgetId,
} from '../../core/models/bi.models';
import { BiApiService } from '../../core/services/bi-api.service';
import { BrandingService } from '../../core/services/branding.service';
import { FilterStoreService } from '../../core/services/filter-store.service';
import { FormatService } from '../../core/services/format.service';
import { ThemeService } from '../../core/services/theme.service';
import {
  BiBadgeComponent,
  BiCardComponent,
  BiChartCardComponent,
  BiFilterBarComponent,
  BiKpiCardComponent,
  ChartClickEvent,
} from '../../shared/ui';

const DEFAULT_WIDGETS: BiWidgetConfig[] = [
  { id: 'trend', title: 'Tendencia de Ventas', visible: true, chartType: 'line', span: 6 },
  { id: 'brands', title: 'Ventas por Marca', visible: true, chartType: 'bar', span: 6 },
  { id: 'vendors', title: 'Ranking de Vendedores', visible: true, chartType: 'bar', span: 6 },
  { id: 'routes', title: 'Ventas por Ruta', visible: true, chartType: 'bar', span: 6 },
  { id: 'pulse', title: 'Pulso Operativo en Vivo', visible: true, chartType: 'bar', span: 12 },
];

const LOCAL_LAYOUT_KEY = 'sginic_bi_dashboard_widgets_v1';

@Component({
  selector: 'bi-dashboard',
  standalone: true,
  imports: [
    RouterLink,
    FormsModule,
    DragDropModule,
    BiFilterBarComponent,
    BiKpiCardComponent,
    BiChartCardComponent,
    BiCardComponent,
    BiBadgeComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div [class]="theme.tvMode() ? 'space-y-3.5' : 'space-y-7'">
      <!-- Saved Views + Customize Toolbar (hidden in TV Mode) -->
      @if (!theme.tvMode()) {
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            (click)="resetDefaultLayout()"
            [class]="
              activeViewId() === null
                ? 'bi-btn-primary rounded-xl px-3 py-1.5 text-xs font-semibold'
                : 'rounded-xl border border-white/10 bg-[#101624] px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/[0.06] transition'
            "
          >
            Vista General
          </button>

          @for (v of savedViews(); track v.id) {
            <div class="inline-flex items-center rounded-xl border border-white/10 bg-[#101624] overflow-hidden">
              <button
                type="button"
                (click)="applyView(v)"
                [class]="
                  activeViewId() === v.id
                    ? 'bi-btn-primary px-3 py-1.5 text-xs font-semibold'
                    : 'px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/[0.06] transition'
                "
              >
                {{ v.name }}
              </button>
              @if (v.is_owner) {
                <button
                  type="button"
                  (click)="deleteView(v.id)"
                  title="Eliminar vista"
                  class="px-2 py-1.5 text-xs text-slate-500 hover:text-rose-400 transition"
                >
                  ×
                </button>
              }
            </div>
          }
        </div>

        <div class="flex flex-wrap items-center gap-2">
          @if (savingInline()) {
            <div class="flex items-center gap-1.5">
              <input
                type="text"
                [(ngModel)]="newViewName"
                (keyup.enter)="saveCurrentView()"
                placeholder="Ej. Gerencia Marcas"
                class="bi-focus w-44 rounded-xl border border-white/15 bg-[#0c111d] px-3 py-1.5 text-xs text-white placeholder-slate-500"
              />
              <button
                type="button"
                (click)="saveCurrentView()"
                class="bi-btn-primary rounded-xl px-3 py-1.5 text-xs font-semibold"
              >
                Guardar
              </button>
              <button
                type="button"
                (click)="savingInline.set(false)"
                class="rounded-xl border border-white/10 px-2.5 py-1.5 text-xs text-slate-400 hover:text-white"
              >
                Cancelar
              </button>
            </div>
          } @else {
            <button
              type="button"
              (click)="savingInline.set(true)"
              class="rounded-xl border border-white/10 bg-[#101624] px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/[0.06] transition"
            >
              + Guardar Vista
            </button>
          }

          <button
            type="button"
            (click)="customizeMode.update(v => !v)"
            [class]="
              customizeMode()
                ? 'bi-btn-primary rounded-xl px-3.5 py-1.5 text-xs font-semibold'
                : 'rounded-xl border border-white/10 bg-[#101624] px-3.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/[0.06] transition'
            "
          >
            {{ customizeMode() ? 'Listo (Editar Tablero)' : 'Personalizar Drag & Drop' }}
          </button>
        </div>
      </div>
      }

      <!-- Widget Visibility Panel (only in Customize Mode) -->
      @if (customizeMode()) {
        <div class="rounded-2xl border border-amber-500/30 bg-amber-500/[0.06] p-4">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p class="text-xs font-semibold text-amber-200">Modo Personalización Activo</p>
              <p class="text-[11px] text-amber-200/70">
                Arrastra cualquier tarjeta desde su encabezado para reordenarla, cambia el tipo de gráfica o activa/oculta widgets.
              </p>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              @for (w of widgets(); track w.id) {
                <button
                  type="button"
                  (click)="toggleWidgetVisibility(w.id)"
                  [class]="
                    w.visible
                      ? 'rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-xs font-medium text-emerald-300'
                      : 'rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1 text-xs font-medium text-slate-500 line-through'
                  "
                >
                  {{ w.title }}
                </button>
              }
            </div>
          </div>
        </div>
      }

      <bi-filter-bar />

      @if (errorMsg()) {
        <div class="flex items-center justify-between gap-3 rounded-2xl border border-rose-500/35 bg-rose-500/10 px-5 py-3.5 text-xs text-rose-200">
          <span>{{ errorMsg() }}</span>
          <button
            type="button"
            (click)="filters.triggerRefresh()"
            class="rounded-lg bg-rose-500/20 px-3 py-1 font-semibold text-rose-100 hover:bg-rose-500/30 transition"
          >
            Reintentar
          </button>
        </div>
      }

      @if (summary()?.alerts?.length) {
        <div class="flex flex-wrap items-center gap-3">
          @for (al of summary()!.alerts; track al.code) {
            <a
              routerLink="/explorer"
              [queryParams]="{ tab: al.code === 'overdue_invoices' ? 'invoices' : 'receipts' }"
              class="inline-flex items-center gap-2.5 rounded-xl border border-white/10 bg-[#101624] px-4 py-2.5 text-xs text-slate-200 hover:border-white/20 hover:bg-[#141c2e] transition"
            >
              <span
                class="h-2 w-2 rounded-full shrink-0"
                [class]="al.severity === 'danger' ? 'bg-rose-500' : 'bg-amber-400'"
              ></span>
              <span class="font-semibold text-white">{{ al.title }}</span>
              <span class="text-slate-400 hidden sm:inline">· {{ al.detail }}</span>
              <span class="bi-brand-text font-semibold ml-1">Revisar →</span>
            </a>
          }
        </div>
      }

      <!-- Executive KPI Grid (6-up single row in TV Mode for maximum screen info) -->
      <div
        class="grid grid-cols-1 sm:grid-cols-2"
        [class]="theme.tvMode() ? 'gap-3 lg:grid-cols-3 xl:grid-cols-6' : 'gap-5 xl:grid-cols-3'"
      >
        <bi-kpi-card
          label="Ventas Totales"
          [value]="fmt.currency(summary()?.kpis?.sales_total?.value)"
          [deltaPct]="summary()?.kpis?.sales_total?.delta_pct"
          [sublabel]="'Período anterior: ' + fmt.currency(summary()?.kpis?.sales_total?.prev)"
          accent="brand"
          [loading]="loading()"
        />
        <bi-kpi-card
          label="Cobranza Recibida"
          [value]="fmt.currency(summary()?.kpis?.collections_total?.value)"
          [deltaPct]="summary()?.kpis?.collections_total?.delta_pct"
          [sublabel]="(summary()?.kpis?.collections_total?.count ?? 0) + ' recibo(s) confirmados'"
          accent="emerald"
          [loading]="loading()"
        />
        <bi-kpi-card
          label="Margen Bruto"
          [value]="fmt.currency(summary()?.kpis?.gross_margin?.value)"
          [deltaPct]="summary()?.kpis?.gross_margin?.delta_pct"
          [sublabel]="'Margen sobre venta: ' + fmt.percent(summary()?.kpis?.gross_margin?.margin_pct)"
          accent="sky"
          [loading]="loading()"
        />
        <bi-kpi-card
          label="Pedidos / Ticket Promedio"
          [value]="fmt.number(summary()?.kpis?.orders_count?.value, 0)"
          [deltaPct]="summary()?.kpis?.orders_count?.delta_pct"
          [sublabel]="'Ticket promedio: ' + fmt.currency(summary()?.kpis?.avg_ticket?.value)"
          accent="brand"
          [loading]="loading()"
        />
        <bi-kpi-card
          label="Unidades Vendidas"
          [value]="fmt.number(summary()?.kpis?.units_sold?.value, 0)"
          [deltaPct]="summary()?.kpis?.units_sold?.delta_pct"
          [sublabel]="'Período anterior: ' + fmt.number(summary()?.kpis?.units_sold?.prev, 0)"
          accent="amber"
          [loading]="loading()"
        />
        <bi-kpi-card
          label="Cartera Pendiente"
          [value]="fmt.currency(summary()?.kpis?.receivable_total?.value)"
          [sublabel]="'Vencido en mora: ' + fmt.currency(summary()?.kpis?.receivable_total?.overdue)"
          accent="rose"
          [loading]="loading()"
        />
      </div>

      <!-- Draggable Customizable Widgets Grid -->
      <div
        cdkDropList
        [cdkDropListDisabled]="!customizeMode()"
        (cdkDropListDropped)="onWidgetDrop($event)"
        class="grid grid-cols-1 xl:grid-cols-12"
        [class]="theme.tvMode() ? 'gap-3.5' : 'gap-6'"
      >
        @for (w of visibleWidgets(); track w.id) {
          <div
            cdkDrag
            [cdkDragDisabled]="!customizeMode()"
            [class]="w.span === 12 ? 'xl:col-span-12' : 'xl:col-span-6'"
          >
            @if (customizeMode()) {
              <div
                cdkDragHandle
                class="mb-2 flex items-center justify-between gap-2 rounded-xl border border-dashed border-white/20 bg-[#131b2c] px-3.5 py-2 text-xs cursor-move select-none"
              >
                <span class="font-semibold text-slate-200">⋮⋮ {{ w.title }}</span>
                <div class="flex items-center gap-1.5">
                  @if (w.id !== 'pulse') {
                    <button
                      type="button"
                      (click)="setWidgetChartType(w.id, 'bar')"
                      [class]="w.chartType === 'bar' ? 'bi-btn-primary rounded-md px-2 py-0.5 text-[11px]' : 'rounded-md bg-white/[0.06] px-2 py-0.5 text-[11px] text-slate-300'"
                    >
                      Barras
                    </button>
                    <button
                      type="button"
                      (click)="setWidgetChartType(w.id, 'line')"
                      [class]="w.chartType === 'line' ? 'bi-btn-primary rounded-md px-2 py-0.5 text-[11px]' : 'rounded-md bg-white/[0.06] px-2 py-0.5 text-[11px] text-slate-300'"
                    >
                      Línea
                    </button>
                    @if (w.id !== 'trend') {
                      <button
                        type="button"
                        (click)="setWidgetChartType(w.id, 'pie')"
                        [class]="w.chartType === 'pie' ? 'bi-btn-primary rounded-md px-2 py-0.5 text-[11px]' : 'rounded-md bg-white/[0.06] px-2 py-0.5 text-[11px] text-slate-300'"
                      >
                        Dona
                      </button>
                    }
                  }
                  <button
                    type="button"
                    (click)="toggleWidgetSpan(w.id)"
                    class="rounded-md bg-white/[0.06] px-2 py-0.5 text-[11px] text-slate-300 hover:bg-white/15"
                  >
                    {{ w.span === 12 ? '50%' : '100%' }}
                  </button>
                </div>
              </div>
            }

            @switch (w.id) {
              @case ('trend') {
                <bi-chart-card
                  title="Tendencia de Ventas"
                  [subtitle]="periodSubtitle()"
                  [option]="buildTrendOption(w.chartType)"
                  [loading]="loading()"
                  [empty]="!summary()?.trend?.length"
                  [height]="theme.tvMode() ? '250px' : '320px'"
                />
              }
              @case ('brands') {
                <bi-chart-card
                  title="Ventas por Marca"
                  subtitle="Clic en una barra para filtrar el tablero por marca"
                  [option]="buildBreakdownOption(brands(), w.chartType, branding.branding().primary_color)"
                  [loading]="loading()"
                  [empty]="!brands().length"
                  [height]="theme.tvMode() ? '250px' : '320px'"
                  (itemClick)="onBrandDrilldown($event)"
                />
              }
              @case ('vendors') {
                <bi-chart-card
                  title="Ranking de Vendedores"
                  subtitle="Clic en un vendedor para filtrar el tablero"
                  [option]="buildBreakdownOption(vendors(), w.chartType, branding.branding().secondary_color)"
                  [loading]="loading()"
                  [empty]="!vendors().length"
                  [height]="theme.tvMode() ? '250px' : '320px'"
                  (itemClick)="onVendorDrilldown($event)"
                />
              }
              @case ('routes') {
                <bi-chart-card
                  title="Ventas por Ruta"
                  subtitle="Clic en una ruta para filtrar el tablero"
                  [option]="buildBreakdownOption(routes(), w.chartType, '#10b981')"
                  [loading]="loading()"
                  [empty]="!routes().length"
                  [height]="theme.tvMode() ? '250px' : '320px'"
                  (itemClick)="onRouteDrilldown($event)"
                />
              }
              @case ('pulse') {
                <bi-card title="Pulso Operativo en Vivo" subtitle="Últimos pedidos y abonos registrados" [loading]="loading()">
                  <a card-actions routerLink="/pulse" class="text-xs font-semibold bi-brand-text hover:underline">
                    Ver todo →
                  </a>
                  <div class="divide-y divide-white/[0.06] max-h-[320px] overflow-y-auto pr-1">
                    @for (ev of pulse(); track ev.type + '-' + ev.id) {
                      <div class="flex items-center justify-between gap-3 py-3">
                        <div class="min-w-0">
                          <div class="flex items-center gap-2">
                            <bi-badge [tone]="ev.type === 'receipt' ? 'success' : 'info'">
                              {{ ev.type === 'receipt' ? 'Abono' : 'Pedido' }}
                            </bi-badge>
                            <span class="truncate text-xs font-semibold text-white">{{ ev.ref }}</span>
                          </div>
                          <p class="mt-1 truncate text-xs text-slate-400">
                            {{ ev.partner }} · {{ ev.actor }}
                          </p>
                        </div>
                        <div class="text-right shrink-0">
                          <div class="text-xs font-bold text-white tabular-nums">{{ fmt.currency(ev.amount) }}</div>
                          <div class="text-[11px] text-slate-500">{{ ev.meta }}</div>
                        </div>
                      </div>
                    } @empty {
                      <p class="py-10 text-center text-xs text-slate-500">Sin movimientos recientes.</p>
                    }
                  </div>
                </bi-card>
              }
            }
          </div>
        }
      </div>
    </div>
  `,
})
export class DashboardComponent implements OnInit {
  private readonly api = inject(BiApiService);
  readonly branding = inject(BrandingService);
  readonly filters = inject(FilterStoreService);
  readonly theme = inject(ThemeService);
  readonly fmt = inject(FormatService);

  readonly loading = signal(true);
  readonly errorMsg = signal<string | null>(null);
  readonly summary = signal<DashboardSummaryResponse | null>(null);
  readonly brands = signal<BreakdownRow[]>([]);
  readonly vendors = signal<BreakdownRow[]>([]);
  readonly routes = signal<BreakdownRow[]>([]);
  readonly pulse = signal<PulseEvent[]>([]);

  readonly customizeMode = signal(false);
  readonly savingInline = signal(false);
  newViewName = '';
  readonly savedViews = signal<BiSavedView[]>([]);
  readonly activeViewId = signal<number | null>(null);
  readonly widgets = signal<BiWidgetConfig[]>(this.loadLocalWidgets());
  readonly visibleWidgets = computed(() => this.widgets().filter((w) => w.visible));

  readonly periodSubtitle = computed(() => {
    const p = this.summary()?.period;
    return p ? `Del ${p.date_from} al ${p.date_to} (vs ${p.prev_from} → ${p.prev_to})` : '';
  });

  constructor() {
    effect(() => {
      this.filters.state();
      const manual = this.filters.refreshTick();
      this.loadAll(manual > 0, false);
    });
    effect(() => {
      const silent = this.filters.silentRefreshTick();
      if (silent > 0) {
        this.loadAll(true, true);
      }
    });
  }

  ngOnInit(): void {
    this.api.getViews().subscribe({
      next: (res) => this.savedViews.set(res.views || []),
      error: () => {},
    });
  }

  onWidgetDrop(event: CdkDragDrop<BiWidgetConfig[]>): void {
    const visible = [...this.visibleWidgets()];
    const moved = visible[event.previousIndex];
    const target = visible[event.currentIndex];
    if (!moved || !target) return;

    const all = [...this.widgets()];
    const fromIdx = all.findIndex((w) => w.id === moved.id);
    const toIdx = all.findIndex((w) => w.id === target.id);
    moveItemInArray(all, fromIdx, toIdx);
    this.widgets.set(all);
    this.persistLocalWidgets(all);
  }

  toggleWidgetVisibility(id: WidgetId): void {
    const next = this.widgets().map((w) => (w.id === id ? { ...w, visible: !w.visible } : w));
    this.widgets.set(next);
    this.persistLocalWidgets(next);
  }

  setWidgetChartType(id: WidgetId, chartType: WidgetChartMode): void {
    const next = this.widgets().map((w) => (w.id === id ? { ...w, chartType } : w));
    this.widgets.set(next);
    this.persistLocalWidgets(next);
  }

  toggleWidgetSpan(id: WidgetId): void {
    const next = this.widgets().map((w) =>
      w.id === id ? { ...w, span: (w.span === 12 ? 6 : 12) as 6 | 12 } : w
    );
    this.widgets.set(next);
    this.persistLocalWidgets(next);
  }

  applyView(v: BiSavedView): void {
    this.activeViewId.set(v.id);
    if (v.config?.widgets?.length) {
      this.widgets.set(v.config.widgets);
      this.persistLocalWidgets(v.config.widgets);
    }
    if (v.config?.preset) {
      this.filters.setPreset(v.config.preset);
    }
  }

  resetDefaultLayout(): void {
    this.activeViewId.set(null);
    const copy = DEFAULT_WIDGETS.map((w) => ({ ...w }));
    this.widgets.set(copy);
    this.persistLocalWidgets(copy);
  }

  saveCurrentView(): void {
    const name = this.newViewName.trim();
    if (!name) return;
    this.api
      .saveView({
        name,
        config: {
          widgets: this.widgets(),
          preset: this.filters.state().preset,
        },
      })
      .subscribe({
        next: ({ view }) => {
          this.savedViews.update((list) => [view, ...list.filter((x) => x.id !== view.id)]);
          this.activeViewId.set(view.id);
          this.newViewName = '';
          this.savingInline.set(false);
        },
        error: () => {
          this.savingInline.set(false);
        },
      });
  }

  deleteView(id: number): void {
    this.api.deleteView(id).subscribe({
      next: () => {
        this.savedViews.update((list) => list.filter((v) => v.id !== id));
        if (this.activeViewId() === id) this.activeViewId.set(null);
      },
      error: () => {},
    });
  }

  buildTrendOption(mode: WidgetChartMode): echarts.EChartsCoreOption | null {
    const rows = this.summary()?.trend ?? [];
    if (!rows.length) return null;
    const dark = this.theme.isDark();
    const primary = this.branding.branding().primary_color || '#DC2626';
    const isBar = mode === 'bar';
    return {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        backgroundColor: dark ? '#090d16' : '#ffffff',
        borderColor: dark ? 'rgba(255,255,255,0.12)' : '#e2e8f0',
        textStyle: { color: dark ? '#f8fafc' : '#0f172a', fontSize: 12 },
        valueFormatter: (val: unknown) => this.fmt.currency(Number(val ?? 0)),
      },
      grid: { top: 20, left: 16, right: 16, bottom: 24, containLabel: true },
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
              barMaxWidth: 26,
              itemStyle: { borderRadius: [6, 6, 0, 0], color: primary },
              data: rows.map((r) => r.sales),
            }
          : {
              name: 'Ventas',
              type: 'line',
              smooth: true,
              showSymbol: rows.length <= 20,
              symbolSize: 6,
              lineStyle: { width: 3, color: primary },
              itemStyle: { color: primary },
              areaStyle: {
                color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                  { offset: 0, color: `${primary}48` },
                  { offset: 1, color: `${primary}04` },
                ]),
              },
              data: rows.map((r) => r.sales),
            },
      ],
    };
  }

  buildBreakdownOption(
    data: BreakdownRow[],
    mode: WidgetChartMode,
    color: string
  ): echarts.EChartsCoreOption | null {
    const rows = data.slice(0, 8);
    if (!rows.length) return null;
    const dark = this.theme.isDark();
    const safeColor = color && color.toLowerCase() !== '#000000' ? color : '#F59E0B';

    if (mode === 'pie') {
      return {
        backgroundColor: 'transparent',
        color: [safeColor, '#f59e0b', '#10b981', '#0ea5e9', '#8b5cf6', '#f43f5e', '#f97316', '#64748b'],
        tooltip: {
          trigger: 'item',
          backgroundColor: dark ? '#090d16' : '#ffffff',
          borderColor: dark ? 'rgba(255,255,255,0.12)' : '#e2e8f0',
          textStyle: { color: dark ? '#f8fafc' : '#0f172a', fontSize: 12 },
          formatter: (p: unknown) => {
            const item = p as { name: string; value: number; percent: number };
            return `${item.name}<br/><strong>${this.fmt.currency(item.value)}</strong> (${item.percent}%)`;
          },
        },
        legend: {
          orient: 'vertical',
          right: 8,
          top: 'middle',
          textStyle: { color: dark ? '#cbd5e1' : '#334155', fontSize: 11 },
        },
        series: [
          {
            type: 'pie',
            radius: ['45%', '74%'],
            center: ['35%', '50%'],
            label: { show: false },
            data: rows.map((r) => ({ name: r.name, value: r.sales })),
          },
        ],
      };
    }

    if (mode === 'line') {
      return {
        backgroundColor: 'transparent',
        tooltip: {
          trigger: 'axis',
          backgroundColor: dark ? '#090d16' : '#ffffff',
          borderColor: dark ? 'rgba(255,255,255,0.12)' : '#e2e8f0',
          textStyle: { color: dark ? '#f8fafc' : '#0f172a', fontSize: 12 },
          valueFormatter: (val: unknown) => this.fmt.currency(Number(val ?? 0)),
        },
        grid: { top: 16, left: 12, right: 16, bottom: 24, containLabel: true },
        xAxis: {
          type: 'category',
          data: rows.map((r) => r.name),
          axisLine: { lineStyle: { color: dark ? '#273244' : '#cbd5e1' } },
          axisLabel: { color: dark ? '#94a3b8' : '#475569', fontSize: 10, rotate: 18 },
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
          {
            name: 'Ventas',
            type: 'line',
            smooth: true,
            lineStyle: { width: 3, color: safeColor },
            itemStyle: { color: safeColor },
            data: rows.map((r) => r.sales),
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
        borderColor: dark ? 'rgba(255,255,255,0.12)' : '#e2e8f0',
        textStyle: { color: dark ? '#f8fafc' : '#0f172a', fontSize: 12 },
        valueFormatter: (val: unknown) => this.fmt.currency(Number(val ?? 0)),
      },
      grid: { top: 10, left: 8, right: 20, bottom: 10, containLabel: true },
      xAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: dark ? 'rgba(255,255,255,0.06)' : '#e2e8f0' } },
        axisLabel: {
          color: dark ? '#94a3b8' : '#475569',
          fontSize: 11,
          formatter: (v: number) => this.fmt.compactCurrency(v),
        },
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
        {
          name: 'Ventas',
          type: 'bar',
          barMaxWidth: 20,
          itemStyle: { borderRadius: [0, 6, 6, 0], color: safeColor },
          data: rows.map((r) => r.sales),
        },
      ],
    };
  }

  onBrandDrilldown(ev: ChartClickEvent): void {
    const row = this.brands()[ev.dataIndex];
    if (row && typeof row.id === 'number') {
      const current = this.filters.state().brand_ids;
      this.filters.patch({ brand_ids: current[0] === row.id ? [] : [row.id] });
    }
  }

  onVendorDrilldown(ev: ChartClickEvent): void {
    const row = this.vendors()[ev.dataIndex];
    if (row && typeof row.id === 'number') {
      const current = this.filters.state().vendor_ids;
      this.filters.patch({ vendor_ids: current[0] === row.id ? [] : [row.id] });
    }
  }

  onRouteDrilldown(ev: ChartClickEvent): void {
    const row = this.routes()[ev.dataIndex];
    if (row && typeof row.id === 'number') {
      const current = this.filters.state().route_ids;
      this.filters.patch({ route_ids: current[0] === row.id ? [] : [row.id] });
    }
  }

  private loadAll(nocache: boolean, silent: boolean): void {
    if (!silent) {
      this.loading.set(true);
    }
    this.errorMsg.set(null);
    forkJoin({
      summary: this.api.getDashboardSummary(nocache),
      brands: this.api.getBreakdown('brand', 10, nocache),
      vendors: this.api.getBreakdown('vendor', 10, nocache),
      routes: this.api.getBreakdown('route', 10, nocache),
      pulse: this.api.getLivePulse(8),
    }).subscribe({
      next: ({ summary, brands, vendors, routes, pulse }) => {
        this.summary.set(summary);
        this.brands.set(brands.rows);
        this.vendors.set(vendors.rows);
        this.routes.set(routes.rows);
        this.pulse.set(pulse.events);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        if (!silent) {
          this.errorMsg.set(
            err?.error?.error || 'Error al cargar métricas desde Odoo. Verifica que el módulo sginic_bi_api esté actualizado.'
          );
        }
      },
    });
  }

  private loadLocalWidgets(): BiWidgetConfig[] {
    try {
      const raw = localStorage.getItem(LOCAL_LAYOUT_KEY);
      if (!raw) return DEFAULT_WIDGETS.map((w) => ({ ...w }));
      const parsed = JSON.parse(raw) as BiWidgetConfig[];
      return Array.isArray(parsed) && parsed.length ? parsed : DEFAULT_WIDGETS.map((w) => ({ ...w }));
    } catch {
      return DEFAULT_WIDGETS.map((w) => ({ ...w }));
    }
  }

  private persistLocalWidgets(widgets: BiWidgetConfig[]): void {
    localStorage.setItem(LOCAL_LAYOUT_KEY, JSON.stringify(widgets));
  }
}
