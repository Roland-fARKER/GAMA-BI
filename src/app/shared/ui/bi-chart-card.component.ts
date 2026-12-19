import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  effect,
  input,
  output,
  viewChild,
} from '@angular/core';
import * as echarts from 'echarts';
import { BiCardComponent } from './bi-card.component';
import { BiEmptyStateComponent } from './bi-empty-state.component';

export interface ChartClickEvent {
  name: string;
  value: number;
  dataIndex: number;
}

@Component({
  selector: 'bi-chart-card',
  standalone: true,
  imports: [BiCardComponent, BiEmptyStateComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <bi-card
      [title]="title()"
      [subtitle]="subtitle()"
      [loading]="loading()"
      [skeletonHeight]="height()"
    >
      <div card-actions>
        <ng-content select="[chart-actions]" />
      </div>

      @if (empty()) {
        <bi-empty-state />
      } @else {
        <div #chartHost class="w-full" [style.height]="height()"></div>
      }
    </bi-card>
  `,
})
export class BiChartCardComponent implements AfterViewInit, OnDestroy {
  readonly title = input<string>('');
  readonly subtitle = input<string>('');
  readonly option = input<echarts.EChartsCoreOption | null>(null);
  readonly height = input<string>('300px');
  readonly loading = input<boolean>(false);
  readonly empty = input<boolean>(false);
  readonly itemClick = output<ChartClickEvent>();

  private readonly host = viewChild<ElementRef<HTMLDivElement>>('chartHost');
  private chart: echarts.ECharts | null = null;
  private resizeObserver: ResizeObserver | null = null;

  constructor() {
    effect(() => {
      const opt = this.option();
      const isLoading = this.loading();
      const isEmpty = this.empty();
      const el = this.host()?.nativeElement;

      if (isLoading || isEmpty || !el || !opt) {
        if (this.chart && (isLoading || isEmpty)) {
          this.disposeChart();
        }
        return;
      }

      this.ensureChart(el);
      this.chart?.setOption(opt, { notMerge: true });
    });
  }

  ngAfterViewInit(): void {
    const el = this.host()?.nativeElement;
    const opt = this.option();
    if (el && opt && !this.loading() && !this.empty()) {
      this.ensureChart(el);
      this.chart?.setOption(opt, { notMerge: true });
    }
  }

  ngOnDestroy(): void {
    this.disposeChart();
  }

  /** Captures the live ECharts canvas as a high-DPI PNG on white background for Excel reports. */
  getSnapshotDataUrl(): string | null {
    if (!this.chart) return null;
    try {
      return this.chart.getDataURL({
        type: 'png',
        pixelRatio: 2,
        backgroundColor: '#ffffff',
      });
    } catch {
      return null;
    }
  }

  private ensureChart(el: HTMLDivElement): void {
    if (this.chart && this.chart.getDom() === el) return;
    this.disposeChart();

    this.chart = echarts.init(el, undefined, { renderer: 'canvas' });
    this.chart.on('click', (params: unknown) => {
      const p = params as { name?: string; value?: number; dataIndex?: number };
      if (p && typeof p.dataIndex === 'number') {
        this.itemClick.emit({
          name: String(p.name ?? ''),
          value: Number(p.value ?? 0),
          dataIndex: p.dataIndex,
        });
      }
    });

    this.resizeObserver = new ResizeObserver(() => {
      this.chart?.resize();
    });
    this.resizeObserver.observe(el);
  }

  private disposeChart(): void {
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    if (this.chart) {
      this.chart.dispose();
      this.chart = null;
    }
  }
}
