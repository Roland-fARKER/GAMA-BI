import { CdkDragDrop, DragDropModule, moveItemInArray } from '@angular/cdk/drag-drop';
import { ChangeDetectionStrategy, Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  BiSavedView,
  BreakdownDimension,
  DashboardSummaryResponse,
  StudioChartViz,
  StudioKpiKey,
  StudioMetric,
  StudioWidget,
  StudioWidgetKind,
} from '../../core/models/bi.models';
import { BiApiService } from '../../core/services/bi-api.service';
import { FilterStoreService } from '../../core/services/filter-store.service';
import {
  BiBadgeComponent,
  BiEmptyStateComponent,
  BiFilterBarComponent,
  BiSelectComponent,
  BiSelectOption,
  BiStudioWidgetComponent,
} from '../../shared/ui';

function makeUid(): string {
  return 'w_' + Math.random().toString(36).slice(2, 9);
}

const TEMPLATE_COMMERCIAL: StudioWidget[] = [
  { uid: makeUid(), kind: 'kpi', title: 'Ventas Totales', span: 4, kpiKey: 'sales_total' },
  { uid: makeUid(), kind: 'kpi', title: 'Cobranza Recibida', span: 4, kpiKey: 'collections_total' },
  { uid: makeUid(), kind: 'kpi', title: 'Margen Bruto', span: 4, kpiKey: 'gross_margin' },
  { uid: makeUid(), kind: 'trend', title: 'Evolución de Ventas', span: 6, viz: 'line' },
  { uid: makeUid(), kind: 'chart', title: 'Top Marcas', span: 6, dimension: 'brand', metric: 'sales', viz: 'bar_h', limit: 8 },
  { uid: makeUid(), kind: 'chart', title: 'Contado vs Crédito', span: 4, dimension: 'payment_condition', metric: 'sales', viz: 'pie', limit: 5 },
  { uid: makeUid(), kind: 'table', title: 'Ranking Clientes', span: 8, dimension: 'client', metric: 'sales', limit: 25 },
];

const TEMPLATE_PROFITABILITY: StudioWidget[] = [
  { uid: makeUid(), kind: 'kpi', title: 'Margen Bruto', span: 4, kpiKey: 'gross_margin' },
  { uid: makeUid(), kind: 'kpi', title: 'Ticket Promedio', span: 4, kpiKey: 'avg_ticket' },
  { uid: makeUid(), kind: 'kpi', title: 'Cartera Pendiente', span: 4, kpiKey: 'receivable_total' },
  { uid: makeUid(), kind: 'chart', title: 'Margen por Marca', span: 6, dimension: 'brand', metric: 'margin', viz: 'bar_v', limit: 10, color: '#10b981' },
  { uid: makeUid(), kind: 'chart', title: 'Unidades por Ruta', span: 6, dimension: 'route', metric: 'units', viz: 'treemap', limit: 12, color: '#0ea5e9' },
  { uid: makeUid(), kind: 'table', title: 'Top Productos / SKU', span: 12, dimension: 'product', metric: 'sales', limit: 30 },
];

