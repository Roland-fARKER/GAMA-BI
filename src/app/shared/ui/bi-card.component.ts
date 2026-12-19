import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { BiSkeletonComponent } from './bi-skeleton.component';

@Component({
  selector: 'bi-card',
  standalone: true,
  imports: [BiSkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="flex flex-col rounded-2xl border border-white/[0.07] bg-[#101624]/95 shadow-xl shadow-black/35 backdrop-blur-sm">
      @if (title() || subtitle()) {
        <header class="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] px-6 py-4">
          <div class="min-w-0">
            @if (title()) {
              <h3 class="text-[15px] font-semibold tracking-tight text-white">{{ title() }}</h3>
            }
            @if (subtitle()) {
              <p class="mt-0.5 text-xs text-slate-400">{{ subtitle() }}</p>
            }
          </div>
          <div class="flex items-center gap-2.5">
            <ng-content select="[card-actions]" />
          </div>
        </header>
      }
      <div [class]="noPadding() ? 'flex-1' : 'flex-1 p-6'">
        @if (loading()) {
          <bi-skeleton [height]="skeletonHeight()" />
        } @else {
          <ng-content />
        }
      </div>
    </section>
  `,
})
export class BiCardComponent {
  readonly title = input<string>('');
  readonly subtitle = input<string>('');
  readonly loading = input<boolean>(false);
  readonly noPadding = input<boolean>(false);
  readonly skeletonHeight = input<string>('240px');
}
