import { ChangeDetectionStrategy, Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { ExplorerEntity } from '../../core/models/bi.models';
import { BiApiService } from '../../core/services/bi-api.service';
import { FilterStoreService } from '../../core/services/filter-store.service';
import { FormatService } from '../../core/services/format.service';
import {
  BiBadgeComponent,
  BiCardComponent,
  BiEmptyStateComponent,
  BiFilterBarComponent,
  BiKpiCardComponent,
  BiPaginationComponent,
} from '../../shared/ui';

@Component({
  selector: 'bi-explorer-page',
  standalone: true,
  imports: [
    FormsModule,
    BiFilterBarComponent,
    BiKpiCardComponent,
    BiCardComponent,
    BiBadgeComponent,
    BiEmptyStateComponent,
    BiPaginationComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-7">
      <!-- Clear Purpose Header -->
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 class="text-lg font-bold tracking-tight text-white">Gestión Operativa Directa</h1>
          <p class="mt-1 text-xs text-slate-400">
            Audita registros reales de Odoo y ejecuta correcciones rápidas (precios, descuentos, arqueo de recibos o mora) sin salir del BI.
          </p>
        </div>
        @if (canEdit()) {
          <bi-badge tone="success" size="md">Edición directa a Odoo habilitada</bi-badge>
        }
      </div>

      <bi-filter-bar />

      <!-- Quick Contextual KPIs -->
      <div class="grid grid-cols-1 gap-5 sm:grid-cols-3">
        <bi-kpi-card
          label="Registros en Vista"
          [value]="fmt.number(filteredRows().length, 0)"
          [sublabel]="'De ' + rows().length + ' cargados en ' + activeTabLabel()"
          accent="brand"
          [loading]="loading()"
        />
        <bi-kpi-card
          [label]="secondaryKpiLabel()"
          [value]="secondaryKpiValue()"
          [sublabel]="secondaryKpiSub()"
          accent="amber"
          [loading]="loading()"
        />
        <bi-kpi-card
          [label]="tertiaryKpiLabel()"
          [value]="tertiaryKpiValue()"
          [sublabel]="tertiaryKpiSub()"
          accent="rose"
          [loading]="loading()"
        />
      </div>

      <!-- Entity Tabs + Quick Action Filter + Search -->
      <div class="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/[0.08] bg-[#101624] p-4">
        <div class="flex flex-wrap items-center gap-2">
          @for (t of tabs; track t.id) {
            <button
              type="button"
              (click)="selectEntity(t.id)"
              [class]="
                entity() === t.id
                  ? 'bi-btn-primary rounded-xl px-4 py-2 text-xs font-semibold'
                  : 'rounded-xl border border-white/[0.08] bg-[#090d16] px-4 py-2 text-xs font-medium text-slate-400 hover:bg-white/[0.05] hover:text-white transition'
              "
            >
              {{ t.label }}
            </button>
          }

          @if (entity() === 'invoices') {
            <button
              type="button"
              (click)="quickFilter.set(quickFilter() === 'overdue' ? '' : 'overdue')"
              [class]="quickFilter() === 'overdue' ? 'rounded-xl border border-rose-500/50 bg-rose-500/20 px-3 py-2 text-xs font-semibold text-rose-200' : 'rounded-xl border border-white/10 px-3 py-2 text-xs text-slate-400 hover:text-white'"
            >
              Solo Vencidas
            </button>
          }
          @if (entity() === 'receipts') {
            <button
              type="button"
              (click)="quickFilter.set(quickFilter() === 'unreconciled' ? '' : 'unreconciled')"
              [class]="quickFilter() === 'unreconciled' ? 'rounded-xl border border-amber-500/50 bg-amber-500/20 px-3 py-2 text-xs font-semibold text-amber-200' : 'rounded-xl border border-white/10 px-3 py-2 text-xs text-slate-400 hover:text-white'"
            >
              Sin Conciliar
            </button>
          }
          @if (entity() === 'products') {
            <button
              type="button"
              (click)="quickFilter.set(quickFilter() === 'no_discount' ? '' : 'no_discount')"
              [class]="quickFilter() === 'no_discount' ? 'rounded-xl border border-amber-500/50 bg-amber-500/20 px-3 py-2 text-xs font-semibold text-amber-200' : 'rounded-xl border border-white/10 px-3 py-2 text-xs text-slate-400 hover:text-white'"
            >
              Sin Descuento
            </button>
          }
        </div>

        <div class="flex items-center gap-2">
          <input
            type="search"
            [(ngModel)]="searchText"
            (keyup.enter)="reload()"
            placeholder="Buscar por número, cliente o SKU..."
            class="bi-focus w-64 rounded-xl border border-white/10 bg-[#090d16] px-3.5 py-2 text-xs text-white placeholder-slate-500"
          />
          <button
            type="button"
            (click)="reload()"
            class="rounded-xl border border-white/10 bg-white/[0.05] px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-white/10 transition"
          >
            Buscar
          </button>
        </div>
      </div>

      @if (toast()) {
        <div class="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-xs font-medium text-emerald-300">
          {{ toast() }}
        </div>
      }

      <bi-card
        [title]="activeTabLabel()"
        [subtitle]="activeTabHelp()"
        [loading]="loading()"
        [noPadding]="true"
      >
        @if (!filteredRows().length) {
          <bi-empty-state />
        } @else {
          <div class="overflow-x-auto">
            <table class="min-w-full divide-y divide-white/[0.07] text-xs sm:text-sm">
              <thead class="bg-[#0b101c]">
                @switch (entity()) {
                  @case ('products') {
                    <tr>
                      <th class="px-5 py-3.5 text-left text-xs font-semibold uppercase text-slate-400">SKU</th>
                      <th class="px-4 py-3.5 text-left text-xs font-semibold uppercase text-slate-400">Producto</th>
                      <th class="px-4 py-3.5 text-left text-xs font-semibold uppercase text-slate-400">Marca</th>
                      <th class="px-4 py-3.5 text-right text-xs font-semibold uppercase text-slate-400">Precio Venta</th>
                      <th class="px-4 py-3.5 text-right text-xs font-semibold uppercase text-slate-400">Costo</th>
                      <th class="px-4 py-3.5 text-right text-xs font-semibold uppercase text-slate-400">Stock</th>
                      <th class="px-4 py-3.5 text-center text-xs font-semibold uppercase text-slate-400">Permite Desc.</th>
                      <th class="px-5 py-3.5 text-right text-xs font-semibold uppercase text-slate-400">Odoo</th>
                    </tr>
                  }
                  @case ('orders') {
                    <tr>
                      <th class="px-5 py-3.5 text-left text-xs font-semibold uppercase text-slate-400">Pedido</th>
                      <th class="px-4 py-3.5 text-left text-xs font-semibold uppercase text-slate-400">Cliente</th>
                      <th class="px-4 py-3.5 text-left text-xs font-semibold uppercase text-slate-400">Vendedor</th>
                      <th class="px-4 py-3.5 text-left text-xs font-semibold uppercase text-slate-400">Fecha</th>
                      <th class="px-4 py-3.5 text-right text-xs font-semibold uppercase text-slate-400">Total</th>
                      <th class="px-4 py-3.5 text-left text-xs font-semibold uppercase text-slate-400">Ref. Cliente</th>
                      <th class="px-5 py-3.5 text-right text-xs font-semibold uppercase text-slate-400">Odoo</th>
                    </tr>
                  }
                  @case ('receipts') {
                    <tr>
                      <th class="px-5 py-3.5 text-left text-xs font-semibold uppercase text-slate-400">Recibo</th>
                      <th class="px-4 py-3.5 text-left text-xs font-semibold uppercase text-slate-400">Cliente</th>
                      <th class="px-4 py-3.5 text-left text-xs font-semibold uppercase text-slate-400">Cobrador</th>
                      <th class="px-4 py-3.5 text-left text-xs font-semibold uppercase text-slate-400">Fecha</th>
                      <th class="px-4 py-3.5 text-right text-xs font-semibold uppercase text-slate-400">Monto</th>
                      <th class="px-4 py-3.5 text-center text-xs font-semibold uppercase text-slate-400">Conciliado</th>
                      <th class="px-4 py-3.5 text-center text-xs font-semibold uppercase text-slate-400">Recibido Caja</th>
                      <th class="px-5 py-3.5 text-right text-xs font-semibold uppercase text-slate-400">Odoo</th>
                    </tr>
                  }
                  @case ('invoices') {
                    <tr>
                      <th class="px-5 py-3.5 text-left text-xs font-semibold uppercase text-slate-400">Factura</th>
                      <th class="px-4 py-3.5 text-left text-xs font-semibold uppercase text-slate-400">Cliente</th>
                      <th class="px-4 py-3.5 text-left text-xs font-semibold uppercase text-slate-400">Emisión</th>
                      <th class="px-4 py-3.5 text-left text-xs font-semibold uppercase text-slate-400">Vencimiento</th>
                      <th class="px-4 py-3.5 text-right text-xs font-semibold uppercase text-slate-400">Total</th>
                      <th class="px-4 py-3.5 text-right text-xs font-semibold uppercase text-slate-400">Saldo Pend.</th>
                      <th class="px-5 py-3.5 text-right text-xs font-semibold uppercase text-slate-400">Odoo</th>
                    </tr>
                  }
                }
              </thead>

              <tbody class="divide-y divide-white/[0.05]">
                @for (row of pagedRows(); track row['id']) {
                  <tr class="hover:bg-white/[0.03] transition">
                    @switch (entity()) {
                      @case ('products') {
                        <td class="px-5 py-3.5 font-mono text-xs text-slate-400">{{ row['sku'] || '—' }}</td>
                        <td class="px-4 py-3.5 font-medium text-white max-w-[260px] truncate">{{ row['name'] }}</td>
                        <td class="px-4 py-3.5 text-slate-300">{{ row['brand'] || '—' }}</td>
                        <td class="px-4 py-3.5 text-right tabular-nums">
                          @if (canEdit()) {
                            <input
                              type="number"
                              step="0.01"
                              [value]="row['list_price']"
                              (change)="saveField(row, 'list_price', +$any($event.target).value)"
                              class="bi-focus w-28 rounded-lg border border-white/10 bg-[#090d16] px-2.5 py-1 text-right text-xs text-white"
                            />
                          } @else {
                            {{ fmt.currency(+row['list_price']!) }}
                          }
                        </td>
                        <td class="px-4 py-3.5 text-right tabular-nums text-slate-400">{{ fmt.currency(+row['standard_price']!) }}</td>
                        <td class="px-4 py-3.5 text-right tabular-nums text-slate-200">{{ fmt.number(+row['qty_available']!, 0) }}</td>
                        <td class="px-4 py-3.5 text-center">
                          <input
                            type="checkbox"
                            [checked]="!!row['sginic_allow_discount']"
                            [disabled]="!canEdit()"
                            (change)="saveField(row, 'sginic_allow_discount', $any($event.target).checked)"
                            class="h-4 w-4 rounded accent-red-600"
                          />
                        </td>
                        <td class="px-5 py-3.5 text-right">
                          <a [href]="row['odoo_url']" target="_blank" rel="noopener" class="text-xs font-semibold bi-brand-text hover:underline">Odoo ↗</a>
                        </td>
                      }
                      @case ('orders') {
                        <td class="px-5 py-3.5 font-semibold text-white">{{ row['name'] }}</td>
                        <td class="px-4 py-3.5 text-slate-200 max-w-[220px] truncate">{{ row['partner'] }}</td>
                        <td class="px-4 py-3.5 text-slate-400">{{ row['vendor'] }}</td>
                        <td class="px-4 py-3.5 text-slate-400 tabular-nums">{{ row['date'] }}</td>
                        <td class="px-4 py-3.5 text-right font-semibold tabular-nums text-white">{{ fmt.currency(+row['amount']!) }}</td>
                        <td class="px-4 py-3.5">
                          @if (canEdit()) {
                            <input
                              type="text"
                              [value]="row['client_order_ref']"
                              (change)="saveField(row, 'client_order_ref', $any($event.target).value)"
                              placeholder="Añadir ref..."
                              class="bi-focus w-36 rounded-lg border border-white/10 bg-[#090d16] px-2.5 py-1 text-xs text-white"
                            />
                          } @else {
                            {{ row['client_order_ref'] || '—' }}
                          }
                        </td>
                        <td class="px-5 py-3.5 text-right">
                          <a [href]="row['odoo_url']" target="_blank" rel="noopener" class="text-xs font-semibold bi-brand-text hover:underline">Odoo ↗</a>
                        </td>
                      }
                      @case ('receipts') {
                        <td class="px-5 py-3.5 font-semibold text-white">{{ row['name'] }}</td>
                        <td class="px-4 py-3.5 text-slate-200 max-w-[220px] truncate">{{ row['partner'] }}</td>
                        <td class="px-4 py-3.5 text-slate-400">{{ row['collector'] }}</td>
                        <td class="px-4 py-3.5 text-slate-400 tabular-nums">{{ row['date'] }}</td>
                        <td class="px-4 py-3.5 text-right font-semibold tabular-nums text-white">{{ fmt.currency(+row['amount']!) }}</td>
                        <td class="px-4 py-3.5 text-center">
                          <bi-badge [tone]="row['is_reconciled'] ? 'success' : 'warning'">
                            {{ row['is_reconciled'] ? 'Sí' : 'Pend.' }}
                          </bi-badge>
                        </td>
                        <td class="px-4 py-3.5 text-center">
                          <input
                            type="checkbox"
                            [checked]="!!row['collection_received']"
                            [disabled]="!canEdit()"
                            (change)="saveField(row, 'collection_received', $any($event.target).checked)"
                            class="h-4 w-4 rounded accent-red-600"
                          />
                        </td>
                        <td class="px-5 py-3.5 text-right">
                          <a [href]="row['odoo_url']" target="_blank" rel="noopener" class="text-xs font-semibold bi-brand-text hover:underline">Odoo ↗</a>
                        </td>
                      }
                      @case ('invoices') {
                        <td class="px-5 py-3.5 font-semibold text-white">{{ row['name'] }}</td>
                        <td class="px-4 py-3.5 text-slate-200 max-w-[220px] truncate">{{ row['partner'] }}</td>
                        <td class="px-4 py-3.5 text-slate-400 tabular-nums">{{ row['date'] }}</td>
                        <td class="px-4 py-3.5 text-slate-400 tabular-nums">{{ row['due_date'] }}</td>
                        <td class="px-4 py-3.5 text-right font-semibold tabular-nums text-white">{{ fmt.currency(+row['amount']!) }}</td>
                        <td class="px-4 py-3.5 text-right tabular-nums" [class]="+row['residual']! > 0 ? 'text-rose-300 font-semibold' : 'text-emerald-400'">
                          {{ fmt.currency(+row['residual']!) }}
                        </td>
                        <td class="px-5 py-3.5 text-right">
                          <a [href]="row['odoo_url']" target="_blank" rel="noopener" class="text-xs font-semibold bi-brand-text hover:underline">Odoo ↗</a>
                        </td>
                      }
                    }
                  </tr>
                }
              </tbody>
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
    </div>
  `,
})
export class ExplorerPageComponent implements OnInit {
  private readonly api = inject(BiApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly filters = inject(FilterStoreService);
  readonly fmt = inject(FormatService);

  readonly entity = signal<ExplorerEntity>('products');
  readonly quickFilter = signal<string>('');
  readonly loading = signal(true);
  readonly canEdit = signal(false);
  readonly rows = signal<Record<string, unknown>[]>([]);
  readonly toast = signal<string | null>(null);
  readonly currentPage = signal(1);
  readonly pageSize = signal(15);
  searchText = '';

  readonly tabs: { id: ExplorerEntity; label: string; help: string }[] = [
    { id: 'products', label: 'Productos y Precios', help: 'Edita precios de venta y habilitación de descuento comercial directo en Odoo.' },
    { id: 'orders', label: 'Pedidos de Venta', help: 'Audita pedidos confirmados del portal y edita referencias de cliente.' },
    { id: 'receipts', label: 'Recibos y Abonos', help: 'Controla conciliación y marca recibos arqueados/recibidos por Cartera y Cobro.' },
    { id: 'invoices', label: 'Facturas y Mora', help: 'Revisa facturas emitidas, saldos pendientes y vencimientos del período.' },
  ];

  readonly filteredRows = computed(() => {
    const qf = this.quickFilter();
    const list = this.rows();
    const today = new Date().toISOString().slice(0, 10);
    if (qf === 'overdue') {
      return list.filter((r) => Number(r['residual'] || 0) > 0 && String(r['due_date'] || '') < today);
    }
    if (qf === 'unreconciled') {
      return list.filter((r) => !r['is_reconciled']);
    }
    if (qf === 'no_discount') {
      return list.filter((r) => !r['sginic_allow_discount']);
    }
    return list;
  });

  readonly pagedRows = computed(() => {
    const start = (this.currentPage() - 1) * this.pageSize();
    return this.filteredRows().slice(start, start + this.pageSize());
  });

  readonly secondaryKpiLabel = computed(() => {
    switch (this.entity()) {
      case 'products': return 'Con Descuento Activo';
      case 'orders': return 'Monto Total Pedidos';
      case 'receipts': return 'Total Cobrado';
      case 'invoices': return 'Total Facturado';
    }
  });

  readonly secondaryKpiValue = computed(() => {
    const list = this.filteredRows();
    if (this.entity() === 'products') {
      return this.fmt.number(list.filter((r) => !!r['sginic_allow_discount']).length, 0);
    }
    return this.fmt.currency(list.reduce((a, r) => a + Number(r['amount'] || 0), 0));
  });

  readonly secondaryKpiSub = computed(() => {
    return this.entity() === 'products' ? 'Aplican escalas comerciales' : 'Suma de registros filtrados';
  });

  readonly tertiaryKpiLabel = computed(() => {
    switch (this.entity()) {
      case 'products': return 'Sin Descuento';
      case 'orders': return 'Ticket Promedio';
      case 'receipts': return 'Pendientes Conciliar';
      case 'invoices': return 'Saldo Pendiente';
    }
  });

  readonly tertiaryKpiValue = computed(() => {
    const list = this.filteredRows();
    switch (this.entity()) {
      case 'products':
        return this.fmt.number(list.filter((r) => !r['sginic_allow_discount']).length, 0);
      case 'orders':
        return this.fmt.currency(list.length ? list.reduce((a, r) => a + Number(r['amount'] || 0), 0) / list.length : 0);
      case 'receipts':
        return this.fmt.number(list.filter((r) => !r['is_reconciled']).length, 0);
      case 'invoices':
        return this.fmt.currency(list.reduce((a, r) => a + Number(r['residual'] || 0), 0));
    }
  });

  readonly tertiaryKpiSub = computed(() => {
    switch (this.entity()) {
      case 'products': return 'Excluidos de descuento automático';
      case 'orders': return 'Promedio por pedido mostrado';
      case 'receipts': return 'Requieren revisión en Cartera';
      case 'invoices': return 'Por cobrar en facturas listadas';
    }
  });

  constructor() {
    effect(() => {
      this.entity();
      this.filters.state();
      this.filters.refreshTick();
      this.reload();
    });
  }

  ngOnInit(): void {
    const tab = this.route.snapshot.queryParamMap.get('tab') as ExplorerEntity | null;
    if (tab && ['products', 'orders', 'receipts', 'invoices'].includes(tab)) {
      this.entity.set(tab);
      if (tab === 'invoices') this.quickFilter.set('overdue');
      if (tab === 'receipts') this.quickFilter.set('unreconciled');
    }
  }

  activeTabLabel(): string {
    return this.tabs.find((t) => t.id === this.entity())?.label ?? '';
  }

  activeTabHelp(): string {
    return this.tabs.find((t) => t.id === this.entity())?.help ?? '';
  }

  selectEntity(e: ExplorerEntity): void {
    this.quickFilter.set('');
    this.currentPage.set(1);
    this.entity.set(e);
  }

  reload(): void {
    this.loading.set(true);
    this.api.getExplorer(this.entity(), this.searchText, 80).subscribe({
      next: (res) => {
        this.rows.set(res.rows);
        this.canEdit.set(res.can_edit);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  saveField(row: Record<string, unknown>, field: string, value: unknown): void {
    const id = Number(row['id']);
    this.api.updateExplorerRecord(this.entity(), id, { [field]: value }).subscribe({
      next: () => {
        row[field] = value;
        this.toast.set(`Guardado en Odoo (#${id})`);
        setTimeout(() => this.toast.set(null), 2500);
      },
      error: (err) => {
        this.toast.set(err?.error?.error || 'No se pudo guardar el cambio en Odoo.');
        setTimeout(() => this.toast.set(null), 3500);
      },
    });
  }
}
