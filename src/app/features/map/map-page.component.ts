import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { CommercialMapPoint } from '../../core/models/bi.models';
import { BiApiService } from '../../core/services/bi-api.service';
import { FilterStoreService } from '../../core/services/filter-store.service';
import { FormatService } from '../../core/services/format.service';
import {
  BiDataTableComponent,
  BiFilterBarComponent,
  BiKpiCardComponent,
  BiMapCardComponent,
  BiTableColumn,
} from '../../shared/ui';

@Component({
  selector: 'bi-map-page',
  standalone: true,
  imports: [BiFilterBarComponent, BiKpiCardComponent, BiMapCardComponent, BiDataTableComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <bi-filter-bar />

      <div class="grid grid-cols-1 gap-5 sm:grid-cols-3">
        <bi-kpi-card
          label="Clientes Georreferenciados"
          [value]="fmt.number(points().length, 0)"
          sublabel="Con coordenadas GPS válidas"
          accent="brand"
          [loading]="loading()"
        />
        <bi-kpi-card
          label="Con Ventas en Período"
          [value]="fmt.number(activeCount(), 0)"
          sublabel="Puntos verdes en mapa"
          accent="emerald"
          [loading]="loading()"
        />
        <bi-kpi-card
          label="Clientes con Mora"
          [value]="fmt.number(overdueCount(), 0)"
          [sublabel]="'Mora total: ' + fmt.currency(overdueSum())"
          accent="rose"
          [loading]="loading()"
        />
      </div>

      <bi-map-card
        [points]="points()"
        [loading]="loading()"
        height="480px"
      />

      <bi-data-table
        title="Clientes en Mapa GPS"
        subtitle="Detalle de ventas y saldo por cliente georreferenciado"
        [columns]="columns"
        [rows]="tableRows()"
        [loading]="loading()"
        exportFilename="bi_mapa_clientes"
      />
    </div>
  `,
})
export class MapPageComponent {
  private readonly api = inject(BiApiService);
  private readonly filters = inject(FilterStoreService);
  readonly fmt = inject(FormatService);

  readonly loading = signal(true);
  readonly points = signal<CommercialMapPoint[]>([]);

  readonly activeCount = computed(() => this.points().filter((p) => p.status === 'active').length);
  readonly overdueCount = computed(() => this.points().filter((p) => p.status === 'overdue').length);
  readonly overdueSum = computed(() => this.points().reduce((acc, p) => acc + (p.overdue || 0), 0));
  readonly tableRows = computed(() => this.points() as unknown as Record<string, unknown>[]);

  readonly columns: BiTableColumn<Record<string, unknown>>[] = [
    { key: 'name', label: 'Cliente', align: 'left', format: 'text' },
    { key: 'route', label: 'Ruta', align: 'left', format: 'text' },
    { key: 'city', label: 'Ciudad', align: 'left', format: 'text' },
    { key: 'sales', label: 'Ventas Período', align: 'right', format: 'currency' },
    { key: 'orders', label: 'Pedidos', align: 'right', format: 'integer' },
    { key: 'balance', label: 'Saldo Cartera', align: 'right', format: 'currency' },
    { key: 'overdue', label: 'Mora Vencida', align: 'right', format: 'currency' },
  ];

  constructor() {
    effect(() => {
      this.filters.state();
      const tick = this.filters.refreshTick();
      this.loading.set(true);

      this.api.getCommercialMap(tick > 0).subscribe({
        next: (res) => {
          this.points.set(res.points);
          this.loading.set(false);
        },
        error: () => this.loading.set(false),
      });
    });
  }
}
