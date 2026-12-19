import { Injectable, computed, signal } from '@angular/core';
import { BiFilterCatalogs, BiFilterState, DatePreset } from '../models/bi.models';

const INITIAL_FILTERS: BiFilterState = {
  preset: 'month',
  date_from: '',
  date_to: '',
  brand_ids: [],
  route_ids: [],
  zone_ids: [],
  vendor_ids: [],
  vendor_type: '',
  payment_condition: '',
};

@Injectable({ providedIn: 'root' })
export class FilterStoreService {
  readonly state = signal<BiFilterState>({ ...INITIAL_FILTERS });
  readonly catalogs = signal<BiFilterCatalogs | null>(null);
  readonly refreshTick = signal<number>(0);
  readonly silentRefreshTick = signal<number>(0);
  readonly lastSyncedAt = signal<string>('');

  readonly activeCount = computed(() => {
    const f = this.state();
    let count = 0;
    if (f.brand_ids.length) count++;
    if (f.route_ids.length) count++;
    if (f.zone_ids.length) count++;
    if (f.vendor_ids.length) count++;
    if (f.vendor_type) count++;
    if (f.payment_condition) count++;
    return count;
  });

  setPreset(preset: DatePreset): void {
    this.state.update((s) => ({
      ...s,
      preset,
      date_from: preset === 'custom' ? s.date_from : '',
      date_to: preset === 'custom' ? s.date_to : '',
    }));
  }

  setCustomRange(date_from: string, date_to: string): void {
    this.state.update((s) => ({ ...s, preset: 'custom', date_from, date_to }));
  }

  patch(partial: Partial<BiFilterState>): void {
    this.state.update((s) => ({ ...s, ...partial }));
  }

  resetFilters(): void {
    this.state.set({ ...INITIAL_FILTERS });
  }

  triggerRefresh(): void {
    this.refreshTick.update((v) => v + 1);
  }

  triggerSilentRefresh(): void {
    this.silentRefreshTick.update((v) => v + 1);
  }

  toQueryParams(extra?: Record<string, string | number | boolean>): Record<string, string> {
    const f = this.state();
    const q: Record<string, string> = {};
    if (f.preset === 'custom' && f.date_from && f.date_to) {
      q['date_from'] = f.date_from;
      q['date_to'] = f.date_to;
    } else if (f.preset !== 'custom') {
      q['preset'] = f.preset;
    }
    if (f.brand_ids.length) q['brand_ids'] = f.brand_ids.join(',');
    if (f.route_ids.length) q['route_ids'] = f.route_ids.join(',');
    if (f.zone_ids.length) q['zone_ids'] = f.zone_ids.join(',');
    if (f.vendor_ids.length) q['vendor_ids'] = f.vendor_ids.join(',');
    if (f.vendor_type) q['vendor_type'] = f.vendor_type;
    if (f.payment_condition) q['payment_condition'] = f.payment_condition;
    if (extra) {
      for (const [k, v] of Object.entries(extra)) {
        if (v !== undefined && v !== null && v !== '') {
          q[k] = String(v);
        }
      }
    }
    return q;
  }
}