@Component({
  selector: 'bi-studio-page',
  standalone: true,
  imports: [
    FormsModule,
    DragDropModule,
    BiFilterBarComponent,
    BiStudioWidgetComponent,
    BiSelectComponent,
    BiBadgeComponent,
    BiEmptyStateComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-7">
      <!-- Studio Header + Dashboard Switcher (hidden in TV Mode) -->
      <div class="tv-hide rounded-2xl border border-white/[0.08] bg-[#101624] p-5 space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div class="flex items-center gap-2.5">
              <h1 class="text-lg font-bold tracking-tight text-white">Mis Dashboards (BI Studio)</h1>
              @if (dirty()) {
                <bi-badge tone="warning">Cambios sin guardar</bi-badge>
              }
            </div>
            <p class="mt-0.5 text-xs text-slate-400">
              Diseña tus propios tableros ilimitados: agrega KPIs, gráficas y tablas con cualquier dimensión/métrica, arrastra para ordenar y guárdalos en Odoo.
            </p>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <button
              type="button"
              (click)="openNewDashboardPanel()"
              class="rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10 transition"
            >
              + Nuevo Dashboard
            </button>

            <button
              type="button"
              (click)="openAddWidget()"
              class="bi-btn-primary rounded-xl px-3.5 py-2 text-xs font-semibold"
            >
              + Agregar Widget
            </button>

            <button
              type="button"
              (click)="editMode.update(v => !v)"
              [class]="
                editMode()
                  ? 'rounded-xl border border-amber-500/50 bg-amber-500/15 px-3.5 py-2 text-xs font-semibold text-amber-300'
                  : 'rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-slate-300 hover:bg-white/10 transition'
              "
            >
              {{ editMode() ? 'Terminar Diseño' : 'Editar / Arrastrar' }}
            </button>

            <button
              type="button"
              (click)="saveActiveDashboard()"
              [disabled]="saving()"
              class="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-50 transition"
            >
              {{ saving() ? 'Guardando...' : 'Guardar en Odoo' }}
            </button>
          </div>
        </div>

        <!-- Dashboard Tabs -->
        <div class="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-4">
          <div class="flex flex-wrap items-center gap-2">
            @for (d of studioDashboards(); track d.id) {
              <div class="inline-flex items-center rounded-xl border border-white/10 bg-[#090d16] overflow-hidden">
                <button
                  type="button"
                  (click)="selectDashboard(d)"
                  [class]="
                    activeId() === d.id
                      ? 'bi-btn-primary px-3.5 py-1.5 text-xs font-semibold'
                      : 'px-3.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/[0.06] transition'
                  "
                >
                  {{ d.name }}
                  @if (d.is_shared) {
                    <span class="ml-1 opacity-75 text-[10px]">· Equipo</span>
                  }
                </button>
                @if (d.is_owner) {
                  <button
                    type="button"
                    (click)="deleteDashboard(d)"
                    title="Eliminar dashboard"
                    class="px-2 py-1.5 text-xs text-slate-500 hover:text-rose-400 transition"
                  >
                    ×
                  </button>
                }
              </div>
            }
          </div>

          <div class="flex items-center gap-3">
            <input
              type="text"
              [ngModel]="activeName()"
              (ngModelChange)="activeName.set($event); dirty.set(true)"
              placeholder="Nombre del dashboard..."
              class="bi-focus w-48 rounded-xl border border-white/10 bg-[#090d16] px-3 py-1.5 text-xs font-medium text-white"
            />
            <label class="inline-flex items-center gap-1.5 text-xs text-slate-400 cursor-pointer select-none">
              <input
                type="checkbox"
                [ngModel]="activeShared()"
                (ngModelChange)="activeShared.set($event); dirty.set(true)"
                class="h-3.5 w-3.5 rounded accent-red-600"
              />
              Compartir
            </label>
          </div>
        </div>

        <!-- New Dashboard Template Strip -->
        @if (creatingDashboard()) {
          <div class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/15 bg-[#090d16] p-4">
            <div class="flex flex-wrap items-center gap-2.5">
              <span class="text-xs font-semibold text-white">Crear desde plantilla:</span>
              <input
                type="text"
                [(ngModel)]="newDashName"
                placeholder="Ej. Tablero Gerencia Ruta Norte"
                class="bi-focus w-56 rounded-xl border border-white/10 bg-[#101624] px-3 py-1.5 text-xs text-white"
              />
              <button type="button" (click)="createDashboard('blank')" class="rounded-xl border border-white/10 bg-white/[0.05] px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10">
                En blanco
              </button>
              <button type="button" (click)="createDashboard('commercial')" class="rounded-xl border border-white/10 bg-white/[0.05] px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10">
                Comercial & Marcas
              </button>
              <button type="button" (click)="createDashboard('profit')" class="rounded-xl border border-white/10 bg-white/[0.05] px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10">
                Rentabilidad & SKUs
              </button>
            </div>
            <button type="button" (click)="creatingDashboard.set(false)" class="text-xs text-slate-400 hover:text-white">
              Cerrar
            </button>
          </div>
        }
      </div>

      @if (toast()) {
        <div class="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-2.5 text-xs font-medium text-emerald-300">
          {{ toast() }}
        </div>
      }

      <!-- Inline Widget Builder / Editor Panel -->
      @if (editorOpen()) {
        <div class="rounded-2xl border border-white/15 bg-[#101624] p-6 space-y-5 shadow-xl shadow-black/30">
          <div class="flex items-center justify-between">
            <h2 class="text-sm font-bold text-white">
              {{ editingUid() ? 'Editar Widget' : 'Nuevo Widget Personalizado' }}
            </h2>
            <button type="button" (click)="editorOpen.set(false)" class="text-xs text-slate-400 hover:text-white">
              Cancelar ×
            </button>
          </div>

          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label class="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">Título</label>
              <input
                type="text"
                [(ngModel)]="draft.title"
                placeholder="Ej. Margen por Ruta"
                class="bi-focus w-full rounded-xl border border-white/10 bg-[#090d16] px-3 py-2 text-xs text-white"
              />
            </div>

            <bi-select
              label="Tipo de Widget"
              [options]="kindOptions"
              [value]="draft.kind"
              [searchable]="false"
              [clearable]="false"
              (valueChange)="draft.kind = $any($event)"
              minWidth="100%"
            />

            <bi-select
              label="Ancho en Grilla"
              [options]="spanOptions"
              [value]="draft.span"
              [searchable]="false"
              [clearable]="false"
              (valueChange)="draft.span = $any(+$event)"
              minWidth="100%"
            />

            @if (draft.kind === 'kpi') {
              <bi-select
                label="Indicador KPI"
                [options]="kpiOptions"
                [value]="draft.kpiKey || 'sales_total'"
                [searchable]="false"
                [clearable]="false"
                (valueChange)="draft.kpiKey = $any($event)"
                minWidth="100%"
              />
            } @else if (draft.kind === 'trend') {
              <bi-select
                label="Estilo"
                [options]="trendVizOptions"
                [value]="draft.viz || 'line'"
                [searchable]="false"
                [clearable]="false"
                (valueChange)="draft.viz = $any($event)"
                minWidth="100%"
              />
            } @else {
              <bi-select
                label="Dimensión"
                [options]="dimensionOptions"
                [value]="draft.dimension || 'brand'"
                [clearable]="false"
                (valueChange)="draft.dimension = $any($event)"
                minWidth="100%"
              />

              <bi-select
                label="Métrica"
                [options]="metricOptions"
                [value]="draft.metric || 'sales'"
                [searchable]="false"
                [clearable]="false"
                (valueChange)="draft.metric = $any($event)"
                minWidth="100%"
              />

              @if (draft.kind === 'chart') {
                <bi-select
                  label="Visualización"
                  [options]="vizOptions"
                  [value]="draft.viz || 'bar_h'"
                  [searchable]="false"
                  [clearable]="false"
                  (valueChange)="draft.viz = $any($event)"
                  minWidth="100%"
                />
              }

              <bi-select
                label="Cantidad (Top N)"
                [options]="limitOptions"
                [value]="draft.limit || 10"
                [searchable]="false"
                [clearable]="false"
                (valueChange)="draft.limit = +$event"
                minWidth="100%"
              />
            }
          </div>

          @if (draft.kind === 'chart' || draft.kind === 'trend') {
            <div class="flex flex-wrap items-center gap-2.5">
              <span class="text-xs font-medium text-slate-400">Color de serie:</span>
              @for (c of colorSwatches; track c.hex) {
                <button
                  type="button"
                  (click)="draft.color = c.hex"
                  [title]="c.label"
                  class="flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs transition"
                  [class]="draft.color === c.hex ? 'border-white/40 bg-white/10 text-white font-semibold' : 'border-white/10 text-slate-400'"
                >
                  <span
                    class="h-3 w-3 rounded-full"
                    [style.background-color]="c.hex || 'var(--bi-primary)'"
                  ></span>
                  {{ c.label }}
                </button>
              }
            </div>
          }

          <div class="flex justify-end gap-2.5 border-t border-white/[0.06] pt-4">
            <button
              type="button"
              (click)="editorOpen.set(false)"
              class="rounded-xl border border-white/10 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-white/[0.06]"
            >
              Cancelar
            </button>
            <button
              type="button"
              (click)="commitWidget()"
              class="bi-btn-primary rounded-xl px-5 py-2 text-xs font-semibold"
            >
              {{ editingUid() ? 'Aplicar Cambios' : 'Agregar al Tablero' }}
            </button>
          </div>
        </div>
      }

      <!-- Global Filters apply live to EVERY custom widget -->
      <bi-filter-bar />

      <!-- 12-Column Drag & Drop Canvas -->
      @if (!widgets().length) {
        <div class="rounded-2xl border border-dashed border-white/15 bg-[#101624] p-10 text-center">
          <bi-empty-state
            title="Este dashboard está vacío"
            message="Haz clic en '+ Agregar Widget' para añadir KPIs, gráficas de barras, donas, treemaps o tablas personalizadas."
          />
          <button
            type="button"
            (click)="openAddWidget()"
            class="bi-btn-primary mt-2 rounded-xl px-4 py-2 text-xs font-semibold"
          >
            + Agregar mi primer Widget
          </button>
        </div>
      } @else {
        <div
          cdkDropList
          [cdkDropListDisabled]="!editMode()"
          (cdkDropListDropped)="onDrop($event)"
          class="grid grid-cols-1 gap-6 xl:grid-cols-12"
        >
          @for (w of widgets(); track w.uid) {
            <div cdkDrag [cdkDragDisabled]="!editMode()" [class]="spanClass(w.span)">
              @if (editMode()) {
                <div
                  cdkDragHandle
                  class="mb-2 flex items-center justify-between gap-2 rounded-xl border border-dashed border-white/20 bg-[#131b2c] px-3.5 py-2 text-xs cursor-move select-none"
                >
                  <span class="truncate font-semibold text-slate-200">⋮⋮ {{ w.title }}</span>
                  <div class="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      (click)="cycleSpan(w.uid)"
                      title="Cambiar ancho"
                      class="rounded-md bg-white/[0.06] px-2 py-0.5 text-[11px] text-slate-300 hover:bg-white/15"
                    >
                      {{ spanLabel(w.span) }}
                    </button>
                    <button
                      type="button"
                      (click)="editWidget(w)"
                      class="rounded-md bg-white/[0.06] px-2 py-0.5 text-[11px] text-slate-200 hover:bg-white/15"
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      (click)="duplicateWidget(w)"
                      class="rounded-md bg-white/[0.06] px-2 py-0.5 text-[11px] text-slate-300 hover:bg-white/15"
                    >
                      Duplicar
                    </button>
                    <button
                      type="button"
                      (click)="removeWidget(w.uid)"
                      class="rounded-md bg-rose-500/15 px-2 py-0.5 text-[11px] text-rose-300 hover:bg-rose-500/30"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              }

              <bi-studio-widget
                [widget]="w"
                [summary]="summary()"
                [summaryLoading]="summaryLoading()"
              />
            </div>
          }
        </div>
      }
    </div>
  `,
})
export class StudioPageComponent implements OnInit {
  private readonly api = inject(BiApiService);
  private readonly filters = inject(FilterStoreService);

  readonly allViews = signal<BiSavedView[]>([]);
  readonly studioDashboards = computed(() =>
    this.allViews().filter((v) => v.config?.kind === 'studio')
  );

  readonly activeId = signal<number | null>(null);
  readonly activeName = signal<string>('Mi Tablero Comercial');
  readonly activeShared = signal<boolean>(false);
  readonly widgets = signal<StudioWidget[]>(TEMPLATE_COMMERCIAL.map((w) => ({ ...w, uid: makeUid() })));

  readonly editMode = signal<boolean>(false);
  readonly editorOpen = signal<boolean>(false);
  readonly editingUid = signal<string | null>(null);
  readonly creatingDashboard = signal<boolean>(false);
  readonly dirty = signal<boolean>(false);
  readonly saving = signal<boolean>(false);
  readonly toast = signal<string | null>(null);

  readonly summary = signal<DashboardSummaryResponse | null>(null);
  readonly summaryLoading = signal<boolean>(true);

  newDashName = '';
  draft: StudioWidget = this.emptyDraft();

  readonly kindOptions: BiSelectOption[] = [
    { value: 'chart', label: 'Gráfica Interactiva' },
    { value: 'kpi', label: 'Tarjeta KPI' },
    { value: 'table', label: 'Tabla Ranking (Paginada)' },
    { value: 'trend', label: 'Tendencia Temporal' },
  ];

  readonly spanOptions: BiSelectOption[] = [
    { value: 3, label: '25% (3 cols)' },
    { value: 4, label: '33% (4 cols)' },
    { value: 6, label: '50% (6 cols)' },
    { value: 8, label: '66% (8 cols)' },
    { value: 12, label: '100% (12 cols)' },
  ];

  readonly kpiOptions: BiSelectOption[] = [
    { value: 'sales_total', label: 'Ventas Totales' },
    { value: 'collections_total', label: 'Cobranza Recibida' },
    { value: 'gross_margin', label: 'Margen Bruto' },
    { value: 'orders_count', label: 'Cantidad de Pedidos' },
    { value: 'avg_ticket', label: 'Ticket Promedio' },
    { value: 'units_sold', label: 'Unidades Vendidas' },
    { value: 'receivable_total', label: 'Cartera Pendiente' },
  ];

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
    { value: 'orders', label: 'Pedidos' },
    { value: 'margin', label: 'Margen Bruto' },
    { value: 'margin_pct', label: '% Margen' },
  ];

  readonly vizOptions: BiSelectOption[] = [
    { value: 'bar_h', label: 'Barras Horizontales' },
    { value: 'bar_v', label: 'Barras Verticales' },
    { value: 'line', label: 'Línea' },
    { value: 'pie', label: 'Dona' },
    { value: 'treemap', label: 'Mapa de Bloques (Treemap)' },
  ];

  readonly trendVizOptions: BiSelectOption[] = [
    { value: 'line', label: 'Línea / Área' },
    { value: 'bar_v', label: 'Barras Verticales' },
  ];

  readonly limitOptions: BiSelectOption[] = [
    { value: 5, label: 'Top 5' },
    { value: 8, label: 'Top 8' },
    { value: 12, label: 'Top 12' },
    { value: 20, label: 'Top 20' },
    { value: 50, label: 'Top 50' },
  ];

  readonly colorSwatches = [
    { hex: '', label: 'Marca' },
    { hex: '#f59e0b', label: 'Ámbar' },
    { hex: '#10b981', label: 'Esmeralda' },
    { hex: '#0ea5e9', label: 'Azul' },
    { hex: '#8b5cf6', label: 'Violeta' },
    { hex: '#f43f5e', label: 'Rosa' },
  ];

  constructor() {
    effect(() => {
      this.filters.state();
      const manual = this.filters.refreshTick();
      this.loadSummary(manual > 0, false);
    });
    effect(() => {
      const silent = this.filters.silentRefreshTick();
      if (silent > 0) this.loadSummary(true, true);
    });
  }

  ngOnInit(): void {
    this.api.getViews().subscribe({
      next: (res) => {
        const list = res.views || [];
        this.allViews.set(list);
        const firstStudio = list.find((v) => v.config?.kind === 'studio');
        if (firstStudio) {
          this.selectDashboard(firstStudio);
        }
      },
      error: () => {},
    });
  }

  selectDashboard(d: BiSavedView): void {
    this.activeId.set(d.id);
    this.activeName.set(d.name);
    this.activeShared.set(d.is_shared);
    this.widgets.set((d.config?.studioWidgets ?? []).map((w) => ({ ...w })));
    this.dirty.set(false);
    this.editorOpen.set(false);
  }

  openNewDashboardPanel(): void {
    this.newDashName = '';
    this.creatingDashboard.set(true);
  }

  createDashboard(template: 'blank' | 'commercial' | 'profit'): void {
    const name = this.newDashName.trim() || 'Nuevo Dashboard';
    const base =
      template === 'blank'
        ? []
        : template === 'profit'
          ? TEMPLATE_PROFITABILITY
          : TEMPLATE_COMMERCIAL;

    this.activeId.set(null);
    this.activeName.set(name);
    this.activeShared.set(false);
    this.widgets.set(base.map((w) => ({ ...w, uid: makeUid() })));
    this.creatingDashboard.set(false);
    this.editMode.set(true);
    this.dirty.set(true);
  }

  saveActiveDashboard(): void {
    const name = this.activeName().trim();
    if (!name) return;
    this.saving.set(true);
    this.api
      .saveView({
        id: this.activeId() ?? undefined,
        name,
        is_shared: this.activeShared(),
        config: {
          kind: 'studio',
          studioWidgets: this.widgets(),
          preset: this.filters.state().preset,
        },
      })
      .subscribe({
        next: ({ view }) => {
          this.allViews.update((list) => [view, ...list.filter((x) => x.id !== view.id)]);
          this.activeId.set(view.id);
          this.dirty.set(false);
          this.saving.set(false);
          this.showToast(`Dashboard "${view.name}" guardado en Odoo`);
        },
        error: () => {
          this.saving.set(false);
          this.showToast('No se pudo guardar en Odoo. Verifica tu conexión.');
        },
      });
  }

  deleteDashboard(d: BiSavedView): void {
    this.api.deleteView(d.id).subscribe({
      next: () => {
        this.allViews.update((list) => list.filter((x) => x.id !== d.id));
        if (this.activeId() === d.id) {
          const next = this.studioDashboards()[0];
          if (next) {
            this.selectDashboard(next);
          } else {
            this.activeId.set(null);
            this.activeName.set('Mi Tablero Comercial');
            this.widgets.set(TEMPLATE_COMMERCIAL.map((w) => ({ ...w, uid: makeUid() })));
          }
        }
        this.showToast(`Dashboard "${d.name}" eliminado`);
      },
      error: () => {},
    });
  }

  openAddWidget(): void {
    this.editingUid.set(null);
    this.draft = this.emptyDraft();
    this.editorOpen.set(true);
  }

  editWidget(w: StudioWidget): void {
    this.editingUid.set(w.uid);
    this.draft = { ...w };
    this.editorOpen.set(true);
  }

  commitWidget(): void {
    const title = this.draft.title.trim() || this.autoTitle(this.draft);
    const finalized: StudioWidget = { ...this.draft, title };
    const uid = this.editingUid();
    if (uid) {
      this.widgets.update((list) => list.map((w) => (w.uid === uid ? finalized : w)));
    } else {
      this.widgets.update((list) => [...list, { ...finalized, uid: makeUid() }]);
    }
    this.editorOpen.set(false);
    this.dirty.set(true);
  }

  duplicateWidget(w: StudioWidget): void {
    this.widgets.update((list) => [...list, { ...w, uid: makeUid(), title: `${w.title} (copia)` }]);
    this.dirty.set(true);
  }

  removeWidget(uid: string): void {
    this.widgets.update((list) => list.filter((w) => w.uid !== uid));
    this.dirty.set(true);
  }

  cycleSpan(uid: string): void {
    const order: (3 | 4 | 6 | 8 | 12)[] = [3, 4, 6, 8, 12];
    this.widgets.update((list) =>
      list.map((w) => {
        if (w.uid !== uid) return w;
        const idx = order.indexOf(w.span);
        return { ...w, span: order[(idx + 1) % order.length] };
      })
    );
    this.dirty.set(true);
  }

  onDrop(ev: CdkDragDrop<StudioWidget[]>): void {
    const next = [...this.widgets()];
    moveItemInArray(next, ev.previousIndex, ev.currentIndex);
    this.widgets.set(next);
    this.dirty.set(true);
  }

  spanClass(span: StudioWidget['span']): string {
    const map: Record<StudioWidget['span'], string> = {
      3: 'xl:col-span-3',
      4: 'xl:col-span-4',
      6: 'xl:col-span-6',
      8: 'xl:col-span-8',
      12: 'xl:col-span-12',
    };
    return map[span] || 'xl:col-span-6';
  }

  spanLabel(span: StudioWidget['span']): string {
    const map: Record<StudioWidget['span'], string> = {
      3: '25%',
      4: '33%',
      6: '50%',
      8: '66%',
      12: '100%',
    };
    return map[span];
  }

  private emptyDraft(): StudioWidget {
    return {
      uid: makeUid(),
      kind: 'chart',
      title: '',
      span: 6,
      kpiKey: 'sales_total',
      dimension: 'brand',
      metric: 'sales',
      viz: 'bar_h',
      limit: 10,
      color: '',
    };
  }

  private autoTitle(w: StudioWidget): string {
    if (w.kind === 'kpi') {
      return this.kpiOptions.find((k) => k.value === w.kpiKey)?.label || 'KPI';
    }
    if (w.kind === 'trend') return 'Tendencia de Ventas';
    const dim = this.dimensionOptions.find((d) => d.value === w.dimension)?.label || 'Marca';
    const met = this.metricOptions.find((m) => m.value === w.metric)?.label || 'Ventas';
    return `${met} por ${dim}`;
  }

  private loadSummary(nocache: boolean, silent: boolean): void {
    if (!silent) this.summaryLoading.set(true);
    this.api.getDashboardSummary(nocache).subscribe({
      next: (res) => {
        this.summary.set(res);
        this.summaryLoading.set(false);
      },
      error: () => this.summaryLoading.set(false),
    });
  }

  private showToast(msg: string): void {
    this.toast.set(msg);
    setTimeout(() => this.toast.set(null), 3000);
  }
}
