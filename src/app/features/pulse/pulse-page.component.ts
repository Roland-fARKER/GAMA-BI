import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { PulseEvent } from '../../core/models/bi.models';
import { BiApiService } from '../../core/services/bi-api.service';
import { FilterStoreService } from '../../core/services/filter-store.service';
import { FormatService } from '../../core/services/format.service';
import { BiBadgeComponent, BiCardComponent, BiEmptyStateComponent, BiKpiCardComponent } from '../../shared/ui';

interface PulseDayGroup {
  day: string;
  items: PulseEvent[];
}

@Component({
  selector: 'bi-pulse-page',
  standalone: true,
  imports: [BiCardComponent, BiKpiCardComponent, BiBadgeComponent, BiEmptyStateComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-7">
      <!-- Live Window KPIs -->
      <div class="grid grid-cols-1 gap-5 sm:grid-cols-3">
        <bi-kpi-card
          label="Pedidos Recientes"
          [value]="fmt.number(orderCount(), 0)"
          [sublabel]="'Monto: ' + fmt.currency(orderTotal())"
          accent="brand"
          [loading]="loading()"
        />
        <bi-kpi-card
          label="Abonos Recientes"
          [value]="fmt.number(receiptCount(), 0)"
          [sublabel]="'Cobrado: ' + fmt.currency(receiptTotal())"
          accent="emerald"
          [loading]="loading()"
        />
        <bi-kpi-card
          label="Volumen Operado"
          [value]="fmt.currency(orderTotal() + receiptTotal())"
          [sublabel]="serverTime() ? 'Última sincronización: ' + serverTime() : 'Actualización reactiva'"
          accent="sky"
          [loading]="loading()"
        />
      </div>

      <!-- Filter Bar -->
      <div class="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/[0.08] bg-[#101624] p-4">
        <div class="flex flex-wrap items-center gap-2">
          @for (f of typeFilters; track f.id) {
            <button
              type="button"
              (click)="filterType.set(f.id)"
              [class]="
                filterType() === f.id
                  ? 'bi-btn-primary rounded-xl px-3.5 py-1.5 text-xs font-semibold'
                  : 'rounded-xl border border-white/10 bg-[#090d16] px-3.5 py-1.5 text-xs font-medium text-slate-400 hover:text-white transition'
              "
            >
              {{ f.label }}
            </button>
          }
        </div>

        <input
          type="search"
          [value]="query()"
          (input)="query.set($any($event.target).value)"
          placeholder="Buscar cliente, vendedor o documento..."
          class="bi-focus w-full sm:w-72 rounded-xl border border-white/10 bg-[#090d16] px-3.5 py-2 text-xs text-white placeholder-slate-500"
        />
      </div>

      <!-- Grouped Executive Timeline -->
      <bi-card
        title="Monitor Operativo en Tiempo Real"
        subtitle="Se actualiza automáticamente en segundo plano sin parpadeos cada vez que entra un pedido o abono en Odoo"
        [loading]="loading()"
      >
        @if (!groupedEvents().length) {
          <bi-empty-state title="Sin actividad que coincida" message="Prueba cambiar el filtro o limpiar la búsqueda." />
        } @else {
          <div class="space-y-7">
            @for (group of groupedEvents(); track group.day) {
              <div>
                <div class="mb-3 flex items-center gap-3">
                  <span class="rounded-lg bg-white/[0.06] px-2.5 py-1 text-[11px] font-semibold tracking-wide text-slate-300">
                    {{ group.day }}
                  </span>
                  <div class="h-px flex-1 bg-white/[0.06]"></div>
                  <span class="text-[11px] text-slate-500">{{ group.items.length }} mov.</span>
                </div>

                <div class="space-y-2.5">
                  @for (ev of group.items; track ev.type + '-' + ev.id) {
                    <div class="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/[0.06] bg-[#0c111d] px-4 py-3.5 hover:border-white/15 transition">
                      <div class="flex items-center gap-3.5 min-w-0">
                        <div
                          class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold"
                          [class]="
                            ev.type === 'receipt'
                              ? 'bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/25'
                              : 'bg-white/[0.06] text-slate-200 ring-1 ring-white/10'
                          "
                        >
                          {{ ev.type === 'receipt' ? 'AB' : 'PV' }}
                        </div>

                        <div class="min-w-0">
                          <div class="flex flex-wrap items-center gap-2">
                            <span class="text-sm font-semibold text-white">{{ ev.ref }}</span>
                            <span class="text-slate-600">·</span>
                            <span class="truncate text-sm font-medium text-slate-200">{{ ev.partner }}</span>
                          </div>
                          <div class="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                            <span>{{ ev.actor }}</span>
                            <span class="text-slate-600">•</span>
                            <span>{{ ev.meta }}</span>
                            <span class="text-slate-600">•</span>
                            <span class="tabular-nums text-slate-500">{{ formatTime(ev.timestamp) }}</span>
                          </div>
                        </div>
                      </div>

                      <div class="flex items-center gap-3 shrink-0">
                        @if (ev.type === 'receipt' && ev.is_reconciled === false) {
                          <bi-badge tone="warning">Pend. conciliar</bi-badge>
                        }
                        <bi-badge [tone]="ev.type === 'receipt' ? 'success' : 'info'">
                          {{ ev.type === 'receipt' ? 'Abono' : 'Pedido' }}
                        </bi-badge>
                        <span class="min-w-[110px] text-right text-sm font-bold tabular-nums text-white">
                          {{ fmt.currency(ev.amount) }}
                        </span>
                      </div>
                    </div>
                  }
                </div>
              </div>
            }
          </div>
        }
      </bi-card>
    </div>
  `,
})
export class PulsePageComponent {
  private readonly api = inject(BiApiService);
  private readonly filters = inject(FilterStoreService);
  readonly fmt = inject(FormatService);

  readonly loading = signal(true);
  readonly events = signal<PulseEvent[]>([]);
  readonly serverTime = signal<string>('');
  readonly filterType = signal<'all' | 'order' | 'receipt' | 'unreconciled'>('all');
  readonly query = signal('');

  readonly typeFilters: { id: 'all' | 'order' | 'receipt' | 'unreconciled'; label: string }[] = [
    { id: 'all', label: 'Todos' },
    { id: 'order', label: 'Solo Pedidos' },
    { id: 'receipt', label: 'Solo Abonos' },
    { id: 'unreconciled', label: 'Abonos sin Conciliar' },
  ];

  readonly filteredEvents = computed(() => {
    const type = this.filterType();
    const q = this.query().trim().toLowerCase();
    return this.events().filter((ev) => {
      if (type === 'order' && ev.type !== 'order') return false;
      if (type === 'receipt' && ev.type !== 'receipt') return false;
      if (type === 'unreconciled' && (ev.type !== 'receipt' || ev.is_reconciled !== false)) return false;
      if (q) {
        const hay = `${ev.ref} ${ev.partner} ${ev.actor} ${ev.meta}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  });

  readonly orderCount = computed(() => this.filteredEvents().filter((e) => e.type === 'order').length);
  readonly receiptCount = computed(() => this.filteredEvents().filter((e) => e.type === 'receipt').length);
  readonly orderTotal = computed(() =>
    this.filteredEvents()
      .filter((e) => e.type === 'order')
      .reduce((a, e) => a + e.amount, 0)
  );
  readonly receiptTotal = computed(() =>
    this.filteredEvents()
      .filter((e) => e.type === 'receipt')
      .reduce((a, e) => a + e.amount, 0)
  );

  readonly groupedEvents = computed<PulseDayGroup[]>(() => {
    const map = new Map<string, PulseEvent[]>();
    for (const ev of this.filteredEvents()) {
      const day = (ev.timestamp || '').slice(0, 10) || 'Sin fecha';
      if (!map.has(day)) map.set(day, []);
      map.get(day)!.push(ev);
    }
    return Array.from(map.entries()).map(([day, items]) => ({ day, items }));
  });

  constructor() {
    effect(() => {
      this.filters.refreshTick();
      this.load(false);
    });
    effect(() => {
      const silent = this.filters.silentRefreshTick();
      if (silent > 0) this.load(true);
    });
  }

  formatTime(ts: string): string {
    return ts ? ts.replace('T', ' ').slice(11, 16) : '';
  }

  private load(silent: boolean): void {
    if (!silent) this.loading.set(true);
    this.api.getLivePulse(40).subscribe({
      next: (res) => {
        this.events.set(res.events);
        this.serverTime.set(res.server_time.replace('T', ' ').slice(11, 19));
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }
}
