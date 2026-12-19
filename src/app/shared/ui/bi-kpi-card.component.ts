import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { BadgeTone, BiBadgeComponent } from './bi-badge.component';
import { BiSkeletonComponent } from './bi-skeleton.component';

export type KpiAccent = 'brand' | 'emerald' | 'amber' | 'rose' | 'sky';

@Component({
  selector: 'bi-kpi-card',
  standalone: true,
  imports: [BiBadgeComponent, BiSkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="rounded-2xl border border-white/[0.08] bg-[#101624] p-5 sm:p-6 shadow-md shadow-black/25 transition duration-150 hover:border-white/[0.16]">
      @if (loading()) {
        <bi-skeleton height="82px" />
      } @else {
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2 min-w-0">
            <span [class]="dotClass()" [style.background-color]="accent() === 'brand' ? 'var(--bi-primary)' : null"></span>
            <span class="truncate text-xs font-medium text-slate-400">{{ label() }}</span>
          </div>
          @if (deltaPct() !== null && deltaPct() !== undefined) {
            <bi-badge [tone]="deltaTone()">
              {{ deltaPct()! >= 0 ? '▲' : '▼' }} {{ absDelta() }}%
            </bi-badge>
          }
        </div>

        <div class="mt-3 text-2xl sm:text-[26px] font-bold tracking-[-0.02em] text-white tabular-nums">
          {{ value() }}
        </div>

        @if (sublabel()) {
          <p class="mt-2 text-xs text-slate-400 truncate">{{ sublabel() }}</p>
        }
      }
    </div>
  `,
})
export class BiKpiCardComponent {
  readonly label = input.required<string>();
  readonly value = input.required<string>();
  readonly sublabel = input<string>('');
  readonly deltaPct = input<number | null | undefined>(null);
  readonly invertDelta = input<boolean>(false);
  readonly accent = input<KpiAccent>('brand');
  readonly loading = input<boolean>(false);

  readonly absDelta = computed(() => Math.abs(this.deltaPct() ?? 0).toFixed(1));

  readonly deltaTone = computed<BadgeTone>(() => {
    const d = this.deltaPct();
    if (d === null || d === undefined || d === 0) return 'neutral';
    const good = this.invertDelta() ? d < 0 : d > 0;
    return good ? 'success' : 'danger';
  });

  readonly dotClass = computed(() => {
    const map: Record<KpiAccent, string> = {
      brand: '',
      emerald: 'bg-emerald-400',
      amber: 'bg-amber-400',
      rose: 'bg-rose-400',
      sky: 'bg-sky-400',
    };
    return `h-2 w-2 shrink-0 rounded-full ${map[this.accent()]}`;
  });
}
