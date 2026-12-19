import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type BadgeTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

@Component({
  selector: 'bi-badge',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span [class]="classes()">
      <ng-content />
    </span>
  `,
})
export class BiBadgeComponent {
  readonly tone = input<BadgeTone>('neutral');
  readonly size = input<'sm' | 'md'>('sm');

  readonly classes = computed(() => {
    const base = 'inline-flex items-center gap-1 rounded-full font-semibold ring-1 ring-inset whitespace-nowrap';
    const sizes = this.size() === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-xs';
    const tones: Record<BadgeTone, string> = {
      success: 'bg-emerald-500/10 text-emerald-400 ring-emerald-500/25',
      warning: 'bg-amber-500/10 text-amber-400 ring-amber-500/25',
      danger: 'bg-rose-500/10 text-rose-400 ring-rose-500/25',
      info: 'bg-indigo-500/10 text-indigo-300 ring-indigo-500/25',
      neutral: 'bg-slate-700/50 text-slate-300 ring-slate-600/50',
    };
    return `${base} ${sizes} ${tones[this.tone()]}`;
  });
}
