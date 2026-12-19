import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'bi-skeleton',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="animate-pulse rounded-xl bg-slate-800/70"
      [style.height]="height()"
      [style.width]="width()"
    ></div>
  `,
})
export class BiSkeletonComponent {
  readonly height = input<string>('120px');
  readonly width = input<string>('100%');
}
