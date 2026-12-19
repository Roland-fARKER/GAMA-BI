import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { DatePreset } from '../../core/models/bi.models';
import { FilterStoreService } from '../../core/services/filter-store.service';
import { BiSelectComponent, BiSelectOption } from './bi-select.component';

@Component({
  selector: 'bi-filter-bar',
  standalone: true,
  imports: [BiSelectComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="rounded-2xl border border-white/[0.08] bg-[#101624] p-4 sm:p-5 shadow-md shadow-black/25">
      <div class="flex flex-wrap items-center gap-3.5">
        <!-- Date presets -->
        <div class="inline-flex flex-wrap items-center gap-1 rounded-xl bg-[#090d16] p-1 ring-1 ring-white/[0.07]">
          @for (p of presets; track p.id) {
            <button
              type="button"
              (click)="store.setPreset(p.id)"
              [class]="
                store.state().preset === p.id
                  ? 'bi-btn-primary rounded-lg px-3 py-1.5 text-xs font-semibold'
                  : 'rounded-lg px-3 py-1.5 text-xs font-medium text-slate-400 hover:bg-white/[0.05] hover:text-slate-100 transition'
              "
            >
              {{ p.label }}
            </button>
          }
        </div>

        @if (store.state().preset === 'custom') {
          <div class="flex items-center gap-2">
            <input
              type="date"
              [value]="store.state().date_from"
              (change)="onDateChange('from', $any($event.target).value)"
              class="bi-focus rounded-xl border border-white/10 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
            />
            <span class="text-xs text-slate-500">→</span>
            <input
              type="date"
              [value]="store.state().date_to"
              (change)="onDateChange('to', $any($event.target).value)"
              class="bi-focus rounded-xl border border-white/10 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
            />
          </div>
        }

        <div class="h-6 w-px bg-white/[0.08] hidden xl:block"></div>

        @if (store.catalogs()) {
          <div class="flex flex-wrap items-center gap-2.5 flex-1">
            <bi-select
              placeholder="Todas las Marcas"
              [multiple]="true"
              [options]="brandOptions()"
              [values]="store.state().brand_ids"
              (valuesChange)="onMultiIds('brand_ids', $event)"
              minWidth="170px"
            />

            <bi-select
              placeholder="Todas las Rutas"
              [multiple]="true"
              [options]="routeOptions()"
              [values]="store.state().route_ids"
              (valuesChange)="onMultiIds('route_ids', $event)"
              minWidth="170px"
            />

            <bi-select
              placeholder="Todos los Vendedores"
              [multiple]="true"
              [options]="vendorOptions()"
              [values]="store.state().vendor_ids"
              (valuesChange)="onMultiIds('vendor_ids', $event)"
              minWidth="195px"
            />

            <bi-select
              placeholder="Modalidad"
              [options]="modalityOptions()"
              [value]="store.state().vendor_type"
              [searchable]="false"
              (valueChange)="store.patch({ vendor_type: $any($event) })"
              minWidth="130px"
            />

            <bi-select
              placeholder="Contado / Crédito"
              [options]="conditionOptions()"
              [value]="store.state().payment_condition"
              [searchable]="false"
              (valueChange)="store.patch({ payment_condition: $any($event) })"
              minWidth="150px"
            />

            @if (store.activeCount() > 0) {
              <button
                type="button"
                (click)="store.resetFilters()"
                class="ml-auto rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/20 transition"
              >
                Limpiar ({{ store.activeCount() }})
              </button>
            }
          </div>
        }
      </div>
    </div>
  `,
})
export class BiFilterBarComponent {
  readonly store = inject(FilterStoreService);

  readonly presets: { id: DatePreset; label: string }[] = [
    { id: 'today', label: 'Hoy' },
    { id: 'week', label: 'Semana' },
    { id: 'month', label: 'Mes' },
    { id: 'last_30', label: '30 días' },
    { id: 'year', label: 'Año' },
    { id: 'custom', label: 'Rango' },
  ];

  readonly brandOptions = computed<BiSelectOption[]>(() =>
    (this.store.catalogs()?.brands ?? []).map((b) => ({ value: b.id, label: b.name }))
  );
  readonly routeOptions = computed<BiSelectOption[]>(() =>
    (this.store.catalogs()?.routes ?? []).map((r) => ({ value: r.id, label: r.name, sublabel: r.code }))
  );
  readonly vendorOptions = computed<BiSelectOption[]>(() =>
    (this.store.catalogs()?.vendors ?? []).map((v) => ({ value: v.id, label: v.name }))
  );
  readonly modalityOptions = computed<BiSelectOption[]>(() =>
    (this.store.catalogs()?.modalities ?? []).map((m) => ({ value: m.id, label: m.name }))
  );
  readonly conditionOptions = computed<BiSelectOption[]>(() =>
    (this.store.catalogs()?.payment_conditions ?? []).map((c) => ({ value: c.id, label: c.name }))
  );

  onMultiIds(field: 'brand_ids' | 'route_ids' | 'zone_ids' | 'vendor_ids', raw: (string | number)[]): void {
    const ids = raw.map((v) => Number(v)).filter((n) => Number.isFinite(n) && n > 0);
    this.store.patch({ [field]: ids });
  }

  onDateChange(which: 'from' | 'to', val: string): void {
    const s = this.store.state();
    this.store.setCustomRange(
      which === 'from' ? val : s.date_from || val,
      which === 'to' ? val : s.date_to || val
    );
  }
}
