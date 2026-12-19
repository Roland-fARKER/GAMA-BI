import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  effect,
  inject,
  input,
  viewChild,
} from '@angular/core';
import * as L from 'leaflet';
import { CommercialMapPoint } from '../../core/models/bi.models';
import { FormatService } from '../../core/services/format.service';
import { BiCardComponent } from './bi-card.component';

@Component({
  selector: 'bi-map-card',
  standalone: true,
  imports: [BiCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <bi-card
      [title]="title()"
      [subtitle]="subtitle()"
      [loading]="loading()"
      [noPadding]="true"
      [skeletonHeight]="height()"
    >
      <div card-actions class="flex flex-wrap items-center gap-3 text-xs text-slate-400">
        <span class="inline-flex items-center gap-1.5">
          <span class="h-2.5 w-2.5 rounded-full bg-emerald-400"></span>Con ventas
        </span>
        <span class="inline-flex items-center gap-1.5">
          <span class="h-2.5 w-2.5 rounded-full bg-rose-500"></span>En mora
        </span>
        <span class="inline-flex items-center gap-1.5">
          <span class="h-2.5 w-2.5 rounded-full bg-slate-400"></span>Sin movimiento
        </span>
        @if (points().length > 0) {
          <button
            type="button"
            (click)="fitToPoints()"
            class="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-white/10 transition"
          >
            Ajustar vista
          </button>
        }
      </div>
      <div #mapHost class="w-full rounded-b-2xl overflow-hidden" [style.height]="height()"></div>
    </bi-card>
  `,
})
export class BiMapCardComponent implements OnDestroy {
  private readonly fmt = inject(FormatService);

  readonly title = input<string>('Mapa Comercial GPS');
  readonly subtitle = input<string>('Clientes georreferenciados por ruta y estado de cartera');
  readonly points = input<CommercialMapPoint[]>([]);
  readonly height = input<string>('480px');
  readonly loading = input<boolean>(false);

  private readonly host = viewChild<ElementRef<HTMLDivElement>>('mapHost');
  private map: L.Map | null = null;
  private layerGroup: L.LayerGroup | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private lastBounds: L.LatLngBounds | null = null;

  constructor() {
    effect(() => {
      const pts = this.points();
      const isLoading = this.loading();
      const el = this.host()?.nativeElement;

      if (isLoading || !el) {
        if (isLoading && this.map) {
          this.disposeMap();
        }
        return;
      }

      this.ensureMap(el);
      this.renderPoints(pts);
      // Invalidate container dimensions FIRST, then fitBounds so the entire territory frames cleanly
      requestAnimationFrame(() => {
        this.map?.invalidateSize({ animate: false });
        this.fitToPoints();
        setTimeout(() => {
          this.map?.invalidateSize({ animate: false });
          this.fitToPoints();
        }, 120);
      });
    });
  }

  ngOnDestroy(): void {
    this.disposeMap();
  }

  fitToPoints(): void {
    if (!this.map) return;
    if (this.lastBounds && this.lastBounds.isValid()) {
      this.map.fitBounds(this.lastBounds, {
        padding: [48, 48],
        maxZoom: 11,
        animate: false,
      });
    } else {
      this.map.setView([12.8654, -85.2072], 7, { animate: false });
    }
  }

  private ensureMap(el: HTMLDivElement): void {
    if (this.map && this.map.getContainer() === el) return;
    this.disposeMap();

    this.map = L.map(el, {
      center: [12.8654, -85.2072], // Full Nicaragua overview fallback
      zoom: 7,
      zoomControl: true,
    });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
      className: 'bi-osm-tiles',
    }).addTo(this.map);

    this.layerGroup = L.layerGroup().addTo(this.map);
    this.resizeObserver = new ResizeObserver(() => {
      this.map?.invalidateSize({ animate: false });
    });
    this.resizeObserver.observe(el);
  }

  private disposeMap(): void {
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.lastBounds = null;
    if (this.map) {
      this.map.remove();
      this.map = null;
      this.layerGroup = null;
    }
  }

  private renderPoints(points: CommercialMapPoint[]): void {
    if (!this.map || !this.layerGroup) return;
    this.layerGroup.clearLayers();
    this.lastBounds = null;
    if (!points.length) return;

    const coords: L.LatLngTuple[] = [];
    for (const pt of points) {
      if (!Number.isFinite(pt.lat) || !Number.isFinite(pt.lng)) continue;
      const color =
        pt.status === 'overdue' ? '#f43f5e' : pt.status === 'active' ? '#34d399' : '#94a3b8';
      const radius = pt.sales > 0 ? Math.min(13, Math.max(6, Math.sqrt(pt.sales) / 26)) : 5;

      const marker = L.circleMarker([pt.lat, pt.lng], {
        radius,
        color,
        fillColor: color,
        fillOpacity: 0.8,
        weight: 1.5,
      });

      const popupHtml = `
        <div style="min-width:195px;font-size:12px;line-height:1.5;color:#0f172a">
          <div style="font-weight:700;font-size:13px;margin-bottom:4px">${this.escape(pt.name)}</div>
          ${pt.route ? `<div><strong>Ruta:</strong> ${this.escape(pt.route)}</div>` : ''}
          ${pt.city ? `<div><strong>Ciudad:</strong> ${this.escape(pt.city)}</div>` : ''}
          <hr style="margin:6px 0;border-color:#e2e8f0" />
          <div><strong>Ventas período:</strong> ${this.fmt.currency(pt.sales)} (${pt.orders} ped.)</div>
          <div><strong>Saldo cartera:</strong> ${this.fmt.currency(pt.balance)}</div>
          ${pt.overdue > 0 ? `<div style="color:#e11d48;font-weight:700">Mora vencida: ${this.fmt.currency(pt.overdue)}</div>` : ''}
        </div>
      `;
      marker.bindPopup(popupHtml);
      marker.addTo(this.layerGroup);
      coords.push([pt.lat, pt.lng]);
    }

    if (coords.length > 0) {
      this.lastBounds = L.latLngBounds(coords);
    }
  }

  private escape(str: string): string {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }
}
